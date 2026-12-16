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
