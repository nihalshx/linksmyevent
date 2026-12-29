// Kingfisher Courtyard: the owner's kit (29 Dec 2026). The first half fits the couple's words into the kit's page
// (name sizes, the countdown and its jasmine wreath, the torn paper edges, the reply's card). The second half is the
// kit's own movement, with the kit's numbers: the film behind the brass plate, the two kingfishers of the cover (the
// swoop and the dive), the bird that draws the story's dotted trail and the gold thread as the guest scrolls, the
// letter he carries off when a reply is saved, and the homecoming at dusk. The motion presets cover none of these, so
// none is used. With less motion there is no opening and nothing moves.
import { prefersReducedMotion } from '@linksmyevent/motion'
import { gsap, ScrollTrigger } from '@linksmyevent/motion/scroll'

const root = document.documentElement
const one = (s, r = document) => r.querySelector(s)
const all = (s, r = document) => Array.from(r.querySelectorAll(s))
const RM = prefersReducedMotion()
const page = one('.kc-page')
const cover = one('.kc-cover')
const topOf = (el) => el.getBoundingClientRect().top + scrollY
const indic = (s) => /[\u0900-\u0DFF]/.test(s)

// ---------------------------------------------------------------- letters
// Hindi and Malayalam words take the kit's own size and line height.
for (const e of all('.kc-hosts, .kc-tagline, .kc-page h2, .kc-page h3, .kc-dressList dt'))
  if (indic(e.textContent ?? '')) e.classList.add('kc-indic')

// The names: side by side when short, one under the other when long, and shrunk until they fit (the kit's setNames).
const nameSpans = (e) => all('span:not(.kc-amp)', e).map((s) => s.textContent ?? '')
function setNames(e) {
  const names = nameSpans(e)
  const letters = names.join('').length
  const plate = e.classList.contains('kc-openNames')
  const top = e.matches('h1')
  if (names.some(indic)) e.classList.add('kc-indic')
  if (letters < 9 || (plate && letters < 17)) e.classList.add('kc-inline')
  if (plate && letters < 17) e.classList.add('kc-oneline')
  const fit = () => {
    e.style.overflowWrap = 'normal'
    e.style.fontSize = ''
    let s = parseFloat(getComputedStyle(e).fontSize)
    const max = plate ? 92 : top ? 190 : 230
    if (plate) s *= 0.62
    if (names.some(indic)) s *= 0.72
    if (names.length === 1) s *= 1.15
    e.style.fontSize = s + 'px'
    while (s > (plate ? 14 : 27) && (e.scrollWidth > e.clientWidth + 1 || e.offsetHeight > max)) {
      s -= 2
      e.style.fontSize = s + 'px'
    }
    e.style.overflowWrap = ''
  }
  fit()
  document.fonts?.ready.then(fit)
  addEventListener('resize', fit)
}
if (cover) {
  const names = nameSpans(one('.kc-names', cover))
  if (names.some((n) => n.length > 11) || cover.classList.contains('kc-no-photo'))
    cover.classList.add('kc-tight')
}
all('.kc-names').forEach(setNames)

// Each kingfisher is a puppet: a body and two wings that hinge at the shoulder.
const PUPPET = '<em><span><i class="kc-far"></i><i class="kc-body"></i><i class="kc-near"></i></span></em>'
for (const b of all('.kc-bird')) b.innerHTML = PUPPET

// ---------------------------------------------------------------- the countdown and its line-drawn jasmine wreath
let onTick = null
{
  const sec = one('.kc-count')
  const when = sec ? Date.parse(sec.dataset.kcClock ?? '') : NaN
  if (sec && Number.isFinite(when)) {
    one('.kc-hms', sec).hidden = false
    const cell = {
      D: one('.kc-cdD', sec),
      H: one('.kc-cdH', sec),
      M: one('.kc-cdM', sec),
      S: one('.kc-cdS', sec),
    }
    const last = {}
    let ready = false
    const set = (k, v) => {
      if (last[k] === v) return
      last[k] = v
      cell[k].textContent = v
      if (onTick && ready && k !== 'D') onTick(cell[k])
    }
    const p2 = (n) => String(n).padStart(2, '0')
    const tick = () => {
      const s = Math.max(0, Math.floor((when - Date.now()) / 1000))
      set('D', String(Math.floor(s / 86400)))
      set('H', p2(Math.floor(s / 3600) % 24))
      set('M', p2(Math.floor(s / 60) % 60))
      set('S', p2(s % 60))
      ready = true
    }
    tick()
    setInterval(tick, 1000)
    let h = ''
    for (let i = 0; i < 4; i++) {
      const a0 = (i * Math.PI) / 2 - 1.2
      let d = ''
      for (let t = 0; t <= 1.001; t += 0.05) {
        const a = a0 + t * 1.42
        const r = 138 + Math.sin(t * 12) * 5
        d += (t ? 'L' : 'M') + (160 + r * Math.cos(a)).toFixed(1) + ' ' + (160 + r * Math.sin(a)).toFixed(1)
      }
      h += `<path d="${d}"/>`
    }
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * 6.283
      const x = 160 + 138 * Math.cos(a)
      const y = 160 + 138 * Math.sin(a)
      const g = a * 57.3 + (i % 2 ? 40 : 130)
      h +=
        i % 7 === 3
          ? `<g transform="translate(${x} ${y})">` +
            [0, 72, 144, 216, 288]
              .map(
                (q) =>
                  `<path class="fl" d="M0 0C-9 -7 -7 -17 0 -21C7 -17 9 -7 0 0" transform="rotate(${q + i * 9})"/>`,
              )
              .join('') +
            '<circle r="2.6"/></g>'
          : `<path class="lf" d="M0 0C5 -8 16 -9 24 0C16 6 6 6 0 0M0 0L18 -1" transform="translate(${x} ${y}) rotate(${g})"/>`
    }
    one('.kc-wreath', sec).innerHTML =
      `<g fill="none" stroke="#a93a22" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${h}</g>`
  }
}

