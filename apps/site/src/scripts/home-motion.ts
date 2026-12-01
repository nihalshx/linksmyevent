import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

/**
 * Home page motion. Loaded after the page is visible (requestIdleCallback) and never under
 * reduced motion. Transform and opacity only, so nothing shifts layout. Anything already on
 * screen when this arrives is left alone (no flash); only what is still below the fold fades
 * up as the visitor reaches it. Without this file every element is already final and readable.
 */
export function run(): void {
  gsap.registerPlugin(ScrollTrigger)
  reveals()
  showcaseTabs()
  counters()
  floats()
}

const belowFold = (el: Element) => el.getBoundingClientRect().top > innerHeight * 0.92

/** Sections and cards fade up as they come into view, a few at a time. */
function reveals(): void {
  const items = gsap.utils.toArray<HTMLElement>('[data-reveal]').filter(belowFold)
  if (!items.length) return
  gsap.set(items, { opacity: 0, y: 40 })
  ScrollTrigger.batch(items, {
    start: 'top 90%',
    once: true,
    onEnter: (batch) =>
      gsap.to(batch, {
        opacity: 1,
        y: 0,
        duration: 0.9,
        ease: 'power3.out',
        stagger: 0.08,
        overwrite: true,
        clearProps: 'transform',
      }),
  })
}

/** Switching the design tabs brings the cards it shows in with a short stagger. */
function showcaseTabs(): void {
  document.querySelectorAll<HTMLInputElement>('#designs input[name="showcase"]').forEach((input) =>
    input.addEventListener('change', () => {
      const cards = [...document.querySelectorAll<HTMLElement>('#designs [data-design-card]')].filter(
        (c) => c.offsetParent !== null,
      )
      gsap.fromTo(
        cards,
        { opacity: 0, y: 24 },
        {
          opacity: 1,
          y: 0,
          duration: 0.6,
          ease: 'power3.out',
          stagger: 0.06,
          overwrite: true,
          clearProps: 'transform',
        },
      )
    }),
  )
}

/** Numbers count up once, the first time they come into view. */
function counters(): void {
  gsap.utils.toArray<HTMLElement>('[data-count]').forEach((el) => {
    if (!belowFold(el)) return
    const end = Number(el.dataset.count)
    const decimals = Number(el.dataset.decimals ?? 0)
    // Indian grouping, as the page draws it: 2,400 and 1,20,000; the rating keeps its one decimal.
    const fmt = (v: number) =>
      v.toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
    const state = { v: 0 }
    el.textContent = fmt(0)
    ScrollTrigger.create({
      trigger: el,
      start: 'top 85%',
      once: true,
      onEnter: () =>
        gsap.to(state, {
          v: end,
          duration: 1.4,
          ease: 'power3.out',
          onUpdate: () => (el.textContent = fmt(decimals ? state.v : Math.round(state.v))),
          onComplete: () => (el.textContent = fmt(end)),
        }),
    })
  })
}

/** Phones float gently, only while they are on screen. */
function floats(): void {
  gsap.utils.toArray<HTMLElement>('[data-hero-phone] > .phone, [data-float] > .phone').forEach((phone, i) => {
    const tween = gsap.to(phone, {
      y: -10,
      duration: 3,
      ease: 'sine.inOut',
      yoyo: true,
      repeat: -1,
      delay: (i % 3) * 0.6,
    })
    ScrollTrigger.create({
      trigger: phone,
      start: 'top bottom',
      end: 'bottom top',
      onToggle: (self) => (self.isActive ? tween.resume() : tween.pause()),
    })
  })
}
