/**
 * Nightly copy of the whole database to R2, kept 30 days (phase 1 task 1.24).
 *
 * The file is plain SQL, gzipped: the table definitions, every row as an INSERT, then the indexes.
 * One statement per line (line breaks inside text are written as char(10)), so it restores with
 * `wrangler d1 execute <new database> --remote --file backup.sql` into an EMPTY database
 * (docs/00-verification.md, "Restore a backup"). D1's own Time Travel covers quick rollbacks; this
 * copy covers a deleted database or a bad migration found late.
 *
 * Reads through the D1 binding (no API token in the Worker) and streams to R2 in parts, so memory
 * stays flat however big the database gets.
 */

export const BACKUP_KEEP_DAYS = 30
const PAGE_ROWS = 500
// R2 multipart: every part except the last must be the same size, and at least 5 MiB.
const PART_BYTES = 8 * 1024 * 1024

export interface BackupResult {
  key: string
  /** Compressed size. */
  bytes: number
  tables: number
  rows: number
  startedAt: string
  finishedAt: string
}

/** One SQLite value as SQL. Text stays on one line: line breaks become char(10) / char(13). */
export function sqlValue(v: unknown): string {
  if (v === null || v === undefined) return 'NULL'
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL'
  if (typeof v === 'bigint') return v.toString()
  if (typeof v === 'boolean') return v ? '1' : '0'
  if (v instanceof ArrayBuffer || ArrayBuffer.isView(v) || Array.isArray(v)) {
    const bytes =
      v instanceof ArrayBuffer
        ? new Uint8Array(v)
        : ArrayBuffer.isView(v)
          ? new Uint8Array(v.buffer, v.byteOffset, v.byteLength)
          : Uint8Array.from(v as number[])
    return `X'${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}'`
  }
  const text = String(v).replace(/'/g, "''").replace(/\r/g, "'||char(13)||'").replace(/\n/g, "'||char(10)||'")
  return `'${text}'`
}

const ident = (name: string) => `"${name.replace(/"/g, '""')}"`
const oneLine = (sql: string) => sql.replace(/\s*\n\s*/g, ' ').trim()

interface SchemaObject {
  type: 'table' | 'index' | 'trigger' | 'view'
  name: string
  sql: string
}

async function schemaObjects(d1: D1Database): Promise<SchemaObject[]> {
  // Skip SQLite's and Cloudflare's own tables (sqlite_sequence, _cf_KV): D1 makes them itself.
  const { results } = await d1
    .prepare(
      `SELECT type, name, sql FROM sqlite_master
       WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\' AND name NOT LIKE '\\_cf\\_%' ESCAPE '\\'
       ORDER BY rowid`,
    )
    .all<SchemaObject>()
  return results
}

/** The backup, line by line. `counts` is filled in as it goes. */
async function* dumpLines(d1: D1Database, at: Date, counts: { tables: number; rows: number }) {
  const objects = await schemaObjects(d1)
  const tables = objects.filter((o) => o.type === 'table')
  yield `-- Linksmyevent database backup, ${at.toISOString()}. Restore into an EMPTY database: docs/00-verification.md, "Restore a backup".`
  // Rows are written table by table; foreign keys are checked at the end, like D1's own export.
  yield 'PRAGMA defer_foreign_keys=TRUE;'
  for (const t of tables) yield `${oneLine(t.sql)};`
  for (const t of tables) {
    counts.tables++
    let after = -Infinity
    for (;;) {
      // Page by rowid (every table here has one): stable order, no OFFSET rescans.
      const rows = await d1
        .prepare(
          `SELECT rowid AS "__lme_rowid", * FROM ${ident(t.name)} WHERE rowid > ? ORDER BY rowid LIMIT ?`,
        )
        .bind(after === -Infinity ? -9007199254740991 : after, PAGE_ROWS)
        .raw<unknown[]>({ columnNames: true })
      const [names, ...values] = rows as [string[], ...unknown[][]]
      if (!values.length) break
      const columns = names.slice(1).map(ident).join(', ')
      for (const row of values) {
        yield `INSERT INTO ${ident(t.name)} (${columns}) VALUES (${row.slice(1).map(sqlValue).join(', ')});`
        counts.rows++
      }
      after = Number(values.at(-1)![0])
      if (values.length < PAGE_ROWS) break
    }
  }
  // Indexes after the data (faster to restore), then triggers and views.
  for (const o of objects) if (o.type !== 'table') yield `${oneLine(o.sql)};`
}

/** Collect gzip output into equal R2 parts and upload them as they fill. */
async function uploadParts(
  readable: ReadableStream<Uint8Array>,
  upload: R2MultipartUpload,
  partBytes: number,
) {
  const parts: R2UploadedPart[] = []
  let buffer = new Uint8Array(partBytes)
  let filled = 0
  let total = 0
  const flush = async (bytes: Uint8Array) => parts.push(await upload.uploadPart(parts.length + 1, bytes))
  const reader = readable.getReader()
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    total += value.byteLength
    let offset = 0
    while (offset < value.byteLength) {
      const take = Math.min(partBytes - filled, value.byteLength - offset)
      buffer.set(value.subarray(offset, offset + take), filled)
      filled += take
      offset += take
      if (filled === partBytes) {
        await flush(buffer)
        buffer = new Uint8Array(partBytes)
        filled = 0
      }
    }
  }
  if (filled > 0 || parts.length === 0) await flush(buffer.slice(0, filled))
  return { parts, bytes: total }
}

