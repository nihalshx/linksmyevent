// White Curtains: the owner's kit (30 Dec 2026). This is the kit's app.js with the kit's numbers. The first half fits
// the couple's words into the kit's page (name sizes, the countdown, the reply's card). The second half is the kit's
// movement: the jasmine flowers that fall across the cover, the opening film, the names that write themselves in,
// the curtains that open and close, and everything that arrives as the guest scrolls. The motion presets cover none
// of these, so none is used. With less motion there is no opening and nothing moves.
import { prefersReducedMotion } from '@linksmyevent/motion'
import { gsap, ScrollTrigger } from '@linksmyevent/motion/scroll'

const root = document.documentElement
const one = (s, r = document) => r.querySelector(s)
const all = (s, r = document) => Array.from(r.querySelectorAll(s))
const still = prefersReducedMotion()
const topOf = (el) => el.getBoundingClientRect().top + scrollY
const stage = one('.wj-stage')
const cover = one('.wj-cover-in')
const names = all('.wj-cover-in .wj-names span:not(.wj-amp)').map((s) => s.textContent ?? '')

// ---------------------------------------------------------------- the couple's words
/* names shrink until they fit their space, whatever their length or script */
const fit = () => {
  const hs = parseFloat(getComputedStyle(root).getPropertyValue('--hs')) || 1
  for (const [sel, max, room] of [
    [
      '.wj-cover-in .wj-names',
      104,
      () =>
        cover.clientHeight -
        [...cover.children].reduce((a, e) => a + (e.matches('.wj-names') ? 10 : e.offsetHeight + 8), 0),
    ],
    ['.wj-opening .wj-names', 110, () => stage.clientHeight * 0.42],
    ['.wj-invite .wj-names', 88, () => 320],
    ['.wj-closing .wj-names', 92, () => one('.wj-bye').clientHeight * 0.8],
  ]) {
    const e = one(sel)
    if (!e?.offsetParent) continue
    e.classList.remove('wj-line')
    e.classList.add('wj-two')
    const probe = document.createElement('span')
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap'
    e.append(probe)
    const list = names.join(' ').split(/\s+/)
    let s = max * hs
    const box = () => e.clientWidth - s * 0.34
    const put = (v) => {
      s = v
      e.style.fontSize = v + 'px'
    }
    put(s)
    while (
      s > 18 &&
      (e.offsetHeight > room() || list.some((t) => ((probe.textContent = t), probe.offsetWidth > box())))
    )
      put(s - 2)
    probe.remove()
  }
  // (ours) The kit was drawn with short function names. A long word steps down until it stays whole.
  all('.wj-fn h3').forEach((h) => {
    h.style.fontSize = ''
    let s = parseFloat(getComputedStyle(h).fontSize)
    const least = s * 0.6
    const words = (h.textContent ?? '').split(/\s+/)
    const probe = document.createElement('span')
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap'
    h.append(probe)
    while (
      s > least &&
      words.some((t) => ((probe.textContent = t), probe.offsetWidth > h.clientWidth - s * 0.3))
    ) {
      s -= 1
      h.style.fontSize = s + 'px'
    }
    probe.remove()
  })
}

/* countdown */
{
  const sec = one('.wj-countdown')
  const when = sec ? Date.parse(sec.dataset.wjClock ?? '') : NaN
  if (sec && Number.isFinite(when)) {
    const clock = all('.wj-n', sec)
    all('.wj-hms', sec).forEach((d) => (d.hidden = false))
    let tick = 0
    const count = () => {
      const s = Math.floor((when - Date.now()) / 1000)
      if (s <= 0) {
        clearInterval(tick)
        sec.remove()
        ScrollTrigger.refresh()
        return
      }
      ;[s / 86400, (s / 3600) % 24, (s / 60) % 60, s % 60].forEach((v, i) => {
        const t = String(Math.floor(v)).padStart(i ? 2 : 1, '0')
        if (clock[i].textContent !== t) clock[i].textContent = t
      })
    }
    count()
    tick = setInterval(count, 1000)
  }
}

