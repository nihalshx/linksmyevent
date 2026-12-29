// Ink and Petal: the owner's kit (29 Dec 2026). The first half fits the couple's words into the kit's page (name
// sizes, the countdown, "Save the date", the reply's words, the photo grid). The second half is the kit's own movement,
// with the kit's numbers (its core.js and theme.js): the film, handwriting word by word, drawings that draw
// themselves stroke by stroke, the butterfly that leads one line round every date as the guest scrolls, the bicycle,
// the bouquet that grows with each tap, and the petals after a yes. The motion presets cover none of these, so none
// is used. With less motion there is no opening, nothing moves and everything shows at once.
import { prefersReducedMotion } from '@linksmyevent/motion'
import { gsap, ScrollTrigger } from '@linksmyevent/motion/scroll'

const root = document.documentElement
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s))
const calm = prefersReducedMotion()
const topOf = (el) => el.getBoundingClientRect().top + scrollY
const indic = (s) => /[\u0900-\u0d7f]/.test(s ?? '')

// ---------------------------------------------------------------- letters
// Indian scripts get their own serif and size; anything too wide or tall shrinks to fit (the kit's mount).
for (const e of $$('.ip-page h1 span, .ip-page h2, .ip-page h2 span, .ip-page h3, .ip-onames span'))
  if (indic(e.textContent) && !e.children.length) e.classList.add('ip-indic')

