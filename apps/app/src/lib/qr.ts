import { shortLink } from '@linksmyevent/content'
import { encode } from 'uqr'

/** QR codes for printed cards (task 1.18): SVG on screen, PNG and an A6 PDF to download. */

export function qrMatrix(text: string) {
  return encode(text, { ecc: 'M', border: 0 }).data
}

/** One SVG path for all dark modules (crisp at any size). */
export function qrPath(m: boolean[][]) {
  let d = ''
  m.forEach((row, y) => row.forEach((on, x) => on && (d += `M${x} ${y}h1v1h-1z`)))
  return d
}

export async function qrPng(text: string, size = 1200): Promise<Blob> {
  const m = qrMatrix(text)
  const quiet = 4
  const n = m.length + quiet * 2
  const scale = Math.floor(size / n)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = n * scale
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#231815'
  m.forEach((row, y) =>
    row.forEach((on, x) => on && ctx.fillRect((x + quiet) * scale, (y + quiet) * scale, scale, scale)),
  )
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

/** A6 card (105 x 148 mm): a line of text, the names, the QR code and the link. */
export function qrPdf(url: string, title: string, subtitle: string): Blob {
  const W6 = 297.64
  const H6 = 419.53
  const m = qrMatrix(url)
  const qrSize = 180
  const cell = qrSize / m.length
  const qx = (W6 - qrSize) / 2
  const qy = 110
  const parts: string[] = []
  const line = (text: string, size: number, y: number, bold = false) => {
    const safe = pdfText(text)
    if (!safe) return
    const x = (W6 - width(text.replace(/[’‘]/g, "'"), size, bold)) / 2
    parts.push(`BT /${bold ? 'F1' : 'F2'} ${size} Tf ${x.toFixed(2)} ${y.toFixed(2)} Td (${safe}) Tj ET`)
  }
  parts.push('0.043 0.059 0.051 rg')
  line(subtitle, 11, H6 - 60)
  line(title, 20, H6 - 88, true)
  let rects = ''
  m.forEach((row, y) =>
    row.forEach((on, x) => {
      if (on)
        rects += `${(qx + x * cell).toFixed(2)} ${(H6 - qy - (y + 1) * cell).toFixed(2)} ${cell.toFixed(3)} ${cell.toFixed(3)} re\n`
    }),
  )
  parts.push(rects + 'f')
  line('Scan with your phone camera', 10, H6 - qy - qrSize - 28)
  line(shortLink(url), 12, H6 - qy - qrSize - 46, true)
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
