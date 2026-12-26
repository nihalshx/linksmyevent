// Céleste: the signature moments that the motion presets don't cover.
// Loops (the lantern sways, music box float, sparkles, petals, word rise) are data-anim presets.
// Everything here does nothing when the guest prefers reduced motion.
import { animate, prefersReducedMotion } from '@linksmyevent/motion'

const reduce = prefersReducedMotion()
const root = document.documentElement
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s))
const play = (el, frames, opts) => (el && el.animate ? el.animate(frames, opts) : null)
const EASE = 'cubic-bezier(.6,0,.2,1)'

root.classList.add('cel-js')

// ---------------------------------------------------------------- the names keep inside the oval
// Long names and dates shrink until they fit it; a word still too long breaks instead.
const oval = $('.cover-in')
const fitCover = () => {
  const names = $('.cover-names', oval)
  if (!oval || !oval.clientHeight || !names) return
  names.style.overflowWrap = 'normal'
  const fits = () => {
    const last = oval.lastElementChild
    const tall = last.offsetTop + last.offsetHeight - oval.firstElementChild.offsetTop
    return tall <= oval.clientHeight + 1 && names.scrollWidth <= names.clientWidth + 1
  }
  let z = 1
  oval.style.setProperty('--z', z)
  while (z > 0.6 && !fits()) oval.style.setProperty('--z', (z -= 0.04).toFixed(2))
  names.style.overflowWrap = ''
}
fitCover()
document.fonts?.ready.then(fitCover)
addEventListener('resize', fitCover)

// ---------------------------------------------------------------- the opening
// One tap plays the owner's film: the flap lifts, the curtains part, and its last picture is the cover, where the
// names then arrive. No film, or a stalled one: the envelope fades straight to the page.
const intro = $('#cel-intro')
if (intro && reduce) {
  intro.classList.add('is-gone')
} else if (intro) {
  root.classList.add('cel-locked')
  // A guest who reloads starts at the top again: the opening always ends on the cover.
  history.scrollRestoration = 'manual'
  scrollTo(0, 0)
  const film = $('video', intro)
  // The seconds of the film to play; the first still second is skipped so a tap answers at once.
  const [IN, OUT] = film.dataset.cut.split(' ').map(Number)
  if (film.readyState) film.currentTime = IN
  else film.addEventListener('loadedmetadata', () => (film.currentTime = IN), { once: true })
  let opened = false
  let over = false
  const end = (ms) => {
    if (over) return
    over = true
    intro.style.pointerEvents = 'none'
    intro.classList.add('is-opening')
    root.classList.remove('cel-locked')
    scrollTo(0, 0)
    fitCover()
    animate('.cover-kicker', 'fade-on-scroll', { delay: 0.15 })
    animate('.cover-names', 'rise-by-word', { delay: 0.3 })
    animate('.cover-date, .cover-place', 'fade-on-scroll', { delay: 0.9 })
    animate('.cover-hosts, .cover-tagline', 'fade-on-scroll', { delay: 1.2 })
    const gone = () => {
      film.removeAttribute('src')
      film.load()
      intro.classList.add('is-gone')
      openFromLink()
    }
    const fade = play(intro, [{ opacity: 1 }, { opacity: 0 }], {
      duration: ms,
      easing: 'ease-in-out',
      fill: 'forwards',
    })
    if (fade) fade.onfinish = gone
    else gone()
  }
  const open = () => {
    if (opened) return
    opened = true
    intro.classList.add('is-playing')
    film.addEventListener('error', () => end(700))
    film.play()?.catch(() => end(700))
    let last = -1
    let moved = performance.now()
    const watch = (now) => {
      if (over) return
      const t = film.currentTime
      if (t !== last) {
        last = t
        moved = now
      }
      if (t > IN + 0.02) $('.cel-still', intro).style.opacity = '0'
      // The page is painted behind the film, so the last picture never waits for it.
      if (t > IN + 1) intro.classList.add('is-opening')
      if (film.ended || t >= OUT) return end(700)
      // Stalled for 4 s: don't keep the guest waiting.
      if (now - moved > 4000) return end(700)
      requestAnimationFrame(watch)
    }
    requestAnimationFrame(watch)
  }
  $('button', intro).addEventListener('click', open)
  addEventListener('keydown', (e) => {
    if (!opened && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault()
      open()
    }
  })
  play($('.cel-hint-tap', intro), [{ opacity: 1 }, { opacity: 0.6 }, { opacity: 1 }], {
    duration: 2600,
    iterations: Infinity,
    easing: 'ease-in-out',
  })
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
