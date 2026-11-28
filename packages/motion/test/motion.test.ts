import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  INTRO_PRESET_IDS,
  PRESET_IDS,
  animate,
  getEngine,
  isPresetId,
  scan,
  setEngine,
  splitWords,
  type MotionEngine,
} from '../src'

/** A fake engine proves presets only talk to the adapter (so GSAP can be swapped for Motion). */
function recordingEngine() {
  const calls: { kind: string; count: number; to?: unknown; options?: unknown }[] = []
  const engine: MotionEngine = {
    name: 'fake',
    fromTo(targets, _from, to, options) {
      calls.push({ kind: 'fromTo', count: targets.length, to, options })
      return { stop() {} }
    },
    set(targets) {
      calls.push({ kind: 'set', count: targets.length })
    },
  }
  return { engine, calls }
}

function setReducedMotion(reduce: boolean) {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: reduce && q.includes('reduce'), media: q }))
}

let original: MotionEngine
beforeEach(() => {
  original = getEngine()
  document.body.innerHTML = ''
  document.documentElement.removeAttribute('data-reduced-motion')
  setReducedMotion(false)
})
afterEach(() => {
  setEngine(original)
  vi.unstubAllGlobals()
})

describe('presets', () => {
  it('has exactly the presets in docs/03-template-spec.md', () => {
    expect([...PRESET_IDS].sort()).toEqual(
      [
        'count-up',
        'curtain-reveal',
        'draw-in',
        'envelope-open',
        'fade-on-scroll',
        'falling-petals',
        'rise-by-word',
        'soft-zoom',
        'twinkle',
        'sway',
        'float',
        'spin-slow',
      ].sort(),
    )
    expect(INTRO_PRESET_IDS).toEqual(['curtain-reveal', 'envelope-open'])
    expect(isPresetId('spin-wildly')).toBe(false)
  })

  it('uses GSAP by default', () => {
    expect(original.name).toBe('gsap')
  })

  it.each(PRESET_IDS)('%s runs through the adapter without errors', (id) => {
    const { engine, calls } = recordingEngine()
    setEngine(engine)
    document.body.innerHTML = `<div id="t"><h1>Priya weds Rahul</h1><svg><path d="M0 0L10 10"/></svg><span data-star></span><b>250</b></div>`
    const p = animate('#t', id)
    expect(typeof p.stop).toBe('function')
    p.stop()
    // count-up and draw-in use rAF / need real SVG geometry; the rest must hit the engine.
    if (id !== 'count-up' && id !== 'draw-in') expect(calls.length).toBeGreaterThan(0)
  })

  it('removes intro overlays when stopped', () => {
    setEngine(recordingEngine().engine)
    const p = animate(document.body, 'curtain-reveal')
    expect(document.querySelector('.lme-curtain')).not.toBeNull()
    p.stop()
    expect(document.querySelector('.lme-curtain')).toBeNull()
  })

  it('never creates more than 12 petals', () => {
    setEngine(recordingEngine().engine)
    animate(document.body, 'falling-petals', { strength: 'bold' })
    expect(document.querySelectorAll('.lme-petals span').length).toBeLessThanOrEqual(12)
  })
})

describe('reduced motion', () => {
  it('does nothing when the visitor prefers reduced motion', () => {
    setReducedMotion(true)
    const { engine, calls } = recordingEngine()
    setEngine(engine)
    document.body.innerHTML = '<h1 data-anim="rise-by-word">Hello there</h1>'
    scan()
    animate('h1', 'curtain-reveal')
    expect(calls).toEqual([])
    expect(document.querySelector('.lme-curtain')).toBeNull()
    expect(document.querySelector('.lme-word')).toBeNull()
  })

  it('does nothing when the renderer sets data-reduced-motion', () => {
    document.documentElement.dataset.reducedMotion = 'true'
    const { engine, calls } = recordingEngine()
    setEngine(engine)
    animate(document.body, 'falling-petals')
    expect(calls).toEqual([])
  })
})

describe('scan', () => {
  it('reads data-anim, delay and strength and groups matching elements', () => {
    const { engine, calls } = recordingEngine()
    setEngine(engine)
    document.body.innerHTML = `
      <h1 data-anim="rise-by-word" data-anim-delay="0.6">Two words</h1>
      <span data-anim="twinkle"></span><span data-anim="twinkle"></span>`
    scan()
    const rise = calls.find((c) => c.count === 2 && (c.options as { stagger?: number }).stagger)
    expect(rise?.options).toMatchObject({ delay: 0.6 })
    expect(calls.filter((c) => c.kind === 'fromTo').length).toBeGreaterThanOrEqual(3)
  })

  it('ignores unknown presets without throwing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    document.body.innerHTML = '<div data-anim="explode"></div>'
    expect(() => scan()).not.toThrow()
    expect(warn).toHaveBeenCalled()
  })
})

describe('splitWords', () => {
  it('keeps the text readable and splits once', () => {
    document.body.innerHTML = '<h1>Priya <em>weds</em> Rahul</h1>'
    const h1 = document.querySelector('h1')!
    expect(splitWords(h1)).toHaveLength(3)
    expect(h1.textContent).toBe('Priya weds Rahul')
    expect(splitWords(h1)).toHaveLength(3)
    expect(h1.querySelectorAll('.lme-word')).toHaveLength(3)
  })
})

describe('gentle ambient presets for the new designs', () => {
  it('has sway, float and spin-slow', () => {
    expect(PRESET_IDS).toEqual(expect.arrayContaining(['sway', 'float', 'spin-slow']))
  })
  it('runs them endlessly, and not at all with reduced motion', () => {
    const { engine, calls } = recordingEngine()
    setEngine(engine)
    document.body.innerHTML =
      '<span data-anim="sway"></span><span data-anim="float"></span><span data-anim="spin-slow"></span>'
    scan()
    expect(
      calls.filter((c) => (c.options as { repeat?: number })?.repeat === -1).length,
    ).toBeGreaterThanOrEqual(3)
    calls.length = 0
    setReducedMotion(true)
    scan()
    expect(calls).toEqual([])
  })
})
