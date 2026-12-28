import { shortLink } from '@linksmyevent/content'
import { encode } from 'uqr'

/**
 * QR codes for printed cards (task 1.18): a designed card on screen, the same card as a picture, and an A6 PDF.
 * The code has round dots, soft corner eyes and a small heart in the middle (owner, 28 Dec 2026: "very blank").
 * It is made with more error correction (Q: a quarter of it may be covered), so the heart never stops a scan.
 */

export const QR_INK = '#231815'
export const QR_HEART = '#C2410C'

export function qrMatrix(text: string) {
  return encode(text, { ecc: 'Q', border: 0 }).data
}

/** The three 7 × 7 corner eyes, by their top-left module. */
export const qrEyes = (n: number) => [
  { x: 0, y: 0 },
  { x: n - 7, y: 0 },
  { x: 0, y: n - 7 },
]
const inEye = (x: number, y: number, n: number) =>
  (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7)

/** The square in the middle that the heart stands on: 5 modules wide, 7 on a larger code. */
export function qrHeart(n: number) {
  const size = n >= 33 ? 7 : 5
  return { at: (n - size) / 2, size }
}
const inHeart = (x: number, y: number, n: number) => {
  const h = qrHeart(n)
  return x >= h.at && x < h.at + h.size && y >= h.at && y < h.at + h.size
}

/** Every dark module that is drawn as a dot: not the eyes, not under the heart. */
export function qrDots(m: boolean[][]) {
  const n = m.length
  const dots: { x: number; y: number }[] = []
  m.forEach((row, y) =>
    row.forEach((on, x) => on && !inEye(x, y, n) && !inHeart(x, y, n) && dots.push({ x, y })),
  )
  return dots
}

/** One SVG path for all the dots (crisp at any size). */
export function qrPath(m: boolean[][]) {
  const r = 0.46
  return qrDots(m)
    .map(({ x, y }) => `M${x + 0.5 - r} ${y + 0.5}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`)
    .join('')
}

/** A heart in a 1 × 1 box, as an SVG path. */
export const HEART_PATH =
  'M.5 .86C.22 .66 .08 .5 .08 .33C.08 .2 .18 .12 .29 .12C.38 .12 .46 .17 .5 .25C.54 .17 .62 .12 .71 .12C.82 .12 .92 .2 .92 .33C.92 .5 .78 .66 .5 .86Z'

export interface QrCardWords {
  kicker: string
  names: string
  date: string
  link: string
}