// ---------------------------------------------------------------- torn paper edges, where paper meets silk or paint
if (!one('.kc-count')) {
  const story = one('.kc-story')
  if (story) story.classList.add('kc-torn-top')
  else one('.kc-functions .kc-torn-down')?.remove()
}
{
  const after = all('.kc-photos, .kc-live, .kc-know, .kc-links')
  if (!after.length) one('.kc-closing .kc-torn-down')?.remove()
  else after[0].classList.add('kc-torn-top')
}

// ---------------------------------------------------------------- reply saved: the kit's card takes the form's place
let sendByBird = null
{
  const form = one('form[data-rsvp]')
  const thanks = one('.kc-thanks')
  if (form && thanks && typeof MutationObserver !== 'undefined') {
    const show = () => {
      form.hidden = true
      thanks.hidden = false
      ScrollTrigger.refresh()
    }
    const saved = () => {
      const name = String(form.elements.name?.value ?? '').trim()
      const coming = all('input[type=radio]:checked', form).some(
        (r) => r.value === 'coming' || r.value === 'yes',
      )
      one('.kc-thanksHead', thanks).textContent = coming ? 'See you there' : 'We’ll miss you'
      one('.kc-thanksText', thanks).textContent = coming
        ? `Thank you, ${name}. Your reply is in.`
        : `Thank you for telling us, ${name}.`
      scrollTo({ top: topOf(one('.kc-reply')), behavior: 'instant' })
      if (sendByBird) sendByBird(form, show)
      else show()
    }
    // The page's own script marks the form once the reply is saved; a changed reply is saved the same way.
    let was = form.dataset.sent
    new MutationObserver(() => {
      if (form.dataset.sent === 'true' && (was !== 'true' || !form.hidden)) saved()
      was = form.dataset.sent
    }).observe(form, { attributes: true, attributeFilter: ['data-sent'] })
    form.addEventListener('submit', () => delete form.dataset.sent, true)
    one('.kc-again', thanks).addEventListener('click', () => {
      thanks.hidden = true
      form.hidden = false
      form.elements.name?.focus()
      ScrollTrigger.refresh()
    })
  }
}

// A link that ends in #rsvp (a reminder) goes to the reply, after the opening when there is one. Only this page
// scrolls: scrollIntoView would also move the website around the phone in "Try it live".
function goFromLink() {
  const id = location.hash.slice(1)
  const el = id && document.getElementById(id)
  if (el) scrollTo({ top: topOf(el), behavior: 'auto' })
}
addEventListener('hashchange', goFromLink)