/** Write a backup of the whole database to `bucket` under `prefix`. */
export async function backupDatabase(
  d1: D1Database,
  bucket: R2Bucket,
  options: { prefix?: string; now?: Date; partBytes?: number } = {},
): Promise<BackupResult> {
  const startedAt = options.now ?? new Date()
  const key = `${options.prefix ?? 'd1/'}${startedAt.toISOString().replace(/[:.]/g, '-')}.sql.gz`
  const counts = { tables: 0, rows: 0 }
  const gzip = new CompressionStream('gzip')
  const upload = await bucket.createMultipartUpload(key, {
    httpMetadata: { contentType: 'application/gzip' },
  })
  try {
    const uploading = uploadParts(gzip.readable, upload, options.partBytes ?? PART_BYTES)
    const writer = gzip.writable.getWriter()
    const encoder = new TextEncoder()
    for await (const line of dumpLines(d1, startedAt, counts)) await writer.write(encoder.encode(`${line}\n`))
    await writer.close()
    const { parts, bytes } = await uploading
    await upload.complete(parts)
    return { key, bytes, ...counts, startedAt: startedAt.toISOString(), finishedAt: new Date().toISOString() }
  } catch (error) {
    await upload.abort().catch(() => {})
    throw error
  }
}

/** When a backup was taken, from its name (…/2026-11-27T20-17-00-000Z.sql.gz). */
export function backupTime(key: string): number {
  const m = key.match(/(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z\.sql\.gz$/)
  return m ? Date.parse(`${m[1]}T${m[2]}:${m[3]}:${m[4]}.${m[5]}Z`) : NaN
}

/** Delete backups older than `keepDays`. Returns how many were deleted. */
export async function pruneBackups(
  bucket: R2Bucket,
  options: { prefix?: string; keepDays?: number; now?: Date } = {},
): Promise<number> {
  const prefix = options.prefix ?? 'd1/'
  const cutoff = (options.now ?? new Date()).getTime() - (options.keepDays ?? BACKUP_KEEP_DAYS) * 86_400_000
  const old: string[] = []
  let cursor: string | undefined
  do {
    const page = await bucket.list({ prefix, cursor })
    for (const o of page.objects) {
      const at = backupTime(o.key)
      if ((Number.isNaN(at) ? o.uploaded.getTime() : at) < cutoff) old.push(o.key)
    }
    cursor = page.truncated ? page.cursor : undefined
  } while (cursor)
  for (let i = 0; i < old.length; i += 1000) await bucket.delete(old.slice(i, i + 1000))
  return old.length
}

/** The statements in a backup file (for restoring in tests and scripts). */
export function backupStatements(sql: string): string[] {
  return sql.split('\n').filter((line) => line.trim() && !line.startsWith('--'))
}
