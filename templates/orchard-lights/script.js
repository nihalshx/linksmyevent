// Orchard Lights: the owner's kit (29 Dec 2026). This is the kit's own code (js/core.js, shared by its three
// designs, and js/theme.js) with the kit's numbers: the names that shrink to fit, the countdown on its four lanterns,
// the painted bird with 24 wing positions a beat, the handwriting, the route the bird flies through the functions as
// the guest scrolls, the brushed edges, the petals after a yes, the orchard that turns from day to night, and the
// film behind the names. The page's words are written in Liquid, the reply is saved by Linksmyevent, and photos open
// in Linksmyevent's viewer. The motion presets cover none of this, so none is used. With less motion there is no
// opening and nothing moves.
import { prefersReducedMotion } from '@linksmyevent/motion'
import { gsap, ScrollTrigger } from '@linksmyevent/motion/scroll'

const root = document.documentElement
const calm = prefersReducedMotion()
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => [...r.querySelectorAll(s)]
const page = $('.ol-page')
const K = { filmed: false }

/* names: Indian scripts get their own serif; anything too wide or tall shrinks to fit */
$$('h1 span,h2,h2 span,h3', page).forEach((e) => {
  if (/[\u0900-\u0d7f]/.test(e.textContent) && !e.children.length) e.classList.add('ol-indic')
})
const fit = () => {
  $$('.ol-fit', page).forEach((h) => {
    const cover = h.tagName === 'H1',
      max = cover ? 210 : 170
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
  })
}