/** The whole card as a picture (1200 × 1680), in the fonts the account already has. */
export async function qrPng(text: string, words: QrCardWords): Promise<Blob> {
  const W = 1200
  const H = 1680
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const c = canvas.getContext('2d')!
  await document.fonts?.ready
  const font = getComputedStyle(document.body).fontFamily || 'sans-serif'
  const round = (x: number, y: number, w: number, h: number, r: number) => {
    c.beginPath()
    c.roundRect(x, y, w, h, r)
  }
  // Paper and its two fine frames.
  c.fillStyle = '#FFF9F1'
  c.fillRect(0, 0, W, H)
  c.strokeStyle = '#F2C9A0'
  c.lineWidth = 5
  round(40, 40, W - 80, H - 80, 56)
  c.stroke()
  c.lineWidth = 2
  round(62, 62, W - 124, H - 124, 40)
  c.stroke()
  // Words above the code.
  c.textAlign = 'center'
  c.fillStyle = '#5F534D'
  c.font = `500 40px ${font}`
  c.fillText(words.kicker, W / 2, 210)
  c.fillStyle = QR_INK
  let size = 104
  c.font = `600 ${size}px ${font}`
  while (c.measureText(words.names).width > W - 240 && size > 48) c.font = `600 ${(size -= 4)}px ${font}`
  c.fillText(words.names, W / 2, 340)
  c.fillStyle = '#5F534D'
  c.font = `500 40px ${font}`
  c.fillText(words.date, W / 2, 420)
  // The white tile and the code on it.
  const tile = 760
  const tx = (W - tile) / 2
  const ty = 500
  c.shadowColor = 'rgba(90,42,16,.14)'
  c.shadowBlur = 50
  c.shadowOffsetY = 18
  c.fillStyle = '#fff'
  round(tx, ty, tile, tile, 64)
  c.fill()
  c.shadowColor = 'transparent'
  const m = qrMatrix(text)
  const n = m.length
  const cell = (tile - 120) / n
  const ox = tx + 60
  const oy = ty + 60
  c.fillStyle = QR_INK
  for (const d of qrDots(m)) {
    c.beginPath()
    c.arc(ox + (d.x + 0.5) * cell, oy + (d.y + 0.5) * cell, cell * 0.46, 0, Math.PI * 2)
    c.fill()
  }
  for (const e of qrEyes(n)) {
    const x = ox + e.x * cell
    const y = oy + e.y * cell
    c.fillStyle = QR_INK
    round(x, y, cell * 7, cell * 7, cell * 2.1)
    c.fill()
    c.fillStyle = '#fff'
    round(x + cell, y + cell, cell * 5, cell * 5, cell * 1.4)
    c.fill()
    c.fillStyle = QR_INK
    round(x + cell * 2, y + cell * 2, cell * 3, cell * 3, cell * 0.9)
    c.fill()
  }
  const h = qrHeart(n)
  c.save()
  c.translate(ox + (h.at + 0.5) * cell, oy + (h.at + 0.5) * cell)
  c.scale((h.size - 1) * cell, (h.size - 1) * cell)
  c.fillStyle = QR_HEART
  c.fill(new Path2D(HEART_PATH))
  c.restore()
  // Under the code.
  c.fillStyle = '#5F534D'
  c.font = `500 38px ${font}`
  c.fillText('Point your phone camera here', W / 2, ty + tile + 96)
  c.font = `600 44px ${font}`
  const lw = c.measureText(words.link).width + 96
  c.fillStyle = '#fff'
  c.strokeStyle = '#F0E6DF'
  c.lineWidth = 3
  round((W - lw) / 2, ty + tile + 140, lw, 96, 48)
  c.fill()
  c.stroke()
  c.fillStyle = QR_INK
  c.fillText(words.link, W / 2, ty + tile + 204)
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('png'))), 'image/png'),
  )
}

// Helvetica widths (per 1000 em) for ASCII 32-126, to centre text without embedding a font.
const W =
  '278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584'
    .split(',')
    .map(Number)

function width(text: string, size: number, bold = false) {
  let w = 0
  for (const ch of text) w += W[ch.charCodeAt(0) - 32] ?? 556
  return (w / 1000) * size * (bold ? 1.06 : 1)
}

/** Latin text only (Helvetica can't draw Malayalam or Hindi): returns null if a line can't be printed. */
function pdfText(text: string): string | null {
  const t = text.replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-')
  if (/[^\x20-\x7e]/.test(t)) return null
  return t.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
}

