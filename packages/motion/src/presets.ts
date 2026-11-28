import { getEngine, type Playback } from './engine'
import { INTRO_PRESET_IDS, type PresetId } from './ids'

export type Strength = 'gentle' | 'normal' | 'bold'

export interface PresetOptions {
  /** Seconds before it starts. */
  delay?: number
  strength?: Strength
}

interface Ctx {
  delay: number
  /** 0.7 gentle, 1 normal, 1.4 bold: scales distance and amount, never speed. */
  k: number
}

type Preset = (els: HTMLElement[], ctx: Ctx) => Playback

const NOOP: Playback = { stop() {} }

/** Combine several playbacks into one. */
function all(list: Playback[]): Playback {
  return { stop: () => list.forEach((p) => p.stop()) }
}

/** Run `start` once each element first scrolls into view. */
function whenVisible(els: HTMLElement[], start: (el: HTMLElement) => Playback | void): Playback {
  const running: Playback[] = []
  if (typeof IntersectionObserver === 'undefined') {
    els.forEach((el) => {
      const p = start(el)
      if (p) running.push(p)
    })
    return all(running)
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        io.unobserve(entry.target)
        const p = start(entry.target as HTMLElement)
        if (p) running.push(p)
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.12 },
  )
  els.forEach((el) => io.observe(el))
  return { stop: () => (io.disconnect(), running.forEach((p) => p.stop())) }
}

function overlay(className: string): HTMLDivElement {
  const el = document.createElement('div')
  el.className = className
  el.setAttribute('aria-hidden', 'true')
  el.style.cssText = 'position:fixed;inset:0;z-index:9999;pointer-events:none;overflow:hidden;'
  document.body.appendChild(el)
  return el
}

const rand = (min: number, max: number) => min + Math.random() * (max - min)

// ---------------------------------------------------------------------------

const fadeOnScroll: Preset = (els, { delay, k }) => {
  const e = getEngine()
  e.set(els, { opacity: 0, y: 16 * k })
  return whenVisible(els, (el) =>
    e.fromTo([el], { opacity: 0, y: 16 * k }, { opacity: 1, y: 0 }, { duration: 0.7, delay }),
  )
}

/** Wrap each word in an inline-block span. Spaces stay as text so screen readers read normally. */
export function splitWords(el: HTMLElement): HTMLElement[] {
  if (el.dataset.animSplit === 'done') return Array.from(el.querySelectorAll<HTMLElement>('.lme-word'))
  const words: HTMLElement[] = []
  const walk = (node: Node) => {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === Node.TEXT_NODE) {
        const parts = (child.textContent ?? '').split(/(\s+)/)
        const frag = document.createDocumentFragment()
        for (const part of parts) {
          if (!part) continue
          if (/^\s+$/.test(part)) {
            frag.appendChild(document.createTextNode(part))
          } else {
            const span = document.createElement('span')
            span.className = 'lme-word'
            span.style.display = 'inline-block'
            span.textContent = part
            words.push(span)
            frag.appendChild(span)
          }
        }
        child.replaceWith(frag)
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        walk(child)
      }
    }
  }
  walk(el)
  el.dataset.animSplit = 'done'
  return words
}

const riseByWord: Preset = (els, { delay, k }) => {
  const e = getEngine()
  return all(
    els.map((el) => {
      const words = splitWords(el)
      return e.fromTo(
        words,
        { opacity: 0, y: '0.6em' },
        { opacity: 1, y: 0 },
        { duration: 0.8, delay, stagger: 0.07 / k },
      )
    }),
  )
}

const drawIn: Preset = (els, { delay }) => {
  const e = getEngine()
  const SHAPES = 'path,line,polyline,circle,rect,ellipse'
  const paths = els.flatMap((el): Element[] =>
    el.matches(SHAPES) ? [el] : Array.from(el.querySelectorAll(SHAPES)),
  ) as SVGGeometryElement[]
  const usable = paths.filter((p) => typeof p.getTotalLength === 'function')
  usable.forEach((p) => {
    const len = Math.ceil(p.getTotalLength())
    p.style.strokeDasharray = `${len}`
    p.style.strokeDashoffset = `${len}`
    p.dataset.len = `${len}`
  })
  return whenVisible(els, () =>
    all(
      usable.map((p) =>
        e.fromTo(
          [p],
          { strokeDashoffset: Number(p.dataset.len) },
          { strokeDashoffset: 0 },
          { duration: 1.6, delay, ease: 'inOut' },
        ),
      ),
    ),
  )
}