/* reply. Linksmyevent saves it and marks the form; then the kit's card takes the form's place. */
{
  const form = one('form[data-rsvp]')
  const done = one('.wj-done')
  if (form && done && typeof MutationObserver !== 'undefined') {
    form.addEventListener('change', () => ScrollTrigger.refresh())
    const saved = () => {
      const yes = all('input[type=radio]:checked', form).some(
        (r) => r.value === 'coming' || r.value === 'yes',
      )
      form.hidden = true
      one('.wj-doneText', done).textContent = yes ? 'We can\u2019t wait to see you.' : 'We will miss you.'
      done.hidden = false
      done.focus({ preventScroll: true })
      // The kit brings the card to the middle of the screen. Only this page scrolls.
      scrollTo({ top: topOf(done) - (innerHeight - done.offsetHeight) / 2, behavior: 'instant' })
      ScrollTrigger.refresh()
    }
    // The page's own script marks the form once the reply is saved; a changed reply is saved the same way.
    let was = form.dataset.sent
    new MutationObserver(() => {
      if (form.dataset.sent === 'true' && (was !== 'true' || !form.hidden)) saved()
      was = form.dataset.sent
    }).observe(form, { attributes: true, attributeFilter: ['data-sent'] })
    form.addEventListener('submit', () => delete form.dataset.sent, true)
    one('.wj-again', done).addEventListener('click', () => {
      done.hidden = true
      form.hidden = false
      form.elements.name?.focus()
      ScrollTrigger.refresh()
    })
  }
}

/* photos: the arrow keys move the reel; a tap opens Linksmyevent's viewer */
one('.wj-reel')?.addEventListener('keydown', (e) => {
  const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
  if (k) {
    e.preventDefault()
    e.currentTarget.scrollBy({
      left: k * e.currentTarget.clientWidth * 0.74,
      behavior: still ? 'auto' : 'smooth',
    })
  }
})

// A link that ends in #rsvp (a reminder) goes to the reply, after the opening when there is one. Only this page
// scrolls: scrollIntoView would also move the website around the phone in "Try it live".
function goFromLink() {
  const id = location.hash.slice(1)
  const el = id && document.getElementById(id)
  if (el) scrollTo({ top: topOf(el), behavior: 'auto' })
}
addEventListener('hashchange', goFromLink)

// ---------------------------------------------------------------- the kit's movement
/* A few jasmine flowers fall slowly across the cover. This is the kit's "fall" (the same stops, linear between them,
   each flower with its own time --d and its own start --y), run here because designs carry no @keyframes. */
const FALL = [
  { offset: 0, transform: 'none' },
  { offset: 0.25, transform: 'translate(18px,28cqh) rotate(80deg)' },
  { offset: 0.5, transform: 'translate(-14px,56cqh) rotate(170deg)' },
  { offset: 0.75, transform: 'translate(20px,84cqh) rotate(250deg)' },
  { offset: 1, transform: 'translate(0,112cqh) rotate(350deg)' },
]
const SHOW = [
  { offset: 0, opacity: 0 },
  { offset: 0.06, opacity: 1 },
  { offset: 0.92, opacity: 1 },
  { offset: 1, opacity: 0 },
]
if (!still)
  all('.wj-drift img').forEach((e) => {
    if (typeof e.animate !== 'function') return
    const seconds = (name) => parseFloat(e.style.getPropertyValue(name)) || 0
    const timing = { duration: seconds('--d') * 1000, delay: seconds('--y') * 1000, iterations: Infinity }
    e.animate(FALL, timing)
    e.animate(SHOW, timing)
  })
/* the soft light behind the cover's words comes up as they are written (the kit's "glow": 1.4 s) */
const glow = () => {
  try {
    cover.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 1400,
      easing: 'ease',
      fill: 'both',
      pseudoElement: '::before',
    })
  } catch {
    /* a browser that cannot move the light simply shows it */
  }
}

/* start */
const opening = one('.wj-opening')
const shut = one('.wj-plate .wj-shut')
let film = one('.wj-film')
// The film opening. It is left out with less motion, in the couple's preview, and on a page reloaded part-way down.
const willOpen = Boolean(stage && cover && opening && shut && film && !still && scrollY <= 200)
if (!willOpen) {
  film?.remove()
  film = null
  opening?.remove()
  shut?.remove()
  stage?.classList.add('wj-opened')
} else {
  cover.style.visibility = 'hidden'
  root.classList.add('wj-locked')
  if (history.scrollRestoration) history.scrollRestoration = 'manual'
  scrollTo(0, 0)
}
if (stage && cover) fit()
document.fonts?.ready.then(fit)
document.fonts?.addEventListener?.('loadingdone', fit)
addEventListener('load', fit)
let lw = innerWidth
addEventListener('resize', () => {
  if (innerWidth !== lw) {
    lw = innerWidth
    fit()
  }
})

