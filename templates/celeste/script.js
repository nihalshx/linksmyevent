// Céleste: the signature moments that the motion presets don't cover.
// Loops (tassel and lantern sway, music box float, sparkles, petals, word rise) are data-anim presets.
// Everything here does nothing when the guest prefers reduced motion.
import { animate, prefersReducedMotion } from '@linksmyevent/motion'

const reduce = prefersReducedMotion()
const root = document.documentElement
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s))
const play = (el, frames, opts) => (el && el.animate ? el.animate(frames, opts) : null)
const EASE = 'cubic-bezier(.6,0,.2,1)'
const EASE_CURTAIN = 'cubic-bezier(.65,0,.25,1)'

root.classList.add('cel-js')

// ---------------------------------------------------------------- intro: seal, flap, curtains
const intro = $('#cel-intro')
if (intro) {
  if (reduce) {
    intro.classList.add('is-gone')
  } else {
    root.classList.add('cel-locked')
    // A guest who reloads starts at the top again: the opening always ends on the cover.
    history.scrollRestoration = 'manual'
    scrollTo(0, 0)
    let opened = false
    const finish = () => {
      intro.classList.add('is-gone')
      root.classList.remove('cel-locked')
      openFromLink()
    }
    const revealCover = () => {
      animate('.cover-names', 'rise-by-word', { delay: 0.15 })
      animate('.cover-kicker', 'fade-on-scroll', { delay: 0.05 })
      animate('.cover-date, .cover-place', 'fade-on-scroll', { delay: 0.9 })
    }
    const open = () => {
      if (opened) return
      opened = true
      intro.classList.add('is-opening')
      const seal = $('.cel-seal', intro)
      const grp = $('.cel-flapgrp', intro)
      const tassel = $('.cel-tassel', intro)
      const env = $('.cel-env', intro)
      const fadeOut = { duration: 400, fill: 'forwards' }
      play($('.cel-hint', intro), [{ opacity: 1 }, { opacity: 0 }], fadeOut)
      play($('.cel-env-names', intro), [{ opacity: 1 }, { opacity: 0 }], { ...fadeOut, delay: 200 })
      // 1. the seal is pressed
      play(
        seal,
        [
          { transform: 'translate(-50%,-50%) scale(1)' },
          { transform: 'translate(-50%,-50%) scale(.92)', offset: 0.4 },
          { transform: 'translate(-50%,-50%) scale(1)' },
        ],
        { duration: 420, easing: 'ease-out' },
      )
      // 2. flap, seal and tassel lift away together while the view eases closer
      play(
        grp,
        [
          { transform: 'translateY(0) rotateX(0)' },
          { transform: 'translateY(-3%) rotateX(4deg)', offset: 0.22 },
          { transform: 'translateY(-118%) rotateX(38deg)' },
        ],
        { duration: 1700, delay: 380, easing: EASE, fill: 'forwards' },
      )
      play(
        tassel,
        [
          { transform: 'rotate(0)' },
          { transform: 'rotate(-4deg)', offset: 0.18 },
          { transform: 'rotate(16deg)', offset: 0.45 },
          { transform: 'rotate(-9deg)', offset: 0.7 },
          { transform: 'rotate(5deg)' },
        ],
        { duration: 1700, delay: 380, easing: 'ease-in-out', fill: 'forwards' },
      )
      play(env, [{ transform: 'translateX(-50%) scale(1)' }, { transform: 'translateX(-50%) scale(1.07)' }], {
        duration: 2200,
        delay: 300,
        easing: 'cubic-bezier(.4,0,.2,1)',
        fill: 'forwards',
      })
      // 3. the envelope melts away to the closed curtains
      play($('.cel-env-wrap', intro), [{ opacity: 1 }, { opacity: 0, filter: 'blur(4px)' }], {
        duration: 900,
        delay: 1750,
        easing: 'ease-in-out',
        fill: 'forwards',
      })
      // 4. the curtains part and gather to the sides, the valance lifts
      const part = (el, dir) =>
        play(
          el,
          [
            { transform: 'none' },
            { transform: 'scaleX(.34)', offset: 0.62 },
            { transform: `translateX(${dir * 105}%) scaleX(.3)` },
          ],
          { duration: 2600, delay: 2450, easing: EASE_CURTAIN, fill: 'forwards' },
        )
      part($('.cel-l', intro), -1)
      const last = part($('.cel-r', intro), 1)
      play(
        $('.cel-valance', intro),
        [{ transform: 'translateX(-50%)' }, { transform: 'translateX(-50%) translateY(-110%)' }],
        { duration: 1400, delay: 3550, easing: EASE_CURTAIN, fill: 'forwards' },
      )
      // Once the envelope has melted (1750 + 900 ms) only the parting curtains are left: let taps and
      // scrolling reach the page while they finish.
      setTimeout(() => {
        intro.classList.add('is-through')
        root.classList.remove('cel-locked')
      }, 2650)
      setTimeout(revealCover, 3050)
      if (last && last.finished) last.finished.then(finish, finish)
      else setTimeout(finish, 5100)
    }
    $('.cel-env', intro)?.addEventListener('click', open)
    addEventListener('keydown', (e) => {
      if (!opened && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault()
        open()
      }
    })
  }
}

