/**
 * Which bytes of a song or film to send (build roadmap Part 8): phones ask for parts of a media file with a Range
 * header. Only one range is honoured; a header we can't read is ignored (the whole file is sent).
 */
export type ByteRange = { kind: 'all' } | { kind: 'part'; start: number; end: number } | { kind: 'none' }

export function byteRange(header: string | undefined, size: number): ByteRange {
  const m = header?.trim().match(/^bytes=(\d*)-(\d*)$/)
  if (!m || (m[1] === '' && m[2] === '')) return { kind: 'all' }
  if (m[1] === '') {
    // "bytes=-500": the last 500 bytes.
    const n = Number(m[2])
    if (n === 0 || size === 0) return { kind: 'none' }
    return { kind: 'part', start: Math.max(0, size - n), end: size - 1 }
  }
  const start = Number(m[1])
  const end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1)
  if (m[2] !== '' && Number(m[2]) < start) return { kind: 'all' }
  if (start >= size) return { kind: 'none' }
  return { kind: 'part', start, end }
}
