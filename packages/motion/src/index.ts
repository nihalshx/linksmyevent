import { setEngine, type Playback } from './engine'
import { gsapEngine } from './engines/gsap'
import { isPresetId, runPreset, type PresetOptions, type Strength } from './presets'

export { setEngine, getEngine } from './engine'
export type { MotionEngine, MotionValues, TweenOptions, Playback, Ease } from './engine'
export { PRESET_IDS, INTRO_PRESET_IDS, isPresetId, splitWords } from './presets'
export type { PresetId, PresetOptions, Strength } from './presets'

setEngine(gsapEngine)

/**
 * The engine itself, for a design whose own film-like movement the presets don't cover (Kingfisher Courtyard). It is
 * the same copy the presets run on; `@linksmyevent/motion/scroll` adds the scroll and path plugins to it.
 */
export { gsap } from 'gsap'

const NOOP: Playback = { stop() {} }

/**
 * True when animations must not run: the visitor asked for reduced motion, or the renderer
 * set <html data-reduced-motion="true">.
 */
export function prefersReducedMotion(): boolean {
  if (typeof document !== 'undefined' && document.documentElement.dataset.reducedMotion === 'true')
    return true
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

function resolve(targets: string | Element | Element[] | NodeListOf<Element>): HTMLElement[] {
  if (typeof targets === 'string') return Array.from(document.querySelectorAll<HTMLElement>(targets))
  if (targets instanceof Element) return [targets as HTMLElement]
  return Array.from(targets) as HTMLElement[]
}

/**
 * Run a preset by id. Unknown ids and reduced motion do nothing (a page must never break
 * because of an animation).
 *
 *   animate('[data-anim="rise-by-word"]', 'rise-by-word', { delay: 0.6, strength: 'gentle' })
 */
export function animate(
  targets: string | Element | Element[] | NodeListOf<Element>,
  preset: string,
  options: PresetOptions = {},
): Playback {
  if (prefersReducedMotion()) return NOOP
  if (!isPresetId(preset)) {
    console.warn(`[motion] unknown preset "${preset}"`)
    return NOOP
  }
  try {
    return runPreset(preset, resolve(targets), options)
  } catch (err) {
    console.warn(`[motion] preset "${preset}" failed`, err)
    return NOOP
  }
}

const STRENGTHS: readonly Strength[] = ['gentle', 'normal', 'bold']

/**
 * Find every [data-anim] under root and run its preset.
 *   <h1 data-anim="rise-by-word" data-anim-delay="0.6" data-anim-strength="gentle">
 * Elements with the same preset, delay and strength are animated together.
 */
export function scan(root: ParentNode = document): Playback {
  if (prefersReducedMotion()) return NOOP
  const groups = new Map<string, { preset: string; options: PresetOptions; els: HTMLElement[] }>()
  root.querySelectorAll<HTMLElement>('[data-anim]').forEach((el) => {
    const preset = el.dataset.anim ?? ''
    const delay = Number(el.dataset.animDelay ?? 0)
    const strength = STRENGTHS.find((s) => s === el.dataset.animStrength) ?? 'normal'
    const key = `${preset}|${delay}|${strength}`
    const group = groups.get(key) ?? {
      preset,
      options: { delay: Number.isFinite(delay) ? delay : 0, strength },
      els: [],
    }
    group.els.push(el)
    groups.set(key, group)
  })
  const running = [...groups.values()].map((g) => animate(g.els, g.preset, g.options))
  return { stop: () => running.forEach((p) => p.stop()) }
}