// ---------------------------------------------------------------- reveal on scroll
const reveal = (selector, threshold) => {
  const els = $$(selector)
  if (!els.length) return
  if (reduce || typeof IntersectionObserver === 'undefined') {
    els.forEach((el) => el.classList.add('is-in'))
    return
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.classList.add('is-in')
        io.unobserve(entry.target)
      }
    },
    { threshold, rootMargin: '0px 0px -6% 0px' },
  )
  els.forEach((el) => io.observe(el))
}
reveal('[data-celeste="ribbon"]', 0.5)
reveal('[data-celeste="sheer"]', 0.35)

// ---------------------------------------------------------------- photo slideshow in the oval
for (const box of $$('[data-celeste="slides"]')) {
  const slides = $$('.slide', box)
  if (reduce || slides.length < 2) continue
  let i = 0
  let visible = false
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(box)
  setInterval(() => {
    if (!visible || document.hidden) return
    slides[i].classList.remove('is-on')
    i = (i + 1) % slides.length
    slides[i].classList.add('is-on')
  }, 4200)
}

// ---------------------------------------------------------------- music box glint
if (!reduce) {
  for (const g of $$('[data-celeste="glint"]')) {
    play(
      g,
      [
        { backgroundPosition: '100% 0' },
        { backgroundPosition: '0% 0', offset: 0.55 },
        { backgroundPosition: '0% 0' },
      ],
      { duration: 5200, iterations: Infinity, easing: 'ease-in-out' },
    )
  }
}

// ---------------------------------------------------------------- add to calendar: one list open at a time
const cals = $$('details.cal')
const closeCals = (keep) => {
  for (const d of cals) if (d !== keep && d.open) d.open = false
}
for (const d of cals) d.addEventListener('toggle', () => d.open && closeCals(d))
// A tap closes every other list at once (a tap outside closes them all).
document.addEventListener('click', (e) => {
  closeCals(e.target instanceof Element ? e.target.closest('details.cal') : null)
})
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeCals()
})

