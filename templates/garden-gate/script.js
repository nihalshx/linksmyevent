// Garden Gate: the owner's kit (29 Dec 2026). This is the kit's own code (js/core.js and js/theme.js) with the kit's
// numbers: the film behind the names, the goldfinches (24 wing positions a beat, bursts and glides), their curved
// flights over the cover and the closing arch, the bird that draws the dotted trail through the functions as the
// guest scrolls, the flowers that spring up, the petals that drift and burst. The motion presets cover none of
// these, so none is used. With less motion there is no opening and nothing moves.
import { prefersReducedMotion } from '@linksmyevent/motion'
import { gsap, ScrollTrigger } from '@linksmyevent/motion/scroll'

const root = document.documentElement
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => [...r.querySelectorAll(s)]
const calm = prefersReducedMotion()
const page = $('.gg-page')
const topOf = (el) => el.getBoundingClientRect().top + scrollY
const indic = (s) => /[\u0900-\u0d7f]/.test(s ?? '')

// ---------------------------------------------------------------- letters
// Hindi and Malayalam words get their own serif and size.
for (const e of $$('.gg-page h1 span, .gg-page h2, .gg-page h2 span, .gg-page h3, .gg-onames span'))
  if (indic(e.textContent) && !e.children.length) e.classList.add('gg-indic')

// The names: anything too wide or too tall shrinks until it fits (the kit's fit).
const fit = () => {
  for (const h of $$('.gg-fit')) {
    const cover = h.tagName === 'H1'
    const max = cover ? 210 : 170
    let s = cover ? 3.7 : 2.5
    const k = parseFloat(getComputedStyle(h).getPropertyValue('--ds')) || 1
    h.style.overflowWrap = 'normal'
    do {
      h.style.fontSize = s * k + 'rem'
      h.style.setProperty('--s', s * k * 0.6 + 'rem')
      s -= 0.15
    } while (
      s > 0.95 &&
      (h.offsetHeight > max ||
        h.scrollWidth > h.clientWidth + 1 ||
        $$('span', h).some((e) => e.scrollWidth > h.clientWidth + 1))
    )
    h.style.overflowWrap = 'anywhere'
  }
}

// ---------------------------------------------------------------- countdown: digits roll over when they change
{
  const sec = $('.gg-countdown')
  const when = sec ? Date.parse(sec.dataset.ggClock ?? '') : NaN
  if (sec && Number.isFinite(when) && when > Date.now()) {
    const cells = $$('[data-u]', sec)
    for (const c of cells) c.parentElement.hidden = false
    const tick = () => {
      const s = Math.max(0, Math.floor((when - Date.now()) / 1000))
      ;[Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60].forEach((v, i) => {
        const t = i ? String(v).padStart(2, '0') : String(v)
        const b = cells[i]
        if (b.dataset.v === t) return
        b.dataset.v = t
        const span = document.createElement('span')
        span.textContent = t
        b.replaceChildren(span)
        if (!calm) gsap.from(span, { yPercent: -70, opacity: 0, duration: 0.35, ease: 'power2.out' })
      })
      if (Date.now() >= when) {
        sec.remove()
        clearInterval(id)
        ScrollTrigger.refresh()
      }
    }
    const id = setInterval(tick, 1000)
    tick()
  }
}

// ---------------------------------------------------------------- taps
// A dress card turns over.
for (const b of $$('.gg-flip'))
  b.addEventListener('click', () =>
    b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')),
  )
// Photos open in Linksmyevent's viewer, which listens for a tap on the picture itself: a tap on the frame, on
// "+3" or on "View all" (or the keyboard) is passed on to the picture.
{
  const album = $('.gg-photos')
  if (album) {
    const open = (img) => img?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    for (const b of $$('.gg-grid button', album))
      b.addEventListener('click', (e) => {
        if (e.target.tagName !== 'IMG') open($('img', b))
      })
    $('.gg-all', album)?.addEventListener('click', () => open($('.gg-grid img', album)))
  }
}
// "How many people?": the number slips in from the side it changed.
for (const b of $$('.gg-step [data-step]'))
  b.addEventListener('click', () => {
    if (!calm)
      gsap.fromTo(
        $('.gg-step input'),
        { y: -8 * Number(b.dataset.step), opacity: 0 },
        { y: 0, opacity: 1, duration: 0.25 },
      )
  })

