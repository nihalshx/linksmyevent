/**
 * The owner's three phone photos with the screen cut out (WebP with a transparent screen).
 * A live 393×852 screen sits behind each frame: `matrix3d` maps the screen box onto the photo's
 * screen in frame pixels (w×h), after shifting by the crop offset (dx, dy). Measured from the photos.
 */
export type PhoneKind = 'front' | 'tilt-left' | 'tilt-right'

export interface PhoneFrame {
  w: number
  h: number
  dx: number
  dy: number
  matrix3d: string
  src: string
}

export const SCREEN = { w: 393, h: 852, radius: 55 } as const

export const phones: Record<PhoneKind, PhoneFrame> = {
  'tilt-left': {
    w: 1154,
    h: 1884,
    dx: 0,
    dy: 0,
    matrix3d:
      '1.7782517,-0.32683966,0,0.00013550279,0.53342782,2.0007486,0,-1.2636561e-05,0,0,1,0,47.130966,146.40698,0,1',
    src: '/phones/phone-tilt-left.webp',
  },
  'tilt-right': {
    w: 1274,
    h: 2084,
    dx: 0,
    dy: 0,
    matrix3d:
      '1.7074299,0.34720601,0,-0.00012935379,-0.57182762,2.1233234,0,-2.5613188e-06,0,0,1,0,487.84924,14.309937,0,1',
    src: '/phones/phone-tilt-right.webp',
  },
  front: {
    w: 790,
    h: 1624,
    dx: 48,
    dy: 78,
    matrix3d:
      '1.8016652,2.07642e-08,0,1.2438236e-11,-0.0048579836,1.8138944,0,-1.077911e-05,0,0,1,0,88.911873,108.6153,0,1',
    src: '/phones/phone-front.webp',
  },
}
