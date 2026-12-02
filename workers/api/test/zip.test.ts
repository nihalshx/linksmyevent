import { crc32 } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { partSink, ZipWriter, zipStore } from '../src/data/zip'

/** Read a ZIP's central directory back, and each file through its local header (as an unzip tool does). */
function unzip(zip: Uint8Array) {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength)
  const end = zip.byteLength - 22
  expect(view.getUint32(end, true)).toBe(0x06054b50)
  const count = view.getUint16(end + 10, true)
  let at = view.getUint32(end + 16, true)
  const files: { name: string; crc: number; data: Uint8Array; utf8: boolean }[] = []
  for (let i = 0; i < count; i++) {
    expect(view.getUint32(at, true)).toBe(0x02014b50)
    const flags = view.getUint16(at + 8, true)
    const method = view.getUint16(at + 10, true)
    const crc = view.getUint32(at + 16, true)
    const size = view.getUint32(at + 20, true)
    expect(view.getUint32(at + 24, true)).toBe(size)
    expect(method).toBe(0)
    const nameLen = view.getUint16(at + 28, true)
    const extra = view.getUint16(at + 30, true)
    const comment = view.getUint16(at + 32, true)
    const local = view.getUint32(at + 42, true)
    const name = new TextDecoder().decode(zip.subarray(at + 46, at + 46 + nameLen))
    expect(view.getUint32(local, true)).toBe(0x04034b50)
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true)
    files.push({ name, crc, data: zip.slice(start, start + size), utf8: Boolean(flags & 0x0800) })
    at += 46 + nameLen + extra + comment
  }
  return files
}

const text = (s: string) => new TextEncoder().encode(s)

describe('zipStore', () => {
  it('round-trips two files, with the right CRCs', () => {
    const a = text('Hello, Anu and Rahul')
    const b = new Uint8Array(70_000).map((_, i) => (i * 7) % 251)
    const files = unzip(
      zipStore([
        { name: 'README.txt', data: a },
        { name: 'pages/anu-rahul/photos/001.webp', data: b },
      ]),
    )
    expect(files.map((f) => f.name)).toEqual(['README.txt', 'pages/anu-rahul/photos/001.webp'])
    expect(files[0]!.data).toEqual(a)
    expect(files[1]!.data).toEqual(b)
    expect(files[0]!.crc).toBe(crc32(a))
    expect(files[1]!.crc).toBe(crc32(b))
  })

  it('keeps names in Malayalam readable (UTF-8 names)', () => {
    const [file] = unzip(zipStore([{ name: 'pages/അനു/page.json', data: text('{}') }]))
    expect(file!.name).toBe('pages/അനു/page.json')
    expect(file!.utf8).toBe(true)
  })

  it('takes a file as a stream, in pieces', async () => {
    const chunks: Uint8Array[] = []
    const zip = new ZipWriter(async (c) => void chunks.push(c.slice()))
    const body = new ReadableStream<Uint8Array>({
      start(ctl) {
        ctl.enqueue(text('first half, '))
        ctl.enqueue(text('second half'))
        ctl.close()
      },
    })
    await zip.add('photo.webp', body)
    await zip.finish()
    const all = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0))
    let at = 0
    for (const c of chunks) all.set(c, (at += c.length) - c.length)
    const [file] = unzip(all)
    expect(new TextDecoder().decode(file!.data)).toBe('first half, second half')
    expect(file!.crc).toBe(crc32(text('first half, second half')))
  })
})

describe('partSink', () => {
  it('sends parts of exactly the same size, then a smaller last one (R2 needs equal parts)', async () => {
    const sizes: number[] = []
    const upload = {
      uploadPart: async (n: number, data: Uint8Array) => {
        sizes.push(data.byteLength)
        return { partNumber: n, etag: `e${n}` }
      },
    }
    const sink = partSink(upload, 10)
    for (const piece of [3, 9, 1, 15, 4]) await sink.write(new Uint8Array(piece))
    const parts = await sink.close()
    expect(sizes).toEqual([10, 10, 10, 2])
    expect(parts.map((p) => p.partNumber)).toEqual([1, 2, 3, 4])
  })
})