function fit() {
  for (const h of $$('.ip-fit')) {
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

// ---------------------------------------------------------------- the countdown: digits roll over when they change
/** The instant the day starts in the event's own time zone. */
function startOfDay(day, zone) {
  const guess = Date.parse(day + 'T00:00:00Z')
  try {
    const p = Object.fromEntries(
      new Intl.DateTimeFormat('en-US', {
        timeZone: zone,
        hourCycle: 'h23',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
        .formatToParts(new Date(guess))
        .map((x) => [x.type, x.value]),
    )
    const local = Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`)
    return guess - (local - guess)
  } catch {
    return guess - 19800000
  }
}
{
  const sec = $('.ip-countdown')
  const when = sec ? startOfDay(sec.dataset.ipDay ?? '', sec.dataset.ipZone || 'Asia/Kolkata') : NaN
  if (sec && Number.isFinite(when)) {
    const cells = $$('.ip-cell', sec)
    const tick = () => {
      const s = Math.max(0, Math.floor((when - Date.now()) / 1000))
      ;[Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60].forEach((v, i) => {
        const t = i ? String(v).padStart(2, '0') : String(v)
        const b = $('b', cells[i])
        cells[i].hidden = false
        if (b.dataset.v === t) return
        const first = b.dataset.v === undefined
        b.dataset.v = t
        const span = document.createElement('span')
        span.textContent = t
        b.replaceChildren(span)
        if (!calm && !first)
          gsap.from(span, { yPercent: -70, opacity: 0, duration: 0.35, ease: 'power2.out' })
      })
      if (Date.now() >= when) {
        sec.remove()
        clearInterval(id)
        ScrollTrigger.refresh()
      }
    }
    const id = setInterval(tick, 1000)
    tick()

    // "Save the date": an all-day calendar entry for the day, made here as the kit makes it.
    const save = $('.ip-save', sec)
    if (save) {
      save.hidden = false
      save.addEventListener('click', () => {
        const day = sec.dataset.ipDay ?? ''
        const z = (d) => d.toISOString().replace(/[-:]|\.\d+/g, '')
        const t = (s) =>
          String(s || '')
            .replace(/([\\;,])/g, '\\$1')
            .replace(/\n/g, '\\n')
        const ics = [
          'BEGIN:VCALENDAR',
          'VERSION:2.0',
          'PRODID:-//Linksmyevent//EN',
          'BEGIN:VEVENT',
          'UID:' + z(new Date(when)) + '-day@linksmyevent',
          'DTSTAMP:' + z(new Date()),
          'DTSTART;VALUE=DATE:' + day.replace(/-/g, ''),
          'DTEND;VALUE=DATE:' +
            new Date(Date.parse(day) + 864e5).toISOString().slice(0, 10).replace(/-/g, ''),
          'SUMMARY:' + t(save.dataset.ipWhat + ': ' + save.dataset.ipWho),
          'DESCRIPTION:' + t(save.dataset.ipNote),
          'END:VEVENT',
          'END:VCALENDAR',
        ].join('\r\n')
        const a = document.createElement('a')
        a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
        a.download = 'invitation.ics'
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 2000)
      })
    }
  }
}

// ---------------------------------------------------------------- photos: the kit's buttons open Linksmyevent's viewer
// The viewer opens on a tapped photo. A key press on a photo's button, the "+3" on the sixth, and "View all" pass
// the tap on to the photo itself.
{
  const grid = $('.ip-grid')
  if (grid) {
    for (const b of $$('button', grid))
      b.addEventListener('click', (e) => {
        if (!(e.target instanceof Element) || !e.target.closest('img')) $('img', b)?.click()
      })
    $('.ip-all')?.addEventListener('click', () => $('img', grid)?.click())
  }
}

// ---------------------------------------------------------------- reply saved: the kit's words take the form's place
const burstCols = ['#c65b6d', '#f3c6c4', '#7f9c74', '#e9a66b']
function burst() {
  for (let i = 0; i < 34; i++) {
    const p = document.createElement('i')
    p.className = 'ip-petal'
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
  const done = $('.ip-done')
  if (form && done && typeof MutationObserver !== 'undefined') {
    const saved = () => {
      const name = String(form.elements.name?.value ?? '').trim()
      const going = $$('input[type=radio]:checked', form).some(
        (r) => r.value === 'coming' || r.value === 'yes',
      )
      $('.ip-doneHead', done).textContent = going ? 'See you there!' : 'Thank you for telling us'
      $('.ip-doneText', done).textContent = going ? `Your reply is in, ${name}.` : `We'll miss you, ${name}.`
      form.hidden = true
      done.hidden = false
      done.focus({ preventScroll: true })
      scrollTo({ top: topOf($('.ip-reply')), behavior: 'instant' })
      ScrollTrigger.refresh()
      if (!calm) {
        gsap.from(done.children, { filter: 'blur(12px)', opacity: 0, y: 14, duration: 0.8, stagger: 0.15 })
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
    $('.ip-again', done).addEventListener('click', () => {
      done.hidden = true
      form.hidden = false
      form.elements.name?.focus()
      ScrollTrigger.refresh()
    })
    // "How many people?": the number slips in from the side the guest pressed.
    for (const b of $$('[data-step]', form))
      b.addEventListener('click', () => {
        const out = $('.ip-step input', form)
        if (!calm && out)
          gsap.fromTo(
            out,
            { y: -8 * Number(b.dataset.step), opacity: 0 },
            { y: 0, opacity: 1, duration: 0.25 },
          )
      })
    form.addEventListener('change', () => ScrollTrigger.refresh())
  }
}
for (const d of $$('.ip-faq details')) d.addEventListener('toggle', () => ScrollTrigger.refresh())

// A link that ends in #rsvp (a reminder) goes to the reply, after the opening when there is one. Only this page
// scrolls: scrollIntoView would also move the website around the phone in "Try it live".
function goFromLink() {
  const id = location.hash.slice(1)
  const el = id && document.getElementById(id)
  if (el) scrollTo({ top: topOf(el), behavior: 'auto' })
}
addEventListener('hashchange', goFromLink)

// ================================================================ movement (the kit's core.js)
/* ---------- a line through every function, drawn by the butterfly that flies along it ---------- */
function trail({ svg, mask, box, stops, guide, end = 30, loops = false, off = [37, 50] }) {
  let P
  let len = 0
  let last = 0
  let rot = 0
  let face = 1
  let cur = 0
  const lines = $$('path.ip-line', svg)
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
    const r = stops[0].offsetWidth / 2 + 7
    let p = [pts[0][0] + (loops ? 60 : 26), -4]
    let d = `M${p}`
    pts.concat([[t.offsetWidth / 2, t.offsetHeight - end]]).forEach((n, i) => {
      const lastP = i === pts.length
      if (loops && !lastP) {
        const s = n[0] < t.offsetWidth / 2 ? 1 : -1
        const a = [n[0] + s * r * 0.5, n[1] - r * 0.87]
        const k = (a[1] - p[1]) * 0.5
        d += ` C${p[0]},${p[1] + k} ${a[0] + s * 46},${a[1] - 10} ${a} A${r},${r} 0 1 ${s > 0 ? 0 : 1} ${n[0] + s * r * 0.5},${n[1] + r * 0.87}`
        p = [n[0] + s * r * 0.5, n[1] + r * 0.87]
      } else {
        const k = (n[1] - p[1]) * 0.55
        d += ` C${p[0] + (loops ? (n[0] - p[0]) * 0.3 : 0)},${p[1] + (loops ? k * 0.3 : k)} ${n[0]},${n[1] - k} ${n}`
        p = n
      }
    })
    for (const e of [mask, ...lines]) e.setAttribute('d', d)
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
    gsap.set(guide, { x: pos.x - off[0], y: pos.y - off[1] + sway, rotation: rot, scaleX: 1 })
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
  for (const el of Array.isArray(els) ? els : [els]) {
    if (!el) continue
    const leaf = el.children.length ? $$('span', el).filter((x) => !x.children.length) : [el]
    const words = []
    for (const l of leaf) {
      const t = l.textContent ?? ''
      l.setAttribute('aria-label', t)
      l.textContent = ''
      for (const w of t.split(/(\s+)/)) {
        if (!w.trim()) {
          l.append(w)
          continue
        }
        const s = document.createElement('span')
        s.className = 'ip-ink'
        s.setAttribute('aria-hidden', 'true')
        s.textContent = w
        l.append(s)
        words.push(s)
      }
    }
    const tl = gsap.timeline(now ? { delay } : { delay, scrollTrigger: { trigger: el, start, once: true } })
    words.forEach((w, i) =>
      tl.fromTo(
        w,
        { '--p': -20 },
        {
          '--p': 120,
          duration: Math.max(0.28, w.offsetWidth / speed),
          ease: 'none',
          onComplete: () => w.classList.add('ip-dry'),
        },
        i ? '>-0.06' : 0,
      ),
    )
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
      if (past.length) gsap.set(past, { clearProps: 'all' })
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

/* ---------- line drawings that draw themselves: each stroke carries its own length (data-l) ---------- */
function draw(
  svg,
  {
    dur = 2.4,
    delay = 0,
    trigger = svg,
    start = 'top 84%',
    now = false,
    paths = svg ? $$('path', svg) : [],
  } = {},
) {
  if (calm) return gsap.timeline()
  const L = paths.map((p) => {
    if (+p.dataset.l) return +p.dataset.l
    const v = p.ownerSVGElement
    const r = v.getBoundingClientRect()
    const b = v.viewBox.baseVal
    return p.getTotalLength() * Math.max(r.width / b.width, r.height / b.height) * 1.04
  })
  const all = L.reduce((a, b) => a + b, 0)
  paths.forEach((p, i) => gsap.set(p, { strokeDasharray: L[i] + 4, strokeDashoffset: L[i] + 4, opacity: 0 }))
  const tl = gsap.timeline(now ? { delay } : { delay, scrollTrigger: { trigger, start, once: true } })
  let t = 0
  paths.forEach((p, i) => {
    const d = Math.min(dur, Math.max(0.12, (L[i] / all) * dur * 2.6))
    tl.set(p, { opacity: 1 }, t).to(
      p,
      {
        strokeDashoffset: 0,
        duration: d,
        ease: 'power1.inOut',
        onComplete: () => gsap.set(p, { strokeDasharray: 'none', strokeDashoffset: 0 }),
      },
      t,
    )
    t += (L[i] / all) * dur * 0.86
  })
  return tl
}

/* ---------- opening: a closed scene, one tap, a short film, then the page ---------- */
function opening(run) {
  const o = $('.ip-opening')
  if (!o || calm) {
    o?.remove()
    run()
    if (location.hash) goFromLink()
    return
  }
  root.classList.add('ip-locked')
  if (history.scrollRestoration) history.scrollRestoration = 'manual'
  scrollTo(0, 0)
  const v = $('video', o)
  const copy = $('.ip-ocopy', o)
  const btn = $('.ip-oopen', o)
  const skip = $('.ip-oskip', o)
  const nm = $('.ip-onames', o)
  // The names shrink until they leave the couple in the picture free.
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
  gsap.from([...copy.children, btn], {
    opacity: 0,
    y: 14,
    filter: 'blur(10px)',
    duration: 0.9,
    stagger: 0.14,
    ease: 'power2.out',
    clearProps: 'filter,transform,opacity',
  })
  o.classList.add('ip-on')
  gsap.to(btn, { scale: 1.035, duration: 1.1, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: 1.6 })
  let gone = false
  let begun = false
  const leave = (fast) => {
    if (gone) return
    gone = true
    root.classList.remove('ip-locked')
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
        const h = $('.ip-page h1')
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
    // The film hands over 0.9 s before its end, while the last petals drift away.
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

function ready(go) {
  let done = false
  const run = () => {
    if (done) return
    done = true
    fit()
    const again = go() || []
    let w = innerWidth
    addEventListener('resize', () => {
      if (innerWidth !== w) {
        w = innerWidth
        fit()
        again.forEach((f) => f && f())
        ScrollTrigger.refresh()
      }
    })
    if (document.readyState !== 'complete')
      addEventListener('load', () => {
        again.forEach((f) => f && f())
        ScrollTrigger.refresh()
      })
  }
  const start = () => opening(run)
  if (document.fonts?.ready) document.fonts.ready.then(start, start)
  else start()
}

// ================================================================ this design's own scenes (the kit's theme.js)
ready(() => {
  const box = $('.ip-trail')
  const t = box
    ? trail({
        svg: $('svg', box),
        mask: $('#ip-draw path'),
        box,
        stops: $$('.ip-medal', box),
        guide: $('.ip-guide'),
        off: [24, 24],
        loops: true,
      })
    : { build: null }

  /* bouquet: the drawing is split between the functions, so each tap draws its share. The faint bouquet under it
     is the same drawing, as in the kit. */
  const posy = $('.ip-posy')
  const drawn = posy ? $('.ip-real', posy) : null
  if (drawn) {
    const ghost = drawn.cloneNode(true)
    ghost.classList.replace('ip-real', 'ip-ghost')
    drawn.before(ghost)
  }
  const real = $$('.ip-posy .ip-real path')
  const asks = $$('.ip-ask')
  if (!calm && real.length) gsap.set(real, { opacity: 0 })
  let bloom = false
  asks.forEach((b, i) =>
    b.addEventListener('click', () => {
      const open = b.getAttribute('aria-expanded') !== 'true'
      const a = $('.ip-ans', b)
      b.setAttribute('aria-expanded', String(open))
      a.hidden = !open
      ScrollTrigger.refresh()
      if (calm || !open) return
      if (!a.dataset.done) {
        a.dataset.done = '1'
        pen(a, { now: true, speed: 240 })
        draw(null, {
          now: true,
          dur: 1.7,
          trigger: b,
          paths: real.filter((p, k) => k % asks.length === i),
        })
      } else gsap.from(a, { opacity: 0, duration: 0.4 })
      if (asks.every((x) => $('.ip-ans', x).dataset.done) && !bloom) {
        bloom = true
        gsap.to('.ip-posy .ip-wash', {
          opacity: 1,
          scale: 1,
          duration: 1.8,
          delay: 1.1,
          stagger: 0.25,
          ease: 'power2.out',
        })
      }
    }),
  )
  if (calm) return [t.build]

  const soft = { opacity: 0, y: 14, filter: 'blur(6px)' }
  const tl = gsap.timeline()
  const h1 = $('.ip-cover h1')
  const hosts = $$('.ip-hosts')
  const low = $$('.ip-low > *')
  gsap.set($$('.ip-wash'), { opacity: 0, scale: 0.35 })
  if (h1) {
    gsap.set(h1, { opacity: 0 })
    draw($('.ip-cover .ip-frame'), { now: true, dur: 1.6 })
    draw($('.ip-cover .ip-lines'), { now: true, dur: 3.1, delay: 0.5 })
    tl.to(
      '.ip-cover .ip-wash',
      { opacity: 1, scale: 1, duration: 2.2, stagger: 0.35, ease: 'power2.out' },
      3.1,
    )
    if (hosts.length) tl.from(hosts, { ...soft, duration: 0.8 }, 1.5)
    tl.set(h1, { opacity: 1 }, 1.82).add(() => pen(h1, { now: true, speed: 230 }), 1.8)
    if (low.length) tl.from(low, { ...soft, duration: 0.8, stagger: 0.16 }, 3.2)
    gsap.to('.ip-cover .ip-art1', {
      rotation: 1.2,
      transformOrigin: '50% 90%',
      duration: 3.2,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inOut',
      delay: 4.5,
    })
    gsap.to('.ip-cover .ip-copy:not(.ip-low)', {
      yPercent: 22,
      ease: 'none',
      scrollTrigger: { trigger: '.ip-cover', start: 'top top', end: 'bottom top', scrub: 0.5 },
    })
  }
  if ($('.ip-guide')) {
    gsap.to('.ip-wl', {
      scaleX: 0.25,
      transformOrigin: '100% 50%',
      duration: 0.2,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inOut',
    })
    gsap.to('.ip-wr', {
      scaleX: 0.25,
      transformOrigin: '0% 50%',
      duration: 0.2,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inOut',
    })
  }
  for (const e of $$('.ip-shot')) {
    gsap.from($('img', e), {
      opacity: 0,
      scale: 1.08,
      filter: 'blur(10px)',
      duration: 1.3,
      ease: 'power2.out',
      scrollTrigger: { trigger: e, start: 'top 78%', once: true },
    })
    draw($('.ip-frame', e), { dur: 1.7, trigger: e, start: 'top 80%' })
  }
  pen($$('.ip-pen'), { speed: 250 })
  arrive($$('.ip-in'), soft)
  for (const e of $$('.ip-medal span'))
    gsap.from(e, {
      opacity: 0,
      scale: 0.6,
      duration: 0.7,
      ease: 'back.out(2)',
      scrollTrigger: { trigger: e, start: 'top 72%', once: true },
    })
  for (const q of [
    '.ip-band .ip-lines',
    '.ip-reply .ip-lines',
    '.ip-closing .ip-lines',
    '.ip-closing .ip-frame',
    '.ip-ghost',
    '.ip-road',
  ])
    if ($(q)) draw($(q), { dur: q.includes('frame') ? 1.6 : 2.5 })
  if ($('.ip-ride')) {
    draw($('.ip-roll .ip-lines'), { dur: 2.2, trigger: '.ip-ride' })
    gsap.fromTo(
      '.ip-roll',
      { xPercent: -46 },
      {
        xPercent: 46,
        ease: 'none',
        scrollTrigger: { trigger: '.ip-countdown', start: 'top 74%', end: 'bottom 22%', scrub: 0.8 },
      },
    )
    // The wheels: ten spokes each, turning about their hubs as the bicycle rides.
    const sp = $$('.ip-roll path').slice(2, 22)
    ;[120, 480].forEach((x, k) =>
      gsap.to(sp.slice(k * 10, k * 10 + 10), {
        rotation: 420,
        svgOrigin: x + ' 300',
        ease: 'none',
        scrollTrigger: { trigger: '.ip-countdown', start: 'top 74%', end: 'bottom 22%', scrub: 0.8 },
      }),
    )
    gsap.to('.ip-roll', {
      y: -2.5,
      rotation: 0.5,
      duration: 0.42,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inOut',
    })
    gsap.from('.ip-cell', {
      ...soft,
      duration: 0.8,
      stagger: 0.12,
      scrollTrigger: { trigger: '.ip-count', start: 'top 90%', once: true },
    })
  }
  pen($('.ip-closing h2'), { speed: 210 })
  return [t.build]
})