/* countdown: digits roll over when they change */
{
  const sec = $('.ol-countdown')
  const when = sec ? Date.parse(sec.dataset.olClock ?? '') : NaN
  if (sec && Number.isFinite(when)) {
    const cells = $$('[data-u]', sec)
    const tick = () => {
      const s = Math.max(0, Math.floor((when - Date.now()) / 1000))
      ;[Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60].forEach((v, i) => {
        const t = i ? String(v).padStart(2, '0') : String(v),
          b = cells[i]
        if (b.dataset.v === t) return
        b.dataset.v = t
        b.innerHTML = `<span>${t}</span>`
        if (!calm) gsap.from(b.firstChild, { yPercent: -70, opacity: 0, duration: 0.35, ease: 'power2.out' })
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

/* taps */
$$('.ol-flip', page).forEach((b) =>
  b.addEventListener('click', () =>
    b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')),
  ),
)
// Photos open in Linksmyevent's viewer, which listens for a tap on the photo itself: a key press on its button, and
// "View all photos", are passed on to the photo.
const tapPhoto = (img) => img?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
$$('.ol-grid button', page).forEach((b) =>
  b.addEventListener('click', (e) => {
    if (e.target === b) tapPhoto($('img', b))
  }),
)
$('.ol-viewall', page)?.addEventListener('click', () => tapPhoto($('.ol-grid img', page)))

/* reply: Linksmyevent saves it and marks the form; then the kit's words take the form's place */
let burstCols = ['#efb083', '#8fb0dc', '#fff3de', '#f1d27a']
function burst() {
  for (let i = 0; i < 34; i++) {
    const p = document.createElement('i')
    p.className = 'ol-petal'
    p.style.cssText = `left:50%;top:55%;background:${burstCols[i % burstCols.length]}`
    document.body.append(p)
    const a = Math.random() * 6.28,
      r = 90 + Math.random() * 170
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
  const form = $('form[data-rsvp]', page),
    d = $('.ol-done', page)
  if (form && d && typeof MutationObserver !== 'undefined') {
    const out = $('.ol-step input', form)
    $$('[data-step]', form).forEach((b) =>
      b.addEventListener('click', () => {
        if (!calm && out)
          gsap.fromTo(out, { y: -8 * b.dataset.step, opacity: 0 }, { y: 0, opacity: 1, duration: 0.25 })
      }),
    )
    form.addEventListener('change', () => ScrollTrigger.refresh())
    const saved = () => {
      const gname = String(form.elements.name?.value ?? '').trim(),
        going = $$('input[type=radio]:checked', form).some((r) => r.value === 'coming' || r.value === 'yes')
      $('.ol-doneHead', d).textContent = going ? 'See you there!' : 'Thank you for telling us'
      $('.ol-doneText', d).textContent = going ? `Your reply is in, ${gname}.` : `We'll miss you, ${gname}.`
      form.hidden = true
      d.hidden = false
      // The form is gone, so the page under it has moved up: stay with the reply. Only this page scrolls.
      d.focus({ preventScroll: true })
      ScrollTrigger.refresh()
      scrollTo({ top: $('.ol-reply', page).getBoundingClientRect().top + scrollY, behavior: 'instant' })
      if (!calm) {
        gsap.from(d.children, { filter: 'blur(12px)', opacity: 0, y: 14, duration: 0.8, stagger: 0.15 })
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
    $('.ol-again', d).addEventListener('click', () => {
      d.hidden = true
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
  if (el) scrollTo({ top: el.getBoundingClientRect().top + scrollY, behavior: 'auto' })
}
addEventListener('hashchange', goFromLink)

/* ---------- birds: a painted bird with 24 wing positions per beat ---------- */
const N = 24,
  flock = []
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
  $$('.ol-bird', page).forEach((e, i) => {
    e.bird = new Bird(e, { beat: 0.36 + (i % 3) * 0.035 })
  })
  if (!calm)
    gsap.ticker.add((t, d) => {
      const dt = Math.min(0.05, d / 1000)
      flock.forEach((b) => b.el.offsetParent && b.tick(dt))
    })
  else $$('.ol-bird i', page).forEach((i) => (i.style.backgroundPositionX = (5 / (N - 1)) * 100 + '%'))
}
/* a turning bird never gets thinner than two thirds, so it banks round and does not look like paper */
const turn = (f) => (f < 0 ? -1 : 1) * (0.66 + 0.34 * Math.min(1, Math.abs(f)))
/* curved flight. pts: offsets [x,y] from the resting place, first to last; dir 1 faces right, -1 faces left */
function flight(el, pts, { dir = 1, dur = 3, from = 0.6 } = {}) {
  const o = { t: 0 },
    n = pts.length - 1
  const P = (t) => {
    const f = Math.min(n - 1e-6, t * n),
      i = Math.floor(f),
      u = f - i,
      g = (k) => pts[Math.max(0, Math.min(n, k))],
      a = g(i - 1),
      b = g(i),
      c = g(i + 1),
      d = g(i + 2)
    return [0, 1].map(
      (k) =>
        0.5 *
        (2 * b[k] +
          (c[k] - a[k]) * u +
          (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u +
          (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u),
    )
  }
  let face = null,
    rot = 0
  const put = () => {
    const a = P(o.t),
      b = P(Math.min(1, o.t + 0.012)),
      z = P(Math.max(0, o.t - 0.012)),
      dx = b[0] - z[0],
      dy = b[1] - z[1],
      sp = Math.hypot(dx, dy)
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
  let P,
    len = 0,
    last = 0,
    rot = 0,
    face = 1,
    cur = 0
  const lines = $$('path.ol-line', svg)
  function build() {
    const t = box,
      c = (e) => {
        let x = e.offsetWidth / 2,
          y = e.offsetHeight / 2
        while (e !== t) {
          x += e.offsetLeft
          y += e.offsetTop
          e = e.offsetParent
        }
        return [x, y]
      }
    const pts = stops.map(c)
    let p = [pts[0][0] + 26, -4],
      d = `M${p}`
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
  let aimF = 1,
    aimR = 0,
    pos = { x: 0, y: 0 }
  function fly(v) {
    const l = v * len,
      a = P.getPointAtLength(l),
      b = P.getPointAtLength(Math.min(len, l + 9)),
      c = P.getPointAtLength(Math.max(0, l - 9)),
      back = v < last - 1e-5
    if (guide.bird) guide.bird.boost = Math.max(guide.bird.boost, Math.min(0.9, Math.abs(v - last) * 90))
    cur = v
    mask.style.strokeDashoffset = len + 2 - l
    const dx = (b.x - c.x) * (back ? -1 : 1),
      dy = (b.y - c.y) * (back ? -1 : 1)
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
/* ---------- handwriting: each word is written from left to right ---------- */
function pen(els, { start = 'top 88%', delay = 0, speed = 300, now = false } = {}) {
  if (calm) return
  ;(Array.isArray(els) ? els : [els]).forEach((el) => {
    if (!el) return
    const leaf =
      el.children.length && !el.dataset.pen ? $$('span', el).filter((x) => !x.children.length) : [el]
    const words = []
    // The whole heading keeps its words for a screen reader; the written copies are for the eye only.
    el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim())
    leaf.forEach((l) => {
      const t = l.textContent
      l.textContent = ''
      t.split(/(\s+)/).forEach((w) => {
        if (!w.trim()) {
          l.append(w)
          return
        }
        const s = document.createElement('span')
        s.className = 'ol-ink'
        s.setAttribute('aria-hidden', 'true')
        s.textContent = w
        l.append(s)
        words.push(s)
      })
    })
    const tl = gsap.timeline(now ? { delay } : { delay, scrollTrigger: { trigger: el, start, once: true } })
    words.forEach((w) =>
      tl.fromTo(
        w,
        { '--p': -20 },
        {
          '--p': 120,
          duration: Math.max(0.28, w.offsetWidth / speed),
          ease: 'none',
          onComplete: () => w.classList.add('ol-dry'),
        },
        words.indexOf(w) ? '>-0.06' : 0,
      ),
    )
    el.penTL = tl
  })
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
      const past = b.filter(up),
        seen = b.filter((e) => !up(e))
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

/* ---------- opening: a closed scene, one tap, a short film, then the page ---------- */
function opening(run) {
  const o = $('.ol-opening')
  if (!o || calm) {
    o?.remove()
    run()
    if (location.hash) goFromLink()
    return
  }
  o.classList.add('ol-on')
  root.classList.add('ol-locked')
  if (history.scrollRestoration) history.scrollRestoration = 'manual'
  scrollTo(0, 0)
  const v = $('.ol-film', o),
    copy = $('.ol-ocopy', o),
    btn = $('.ol-oopen', o),
    skip = $('.ol-oskip', o),
    nm = $('.ol-onames', o)
  let s = 3.3
  const k = parseFloat(getComputedStyle(root).getPropertyValue('--ds')) || 1
  $$('span', nm).forEach((e) => /[\u0900-\u0d7f]/.test(e.textContent) && e.classList.add('ol-indic'))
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
  let gone, begun
  const leave = (fast) => {
    if (gone) return
    gone = 1
    root.classList.remove('ol-locked')
    K.filmed = !fast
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
        const h = $('h1', page)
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
    begun = 1
    gsap.killTweensOf([btn, ...copy.children])
    btn.disabled = true
    gsap.to([copy, btn], { opacity: 0, y: -10, filter: 'blur(8px)', duration: 0.55, ease: 'power1.in' })
    skip.hidden = false
    gsap.from(skip, { opacity: 0, duration: 0.5, delay: 1 })
    // The film is silent.
    v.muted = true
    const p = v.play()
    p?.catch(() => leave(1))
    const watch = () => {
      if (gone) return
      if (v.ended || (v.duration && v.currentTime > v.duration - 0.9)) return leave()
      requestAnimationFrame(watch)
    }
    watch()
    setTimeout(() => {
      if (v.currentTime < 0.1) leave(1)
    }, 5000)
  }
  btn.addEventListener('click', open)
  v.addEventListener('click', open)
  skip.addEventListener('click', () => leave(1))
  v.addEventListener('error', () => {
    if (begun) leave(1)
  })
}
function ready(go) {
  let done
  const run = () => {
    if (done) return
    done = 1
    fit()
    birds()
    const again = go() || []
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
    // "Bigger text" changes every size on the page: fit the names and lay the route again.
    if (typeof MutationObserver !== 'undefined')
      new MutationObserver(re).observe(root, { attributes: true, attributeFilter: ['data-easy'] })
    if (document.readyState !== 'complete')
      addEventListener('load', () => {
        again.forEach((f) => f && f())
        ScrollTrigger.refresh()
      })
  }
  const start = () => opening(run)
  if (document.fonts?.ready) document.fonts.ready.then(start)
  else start()
}

/* ================================================================ Orchard Lights (the kit's theme.js) */
ready(() => {
  const again = []
  const box = $('.ol-trail', page)
  if (box) {
    const t = trail({
      svg: $('svg', box),
      mask: $('mask path', box),
      box,
      stops: $$('.ol-medal', box),
      guide: $('.ol-guide', box),
      off: [46, 58],
    })
    again.push(t.build)
  }
  if (calm) {
    return again
  }
  const soft = { filter: 'blur(8px)', opacity: 0, y: 16 }
  if ($('.ol-cover', page)) {
    const tl = gsap.timeline()
    /* the camera travels in through the branches and slows as it reaches the table */
    tl.fromTo(
      '.ol-cover .ol-far',
      K.filmed
        ? { scale: 1.12, yPercent: 2, filter: 'blur(0px) saturate(1)' }
        : { scale: 2.5, yPercent: 12, filter: 'blur(9px) saturate(1.25)' },
      { scale: 1.02, yPercent: 0, filter: 'blur(0px) saturate(1)', duration: 4.4, ease: 'power3.out' },
      0,
    )
      .fromTo('.ol-cover .ol-near', { scale: 1.5 }, { scale: 1.08, duration: 4.6, ease: 'power2.out' }, 0)
      .from('.ol-cover .ol-near', { opacity: 0, duration: 0.9 }, 0.2)
      .from('.ol-cover .ol-world', { height: '100%', duration: 1.5, ease: 'power3.inOut' }, 1.5)
      .from('.ol-cover .ol-copy', { yPercent: -114, duration: 1.5, ease: 'power3.inOut' }, 1.5)
    if ($('.ol-hosts', page)) tl.from('.ol-cover .ol-hosts', { ...soft, duration: 0.8 }, 2.9)
    tl.add(() => pen($('.ol-cover h1', page), { now: true, speed: 230 }), 3.1)
      .set('.ol-cover h1', { opacity: 1 }, 3.12)
      .from('.ol-tag,.ol-date', { ...soft, duration: 0.8, stagger: 0.16 }, 4.2)
    if (K.filmed) tl.seek(1.1)
    gsap.set('.ol-cover h1', { opacity: 0 })
    gsap.set('.ol-b1', { x: -200 })
    gsap.delayedCall(1.2, () => {
      flight(
        $('.ol-b1', page),
        [
          [-170, 60],
          [10, -90],
          [190, -150],
          [260, -50],
          [150, 30],
          [40, -30],
          [0, 0],
        ],
        { dir: 1, dur: 5, from: 0.5 },
      )
      hover('.ol-b1')
    })
    gsap.to('.ol-cover .ol-near', { rotation: 0.5, duration: 4, yoyo: true, repeat: -1, ease: 'sine.inOut' })
    const s = { trigger: '.ol-cover', start: 'top top', end: 'bottom top', scrub: 0.5 }
    gsap.to('.ol-cover .ol-world', { scale: 1.14, ease: 'none', scrollTrigger: s })
  }
  pen($$('.ol-pen, .ol-wishbox h2', page), { speed: 260 })
  arrive($$('.ol-in', page), soft)
  /* photos are painted on, stroke by stroke */
  $$('.ol-canvas', page).forEach((c) =>
    gsap.fromTo(
      c,
      { '--w': 0 },
      {
        '--w': 1,
        duration: 1.5,
        ease: 'power2.inOut',
        scrollTrigger: { trigger: c, start: 'top 80%', once: true },
      },
    ),
  )
  $$('.ol-lantern', page).forEach((e, i) => {
    gsap.from(e, {
      y: -70,
      opacity: 0,
      rotation: i % 2 ? 24 : -24,
      duration: 1.5,
      delay: i * 0.12,
      ease: 'elastic.out(1,.55)',
      scrollTrigger: { trigger: '.ol-string', start: 'top 84%', once: true },
    })
    gsap.to($('svg', e), {
      rotation: i % 2 ? 3.2 : -3.2,
      transformOrigin: '50% 0',
      duration: 1.9 + i * 0.22,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inOut',
    })
  })
  $$('.ol-medal img', page).forEach((e) =>
    gsap.from(e, {
      y: 26,
      rotation: -16,
      scale: 0.5,
      duration: 0.9,
      delay: 0.25,
      ease: 'back.out(2)',
      scrollTrigger: { trigger: e, start: 'top 88%' },
    }),
  )
  $$('.ol-edge.ol-top', page).forEach((e, i) =>
    gsap.from(e, {
      xPercent: i % 2 ? 6 : -6,
      scaleY: 0.2,
      transformOrigin: '50% 100%',
      ease: 'none',
      scrollTrigger: { trigger: e, start: 'top 100%', end: 'top 62%', scrub: 0.5 },
    }),
  )
  /* closing: the same orchard turns from day to night, then the lanterns come on */
  const closing = $('.ol-closing', page)
  if (closing) {
    gsap.set('.ol-dusk', { opacity: 0 })
    gsap.to('.ol-dusk', {
      opacity: 1,
      ease: 'none',
      scrollTrigger: { trigger: closing, start: 'top 58%', end: 'top 4%', scrub: 0.6 },
    })
    gsap.fromTo(
      '.ol-closing .ol-far',
      { scale: 1.25 },
      {
        scale: 1.02,
        ease: 'none',
        scrollTrigger: { trigger: closing, start: 'top bottom', end: 'bottom bottom', scrub: 0.6 },
      },
    )
    const cv = $('.ol-glow', closing),
      g = cv.getContext('2d'),
      lit = { v: 0 }
    let P = []
    const size = () => {
      cv.width = cv.offsetWidth
      cv.height = cv.offsetHeight
      let r = 99
      const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647
      P = Array.from({ length: 46 }, (_, i) => ({
        star: i < 24,
        x: rnd() * cv.width,
        y: (i < 24 ? rnd() * 0.42 : 0.42 + rnd() * 0.5) * cv.height,
        r: i < 24 ? 0.7 + rnd() * 1.2 : 1.3 + rnd() * 1.8,
        k: rnd() * 6.3,
        s: 0.6 + rnd() * 1.4,
        a: rnd(),
      }))
    }
    size()
    again.push(size)
    gsap.ticker.add((time) => {
      if (!lit.v) return
      g.clearRect(0, 0, cv.width, cv.height)
      P.forEach((p) => {
        const on = Math.max(0, Math.min(1, lit.v * 2 - p.a))
        if (!on) return
        const w = 0.55 + 0.45 * Math.sin(time * p.s * 2 + p.k)
        if (p.star) {
          g.globalAlpha = on * w
          g.fillStyle = '#fff6dc'
          g.beginPath()
          g.arc(p.x, p.y, p.r, 0, 7)
          g.fill()
        } else {
          const x = p.x + Math.sin(time * p.s * 0.5 + p.k) * 26,
            y = p.y + Math.cos(time * p.s * 0.4 + p.k) * 16,
            R = p.r * 7,
            q = g.createRadialGradient(x, y, 0, x, y, R)
          q.addColorStop(0, '#fff3b0')
          q.addColorStop(0.25, 'rgba(255,205,96,.7)')
          q.addColorStop(1, 'rgba(255,190,80,0)')
          g.globalAlpha = on * w
          g.fillStyle = q
          g.fillRect(x - R, y - R, R * 2, R * 2)
        }
      })
      g.globalAlpha = 1
    })
    gsap.to(lit, {
      v: 1,
      duration: 3,
      ease: 'none',
      scrollTrigger: { trigger: closing, start: 'top 22%', once: true },
    })
    pen($('.ol-closing h2', page), { speed: 210 })
  }
  burstCols = ['#ee7d63', '#f6c945', '#3f9c97', '#fff']
  return again
})