if (still || !stage || !cover) {
  if (location.hash) goFromLink()
} else {
  gsap.registerPlugin(ScrollTrigger)
  const write = gsap
    .timeline({ paused: true, onComplete: scrollMotion })
    .add(() => {
      cover.style.visibility = ''
      stage.classList.add('wj-opened')
      glow()
      root.classList.remove('wj-locked')
    }, 0)
    .from(
      '.wj-cover-in .wj-names',
      { clipPath: 'inset(-20% 100% -20% -8%)', duration: 1.6, ease: 'power1.inOut' },
      0,
    )
    .from(
      '.wj-cover-in .wj-hosts,.wj-cover-in .wj-tagline,.wj-cover-in .wj-date',
      { autoAlpha: 0, y: 10, filter: 'blur(6px)', stagger: 0.18, duration: 0.8 },
      0.5,
    )
    .from('.wj-drift', { opacity: 0, duration: 1.5 }, 0.6)
  if (!willOpen) {
    write.progress(1)
    if (location.hash) goFromLink()
  } else {
    const open = one('.wj-open', opening)
    opening.classList.add('wj-on')
    gsap
      .timeline({ delay: 0.3 })
      .from(
        '.wj-opening .wj-names',
        { clipPath: 'inset(-20% 100% -20% -8%)', duration: 1.6, ease: 'power1.inOut' },
        0,
      )
      .from(open, { opacity: 0, y: 12, duration: 0.9, ease: 'power2.out' }, 0.9)
    open.addEventListener(
      'click',
      () => {
        gsap.to(opening, { autoAlpha: 0, duration: 0.5, onComplete: () => opening.remove() })
        playFilm()
      },
      { once: true },
    )

    /* the film: the flowers are gone at 5.2s and the names write in; its last frame is the cover underneath, so it
       simply fades away */
    function playFilm() {
      let named = false
      let over = false
      const name = () => {
        if (!named) {
          named = true
          write.play()
        }
      }
      const end = () => {
        if (over) return
        over = true
        shut.remove()
        name()
        gsap.to(film, {
          autoAlpha: 0,
          duration: 0.6,
          onComplete: () => {
            film.remove()
            if (location.hash) goFromLink()
          },
        })
      }
      const fail = () => {
        if (over) return
        over = true
        film.remove()
        coded()
      }
      film.muted = true
      film.addEventListener('timeupdate', () => {
        if (film.currentTime > 5.2) name()
        if (film.currentTime > 6) end()
      })
      film.addEventListener('ended', end, { once: true })
      film.addEventListener('error', fail, { once: true })
      const guard = setTimeout(() => film.currentTime < 0.1 && fail(), 5000)
      film.addEventListener('playing', () => clearTimeout(guard), { once: true })
      film.play().catch(fail)
      setTimeout(end, 13000) /* never leave a guest waiting on a stalled film */
      // a second tap plays it 2.5 times faster
      setTimeout(() => stage.addEventListener('click', () => (film.playbackRate = 2.5)), 300)
    }
    /* without the film: the two halves of the curtain draw apart */
    function coded() {
      const t = gsap.timeline({ onComplete: () => shut.remove() })
      draw(t, shut, 0, 3)
      t.to(shut, { autoAlpha: 0, duration: 0.7 }, 2.6).add(() => {
        write.play()
        if (location.hash) goFromLink()
      }, 2.4)
      setTimeout(() => stage.addEventListener('click', () => t.timeScale(3)), 300)
    }
  }
}
/* curtains gather to the sides; played backwards they close */
function draw(t, s, at, d) {
  const [l, r] = s.children
  t.fromTo(l, { scaleX: 1, skewX: 0 }, { scaleX: 0.27, xPercent: -9, duration: d, ease: 'power2.inOut' }, at)
    .fromTo(r, { scaleX: 1 }, { scaleX: 0.27, xPercent: 9, duration: d, ease: 'power2.inOut' }, at)
    .to(l, { skewX: 5, duration: d / 2, ease: 'sine.inOut', yoyo: true, repeat: 1 }, at)
    .to(r, { skewX: -5, duration: d / 2, ease: 'sine.inOut', yoyo: true, repeat: 1 }, at)
  return t
}