/** A6 card (105 x 148 mm): two fine frames, a line of text, the names, the day, the code and the link. */
export function qrPdf(url: string, title: string, subtitle: string, date = ''): Blob {
  const W6 = 297.64
  const H6 = 419.53
  const m = qrMatrix(url)
  const n = m.length
  const qrSize = 170
  const cell = qrSize / n
  const qx = (W6 - qrSize) / 2
  const qy = 132
  const f = (v: number) => v.toFixed(2)
  const K = 0.5523
  // A rounded square, y measured from the top of the card.
  const rrect = (x: number, top: number, w: number, h: number, r: number) => {
    const y = H6 - top - h
    const k = r * K
    return [
      `${f(x + r)} ${f(y)} m`,
      `${f(x + w - r)} ${f(y)} l ${f(x + w - r + k)} ${f(y)} ${f(x + w)} ${f(y + r - k)} ${f(x + w)} ${f(y + r)} c`,
      `${f(x + w)} ${f(y + h - r)} l ${f(x + w)} ${f(y + h - r + k)} ${f(x + w - r + k)} ${f(y + h)} ${f(x + w - r)} ${f(y + h)} c`,
      `${f(x + r)} ${f(y + h)} l ${f(x + r - k)} ${f(y + h)} ${f(x)} ${f(y + h - r + k)} ${f(x)} ${f(y + h - r)} c`,
      `${f(x)} ${f(y + r)} l ${f(x)} ${f(y + r - k)} ${f(x + r - k)} ${f(y)} ${f(x + r)} ${f(y)} c h`,
    ].join(' ')
  }
  const parts: string[] = []
  const line = (text: string, size: number, y: number, bold = false) => {
    const safe = pdfText(text)
    if (!safe) return
    const x = (W6 - width(text.replace(/[’‘]/g, "'"), size, bold)) / 2
    parts.push(`BT /${bold ? 'F1' : 'F2'} ${size} Tf ${x.toFixed(2)} ${y.toFixed(2)} Td (${safe}) Tj ET`)
  }
  // Paper, and the two frames in soft apricot.
  parts.push(`1 0.976 0.945 rg 0 0 ${W6} ${H6} re f`)
  parts.push(`0.949 0.788 0.627 RG 1.2 w ${rrect(10, 10, W6 - 20, H6 - 20, 14)} S`)
  parts.push(`0.5 w ${rrect(15.5, 15.5, W6 - 31, H6 - 31, 10)} S`)
  parts.push('0.373 0.325 0.302 rg')
  line(subtitle, 11, H6 - 52)
  parts.push('0.137 0.094 0.082 rg')
  line(title, 22, H6 - 82, true)
  parts.push('0.373 0.325 0.302 rg')
  if (date) line(date, 11, H6 - 102)
  // The white tile, then the code: round dots, soft eyes, a heart.
  parts.push(`1 1 1 rg ${rrect(qx - 14, qy - 14, qrSize + 28, qrSize + 28, 16)} f`)
  parts.push(`0.941 0.902 0.875 RG 0.6 w ${rrect(qx - 14, qy - 14, qrSize + 28, qrSize + 28, 16)} S`)
  parts.push('0.137 0.094 0.082 rg')
  let dots = ''
  for (const d of qrDots(m))
    dots += `${rrect(qx + (d.x + 0.04) * cell, qy + (d.y + 0.04) * cell, cell * 0.92, cell * 0.92, cell * 0.46)} `
  parts.push(dots + 'f')
  for (const e of qrEyes(n)) {
    const x = qx + e.x * cell
    const y = qy + e.y * cell
    parts.push(`0.137 0.094 0.082 rg ${rrect(x, y, cell * 7, cell * 7, cell * 2.1)} f`)
    parts.push(`1 1 1 rg ${rrect(x + cell, y + cell, cell * 5, cell * 5, cell * 1.4)} f`)
    parts.push(`0.137 0.094 0.082 rg ${rrect(x + cell * 2, y + cell * 2, cell * 3, cell * 3, cell * 0.9)} f`)
  }
  // The heart: two round lobes and a point, in the brand's orange.
  const h = qrHeart(n)
  const hs = (h.size - 1.2) * cell
  const hx = qx + (h.at + 0.6) * cell
  const hy = H6 - (qy + (h.at + 0.6) * cell)
  const P = (x: number, y: number) => `${f(hx + x * hs)} ${f(hy - y * hs)}`
  parts.push(
    `0.761 0.255 0.047 rg ${P(0.5, 0.86)} m ${P(0.22, 0.66)} ${P(0.08, 0.5)} ${P(0.08, 0.33)} c ${P(0.08, 0.2)} ${P(0.18, 0.12)} ${P(0.29, 0.12)} c ${P(0.38, 0.12)} ${P(0.46, 0.17)} ${P(0.5, 0.25)} c ${P(0.54, 0.17)} ${P(0.62, 0.12)} ${P(0.71, 0.12)} c ${P(0.82, 0.12)} ${P(0.92, 0.2)} ${P(0.92, 0.33)} c ${P(0.92, 0.5)} ${P(0.78, 0.66)} ${P(0.5, 0.86)} c h f`,
  )
  parts.push('0.373 0.325 0.302 rg')
  line('Point your phone camera here', 10, H6 - qy - qrSize - 40)
  parts.push('0.137 0.094 0.082 rg')
  line(shortLink(url), 13, H6 - qy - qrSize - 62, true)
  const stream = parts.join('\n')
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W6} ${H6}] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>`,
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  ]
  let pdf = '%PDF-1.4\n'
  const offsets: number[] = []
  objects.forEach((o, i) => {
    offsets.push(pdf.length)
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`
  })
  const xref = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return new Blob([Uint8Array.from(pdf, (c) => c.charCodeAt(0))], { type: 'application/pdf' })
}

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