const curtainReveal: Preset = (_els, { delay }) => {
  const e = getEngine()
  const wrap = overlay('lme-curtain')
  const half = (side: 'left' | 'right') => {
    const d = document.createElement('div')
    d.style.cssText = `position:absolute;top:0;bottom:0;${side}:0;width:50.5%;background:var(--curtain, var(--accent, #7a1f3d));box-shadow:inset ${side === 'left' ? '-' : ''}24px 0 48px rgba(0,0,0,.25);`
    wrap.appendChild(d)
    return d
  }
  const left = half('left')
  const right = half('right')
  const done = () => wrap.remove()
  return all([
    e.fromTo([left], { x: 0 }, { x: '-101%' }, { duration: 1.3, delay: delay + 0.2, ease: 'inOut' }),
    e.fromTo(
      [right],
      { x: 0 },
      { x: '101%' },
      { duration: 1.3, delay: delay + 0.2, ease: 'inOut', onComplete: done },
    ),
    { stop: done },
  ])
}

const envelopeOpen: Preset = (_els, { delay }) => {
  const e = getEngine()
  const wrap = overlay('lme-envelope')
  wrap.style.background = 'var(--envelope-bg, var(--bg, #f8f3e6))'
  wrap.style.display = 'grid'
  wrap.style.placeItems = 'center'
  wrap.style.perspective = '900px'
  wrap.innerHTML = `
    <div style="position:relative;width:min(78vw,340px);aspect-ratio:1.45;">
      <div data-card style="position:absolute;inset:8% 6% 10%;background:#fff;border-radius:6px;box-shadow:0 6px 20px rgba(0,0,0,.12)"></div>
      <div style="position:absolute;inset:0;background:var(--accent,#c9a227);clip-path:polygon(0 0,50% 55%,100% 0,100% 100%,0 100%);border-radius:6px"></div>
      <div data-flap style="position:absolute;inset:0 0 45%;background:var(--accent,#c9a227);filter:brightness(.92);clip-path:polygon(0 0,100% 0,50% 100%);transform-origin:50% 0"></div>
    </div>`
  const flap = wrap.querySelector<HTMLElement>('[data-flap]')!
  const card = wrap.querySelector<HTMLElement>('[data-card]')!
  const done = () => wrap.remove()
  return all([
    e.fromTo([flap], { rotateX: 0 }, { rotateX: 180 }, { duration: 0.7, delay: delay + 0.3, ease: 'inOut' }),
    e.fromTo([card], { y: 0 }, { y: '-60%' }, { duration: 0.8, delay: delay + 0.9, ease: 'out' }),
    e.fromTo([wrap], { opacity: 1 }, { opacity: 0 }, { duration: 0.6, delay: delay + 1.6, onComplete: done }),
    { stop: done },
  ])
}

const MAX_PETALS = 12

const fallingPetals: Preset = (els, { delay, k }) => {
  const e = getEngine()
  const host = els[0] ?? document.body
  const layer = document.createElement('div')
  layer.className = 'lme-petals'
  layer.setAttribute('aria-hidden', 'true')
  layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:1;'
  host.appendChild(layer)
  const count = Math.min(MAX_PETALS, Math.round(8 * k))
  const running: Playback[] = []
  for (let i = 0; i < count; i++) {
    const p = document.createElement('span')
    const size = rand(10, 18)
    p.style.cssText = `position:absolute;top:-24px;left:${rand(0, 100)}%;width:${size}px;height:${size * 0.75}px;border-radius:80% 0 80% 0;background:var(--petal, #e8a0b4);opacity:.85;`
    layer.appendChild(p)
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800
    running.push(
      e.fromTo(
        [p],
        { y: 0, x: 0, rotate: rand(0, 90) },
        { y: vh + 48, x: rand(-60, 60), rotate: rand(180, 540) },
        { duration: rand(7, 12), delay: delay + rand(0, 8), ease: 'linear', repeat: -1 },
      ),
    )
  }
  return all([...running, { stop: () => layer.remove() }])
}

