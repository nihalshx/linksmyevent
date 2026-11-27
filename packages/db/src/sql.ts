/** Writing SQL by hand safely, for backups and our command-line tools. No Cloudflare types here. */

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