// ---------------------------------------------------------------- the reply card comes out of the mailbox
const posts = $$('[data-celeste="post"]')
const openPost = (post, byGuest) => {
  if (post.classList.contains('is-open')) return
  const card = $('.lace', post)
  const hit = $('.mailbox-hit', post)
  post.classList.add('is-open')
  if (hit) {
    hit.setAttribute('aria-expanded', 'true')
    hit.hidden = true
  }
  if (!byGuest) return
  if (!reduce) {
    play(
      $('.mailbox-wrap', post),
      [
        { transform: 'rotate(0)' },
        { transform: 'rotate(-6deg)', offset: 0.2 },
        { transform: 'rotate(5deg)', offset: 0.45 },
        { transform: 'rotate(-3deg)', offset: 0.7 },
        { transform: 'rotate(0)' },
      ],
      { duration: 560, easing: 'ease-in-out' },
    )
    play(
      card,
      [
        { opacity: 0, transform: 'translateY(-56px) scale(0.4)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 900, delay: 200, easing: EASE, fill: 'backwards' },
    )
  }
  // Focus the card itself, not a field, so the phone keyboard does not pop up.
  card?.focus({ preventScroll: true })
  // Scroll this page only (scrollIntoView would also scroll the website around the phone in "Try it live").
  scrollTo({ top: post.getBoundingClientRect().top + scrollY, behavior: reduce ? 'auto' : 'smooth' })
}
// A reminder link that ends in #rsvp opens the card (after the envelope, when there is one).
function openFromLink() {
  if (location.hash === '#rsvp') for (const post of posts) openPost(post, true)
}
for (const post of posts) {
  // Open at once with reduced motion, and in the couple's preview in the app (they edit the questions).
  if (reduce || root.dataset.preview === 'true') openPost(post, false)
  for (const b of $$('.mailbox-hit, .post-open', post))
    b.addEventListener('click', () => openPost(post, true))
}
if (!intro || reduce) openFromLink()
addEventListener('hashchange', openFromLink)

// ---------------------------------------------------------------- birds
// Three poses from one sprite. Each bird flaps while it climbs, glides on level wings while it
// descends, banks into its path and blends between poses, so the flight reads as smooth.
for (const flock of $$('[data-celeste="birds"]')) {
  const birds = []
  const W = () => flock.clientWidth
  const H = () => flock.clientHeight
  const rnd = (a, b) => a + Math.random() * (b - a)
  const spawn = (b, first) => {
    b.size = rnd(46, 78) * [1.1, 0.85, 0.7][b.i]
    b.speed = rnd(46, 66) * (b.size / 60)
    b.amp = rnd(14, 26)
    b.freq = rnd(0.16, 0.24)
    b.ph = rnd(0, 6.28)
    b.y0 = rnd(0.22, 0.7) * H()
    b.rise = rnd(-10, 4)
    b.t = first ? -b.i * rnd(1.6, 2.6) : -rnd(1.5, 5)
    b.flap = rnd(0, 1)
    b.el.style.width = `${b.size}px`
    b.el.style.height = `${(b.size * 304) / 320}px`
  }
  for (let i = 0; i < 3; i++) {
    const el = document.createElement('div')
    el.className = 'bird'
    el.innerHTML = '<i></i><i></i><i></i>'
    flock.append(el)
    const b = { el, i, wings: Array.from(el.children) }
    spawn(b, true)
    birds.push(b)
  }
  if (reduce) {
    birds.forEach((b, i) => {
      b.wings[1].style.opacity = 1
      b.el.style.transform = `translate3d(${W() * (0.18 + i * 0.3)}px,${H() * (0.25 + (i % 2) * 0.3)}px,0)`
    })
    continue
  }
  const SEQ = [0, 1, 2, 1]
  const smooth = (x) => x * x * (3 - 2 * x)
  let last = 0
  let raf = 0
  let on = false
  const step = (now) => {
    const dt = Math.min(0.05, (now - (last || now)) / 1000)
    last = now
    for (const b of birds) {
      b.t += dt
      if (b.t < 0) {
        b.el.style.opacity = 0
        continue
      }
      const x = -b.size + b.speed * b.t
      if (x > W() + b.size) {
        spawn(b, false)
        continue
      }
      const w = 6.283 * b.freq
      const y = b.y0 + b.amp * Math.sin(w * b.t + b.ph) + b.rise * b.t
      const vy = b.amp * w * Math.cos(w * b.t + b.ph) + b.rise
      const rate = vy < 4 ? 3.1 : vy > 14 ? 0 : 1.2
      if (rate) b.flap = (b.flap + dt * rate) % 1
      else {
        const target = b.flap < 0.25 ? 0.25 : b.flap < 0.75 ? 0.75 : 1.25
        b.flap += (target - b.flap) * Math.min(1, dt * 6)
      }
      const p = (((b.flap % 1) + 1) % 1) * 4
      const k = Math.floor(p) % 4
      const blend = smooth(Math.max(0, (p - Math.floor(p) - 0.78) / 0.22))
      b.wings.forEach((wing, j) => {
        wing.style.opacity = (SEQ[k] === j ? 1 - blend : 0) + (SEQ[(k + 1) % 4] === j ? blend : 0)
      })
      const bank = Math.max(-14, Math.min(14, Math.atan2(vy, b.speed) * 57.3 * 0.7))
      const bob = rate ? Math.sin(b.flap * 6.283) * 1.6 : 0
      b.el.style.opacity = Math.min(1, b.t * 2)
      b.el.style.transform = `translate3d(${x.toFixed(1)}px,${(y + bob).toFixed(1)}px,0) rotate(${bank.toFixed(2)}deg)`
    }
    raf = on ? requestAnimationFrame(step) : 0
  }
  new IntersectionObserver(
    ([e]) => {
      on = e.isIntersecting
      if (on && !raf) {
        last = 0
        raf = requestAnimationFrame(step)
      }
    },
    { rootMargin: '120px 0px' },
  ).observe(flock)
}
