import type { EventContent } from '@linksmyevent/content'

/**
 * The owner's front phone photo with the screen cut out, and where a 393 × 852 screen sits behind it. The same
 * numbers as the website's `front` phone (apps/site/src/content/phones.ts); a test keeps the two alike.
 */
export const PHONE_FRAME = {
  w: 790,
  h: 1624,
  dx: 48,
  dy: 78,
  matrix3d:
    '1.8016652,2.07642e-08,0,1.2438236e-11,-0.0048579836,1.8138944,0,-1.077911e-05,0,0,1,0,88.911873,108.6153,0,1',
} as const

export const PHONE_SCREEN = { w: 393, h: 852 } as const

/** A drawn page for a phone a few centimetres wide: the same page, with no scroll bar down its side. */
export function forSmallPhone(html: string) {
  return `${html}<style>html{scrollbar-width:none}html::-webkit-scrollbar{display:none}</style>`
}

/** The same page as guests see it once it says thank you (More → After the day). */
export function asThankYou(content: EventContent): EventContent {
  return { ...content, thankYou: { on: true } }
}
