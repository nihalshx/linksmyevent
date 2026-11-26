/**
 * The engine adapter. This is the ONLY place that knows which animation library runs.
 * Presets describe motion with these plain values; an engine turns them into real tweens.
 * To switch from GSAP to Motion (motion.dev), write engines/motion.ts and call setEngine().
 * See docs/05-decisions-and-risks.md (GSAP licence note).
 */

export type Ease = 'out' | 'inOut' | 'in' | 'linear' | 'back'

/** Transform and opacity only, so animations never cause layout shift. */
export interface MotionValues {
  opacity?: number
  x?: number | string
  y?: number | string
  scale?: number
  rotate?: number
  rotateX?: number
  strokeDashoffset?: number
}

export interface TweenOptions {
  duration: number
  delay?: number
  ease?: Ease
  /** Seconds between each target when several are animated. */
  stagger?: number
  /** -1 = forever */
  repeat?: number
  yoyo?: boolean
  onComplete?: () => void
}

export interface Playback {
  stop(): void
}

export interface MotionEngine {
  readonly name: string
  fromTo(targets: Element[], from: MotionValues, to: MotionValues, options: TweenOptions): Playback
  set(targets: Element[], values: MotionValues): void
}

let current: MotionEngine | null = null

export function setEngine(engine: MotionEngine): void {
  current = engine
}

export function getEngine(): MotionEngine {
  if (!current)
    throw new Error('No motion engine set. Import "@linksmyevent/motion" (it sets GSAP by default).')
  return current
}
