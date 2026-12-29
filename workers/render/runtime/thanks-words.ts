/** What the thank-you scene says after a guest answers (packages/renderer thanks-scene.ts). */
export type ThanksFor = 'yes' | 'no' | 'wish'

export function thanksLine(what: ThanksFor, sample = false): string {
  // On a sample page or a preview nothing is saved, so nothing says it is.
  if (sample)
    return what === 'wish'
      ? 'This is how guests are thanked for a wish.'
      : 'This is how guests are thanked for a reply.'
  if (what === 'wish') return 'Your wish is on its way to us.'
  if (what === 'no') return 'Your reply is saved. We will miss you.'
  return 'Your reply is saved. We can’t wait to celebrate with you.'
}

/** Designs that play their own small scene after a reply finish it first (`data-ty-wait`, in milliseconds). */
export function thanksWait(value: string | undefined): number {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? Math.min(n, 8000) : 700
}