// ---------------------------------------------------------------- reply saved: the kit's words take the form's place
const burstCols = ['#efb083', '#8fb0dc', '#fff3de', '#f1d27a']
function burst() {
  for (let i = 0; i < 34; i++) {
    const p = document.createElement('i')
    p.className = 'gg-petal'
    p.style.cssText = `left:50%;top:55%;background:${burstCols[i % burstCols.length]}`
    document.body.append(p)
    const a = Math.random() * 6.28
    const r = 90 + Math.random() * 170
    gsap
      .timeline({ onComplete: () => p.remove() })
      .to(p, {
        x: Math.cos(a) * r,
        y: Math.sin(a) * r - 120,
        rotation: Math.random() * 360,
        duration: 0.8,
        ease: 'power3.out',
      })
      .to(p, {
        y: '+=420',
        x: '+=' + (Math.random() * 120 - 60),
        rotation: '+=420',
        rotationX: 300,
        opacity: 0,
        duration: 2.2,
        ease: 'sine.in',
      })
  }
}
{
  const form = $('form[data-rsvp]')
  const done = $('.gg-done')
  const by = $('.gg-by')
  if (form && done && typeof MutationObserver !== 'undefined') {
    const saved = () => {
      const name = String(form.elements.name?.value ?? '').trim()
      const going = $$('input[type=radio]:checked', form).some(
        (r) => r.value === 'coming' || r.value === 'yes',
      )
      $('.gg-doneHead', done).textContent = going ? 'See you there!' : 'Thank you for telling us'
      $('.gg-doneText', done).textContent = going ? `Your reply is in, ${name}.` : `We’ll miss you, ${name}.`
      form.hidden = true
      done.hidden = false
      if (by) by.hidden = true
      // Only this page scrolls: a plain focus could also move the website around the phone in "Try it live".
      scrollTo({ top: topOf($('.gg-reply')), behavior: 'instant' })
      done.focus({ preventScroll: true })
      ScrollTrigger.refresh()
      if (!calm) {
        gsap.from([...done.children], {
          filter: 'blur(12px)',
          opacity: 0,
          y: 14,
          duration: 0.8,
          stagger: 0.15,
        })
        if (going) burst()
      }
    }
    // The page's own script marks the form once the reply is saved; a changed reply is saved the same way.
    let was = form.dataset.sent
    new MutationObserver(() => {
      if (form.dataset.sent === 'true' && (was !== 'true' || !form.hidden)) saved()
      was = form.dataset.sent
    }).observe(form, { attributes: true, attributeFilter: ['data-sent'] })
    form.addEventListener('submit', () => delete form.dataset.sent, true)
    $('.gg-again', done).addEventListener('click', () => {
      done.hidden = true
      form.hidden = false
      if (by) by.hidden = false
      form.elements.name?.focus({ preventScroll: true })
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

// ================================================================ birds: a painted bird with 24 wing positions per beat
const N = 24
const flock = []
class Bird {
  constructor(el, o = {}) {
    this.el = el
    this.i = el.firstElementChild
    this.p = Math.random()
    this.beat = o.beat || 0.38
    this.next = 2 + Math.random() * 3
    this.glide = 0
    this.boost = 0
    flock.push(this)
  }
  tick(dt) {
    /* small birds fly in bursts: several beats, then a short glide with the wings held out */
    this.next -= dt
    if (this.next < 0 && !this.boost) {
      this.glide = this.glide ? 0 : 1
      this.next = this.glide ? 0.34 + Math.random() * 0.3 : 1.8 + Math.random() * 2.4
    }
    const hold = this.glide && Math.abs((this.p % 1) - 0.22) < 0.05
    if (!hold) this.p += dt / (this.beat / (1 + this.boost))
    this.boost *= Math.pow(0.02, dt)
    if (this.boost < 0.02) this.boost = 0
    const f = Math.floor((this.p % 1) * N)
    if (f !== this.f) {
      this.f = f
      this.i.style.backgroundPositionX = (f / (N - 1)) * 100 + '%'
    }
    /* the body lifts as the wings push down */
    this.i.style.transform = `translateY(${(Math.sin(this.p * Math.PI * 2 - 1.9) * 3.2).toFixed(2)}px)`
  }
}
function birds() {
  $$('.gg-bird').forEach((e, i) => {
    e.bird = new Bird(e, { beat: 0.36 + (i % 3) * 0.035 })
  })
  if (!calm)
    gsap.ticker.add((t, d) => {
      const dt = Math.min(0.05, d / 1000)
      flock.forEach((b) => b.el.offsetParent && b.tick(dt))
    })
  else $$('.gg-bird i').forEach((i) => (i.style.backgroundPositionX = (5 / (N - 1)) * 100 + '%'))
}
/* a turning bird never gets thinner than two thirds, so it banks round and does not look like paper */
const turn = (f) => (f < 0 ? -1 : 1) * (0.66 + 0.34 * Math.min(1, Math.abs(f)))
/* curved flight. pts: offsets [x,y] from the resting place, first to last; dir 1 faces right, -1 faces left */
function flight(el, pts, { dir = 1, dur = 3, from = 0.6 } = {}) {
  const o = { t: 0 }
  const n = pts.length - 1
  const P = (t) => {
    const f = Math.min(n - 1e-6, t * n)
    const i = Math.floor(f)
    const u = f - i
    const g = (k) => pts[Math.max(0, Math.min(n, k))]
    const a = g(i - 1)
    const b = g(i)
    const c = g(i + 1)
    const d = g(i + 2)
    return [0, 1].map(
      (k) =>
        0.5 *
        (2 * b[k] +
          (c[k] - a[k]) * u +
          (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u +
          (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u),
    )
  }
  let face = null
  let rot = 0
  const put = () => {
    const a = P(o.t)
    const b = P(Math.min(1, o.t + 0.012))
    const z = P(Math.max(0, o.t - 0.012))
    const dx = b[0] - z[0]
    const dy = b[1] - z[1]
    const sp = Math.hypot(dx, dy)
    let want = Math.abs(dx) > 0.6 ? Math.sign(dx) : (face ?? dir)
    if (o.t > 0.93) want = dir
    if (face === null) face = want
    face += (want - face) * 0.3
    const aim =
      sp > 0.3
        ? Math.max(-34, Math.min(34, Math.atan2(dy, Math.abs(dx) + 1) * 57.3)) * Math.min(1, sp / 5)
        : 0
    rot += (aim - rot) * 0.14
    const s = from + (1 - from) * Math.min(1, o.t * 1.15)
    gsap.set(el, {
      x: a[0],
      y: a[1],
      rotation: rot * Math.sign(face || 1),
      scaleX: s * turn(face),
      scaleY: s,
    })
    if (el.bird && dy < -0.6) el.bird.boost = Math.max(el.bird.boost, 0.35)
  }
  put()
  return gsap.to(o, {
    t: 1,
    duration: dur,
    ease: 'power1.out',
    onUpdate: put,
    onComplete: () => gsap.to(el, { scaleX: dir, scaleY: 1, rotation: 0, duration: 0.35, ease: 'sine.out' }),
  })
}
function hover(el, k = 1) {
  gsap.to(el, { marginTop: -9 * k, duration: 1.9, yoyo: true, repeat: -1, ease: 'sine.inOut' })
  gsap.to(el, { marginLeft: 7 * k, duration: 2.7, yoyo: true, repeat: -1, ease: 'sine.inOut' })
}

/* ---------- a line through every function, drawn by whatever flies along it ---------- */
function trail({ svg, mask, box, stops, guide, end = 30, off = [37, 50] }) {
  let P
  let len = 0
  let last = 0
  let rot = 0
  let face = 1
  let cur = 0
  const lines = $$('path.gg-line', svg)
  function build() {
    const t = box
    const c = (e) => {
      let x = e.offsetWidth / 2
      let y = e.offsetHeight / 2
      while (e !== t) {
        x += e.offsetLeft
        y += e.offsetTop
        e = e.offsetParent
      }
      return [x, y]
    }
    const pts = stops.map(c)
    let p = [pts[0][0] + 26, -4]
    let d = `M${p}`
    pts.concat([[t.offsetWidth / 2, t.offsetHeight - end]]).forEach((n) => {
      const k = (n[1] - p[1]) * 0.55
      d += ` C${p[0]},${p[1] + k} ${n[0]},${n[1] - k} ${n}`
      p = n
    })
    ;[mask, ...lines].forEach((e) => e.setAttribute('d', d))
    P = mask
    len = P.getTotalLength()
    mask.style.strokeDasharray = len + 2
    mask.style.strokeDashoffset = calm ? 0 : len + 2
  }
  let aimF = 1
  let aimR = 0
  let pos = { x: 0, y: 0 }
  function fly(v) {
    const l = v * len
    const a = P.getPointAtLength(l)
    const b = P.getPointAtLength(Math.min(len, l + 9))
    const c = P.getPointAtLength(Math.max(0, l - 9))
    const back = v < last - 1e-5
    if (guide.bird) guide.bird.boost = Math.max(guide.bird.boost, Math.min(0.9, Math.abs(v - last) * 90))
    cur = v
    mask.style.strokeDashoffset = len + 2 - l
    const dx = (b.x - c.x) * (back ? -1 : 1)
    const dy = (b.y - c.y) * (back ? -1 : 1)
    if (Math.abs(v - last) > 1e-5) {
      if (Math.abs(dx) > 1.2) aimF = Math.sign(dx)
      aimR = Math.max(-30, Math.min(30, Math.atan2(dy, Math.abs(dx) + 4) * 40))
    }
    last = v
    pos = a
  }
  function live() {
    face += (aimF - face) * 0.26
    rot += (aimR - rot) * 0.12
    aimR *= 0.97
    const sway = Math.sin(performance.now() / 520) * 2.5
    gsap.set(guide, {
      x: pos.x - off[0],
      y: pos.y - off[1] + sway,
      rotation: rot * (guide.bird ? Math.sign(face || 1) : 1),
      scaleX: guide.bird ? turn(face) : 1,
    })
  }
  build()
  if (calm) {
    guide.remove()
    return { build }
  }
  const o = { v: 0 }
  gsap.to(o, {
    v: 1,
    ease: 'none',
    onUpdate: () => fly(o.v),
    scrollTrigger: {
      trigger: box,
      start: 'top 60%',
      end: 'bottom 62%',
      scrub: 0.7,
      invalidateOnRefresh: true,
    },
  })
  fly(0)
  gsap.ticker.add(live)
  return {
    build: () => {
      build()
      fly(cur)
    },
  }
}
/* ---------- soft arrivals ---------- */
function arrive(items, from, to = {}) {
  if (calm || !items.length) return
  gsap.set(items, from)
  ScrollTrigger.batch(items, {
    start: 'top 90%',
    once: true,
    interval: 0.08,
    onEnter: (b) => {
      const up = (e) => e.getBoundingClientRect().bottom < 0
      b.sort((x, y) => up(y) - up(x))
      const past = b.filter(up)
      const seen = b.filter((e) => !up(e))
      gsap.set(past, { clearProps: 'all' })
      if (seen.length)
        gsap.to(seen, {
          filter: 'blur(0px)',
          opacity: 1,
          y: 0,
          x: 0,
          rotation: 0,
          scale: 1,
          duration: 0.85,
          stagger: { amount: Math.min(0.6, seen.length * 0.11) },
          ease: 'power2.out',
          clearProps: 'filter,transform,opacity',
          ...to,
        })
    },
  })
}

// ================================================================ the page (the kit's theme.js)
let filmed = false
function theme() {
  const box = $('.gg-trail')
  const t = box
    ? trail({
        svg: $('svg', box),
        mask: $('.gg-draw', box),
        box,
        stops: $$('.gg-medal', box),
        guide: $('.gg-guide'),
        off: [46, 58],
      })
    : { build: null }
  if (calm) {
    gsap.set('.gg-b2,.gg-c2,.gg-mate', { scaleX: -1 })
    return [t.build]
  }
  const soft = { filter: 'blur(14px)', opacity: 0, y: 12 }
  const tl = gsap.timeline()
  tl.from('.gg-cover .gg-branch', { yPercent: -105, rotation: -4, duration: 1.6, ease: 'power3.out' }, 0)
    .from('.gg-scene .gg-hills', { opacity: 0, y: 90, scale: 1.12, duration: 2.2, ease: 'power2.out' }, 0)
    .from('.gg-scene .gg-border.gg-back', { yPercent: 90, duration: 1.7, ease: 'power3.out' }, 0.5)
    .from('.gg-scene .gg-border:not(.gg-back)', { yPercent: 105, duration: 2, ease: 'power3.out' }, 0.7)
  if ($('.gg-arch'))
    tl.from(
      '.gg-arch',
      { opacity: 0, filter: 'blur(16px)', scale: 0.92, y: 26, duration: 1.2, ease: 'power2.out' },
      2,
    )
  if ($('.gg-hosts')) tl.from('.gg-hosts', { ...soft, duration: 0.8 }, 2.5)
  tl.from(
    '.gg-cover h1 span',
    { filter: 'blur(18px)', opacity: 0, y: 10, duration: 0.95, stagger: 0.18, ease: 'power2.out' },
    2.75,
  ).from('.gg-tag,.gg-cover .gg-date', { ...soft, duration: 0.8, stagger: 0.15 }, 3.4)
  if (filmed) tl.seek(0.9)
  /* the pair cross the page, circle each other over the hills, then settle either side of the photo */
  flight(
    $('.gg-b1'),
    [
      [-130, 20],
      [20, -70],
      [150, -150],
      [215, -60],
      [120, -10],
      [30, -60],
      [0, 0],
    ],
    { dir: 1, dur: 4.6, from: 0.55 },
  )
  flight(
    $('.gg-b2'),
    [
      [140, -40],
      [0, -110],
      [-120, -60],
      [-190, -150],
      [-110, -210],
      [-20, -110],
      [0, 0],
    ],
    { dir: -1, dur: 4.9, from: 0.55 },
  )
  hover('.gg-b1')
  hover('.gg-b2', -1)
  gsap.to('.gg-cover .gg-branch', {
    rotation: 0.9,
    transformOrigin: '50% 0',
    duration: 3.6,
    yoyo: true,
    repeat: -1,
    ease: 'sine.inOut',
    delay: 1.8,
  })
  const s = { trigger: '.gg-cover', start: 'top top', end: 'bottom top', scrub: 0.5 }
  gsap.to('.gg-scene .gg-hills', { marginBottom: -60, ease: 'none', scrollTrigger: s })
  gsap.to('.gg-border.gg-back', { marginBottom: -26, ease: 'none', scrollTrigger: s })
  if ($('.gg-arch')) gsap.to('.gg-arch img', { yPercent: -10, ease: 'none', scrollTrigger: s })
  gsap.to('.gg-cover .gg-copy', { yPercent: 16, ease: 'none', scrollTrigger: s })
  /* petals drift past the cover and the closing screen */
  $$('.gg-cover,.gg-closing').forEach((h) => {
    for (let i = 0; i < 9; i++) {
      const p = document.createElement('i')
      p.className = 'gg-fall'
      p.style.background = ['#f4bd96', '#b7cdea', '#f7e3b4'][i % 3]
      h.append(p)
      const go = () =>
        gsap.fromTo(
          p,
          { x: Math.random() * 380, y: -30, rotation: Math.random() * 360, rotationX: 0, opacity: 0.9 },
          {
            x: '+=' + (Math.random() * 160 - 80),
            y: h.offsetHeight + 20,
            rotation: '+=300',
            rotationX: 720,
            duration: 11 + Math.random() * 7,
            ease: 'none',
            onComplete: go,
          },
        )
      gsap.delayedCall(2 + i * 1.3, go)
    }
  })
  $$('.gg-sec:not(.gg-cover):not(.gg-closing) h2').forEach((e) =>
    gsap.fromTo(
      e,
      { filter: 'blur(16px)', opacity: 0, scale: 1.04 },
      {
        filter: 'blur(0px)',
        opacity: 1,
        scale: 1,
        duration: 0.9,
        ease: 'power2.out',
        clearProps: 'all',
        scrollTrigger: { trigger: e, start: 'top 90%', once: true },
      },
    ),
  )
  arrive($$('.gg-in'), soft)
  if ($('.gg-swag')) {
    const w = gsap.timeline({ scrollTrigger: { trigger: '.gg-swag', start: 'top 86%', once: true } })
    w.from(
      '.gg-swag>img',
      {
        opacity: 0,
        filter: 'blur(10px)',
        scaleY: 0.3,
        transformOrigin: '50% 0',
        duration: 1.2,
        ease: 'back.out(1.4)',
      },
      0.5,
    )
    gsap.to('.gg-swag>img', {
      rotation: 1.4,
      transformOrigin: '50% 0',
      duration: 2.4,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inOut',
    })
  }
  $$('.gg-row').forEach((r) => {
    gsap.from($$('img', r), {
      scale: 0,
      rotation: (i) => (i % 2 ? 18 : -18),
      transformOrigin: '50% 100%',
      duration: 1.05,
      stagger: { each: 0.13, from: 'center' },
      ease: 'back.out(1.7)',
      scrollTrigger: { trigger: r, start: 'top 88%', once: true },
    })
    gsap.to($$('img', r), {
      rotation: (i) => (i % 2 ? 3 : -3),
      transformOrigin: '50% 100%',
      duration: 2.2,
      delay: 1.7,
      yoyo: true,
      repeat: -1,
      stagger: 0.2,
      ease: 'sine.inOut',
    })
  })
  $$('.gg-tilt .gg-art').forEach((e) =>
    gsap.from(e, {
      rotation: -30,
      scale: 0.3,
      duration: 1.1,
      ease: 'back.out(1.6)',
      scrollTrigger: { trigger: e, start: 'top 88%' },
    }),
  )
  $$('.gg-medal img').forEach((e) =>
    gsap.from(e, {
      rotation: -40,
      scale: 0.2,
      duration: 1,
      delay: 0.2,
      ease: 'back.out(1.7)',
      scrollTrigger: { trigger: e, start: 'top 88%' },
    }),
  )
  /* at the end of the trail a second bird joins the first */
  if (box) {
    gsap.set('.gg-mate', { opacity: 0 })
    gsap
      .timeline({ scrollTrigger: { trigger: box, start: 'bottom 78%', once: true } })
      .set('.gg-mate', { opacity: 1 })
      .call(() => {
        flight(
          $('.gg-mate'),
          [
            [190, -80],
            [90, 10],
            [0, 0],
          ],
          { dir: -1, dur: 2 },
        )
        hover('.gg-mate', 0.5)
      })
  }
  if ($('.gg-closing')) {
    const ct = gsap.timeline({ scrollTrigger: { trigger: '.gg-closing', start: 'top 62%', once: true } })
    gsap.set('.gg-c1', { x: -200 })
    gsap.set('.gg-c2', { x: 200 })
    ct.from(
      '.gg-closing .gg-gate>.gg-art',
      { opacity: 0, filter: 'blur(12px)', scale: 0.95, duration: 1.4, ease: 'power2.out' },
      0,
    )
      .from('.gg-closing>.gg-border', { yPercent: 70, opacity: 0, duration: 1.6, ease: 'power3.out' }, 0.3)
      .from('.gg-cin h2 span', { ...soft, duration: 0.9, stagger: 0.18 }, 0.7)
      .call(
        () => {
          flight(
            $('.gg-c1'),
            [
              [-150, 160],
              [60, 60],
              [170, -30],
              [60, -70],
              [0, 0],
            ],
            { dir: 1, dur: 3.6 },
          )
          flight(
            $('.gg-c2'),
            [
              [150, 60],
              [-70, 90],
              [-170, 10],
              [-60, -50],
              [0, 0],
            ],
            { dir: -1, dur: 3.9 },
          )
          hover('.gg-c1')
          hover('.gg-c2', -1)
        },
        null,
        0.8,
      )
  }
  // Opening a question, or the reply's hidden parts, moves everything under it.
  for (const d of $$('.gg-page details')) d.addEventListener('toggle', () => ScrollTrigger.refresh())
  $('form[data-rsvp]')?.addEventListener('change', () => ScrollTrigger.refresh())
  return [t.build]
}

// ================================================================ start (the kit's ready): fit, birds, then the page
let started = false
function run() {
  if (started) return
  started = true
  fit()
  birds()
  const again = theme()
  let w = innerWidth
  const re = () => {
    fit()
    again.forEach((f) => f && f())
    ScrollTrigger.refresh()
  }
  addEventListener('resize', () => {
    if (innerWidth !== w) {
      w = innerWidth
      re()
    }
  })
  if (document.readyState !== 'complete')
    addEventListener('load', () => {
      again.forEach((f) => f && f())
      ScrollTrigger.refresh()
    })
}

/* ---------- opening: a closed scene, one tap, a short film, then the page ---------- */
function opening() {
  const o = $('.gg-opening')
  if (!o || calm || !page) {
    o?.remove()
    run()
    if (location.hash) goFromLink()
    return
  }
  root.classList.add('gg-locked')
  if (history.scrollRestoration) history.scrollRestoration = 'manual'
  scrollTo(0, 0)
  const v = $('video', o)
  const copy = $('.gg-ocopy', o)
  const btn = $('.gg-oopen', o)
  const skip = $('.gg-oskip', o)
  const nm = $('.gg-onames', o)
  let s = 3.3
  const k = parseFloat(getComputedStyle(root).getPropertyValue('--ds')) || 1
  nm.style.overflowWrap = 'normal'
  do {
    nm.style.fontSize = s * k + 'rem'
    nm.style.setProperty('--s', s * k * 0.6 + 'rem')
    s -= 0.15
  } while (
    s > 0.95 &&
    (nm.offsetHeight > innerHeight * (innerHeight < 720 ? 0.19 : 0.27) ||
      $$('span', nm).some((e) => e.scrollWidth > nm.clientWidth + 1))
  )
  nm.style.overflowWrap = 'anywhere'
  o.classList.add('gg-on')
  gsap.from([...copy.children, btn], {
    opacity: 0,
    y: 14,
    filter: 'blur(10px)',
    duration: 0.9,
    stagger: 0.14,
    ease: 'power2.out',
    clearProps: 'filter,transform,opacity',
  })
  gsap.to(btn, { scale: 1.035, duration: 1.1, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: 1.6 })
  let gone = false
  let begun = false
  const leave = (fast) => {
    if (gone) return
    gone = true
    root.classList.remove('gg-locked')
    filmed = !fast
    run()
    gsap.to(o, {
      opacity: 0,
      duration: fast ? 0.45 : 0.9,
      ease: 'power1.inOut',
      onComplete: () => {
        v.pause()
        v.removeAttribute('src')
        v.load()
        o.remove()
        ScrollTrigger.refresh()
        const h = $('.gg-cover h1')
        if (h) {
          h.tabIndex = -1
          h.focus({ preventScroll: true })
        }
        if (location.hash) goFromLink()
      },
    })
  }
  const open = () => {
    if (begun) return
    begun = true
    gsap.killTweensOf([btn, ...copy.children])
    btn.disabled = true
    gsap.to([copy, btn], { opacity: 0, y: -10, filter: 'blur(8px)', duration: 0.55, ease: 'power1.in' })
    skip.hidden = false
    gsap.from(skip, { opacity: 0, duration: 0.5, delay: 1 })
    v.muted = true
    const p = v.play()
    if (p) p.catch(() => leave(true))
    const watch = () => {
      if (gone) return
      if (v.ended || (v.duration && v.currentTime > v.duration - 0.9)) return leave(false)
      requestAnimationFrame(watch)
    }
    watch()
    setTimeout(() => {
      if (v.currentTime < 0.1) leave(true)
    }, 5000)
  }
  btn.addEventListener('click', open)
  v.addEventListener('click', open)
  skip.addEventListener('click', () => leave(true))
  v.addEventListener('error', () => {
    if (begun) leave(true)
  })
}
if (page) {
  // The kit waits for its letters, so the names are measured in their own font.
  const fonts = document.fonts?.ready ?? Promise.resolve()
  Promise.race([fonts, new Promise((r) => setTimeout(r, 2500))]).then(opening)
}
