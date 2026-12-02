/**
 * A small ZIP writer for "Download everything" (build roadmap Part 7): files are stored, not compressed
 * (photos are already WebP), with CRC-32 checks. It writes as it goes, so a page with 500 photos never has to
 * fit in a Worker's memory: each file's CRC and size follow its data (a "data descriptor"), and the list of
 * files comes at the end. No dependency.
 */

const TABLE = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

/** CRC-32 (the ZIP one), carried on from `crc` for data that arrives in pieces. */
export function crc32(data: Uint8Array, crc = 0): number {
  let c = ~crc >>> 0
  for (let i = 0; i < data.length; i++) c = TABLE[(c ^ data[i]!) & 0xff]! ^ (c >>> 8)
  return ~c >>> 0
}

const UTF8 = 0x0800
const DESCRIPTOR = 0x0008
const MAX = 0xffffffff

interface Entry {
  name: Uint8Array
  crc: number
  size: number
  offset: number
}
interface Stamp {
  time: number
  date: number
}

/** DOS time and date, as unzip tools show them. */
const stamp = (now: Date): Stamp => ({
  time: (now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2),
  date: ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate(),
})

/** A file's local header. Its CRC and sizes are 0: they follow the data, in the descriptor. */
function localHeader(name: Uint8Array, s: Stamp): Uint8Array {
  const head = new Uint8Array(30 + name.length)
  const h = new DataView(head.buffer)
  h.setUint32(0, 0x04034b50, true)
  h.setUint16(4, 20, true)
  h.setUint16(6, UTF8 | DESCRIPTOR, true)
  h.setUint16(8, 0, true) // stored
  h.setUint16(10, s.time, true)
  h.setUint16(12, s.date, true)
  h.setUint16(26, name.length, true)
  head.set(name, 30)
  return head
}

function descriptor(crc: number, size: number): Uint8Array {
  const tail = new Uint8Array(16)
  const t = new DataView(tail.buffer)
  t.setUint32(0, 0x08074b50, true)
  t.setUint32(4, crc, true)
  t.setUint32(8, size, true)
  t.setUint32(12, size, true)
  return tail
}

/** The list of files (central directory) and the end record, for a ZIP whose files end at `start`. */
function directory(entries: Entry[], start: number, s: Stamp): Uint8Array {
  const size = entries.reduce((n, e) => n + 46 + e.name.length, 0)
  const out = new Uint8Array(size + 22)
  const v = new DataView(out.buffer)
  let at = 0
  for (const e of entries) {
    v.setUint32(at, 0x02014b50, true)
    v.setUint16(at + 4, 20, true)
    v.setUint16(at + 6, 20, true)
    v.setUint16(at + 8, UTF8 | DESCRIPTOR, true)
    v.setUint16(at + 10, 0, true)
    v.setUint16(at + 12, s.time, true)
    v.setUint16(at + 14, s.date, true)
    v.setUint32(at + 16, e.crc, true)
    v.setUint32(at + 20, e.size, true)
    v.setUint32(at + 24, e.size, true)
    v.setUint16(at + 28, e.name.length, true)
    v.setUint32(at + 42, e.offset, true)
    out.set(e.name, at + 46)
    at += 46 + e.name.length
  }
  v.setUint32(at, 0x06054b50, true)
  v.setUint16(at + 8, entries.length, true)
  v.setUint16(at + 10, entries.length, true)
  v.setUint32(at + 12, size, true)
  v.setUint32(at + 16, start, true)
  return out
}

/** Writes a stored ZIP to `write`, one file at a time. */
export class ZipWriter {
  private entries: Entry[] = []
  private offset = 0
  private readonly stamp: Stamp

  constructor(
    private readonly write: (chunk: Uint8Array) => Promise<void>,
    now = new Date(),
  ) {
    this.stamp = stamp(now)
  }

  private async out(chunk: Uint8Array) {
    this.offset += chunk.byteLength
    if (this.offset > MAX) throw new Error('The download is larger than a ZIP without ZIP64 can hold.')
    await this.write(chunk)
  }

  async add(path: string, data: Uint8Array | ReadableStream<Uint8Array>) {
    const name = new TextEncoder().encode(path)
    const offset = this.offset
    await this.out(localHeader(name, this.stamp))
    let crc = 0
    let size = 0
    const take = async (piece: Uint8Array) => {
      crc = crc32(piece, crc)
      size += piece.byteLength
      await this.out(piece)
    }
    if (data instanceof Uint8Array) await take(data)
    else {
      const reader = data.getReader()
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        await take(value)
      }
    }
    await this.out(descriptor(crc, size))
    this.entries.push({ name, crc, size, offset })
  }

  async finish() {
    await this.out(directory(this.entries, this.offset, this.stamp))
  }
}

/** A whole ZIP in memory, for a few small files. */
export function zipStore(files: { name: string; data: Uint8Array }[], now = new Date()): Uint8Array {
  const s = stamp(now)
  const chunks: Uint8Array[] = []
  const entries: Entry[] = []
  let offset = 0
  const push = (c: Uint8Array) => {
    chunks.push(c)
    offset += c.byteLength
  }
  for (const f of files) {
    const name = new TextEncoder().encode(f.name)
    const at = offset
    push(localHeader(name, s))
    push(f.data)
    const crc = crc32(f.data)
    push(descriptor(crc, f.data.byteLength))
    entries.push({ name, crc, size: f.data.byteLength, offset: at })
  }
  push(directory(entries, offset, s))
  const all = new Uint8Array(offset)
  let at = 0
  for (const c of chunks) {
    all.set(c, at)
    at += c.byteLength
  }
  return all
}

interface PartUpload {
  uploadPart(partNumber: number, data: Uint8Array): Promise<R2UploadedPart>
}

/**
 * Cuts what the ZIP writer writes into R2 multipart parts. R2 needs every part but the last to be the same
 * size (at least 5 MiB), so this keeps one part's worth in memory and sends it when full.
 */
export function partSink(upload: PartUpload, partSize = 8 * 1024 * 1024) {
  const buffer = new Uint8Array(partSize)
  let used = 0
  const parts: R2UploadedPart[] = []
  const send = async (data: Uint8Array) => parts.push(await upload.uploadPart(parts.length + 1, data))
  return {
    async write(chunk: Uint8Array) {
      let at = 0
      while (at < chunk.byteLength) {
        const n = Math.min(partSize - used, chunk.byteLength - at)
        buffer.set(chunk.subarray(at, at + n), used)
        used += n
        at += n
        if (used === partSize) {
          await send(buffer.slice())
          used = 0
        }
      }
    },
    async close() {
      if (used > 0 || parts.length === 0) await send(buffer.slice(0, used))
      return parts
    },
  }
}