const twinkle: Preset = (els, { delay }) => {
  const e = getEngine()
  const stars = els.flatMap((el) => {
    const inner = Array.from(el.querySelectorAll<HTMLElement>('[data-star]'))
    return inner.length ? inner : [el]
  })
  return all(
    stars.map((s) =>
      e.fromTo(
        [s],
        { opacity: 0.25, scale: 0.8 },
        { opacity: 1, scale: 1 },
        {
          duration: rand(1.2, 2.4),
          delay: delay + rand(0, 2),
          ease: 'inOut',
          repeat: -1,
          yoyo: true,
        },
      ),
    ),
  )
}

const softZoom: Preset = (els, { delay, k }) =>
  getEngine().fromTo(
    els,
    { scale: 1 },
    { scale: 1 + 0.06 * k },
    { duration: 14, delay, ease: 'inOut', repeat: -1, yoyo: true },
  )

/** Garlands, vines and bows: a gentle rock around the top edge (set transform-origin in CSS). */
const sway: Preset = (els, { delay, k }) =>
  getEngine().fromTo(
    els,
    { rotate: -3 * k },
    { rotate: 3 * k },
    { duration: 5, delay, ease: 'inOut', repeat: -1, yoyo: true },
  )

/** Balloons and lanterns: a slow drift up and down. */
const float: Preset = (els, { delay, k }) =>
  getEngine().fromTo(
    els,
    { y: 0 },
    { y: -12 * k },
    { duration: 6, delay, ease: 'inOut', repeat: -1, yoyo: true },
  )

/** A pookalam or wreath turning once a minute. */
const spinSlow: Preset = (els, { delay }) =>
  getEngine().fromTo(els, { rotate: 0 }, { rotate: 360 }, { duration: 60, delay, ease: 'linear', repeat: -1 })

/** Counting needs per-frame text updates, so it uses requestAnimationFrame instead of the engine. */
const countUp: Preset = (els, { delay }) => {
  const frames = new Set<number>()
  const fmt = new Intl.NumberFormat('en-IN')
  const pb = whenVisible(els, (el) => {
    const to = Number(el.dataset.animTo ?? (el.textContent ?? '').replace(/[^\d.-]/g, ''))
    if (!Number.isFinite(to)) return
    const duration = 1400
    let start = 0
    const tick = (t: number) => {
      if (!start) start = t + delay * 1000
      const p = Math.min(1, Math.max(0, (t - start) / duration))
      const eased = 1 - Math.pow(1 - p, 3)
      el.textContent = fmt.format(Math.round(to * eased))
      if (p < 1) frames.add(requestAnimationFrame(tick))
    }
    el.textContent = '0'
    frames.add(requestAnimationFrame(tick))
  })
  return { stop: () => (pb.stop(), frames.forEach((f) => cancelAnimationFrame(f))) }
}

/** Every preset id. The template checker rejects any data-anim value not in this list. */
export const PRESETS = {
  'fade-on-scroll': fadeOnScroll,
  'rise-by-word': riseByWord,
  'draw-in': drawIn,
  'curtain-reveal': curtainReveal,
  'envelope-open': envelopeOpen,
  'falling-petals': fallingPetals,
  twinkle,
  'soft-zoom': softZoom,
  'count-up': countUp,
  sway,
  float,
  'spin-slow': spinSlow,
} satisfies Record<PresetId, Preset>

export { INTRO_PRESET_IDS, PRESET_IDS, isPresetId, type PresetId } from './ids'

export function runPreset(id: PresetId, els: HTMLElement[], options: PresetOptions = {}): Playback {
  const k = options.strength === 'gentle' ? 0.7 : options.strength === 'bold' ? 1.4 : 1
  if (els.length === 0 && !(INTRO_PRESET_IDS as readonly string[]).includes(id) && id !== 'falling-petals')
    return NOOP
  return PRESETS[id](els, { delay: options.delay ?? 0, k })
}