// ================================================================ movement (the kit's motion.js)
const opening = one('.kc-opening')
if (RM || !cover) {
  opening?.remove()
} else {
  ScrollTrigger.config({ ignoreMobileResize: true })
  root.classList.add('kc-move')
  const lerp = gsap.utils.interpolate
  const rand = gsap.utils.random

  /* ---- building blocks ---- */
  // ink bleeding into paper: soft coral smudge -> sharp text
  const ink = (e, d) => {
    const c = getComputedStyle(e).color
    return gsap.fromTo(
      e,
      { opacity: 0, filter: 'blur(9px)', color: '#d8674c' },
      {
        opacity: 1,
        filter: 'blur(0px)',
        color: c,
        duration: 0.75,
        delay: d || 0,
        ease: 'power2.out',
        clearProps: 'filter,color',
      },
    )
  }
  // handwriting: a soft edge travels left to right
  const write = (e, d) =>
    gsap.fromTo(
      e,
      { '--w': '0%' },
      {
        '--w': '116%',
        duration: Math.min(1.5, 0.65 + (e.textContent ?? '').length * 0.03),
        delay: d || 0,
        ease: 'power1.inOut',
        onComplete: () => e.classList.add('kc-done'),
      },
    )
  // photo developing: pale and soft -> full colour
  const develop = (e, d) =>
    gsap.fromTo(
      e,
      { opacity: 0, filter: 'blur(12px) saturate(.2) brightness(1.5)' },
      {
        opacity: 1,
        filter: 'blur(0px) saturate(1) brightness(1)',
        duration: 0.9,
        delay: d || 0,
        ease: 'power2.out',
        clearProps: 'filter',
      },
    )
  const seen = (e, fn, start) =>
    ScrollTrigger.create({ trigger: e, start: start || 'top 86%', once: true, onEnter: () => fn(e) })
  const onScreen = (sec, tw) =>
    ScrollTrigger.create({
      trigger: sec,
      start: 'top bottom',
      end: 'bottom top',
      onToggle: (s) => tw.forEach((t) => t.paused(!s.isActive)),
    })

  /* ---- the kingfisher ----
     Two wings hinge at the shoulder. flap: 1 = full beats, 0 = wings held in a glide. tuck: 1 = folded for a dive.
     Birds in the air beat in bursts and glide between them, as real kingfishers do. */
  const birds = []
  function Bird(el, o) {
    const q = (c) => el.querySelector(c)
    const b = Object.assign(
      {
        el,
        em: q('em'),
        body: q('span'),
        near: q('.kc-near'),
        far: q('.kc-far'),
        flap: 1,
        tuck: 0,
        rate: 7.2,
        bob: 5,
        on: true,
        gust: false,
        ph: Math.random() * 6,
        t: Math.random() * 9,
      },
      o,
    )
    birds.push(b)
    return b
  }
  gsap.ticker.add((time, delta) => {
    const dt = Math.min(delta, 50) / 1000
    for (const b of birds) {
      if (!b.on) continue
      b.t += dt
      const burst = b.gust ? gsap.utils.clamp(0, 1, 0.5 + 2.2 * Math.sin(b.t * 2.6)) : 1
      const f = b.flap * burst
      b.ph += dt * b.rate * 6.283 * (0.35 + 0.65 * f)
      // quick powerful downstroke, slower recovery
      const s = Math.sin(b.ph + 0.45 * Math.sin(b.ph))
      const wing = (v) => lerp(lerp(0.42, 0.24 + v * 0.86, f), 0.12, b.tuck)
      const s2 = Math.sin(b.ph - 0.32 + 0.45 * Math.sin(b.ph - 0.32))
      const rot = lerp(-s * 9 * f + 16 * (1 - f), 44, b.tuck)
      b.near.style.transform = `rotate(${rot.toFixed(1)}deg) scaleY(${wing(s).toFixed(3)}) skewX(${(-s * 7 * f).toFixed(1)}deg)`
      b.far.style.transform = `rotate(${(rot + 9).toFixed(1)}deg) scale(.93,${(wing(s2) * 0.95).toFixed(3)})`
      b.body.style.transform = `translateY(${((-s * 2.6 * f + Math.sin(b.t * 2.1) * b.bob) * (1 - b.tuck)).toFixed(2)}px) rotate(${(Math.sin(b.t * 1.4) * 3 * (1 - b.tuck)).toFixed(2)}deg)`
    }
  })
  const flyWhile = (sec, list) =>
    ScrollTrigger.create({
      trigger: sec,
      start: 'top bottom',
      end: 'bottom top',
      onToggle: (s) => list.forEach((b) => (b.on = s.isActive)),
      onRefresh: (s) => list.forEach((b) => (b.on = s.isActive)),
    })
  // loose petals: they tumble, sway and fade
  function petals(host, x, y, n, o = {}) {
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i')
      p.className = 'kc-petal'
      p.style.backgroundPositionX = -20 * Math.floor(Math.random() * 6) + 'px'
      host.append(p)
      const d = rand(1.5, 2.8)
      const side = rand(-1, 1)
      gsap.set(p, { x: x - 10, y: y - 10, scale: rand(0.45, 1), rotation: rand(0, 360) })
      gsap.to(p, {
        x: '+=' + side * (o.spread || 40),
        duration: d,
        ease: o.burst ? 'expo.out' : 'sine.inOut',
      })
      gsap.to(p, {
        y: '+=' + rand(0.6, 1.1) * (o.fall || 90),
        duration: d,
        ease: o.burst ? 'back.in(1.4)' : 'sine.in',
      })
      gsap.to(p, { rotation: '+=' + side * 320, rotationX: 200 * side, duration: d })
      gsap.to(p, { opacity: 0, duration: 0.5, delay: d - 0.5, onComplete: () => p.remove() })
    }
  }

  /* ---- cover ---- */
  const b1 = one('.kc-b1')
  const b2 = one('.kc-b2')
  gsap.set(b2.querySelector('em'), { scaleX: -1 })
  const B1 = Bird(b1, { bob: 8 })
  const B2 = Bird(b2, { bob: 7, rate: 7.9 })
  gsap.set([b1, b2], { opacity: 0 })
  const loops = [
    gsap.fromTo(
      '.kc-garland',
      { rotation: -0.5, skewX: -0.7 },
      { rotation: 0.5, skewX: 0.7, duration: 3.6, repeat: -1, yoyo: true, ease: 'sine.inOut' },
    ),
    gsap.fromTo(
      '.kc-lamp-l',
      { rotation: -1.7 },
      { rotation: 1.7, duration: 2.9, repeat: -1, yoyo: true, ease: 'sine.inOut' },
    ),
    gsap.fromTo(
      '.kc-lamp-r',
      { rotation: 1.5 },
      { rotation: -1.5, duration: 3.3, repeat: -1, yoyo: true, ease: 'sine.inOut' },
    ),
    gsap.to('.kc-lamp i', {
      opacity: 'random(.5,1)',
      scale: 'random(.9,1.1)',
      duration: 0.28,
      repeat: -1,
      repeatRefresh: true,
      ease: 'sine.inOut',
      stagger: 0.11,
    }),
    gsap.fromTo(
      '.kc-cover .kc-bank img',
      { skewX: -0.8 },
      { skewX: 0.8, duration: 3.8, repeat: -1, yoyo: true, ease: 'sine.inOut', transformOrigin: '50% 100%' },
    ),
  ]
  // 1. Swoop: both birds come in close to the viewer, cross in a wide S and brake into a hover
  function swoop(B, side, delay) {
    const W = cover.clientWidth
    const el = B.el
    const face = B === B2 ? -1 : 1
    const tl = gsap.timeline({ delay })
    tl.fromTo(
      el,
      { x: -side * W * 1.25, y: -300 },
      {
        motionPath: {
          path: [
            { x: -side * W * 1.25, y: -300 },
            { x: side * W * 0.34, y: -250 },
            { x: side * W * 0.5, y: -60 },
            { x: side * W * 0.12, y: 44 },
            { x: 0, y: 0 },
          ],
          curviness: 1.35,
        },
        duration: 2.4,
        ease: 'sine.inOut',
      },
      0,
    )
      .fromTo(
        B.em,
        { scaleX: 2.5 * side, scaleY: 2.5, rotation: 14 * side, filter: 'blur(5px)' },
        {
          scaleX: 1.25 * side,
          scaleY: 1.25,
          rotation: 24 * side,
          filter: 'blur(0px)',
          duration: 1.45,
          ease: 'power2.out',
        },
        0,
      )
      .to(B.em, { scaleX: 0, duration: 0.13, ease: 'sine.in' }, 1.45)
      .to(B.em, { scaleX: face, scaleY: 1, rotation: -24 * face, duration: 0.3, ease: 'sine.out' }, 1.58)
      .to(B.em, { rotation: 0, duration: 0.8, ease: 'elastic.out(1,.6)' }, 2.2)
      .fromTo(B, { flap: 0.25 }, { flap: 1, duration: 0.5 }, 1.3)
    if (face === side) {
      tl.clear()
        .fromTo(
          el,
          { x: -side * W * 1.25, y: -270 },
          {
            motionPath: {
              path: [
                { x: -side * W * 1.25, y: -270 },
                { x: side * W * 0.2, y: -170 },
                { x: side * W * 0.16, y: 40 },
                { x: 0, y: 0 },
              ],
              curviness: 1.3,
            },
            duration: 2.4,
            ease: 'sine.inOut',
          },
          0,
        )
        .fromTo(
          B.em,
          { scaleX: 2.5 * side, scaleY: 2.5, rotation: 16 * side, filter: 'blur(5px)' },
          {
            scaleX: face,
            scaleY: 1,
            rotation: -20 * face,
            filter: 'blur(0px)',
            duration: 1.9,
            ease: 'power2.out',
          },
          0,
        )
        .to(B.em, { rotation: 0, duration: 0.8, ease: 'elastic.out(1,.6)' }, 2.1)
        .fromTo(B, { flap: 0.2 }, { flap: 1, duration: 0.6 }, 1.2)
    }
    tl.set(el, { opacity: 1 }, 0.02)
    return tl
  }
  // 2. Dive: he rises, folds, drops into the lotus tank, and comes up in a spray of water
  let ready = false
  let busy = false
  let onCover = true
  function dive() {
    if (busy || !ready || !onCover || document.hidden) return
    busy = true
    const W = cover.clientWidth
    const w = b1.offsetWidth
    const hit = {
      x: W * 0.21 - b1.offsetLeft - w * 0.5,
      y: cover.clientHeight * 0.775 - b1.offsetTop - w * 0.62,
    }
    const rip = one('.kc-ripple')
    const rings = all('.kc-ripple ellipse')
    const spray = (n, h) => {
      for (let i = 0; i < n; i++) {
        const d = document.createElement('i')
        const a = rand(-1, 1)
        d.className = 'kc-drop'
        cover.append(d)
        gsap.set(d, { left: W * 0.21, top: cover.clientHeight * 0.79, scale: rand(0.5, 1.2) })
        gsap.to(d, { x: a * 46, duration: 0.8, ease: 'none' })
        gsap
          .timeline({ onComplete: () => d.remove() })
          .to(d, { y: -rand(0.4, 1) * h, duration: 0.34, ease: 'power2.out' })
          .to(d, { y: 6, duration: 0.42, ease: 'power2.in' })
          .to(d, { opacity: 0, duration: 0.06 })
      }
    }
    gsap
      .timeline({ onComplete: () => (busy = false) })
      .to(b1, { y: -74, x: -4, duration: 0.7, ease: 'power2.out' })
      .to(B1.em, { rotation: -16, duration: 0.5 }, 0)
      .to(B1, { tuck: 1, duration: 0.16 }, 0.66)
      .to(B1.em, { rotation: 62, duration: 0.2 }, 0.66)
      .to(b1, { x: hit.x, y: hit.y, duration: 0.36, ease: 'power2.in' }, 0.78)
      .set(b1, { opacity: 0 }, 1.14)
      .add(() => {
        gsap.fromTo(rip, { opacity: 1 }, { opacity: 0, duration: 1.7, ease: 'power1.in' })
        gsap.fromTo(
          rings,
          { attr: { rx: 4, ry: 1.2 } },
          { attr: { rx: 76, ry: 23 }, duration: 1.7, stagger: 0.2, ease: 'power2.out' },
        )
        spray(12, 62)
      }, 1.12)
      .add(() => spray(9, 84), 1.72)
      .set(b1, { opacity: 1 }, 1.74)
      .set(B1, { tuck: 0.5 }, 1.74)
      .set(B1.em, { rotation: -58 }, 1.74)
      .to(B1, { tuck: 0, duration: 0.22 }, 1.8)
      .to(
        b1,
        {
          motionPath: {
            path: [
              { x: hit.x, y: hit.y },
              { x: hit.x + 34, y: hit.y * 0.3 },
              { x: 12, y: -46 },
              { x: 0, y: 0 },
            ],
            curviness: 1.2,
          },
          duration: 1.35,
          ease: 'power2.out',
        },
        1.74,
      )
      .to(B1.em, { rotation: 0, duration: 1.1, ease: 'back.out(2)' }, 1.95)
      .to(B1.em, { x: 2, duration: 0.05, repeat: 7, yoyo: true }, 2.9)
      .set(B1.em, { x: 0 })
  }
  function playCover(fromFilm) {
    if (!fromFilm) {
      gsap.from('.kc-cover-bg', { scale: 1.14, duration: 3.2, ease: 'power2.out' })
      gsap.from('.kc-garland', { yPercent: -110, duration: 1.3, ease: 'power3.out' })
      gsap.from('.kc-lamp', { yPercent: -100, duration: 1.7, stagger: 0.18, ease: 'power3.out' })
      gsap.fromTo(
        '.kc-cover .kc-bank',
        { yPercent: 46, opacity: 0, filter: 'blur(10px)' },
        {
          yPercent: 0,
          opacity: 1,
          filter: 'blur(0px)',
          duration: 1.6,
          delay: 0.25,
          ease: 'power3.out',
          clearProps: 'filter',
        },
      )
    }
    let t = fromFilm ? 0.35 : 1.0
    swoop(B1, 1, t - 0.1)
    swoop(B2, 1, t + 0.25)
    const portrait = one('.kc-portrait', cover)
    if (portrait) develop(portrait, t)
    for (const s of ['.kc-hosts', '.kc-names', '.kc-invite', '.kc-date', '.kc-tagline']) {
      const e = one(s, cover)
      if (!e) continue
      t += 0.22
      if (s === '.kc-names') {
        write(e, t)
        t += 0.45
      } else ink(e, t)
    }
    gsap.delayedCall(t + 2.2, () => {
      ready = true
      dive()
      setInterval(dive, 11000)
      gsap.to(b2, {
        yPercent: -150,
        ease: 'none',
        scrollTrigger: { trigger: cover, start: 'top top', end: 'bottom top', scrub: 0.8 },
      })
    })
  }
  onScreen(cover, loops)
  flyWhile(cover, [B1, B2])
  ScrollTrigger.create({
    trigger: cover,
    start: 'top top',
    end: '35% top',
    onToggle: (s) => (onCover = s.isActive),
    onRefresh: () => (onCover = scrollY < innerHeight * 0.35),
  })
  gsap.to('.kc-cover-bg', {
    yPercent: 5,
    ease: 'none',
    scrollTrigger: { trigger: cover, start: 'top top', end: 'bottom top', scrub: true },
  })

  /* ---- opening: one tap plays the film, which melts into the cover ---- */
  if (!opening || scrollY > 200) {
    opening?.remove()
    playCover()
    if (location.hash) goFromLink()
  } else {
    root.classList.add('kc-locked')
    if (history.scrollRestoration) history.scrollRestoration = 'manual'
    scrollTo(0, 0)
    const film = one('.kc-film', opening)
    const button = one('.kc-openBtn', opening)
    const skip = one('.kc-skip', opening)
    let gone = false
    const tap = gsap.fromTo(
      '.kc-tap',
      { scale: 1 },
      { scale: 1.045, duration: 0.9, repeat: -1, yoyo: true, ease: 'sine.inOut' },
    )
    const end = () => {
      if (gone) return
      gone = true
      skip.hidden = true
      root.classList.remove('kc-locked')
      playCover(true)
      gsap.to(opening, {
        opacity: 0,
        duration: 0.9,
        ease: 'power1.inOut',
        onComplete: () => {
          film.pause()
          opening.remove()
          ScrollTrigger.refresh()
          if (location.hash) goFromLink()
        },
      })
    }
    film.muted = true
    film.addEventListener('timeupdate', () => {
      if (film.currentTime > 4.55) end()
    })
    film.addEventListener('ended', end)
    film.addEventListener('error', () => {
      if (button.disabled) end()
    })
    button.addEventListener('click', () => {
      button.disabled = true
      tap.kill()
      skip.hidden = false
      gsap.to('.kc-tap', { opacity: 0, y: 14, duration: 0.3 })
      gsap
        .timeline()
        .to('.kc-plate', { rotation: -5, duration: 0.16, transformOrigin: '50% 0' })
        .to('.kc-plate', { y: innerHeight * 0.9, rotation: 13, duration: 0.62, ease: 'power2.in' })
      const p = film.play()
      if (p) p.catch(end)
      setTimeout(() => {
        if (film.currentTime < 0.1) end()
      }, 4000)
      setTimeout(end, 9000)
    })
    skip.addEventListener('click', end)
  }

  /* ---- every heading, line and photo ---- */
  all('[data-write]', page).forEach((e) => seen(e, write))
  all('[data-ink]', page).forEach((e) => {
    if (!e.closest('.kc-cover')) seen(e, ink, 'top 90%')
  })
  all('[data-develop]', page).forEach((e) => seen(e, develop))
  ScrollTrigger.batch('.kc-album figure', {
    start: 'top 92%',
    once: true,
    onEnter: (b) => b.forEach((e, i) => develop(e, i * 0.14)),
  })

  /* ---- countdown: wreath draws, numbers roll ---- */
  if (one('.kc-count')) {
    const strokes = all('.kc-wreath path, .kc-wreath circle')
    for (const p of strokes) {
      const l = p.getTotalLength() + 1
      gsap.set(p, { strokeDasharray: l, strokeDashoffset: l })
    }
    seen(
      one('.kc-ring'),
      () => {
        gsap.to(strokes, { strokeDashoffset: 0, duration: 0.8, stagger: 0.032, ease: 'power1.inOut' })
        const o = { v: 0 }
        const d = one('.kc-cdD')
        const to = +d.textContent
        gsap.from('.kc-days', {
          opacity: 0,
          filter: 'blur(9px)',
          duration: 0.8,
          delay: 0.3,
          clearProps: 'filter',
        })
        gsap.to(o, {
          v: to,
          duration: 1.7,
          delay: 0.3,
          ease: 'power3.out',
          onUpdate: () => (d.textContent = Math.round(o.v)),
        })
        gsap.from('.kc-hms div', { opacity: 0, y: 14, duration: 0.6, delay: 0.8, stagger: 0.12 })
      },
      'top 80%',
    )
    onTick = (e) =>
      gsap.fromTo(
        e,
        { yPercent: -28, opacity: 0.15 },
        { yPercent: 0, opacity: 1, duration: 0.32, ease: 'power2.out' },
      )
  }

  /* ---- 3. Trail: he draws the dotted path as you scroll, banks through the bends and drops petals.
     Then he takes the gold thread and leads it from one function to the next. ---- */
  const story = one('.kc-story')
  if (story) {
    const guide = one('.kc-guide')
    const G = Bird(guide, { gust: true, bob: 4 })
    const dots = one('.kc-trailDots')
    const rev = one('.kc-trailReveal')
    const pos = { p: 0 }
    let shed = 0
    let len = 0
    let dir = 1
    const box = (e) => {
      const x = e.offsetLeft
      const y = e.offsetTop
      return { l: x, t: y, r: x + e.offsetWidth, b: y + e.offsetHeight, c: x + e.offsetWidth / 2 }
    }
    const draw = () => {
      if (!len) return
      const L = pos.p * len
      const q = rev.getPointAtLength(L)
      const n = rev.getPointAtLength(Math.min(len, L + 14))
      const dx = n.x - q.x
      const dy = n.y - q.y
      rev.style.strokeDashoffset = len - L
      if (Math.abs(dx) > 3) dir = dx > 0 ? 1 : -1
      gsap.set(guide, { x: q.x - 28, y: q.y - 42 })
      gsap.to(G.em, {
        scaleX: dir,
        rotation: Math.max(-30, Math.min(34, dy * 2)) * dir,
        duration: 0.28,
        overwrite: 'auto',
      })
      if (Math.abs(L - shed) > 95) {
        shed = L
        petals(story, q.x, q.y, 2)
      }
    }
    const lay = () => {
      const W = story.clientWidth
      const H = story.clientHeight
      const pts = []
      const hd = box(one('.kc-storyHead'))
      pts.push([W * 0.29, hd.b + 34])
      const fig = one('.kc-storyFig')
      if (fig) {
        const f = box(fig)
        pts.push([W * 0.16, f.t + (f.b - f.t) * 0.3], [W * 0.16, f.b - 10])
      }
      all('.kc-storyText p').forEach((p, i) => {
        const o = box(p)
        const x = i % 2 ? W * 0.12 : W * 0.88
        pts.push([x, o.t + 6], [x, o.b - 6])
      })
      pts.push([W * 0.5, H - 62])
      let d = 'M' + pts[0]
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1]
        const b = pts[i]
        const my = (a[1] + b[1]) / 2
        d += 'C' + a[0] + ' ' + my + ' ' + b[0] + ' ' + my + ' ' + b[0] + ' ' + b[1]
      }
      dots.setAttribute('d', d)
      rev.setAttribute('d', d)
      len = rev.getTotalLength()
      rev.style.strokeDasharray = len + ' ' + (len + 20)
      draw()
    }
    lay()
    document.fonts?.ready.then(lay)
    addEventListener('load', lay)
    ScrollTrigger.addEventListener('refresh', lay)
    gsap.to(pos, {
      p: 1,
      ease: 'none',
      onUpdate: draw,
      scrollTrigger: { trigger: story, start: 'top 45%', end: 'bottom 72%', scrub: 0.7 },
    })
    flyWhile(story, [G])
  }

  /* ---- functions: gold thread draws, props settle ---- */
  const list = one('.kc-fn-list')
  if (list) {
    const th = one('.kc-thread path')
    const thread = () => {
      const W = list.clientWidth
      let d = ''
      let a = null
      all('.kc-fn').forEach((f, i) => {
        const b = [i % 2 ? W * 0.74 : W * 0.24, f.offsetTop + f.offsetHeight / 2]
        if (!a) d = 'M' + W / 2 + ' -8C' + W / 2 + ' 30 ' + b[0] + ' 20 ' + b[0] + ' ' + b[1]
        else {
          const m = (a[1] + b[1]) / 2
          d += 'C' + a[0] + ' ' + (m + 26) + ' ' + b[0] + ' ' + (m - 26) + ' ' + b[0] + ' ' + b[1]
        }
        a = b
      })
      d +=
        'C' +
        a[0] +
        ' ' +
        (a[1] + 130) +
        ' ' +
        W / 2 +
        ' ' +
        (list.clientHeight - 20) +
        ' ' +
        W / 2 +
        ' ' +
        (list.clientHeight + 34)
      th.setAttribute('d', d)
      const l = th.getTotalLength()
      th.style.strokeDasharray = l
      return l
    }
    let tl = thread()
    const draw2 = { p: 0 }
    const sp = one('.kc-spinner')
    const SP = Bird(sp, { gust: true, bob: 3 })
    let sdir = 1
    const up = () => {
      th.style.strokeDashoffset = tl * (1 - draw2.p)
      const L = tl * draw2.p
      const q = th.getPointAtLength(L)
      const n = th.getPointAtLength(Math.min(tl, L + 12))
      const dx = n.x - q.x
      if (Math.abs(dx) > 2.5) sdir = dx > 0 ? 1 : -1
      gsap.set(sp, { x: q.x - 25, y: q.y - 36, opacity: draw2.p < 0.012 || draw2.p > 0.985 ? 0 : 1 })
      gsap.to(SP.em, {
        scaleX: sdir,
        rotation: Math.min(34, (n.y - q.y) * 2.2) * sdir,
        duration: 0.3,
        overwrite: 'auto',
      })
    }
    up()
    flyWhile(list, [SP])
    ScrollTrigger.addEventListener('refresh', () => {
      tl = thread()
      up()
    })
    gsap.to(draw2, {
      p: 1,
      ease: 'none',
      onUpdate: up,
      scrollTrigger: { trigger: list, start: 'top 70%', end: 'bottom 65%', scrub: 0.6 },
    })
    all('.kc-prop').forEach((p, i) =>
      seen(
        p,
        () => {
          develop(p)
          gsap.from(p.firstChild, {
            y: -34,
            rotation: i % 2 ? 9 : -9,
            scale: 0.86,
            duration: 1.3,
            ease: 'back.out(1.5)',
          })
        },
        'top 84%',
      ),
    )
    onScreen(
      one('.kc-functions'),
      all('.kc-spray').map((s, i) =>
        gsap.fromTo(
          s,
          { rotation: i ? 2.2 : -2.2 },
          { rotation: i ? -1 : 1, duration: 3.2 + i * 0.5, repeat: -1, yoyo: true, ease: 'sine.inOut' },
        ),
      ),
    )
    all('.kc-spray').forEach((s, i) =>
      gsap.from(s, {
        scaleY: 0.25,
        scaleX: 0.7,
        opacity: 0,
        duration: 1.6,
        delay: i * 0.15,
        ease: 'power3.out',
        scrollTrigger: { trigger: '.kc-functions', start: 'top 80%', once: true },
      }),
    )
  }

  /* ---- venue sheets are laid down one after another ---- */
  all('.kc-venue').forEach((v, i) =>
    seen(v, () =>
      gsap.fromTo(
        v,
        { opacity: 0, y: 70, rotation: i % 2 ? 3.5 : -3.5 },
        { opacity: 1, y: 0, rotation: 0, duration: 1.05, ease: 'power3.out', clearProps: 'transform' },
      ),
    ),
  )
  if (one('.kc-dots'))
    gsap.from('.kc-dots i', {
      scale: 0,
      x: (i) => (1.5 - i) * 50,
      duration: 0.8,
      stagger: 0.08,
      ease: 'back.out(1.7)',
      scrollTrigger: { trigger: '.kc-dots', start: 'top 86%', once: true },
    })
  if (one('.kc-form'))
    gsap.from('.kc-form', {
      y: 80,
      opacity: 0,
      duration: 1.1,
      ease: 'power3.out',
      scrollTrigger: { trigger: '.kc-form', start: 'top 86%', once: true },
    })

  /* ---- 4. Letter: the reply folds into an envelope and he carries it away ---- */
  sendByBird = (form, done) => {
    const r = form.getBoundingClientRect()
    const vw = innerWidth
    const vh = innerHeight
    const cx = vw / 2
    const cy = vh * 0.5
    const reply = one('.kc-reply')
    const l = document.createElement('div')
    l.className = 'kc-letter'
    l.innerHTML =
      '<svg viewBox="0 0 104 70" width="104" height="70"><path fill="#f8f0de" stroke="#c9b48a" d="M1 1h102v68H1z"/><path fill="#efe3c8" stroke="#c9b48a" d="M1 69l40-36h22l40 36z"/><path fill="#fbf5e6" stroke="#c9b48a" d="M1 1l51 40L103 1z"/><circle cx="52" cy="38" r="10" fill="#a93a22"/><circle cx="52" cy="38" r="6.5" fill="none" stroke="#d6765e" stroke-width="1.4"/></svg>'
    const e = document.createElement('div')
    e.className = 'kc-bird'
    e.innerHTML = PUPPET
    document.body.append(l, e)
    const B = Bird(e, { bob: 3 })
    gsap.set(l, { x: cx - 52, y: cy - 35, scale: 2.6, opacity: 0 })
    gsap.set(e, { x: vw + 40, y: vh * 0.12 })
    gsap.set(B.em, { scaleX: -1, rotation: -18 })
    gsap
      .timeline({
        onComplete: () => {
          birds.splice(birds.indexOf(B), 1)
          l.remove()
          e.remove()
        },
      })
      .to(
        form,
        {
          scale: 0.2,
          opacity: 0,
          transformOrigin: '50% ' + (cy - r.top) + 'px',
          duration: 0.65,
          ease: 'power3.in',
        },
        0,
      )
      .to(l, { opacity: 1, duration: 0.2 }, 0.48)
      .to(l, { scale: 1, duration: 0.6, ease: 'back.out(1.6)' }, 0.48)
      .to(
        e,
        {
          motionPath: {
            path: [
              { x: vw + 40, y: vh * 0.12 },
              { x: vw * 0.72, y: vh * 0.22 },
              { x: cx - 30, y: cy - 118 },
            ],
            curviness: 1.2,
          },
          duration: 1.05,
          ease: 'power2.out',
        },
        0.35,
      )
      .to(B.em, { rotation: 6, duration: 0.4 }, 1.1)
      .to(l, { rotation: -7, y: '+=5', duration: 0.14, yoyo: true, repeat: 1 }, 1.42)
      .add(
        () =>
          petals(reply, cover.clientWidth / 2, cy - reply.getBoundingClientRect().top, 10, {
            spread: 110,
            fall: 170,
          }),
        1.5,
      )
      .to(B, { rate: 9.5, duration: 0.2 }, 1.5)
      .to(
        l,
        {
          motionPath: {
            path: [
              { x: cx - 52, y: cy - 35 },
              { x: cx - 74, y: cy - 4 },
              { x: vw * 0.1, y: vh * 0.3 },
              { x: -170, y: -120 },
            ],
            curviness: 1.1,
          },
          rotation: 9,
          duration: 1.5,
          ease: 'power2.in',
        },
        1.62,
      )
      .to(
        e,
        {
          motionPath: {
            path: [
              { x: cx - 30, y: cy - 118 },
              { x: cx - 52, y: cy - 87 },
              { x: vw * 0.1 + 22, y: vh * 0.3 - 83 },
              { x: -148, y: -203 },
            ],
            curviness: 1.1,
          },
          duration: 1.5,
          ease: 'power2.in',
        },
        1.62,
      )
      .add(() => {
        gsap.set(form, { clearProps: 'all' })
        done()
        gsap.from('.kc-thanks', { opacity: 0, y: 40, duration: 0.9, ease: 'power3.out' })
      }, 2.75)
  }

  /* ---- closing: flowers rise, lamps flicker, names are written ---- */
  const c = one('.kc-closing')
  if (c) {
    // 5. Homecoming: they fly in from both sides and settle together on the branch
    const pr = one('.kc-perch', c)
    const pb = all('.kc-bird', pr).map((b, i) => {
      const B = Bird(b, { bob: 2, on: false })
      gsap.set(B.em, { scaleX: i ? -1 : 1 })
      gsap.set(b, { opacity: 0 })
      return B
    })
    const sat = one('img', pr)
    gsap.set(sat, { opacity: 0 })
    seen(
      pr,
      () => {
        const tl = gsap.timeline()
        pb.forEach((B, i) => {
          const s = i ? 1 : -1
          B.on = true
          tl.set(B.el, { opacity: 1 }, i * 0.22)
            .fromTo(
              B.el,
              { x: s * 330, y: -210 },
              {
                motionPath: {
                  path: [
                    { x: s * 330, y: -210 },
                    { x: s * 150, y: 74 },
                    { x: s * 26, y: -34 },
                    { x: 0, y: 0 },
                  ],
                  curviness: 1.25,
                },
                duration: 2.1,
                ease: 'power2.out',
              },
              i * 0.22,
            )
            .fromTo(
              B.em,
              { rotation: -s * 22, scale: 1.7 },
              { rotation: s * 18, scale: 0.86, duration: 1.7, ease: 'power1.out' },
              i * 0.22,
            )
            .fromTo(B, { flap: 0.3 }, { flap: 1, duration: 0.5 }, 1 + i * 0.22)
            .to(B.el, { opacity: 0, duration: 0.22, onComplete: () => (B.on = false) }, 2.08 + i * 0.1)
        })
        tl.to(sat, { opacity: 1, duration: 0.25 }, 2.02)
          .fromTo(
            sat,
            { y: -7, rotation: -1.4 },
            { y: 0, rotation: 0, duration: 1.5, ease: 'elastic.out(1.1,.35)', transformOrigin: '50% 80%' },
            2.05,
          )
          .add(() => petals(pr, pr.offsetWidth / 2, 40, 14, { spread: 150, fall: 240 }), 2.1)
          .add(
            () =>
              gsap.to(sat, {
                rotation: 0.9,
                duration: 2.6,
                repeat: -1,
                yoyo: true,
                ease: 'sine.inOut',
                transformOrigin: '50% 80%',
              }),
            3.7,
          )
      },
      'top 72%',
    )
    seen(one('.kc-closeNames'), (e) => write(e, 0.3))
    gsap.fromTo(
      '.kc-closing .kc-bank',
      { yPercent: 75 },
      {
        yPercent: 0,
        ease: 'none',
        scrollTrigger: { trigger: c, start: 'top 45%', end: 'bottom bottom', scrub: 0.8 },
      },
    )
    gsap.fromTo(
      '.kc-closing-bg',
      { yPercent: -4 },
      {
        yPercent: 3,
        ease: 'none',
        scrollTrigger: { trigger: c, start: 'top bottom', end: 'bottom bottom', scrub: true },
      },
    )
    onScreen(c, [
      gsap.to('.kc-glows i', {
        opacity: 'random(.35,1)',
        scale: 'random(.85,1.15)',
        duration: 0.3,
        repeat: -1,
        repeatRefresh: true,
        stagger: 0.07,
        ease: 'sine.inOut',
      }),
      gsap.fromTo(
        '.kc-closing .kc-bank img',
        { skewX: -0.8 },
        {
          skewX: 0.8,
          duration: 3.8,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
          transformOrigin: '50% 100%',
        },
      ),
    ])
  }
  // Opening a question, or the reply's hidden parts, moves everything under it.
  for (const d of all('.kc-faq details')) d.addEventListener('toggle', () => ScrollTrigger.refresh())
  one('form[data-rsvp]')?.addEventListener('change', () => ScrollTrigger.refresh())
  addEventListener('load', () => ScrollTrigger.refresh())
}
