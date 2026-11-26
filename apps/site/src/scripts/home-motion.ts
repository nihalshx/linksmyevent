import { gsap } from 'gsap'

/**
 * Home page motion. Loaded after the page is visible and never under reduced motion.
 * Transform and opacity only, so nothing shifts layout. Without this file every element
 * is already in its final, readable state.
 */

function onVisible(el: Element, cb: () => void, threshold = 0.25) {
  const io = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        io.disconnect()
        cb()
      }
    },
    { threshold },
  )
  io.observe(el)
}

function hero() {
  const stage = document.querySelector<HTMLElement>('[data-hero-stage]')
  const page = stage?.querySelector<HTMLElement>('[data-page]')
  const viewport = page?.parentElement
  if (!stage || !page || !viewport) return

  // 1. Replies arrive one by one and the "coming" number ticks up with them.
  const cards = gsap.utils
    .toArray<HTMLElement>('[data-float]', stage)
    .filter((el) => el.offsetParent !== null)
  const tally = stage.querySelector<HTMLElement>('[data-tally]')
  const count = { n: 172 }
  if (tally) tally.textContent = String(count.n)
  const intro = gsap.timeline({ delay: 0.3 })
  intro.from(cards, {
    opacity: 0,
    y: 18,
    scale: 0.94,
    duration: 0.6,
    ease: 'back.out(1.7)',
    stagger: 0.45,
  })
  if (tally) {
    intro.to(
      count,
      {
        n: 186,
        duration: cards.length * 0.45 + 0.4,
        ease: 'power1.out',
        onUpdate: () => {
          tally.textContent = String(Math.round(count.n))
        },
      },
      0.2,
    )
  }

  // 2. The guest's page scrolls: cover, then functions, then the RSVP form, then back up.
  const sections = page.querySelectorAll<HTMLElement>('section')
  const fns = sections[1]
  const maxScroll = Math.max(0, page.scrollHeight - viewport.clientHeight)
  if (!fns || maxScroll < 40) return
  const toFns = Math.min(fns.offsetTop - 8, maxScroll)
  const loop = gsap.timeline({ repeat: -1, delay: 1.6, defaults: { ease: 'power2.inOut' } })
  loop
    .to(page, { y: -toFns, duration: 1.3 }, '+=1.4')
    .to(page, { y: -maxScroll, duration: 1.3 }, '+=2.2')
    .to(page, { y: 0, duration: 1.5 }, '+=2.6')

  // Save battery: only run while the hero is on screen.
  new IntersectionObserver(([entry]) => (entry?.isIntersecting ? loop.play() : loop.pause())).observe(stage)
}

function questions() {
  const chat = document.querySelector<HTMLElement>('[data-chat]')
  if (!chat) return
  const bubbles = chat.querySelectorAll('[data-bubble]')
  const answered = chat.querySelectorAll('[data-answered]')
  const reply = chat.querySelector('[data-chat-reply]')
  gsap.set(bubbles, { opacity: 0, y: 12 })
  gsap.set(answered, { opacity: 0 })
  if (reply) gsap.set(reply, { opacity: 0, y: 12, scale: 0.96 })
  onVisible(chat, () => {
    const tl = gsap.timeline()
    tl.to(bubbles, { opacity: 1, y: 0, duration: 0.45, ease: 'power3.out', stagger: 0.12 })
    if (reply) tl.to(reply, { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: 'back.out(1.6)' }, '+=0.2')
    tl.to(answered, { opacity: 1, duration: 0.3, stagger: 0.08 }, '-=0.1')
  })
}

function bars() {
  document.querySelectorAll<HTMLElement>('[data-bars], [data-seg]').forEach((group) => {
    const fills = group.querySelectorAll('.b-fill, i')
    gsap.set(fills, { scaleX: 0, transformOrigin: 'left center' })
    onVisible(group, () => gsap.to(fills, { scaleX: 1, duration: 1.1, ease: 'power3.out', stagger: 0.08 }))
  })
}

export function run() {
  hero()
  questions()
  bars()
}