/* scroll motion */
function scrollMotion() {
  gsap.set('.wj-cover-in .wj-names', { clearProps: 'clipPath' })
  const at = (el, trigger = el, start = 'top 86%') => ({
    scrollTrigger: { trigger, start: `clamp(${start})`, once: true },
  })
  all('.wj-sec h2,.wj-sec h3,.wj-sec .wj-names').forEach((e) => {
    if (!e.closest('.wj-bye'))
      gsap.from(e, {
        clipPath: 'inset(-20% 100% -20% -8%)',
        duration: 1.2,
        ease: 'power1.inOut',
        clearProps: 'clipPath',
        ...at(e),
      })
  })
  all(
    '.wj-lede,.wj-text,.wj-hms,.wj-big,.wj-list dt,.wj-list dd,.wj-stack,.wj-form>*,.wj-card>p,.wj-acts,.wj-fn p,.wj-wishbox .lme-wishes-intro',
  ).forEach((e) =>
    gsap.from(e, {
      opacity: 0,
      y: 14,
      filter: 'blur(5px)',
      duration: 0.8,
      clearProps: 'filter,transform,opacity',
      ...at(e, e, 'top 90%'),
    }),
  )
  /* the photo's curtains open when the window comes into view */
  const v = one('.wj-win .wj-shut')
  if (v) {
    v.classList.remove('wj-drawn')
    draw(gsap.timeline(at(v, '.wj-win', 'top 52%')), v, 0.1, 2.8)
    gsap.fromTo(
      '.wj-win>img',
      { scale: 1.14 },
      {
        scale: 1,
        ease: 'none',
        scrollTrigger: { trigger: '.wj-win', start: 'top 60%', end: 'bottom 20%', scrub: true },
      },
    )
  }
  all('.wj-leaves').forEach((e) =>
    gsap.fromTo(
      e,
      { y: -46, rotation: -2 },
      {
        y: 0,
        rotation: 0,
        transformOrigin: '50% 0',
        duration: 2.4,
        ease: 'elastic.out(1,.45)',
        ...at(e, e.parentNode, 'top 84%'),
      },
    ),
  )
  if (one('.wj-roses'))
    gsap.from('.wj-roses', {
      y: 50,
      rotation: -14,
      scale: 0.8,
      opacity: 0,
      duration: 1.5,
      ease: 'power3.out',
      ...at('.wj-roses'),
    })
  if (one('.wj-carved'))
    gsap.from('.wj-carved', {
      y: 70,
      scale: 0.9,
      opacity: 0,
      duration: 1.4,
      ease: 'power3.out',
      ...at('.wj-carved'),
    })
  /* medallions roll in from their own side */
  all('.wj-medal').forEach((e, i) =>
    gsap.from(e, {
      x: i % 2 ? 190 : -190,
      rotation: i % 2 ? 200 : -200,
      opacity: 0,
      duration: 1.5,
      ease: 'power3.out',
      ...at(e, e, 'top 90%'),
    }),
  )
  all('.wj-card').forEach((e) =>
    gsap.from(e, {
      y: 90,
      opacity: 0,
      duration: 1.2,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
      ...at(e, e, 'top 92%'),
    }),
  )
  all('.wj-hues i').forEach((e, i) =>
    gsap.from(e, {
      scaleY: 0,
      transformOrigin: '50% 100%',
      duration: 0.9,
      delay: i * 0.1,
      ease: 'back.out(1.5)',
      ...at(e, '.wj-hues'),
    }),
  )
  if (one('.wj-sheet'))
    gsap.from('.wj-sheet', {
      y: 60,
      duration: 1.1,
      ease: 'power3.out',
      ...at('.wj-sheet', '.wj-sheet', 'top 94%'),
    })
  if (one('.wj-reel'))
    gsap.from('.wj-reel button', {
      x: 240,
      duration: 1.4,
      stagger: 0.12,
      ease: 'power3.out',
      ...at('.wj-reel'),
    })
  /* the last curtains close, then the names appear on them */
  const z = one('.wj-last .wj-shut')
  if (z) {
    const c = draw(gsap.timeline({ paused: true }), z, 0, 3)
    c.progress(1)
    gsap.set('.wj-bye', { autoAlpha: 0 })
    ScrollTrigger.create({
      trigger: '.wj-last',
      start: 'clamp(top 45%)',
      once: true,
      onEnter: () => {
        c.reverse()
        gsap.to('.wj-bye', { autoAlpha: 1, duration: 1.2, delay: 2.5 })
      },
    })
  }
  root.classList.add('wj-set')
  ScrollTrigger.refresh()
  addEventListener('load', () => ScrollTrigger.refresh())
}
