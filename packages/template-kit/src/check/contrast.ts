/** WCAG 2.x contrast ratio between two hex colours. */
function channel(c: number) {
  const s = c / 255
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}
export function luminance(hex: string): number {
  let h = hex.replace('#', '')
  if (h.length === 3) h = [...h].map((c) => c + c).join('')
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16))
  return 0.2126 * channel(r!) + 0.7152 * channel(g!) + 0.0722 * channel(b!)
}
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m)
  return (x! + 0.05) / (y! + 0.05)
}

/**
 * Text pairs every palette is checked on. Body text needs 4.5:1; accent-coloured headings are
 * large text, which needs 3:1 (WCAG 1.4.3).
 */
export const TEXT_PAIRS: { fg: string; bg: string; min: number; what: string }[] = [
  { fg: '--ink', bg: '--bg', min: 4.5, what: 'text' },
  { fg: '--muted', bg: '--bg', min: 4.5, what: 'quiet text' },
  { fg: '--on-accent', bg: '--accent', min: 4.5, what: 'button text' },
  { fg: '--card-ink', bg: '--card', min: 4.5, what: 'card text' },
  { fg: '--card-muted', bg: '--card', min: 4.5, what: 'quiet card text' },
  { fg: '--accent', bg: '--bg', min: 3, what: 'large accent headings' },
]
