// Silk Peacocks: the owner's kit (29 Dec 2026). The first half fits the couple's words into the kit's page (name
// sizes, the countdown, the reply's card). The second half is the kit's own movement, with the kit's numbers: the
// opening film with its music, the needles that sew each embroidery stroke by stroke (the needle paths are the
// kit's stitch.js, at the end of this file), the words written in thread, the silk panels that unroll, the light
// that slides over the silk, the stars of the night silk and the small pair of peacocks sewn on the thank-you.
// The motion presets cover none of these, so none is used. With less motion there is no opening and nothing moves.
import { prefersReducedMotion } from '@linksmyevent/motion'
import { gsap, ScrollTrigger } from '@linksmyevent/motion/scroll'

const root = document.documentElement
const one = (s, r = document) => r.querySelector(s)
const all = (s, r = document) => Array.from(r.querySelectorAll(s))
const RM = prefersReducedMotion()
const pg = one('.sp-page')
const cover = one('.sp-cover')
const topOf = (el) => el.getBoundingClientRect().top + scrollY
const indic = (s) => /[\u0900-\u0DFF]/.test(s)

// ---------------------------------------------------------------- letters
// Hindi and Malayalam words take the kit's own size and line height.
for (const e of all(
  '.sp-hosts, .sp-invite, .sp-date, .sp-tagline, .sp-count h2, .sp-storyHead, .sp-live p, .sp-fn h3, .sp-venue h3, .sp-dressList dt',
))
  if (indic(e.textContent ?? '')) e.classList.add('sp-indic')

// A long word in a function's or a place's name steps down until it fits on its line, so it never breaks in two.
function fitWords() {
  for (const e of all('.sp-fn h3, .sp-venue h3, .sp-dressList dt')) {
    e.style.fontSize = ''
    e.style.overflowWrap = 'normal'
    let s = parseFloat(getComputedStyle(e).fontSize)
    while (s > 18 && e.scrollWidth > e.clientWidth + 1) {
      s -= 1
      e.style.fontSize = s + 'px'
    }
    e.style.overflowWrap = ''
  }
}
fitWords()
document.fonts?.ready.then(fitWords)

// The names: side by side when short, one under the other when long, and shrunk until they fit (the kit's setNames).
function setNames(e, max) {
  const names = all('span:not(.sp-amp)', e).map((s) => s.textContent ?? '')
  if (names.some(indic)) e.classList.add('sp-indic')
  if (names.join('').length < 9) e.classList.add('sp-inline')
  const fit = () => {
    e.style.overflowWrap = 'normal'
    e.style.fontSize = ''
    let s = parseFloat(getComputedStyle(e).fontSize)
    if (names.some(indic)) s *= 0.72
    e.style.fontSize = s + 'px'
    const wide = () =>
      e.scrollWidth > e.clientWidth + 1 ||
      Array.from(e.children).some((c) => c.clientWidth && c.scrollWidth > c.clientWidth + 1)
    while (s > 17 && (wide() || e.offsetHeight > max)) {
      s -= 1
      e.style.fontSize = s + 'px'
    }
    e.style.overflowWrap = ''
  }
  fit()
  document.fonts?.ready.then(fit)
  addEventListener('resize', fit)
}
for (const [sel, max] of [
  ['.sp-cover .sp-names', 200],
  ['.sp-closeNames', 230],
]) {
  const e = one(sel)
  if (e) setNames(e, max)
}
// The opening shows the first letter of each name, whole (a letter may be more than one code unit).
{
  const mono = one('.sp-mono')
  const names = all('.sp-cover .sp-names span:not(.sp-amp)').map((s) => (s.textContent ?? '').trim())
  if (mono && names.every(Boolean) && names.length)
    mono.textContent = names.map((n) => Array.from(n)[0]).join(' & ')
}

// ---------------------------------------------------------------- the countdown
{
  const sec = one('.sp-count')
  const when = sec ? Date.parse(sec.dataset.spClock ?? '') : NaN
  if (sec && Number.isFinite(when)) {
    one('.sp-hms', sec).hidden = false
    const cell = {
      D: one('.sp-cdD', sec),
      H: one('.sp-cdH', sec),
      M: one('.sp-cdM', sec),
      S: one('.sp-cdS', sec),
    }
    const last = {}
    const set = (k, v) => {
      if (last[k] === v) return
      last[k] = v
      cell[k].textContent = v
    }
    const p2 = (n) => String(n).padStart(2, '0')
    const tick = () => {
      const s = Math.max(0, Math.floor((when - Date.now()) / 1000))
      set('D', String(Math.floor(s / 86400)))
      set('H', p2(Math.floor(s / 3600) % 24))
      set('M', p2(Math.floor(s / 60) % 60))
      set('S', p2(s % 60))
    }
    tick()
    setInterval(tick, 1000)
  }
}

// ---------------------------------------------------------------- reply saved: the kit's card takes the form's place
let sendReply = null
{
  const form = one('form[data-rsvp]')
  const thanks = one('.sp-thanks')
  if (form && thanks && typeof MutationObserver !== 'undefined') {
    const show = () => {
      form.hidden = true
      thanks.hidden = false
      thanks.focus({ preventScroll: true })
      scrollTo({ top: topOf(one('.sp-reply')), behavior: 'instant' })
    }
    const saved = () => {
      const name = String(form.elements.name?.value ?? '').trim()
      const coming = all('input[type=radio]:checked', form).some(
        (r) => r.value === 'coming' || r.value === 'yes',
      )
      one('.sp-thanksHead', thanks).textContent = coming ? 'See you there' : 'We’ll miss you'
      one('.sp-thanksText', thanks).textContent = coming
        ? `Thank you, ${name}. Your reply is in.`
        : `Thank you for telling us, ${name}.`
      if (sendReply) sendReply(form, show)
      else show()
    }
    // The page's own script marks the form once the reply is saved; a changed reply is saved the same way.
    let was = form.dataset.sent
    new MutationObserver(() => {
      if (form.dataset.sent === 'true' && (was !== 'true' || !form.hidden)) saved()
      was = form.dataset.sent
    }).observe(form, { attributes: true, attributeFilter: ['data-sent'] })
    form.addEventListener('submit', () => delete form.dataset.sent, true)
    one('.sp-again', thanks).addEventListener('click', () => {
      thanks.hidden = true
      form.hidden = false
      form.elements.name?.focus()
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
const op = one('.sp-opening')
if (RM || !cover || !pg) {
  op?.remove()
} else {
  ScrollTrigger.config({ ignoreMobileResize: true })
  root.classList.add('sp-move')
  const STITCH = stitches()
  const R = gsap.utils.random
  const clamp = (a, b, v) => Math.min(b, Math.max(a, v))
  const mk = (t, c, h) => {
    const e = document.createElement(t)
    e.className = c || ''
    if (h) h.append(e)
    return e
  }
  // The kit's two CSS loops ran "ease-in-out": the same curve, cubic-bezier(.42, 0, .58, 1), worked out here.
  const easeInOut = (p) => {
    let lo = 0
    let hi = 1
    for (let i = 0; i < 24; i++) {
      const t = (lo + hi) / 2
      const x = 3 * (1 - t) * (1 - t) * t * 0.42 + 3 * (1 - t) * t * t * 0.58 + t * t * t
      if (x < p) lo = t
      else hi = t
    }
    const t = (lo + hi) / 2
    return 3 * (1 - t) * t * t + t * t * t
  }
  const ink = (e, d) =>
    gsap.fromTo(
      e,
      { opacity: 0, y: 16 },
      { opacity: 1, y: 0, duration: 1.1, delay: d || 0, ease: 'power2.out', clearProps: 'transform' },
    )
  const seen = (e, fn, start) => {
    if (e) ScrollTrigger.create({ trigger: e, start: start || 'top 86%', once: true, onEnter: () => fn(e) })
  }
  const near = (e, fn) =>
    new IntersectionObserver((x) => fn(x[x.length - 1].isIntersecting), { rootMargin: '80px' }).observe(e)
  all(
    '.sp-storyText p,.sp-fn .sp-txt p,.sp-dress dt,.sp-dress dd,.sp-live p,.sp-closing .sp-date,.sp-closing .sp-tagline,.sp-hms,.sp-dial span,.sp-know details,.sp-links a,.sp-live a,.sp-venue p,.sp-venue .sp-btn,.sp-venue li,.sp-cover .sp-tagline',
  ).forEach((e) => {
    e.dataset.ink = ''
    seen(e, (x) => ink(x), 'top 90%')
  })
  const num = one('.sp-cdD')
  if (num)
    seen(num, () => {
      const v = +num.textContent
      const o = { v: v + 40 }
      gsap.to(o, {
        v,
        duration: 2.2,
        ease: 'power3.out',
        onUpdate: () => (num.textContent = Math.round(o.v)),
      })
    })
  const DPR = Math.min(devicePixelRatio || 1, 1.75)
  // pictures are unpacked quietly before they are needed, one at a time, so scrolling never waits for them
  {
    const q = all('img', pg).filter((i) => i.src)
    const next = () => {
      const i = q.shift()
      if (!i) return
      i.loading = 'eager'
      i.decode()
        .catch(() => {})
        .then(() => setTimeout(next, 30))
    }
    setTimeout(next, 500)
  }

  /* ---- opening: a still picture waits; a tap plays the film with its music, and the film melts into the page.
     seat(end) says where the picture sits: 0 fills the screen, 1 is exactly where the page shows the same thing ---- */
  function film(seat, arrive, fallback, melt) {
    if (!op) {
      arrive(0.3, false)
      if (location.hash) goFromLink()
      return
    }
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
    scrollTo(0, 0)
    root.classList.add('sp-locked')
    const tag = one('.sp-openCard')
    const film = one('.sp-film')
    const show = one('.sp-show')
    const skip = one('.sp-skip')
    const snd = one('.sp-sound')
    const first = one('.sp-still')
    let state = 0
    const K = { k: 0 }
    pg.inert = true
    const place = () => {
      const r = seat(K.k, op.clientWidth, op.clientHeight)
      show.style.width = r.w + 'px'
      show.style.height = (r.w * 16) / 9 + 'px'
      show.style.transform = 'translate3d(' + r.x + 'px,' + r.y + 'px,0)'
    }
    place()
    addEventListener('resize', place)
    const idle = gsap.fromTo(
      first,
      { scale: 1 },
      { scale: 1.03, duration: 4.5, repeat: -1, yoyo: true, ease: 'sine.inOut' },
    )
    gsap.fromTo(
      '.sp-mono',
      { opacity: 0, y: 14 },
      { opacity: 1, y: 0, duration: 1.2, delay: 0.4, ease: 'power2.out' },
    )
    gsap.fromTo(
      '.sp-openCard .sp-tap',
      { opacity: 0, y: 14 },
      { opacity: 1, y: 0, duration: 1.1, delay: 0.9, ease: 'power2.out' },
    )
    const finish = () => {
      film.pause()
      film.removeAttribute('src')
      film.load()
      op.remove()
      removeEventListener('resize', place)
      ScrollTrigger.refresh()
    }
    const leave = (d, cut) => {
      if (state === 3) return
      state = 3
      gsap.ticker.remove(watch)
      pg.inert = false
      root.classList.remove('sp-locked')
      op.style.pointerEvents = 'none'
      op.style.background = 'none'
      gsap.to(skip, { opacity: 0, duration: 0.4, onComplete: () => (skip.hidden = true) })
      arrive(d * 0.35, !cut)
      gsap.to(show, {
        opacity: 0,
        duration: d,
        ease: 'sine.inOut',
        onComplete: () => {
          ScrollTrigger.refresh()
          if (location.hash) goFromLink()
        },
      })
      const over = () => {
        if (!snd.isConnected) return
        gsap.to(snd, { opacity: 0, duration: 0.5 })
        gsap.delayedCall(0.6, finish)
      }
      if (cut || film.paused) {
        gsap.to(film, { volume: 0, duration: d, ease: 'none' })
        gsap.delayedCall(d, over)
      } else {
        snd.style.pointerEvents = 'auto'
        film.addEventListener('ended', over)
        gsap.delayedCall(4, over)
      }
    }
    const watch = () => {
      const t = film.currentTime
      const D = film.duration || 8
      if (t < 0.04) return
      if (state === 1) {
        state = 2
        gsap.to(film, { opacity: 1, duration: 0.4, ease: 'none' })
        gsap.to(K, {
          k: 1,
          duration: 2.4,
          delay: Math.max(0, D * 0.52 - t),
          ease: 'sine.inOut',
          onUpdate: place,
        })
      }
      if (t > D * 0.87 || film.ended) leave(melt || 1)
    }
    const fail = () => {
      if (state !== 1) return
      film.pause()
      snd.hidden = true
      fallback(show, first, leave)
    }
    const paint = () => {
      snd.textContent = film.muted ? 'Sound off' : 'Sound on'
      snd.setAttribute('aria-pressed', String(!film.muted))
    }
    tag.addEventListener('click', () => {
      if (state) return
      state = 1
      tag.style.pointerEvents = 'none'
      idle.kill()
      gsap.killTweensOf(['.sp-mono', '.sp-openCard .sp-tap'])
      gsap.to(first, { scale: 1, duration: 0.4, ease: 'sine.out' })
      gsap.to(tag, { opacity: 0, duration: 0.55, ease: 'sine.inOut' })
      skip.hidden = false
      snd.hidden = false
      gsap.from([skip, snd], { opacity: 0, duration: 0.6, delay: 0.5 })
      gsap.ticker.add(watch)
      // The kit's own default: the music plays. A phone that will not play sound gets the film without it.
      film.muted = false
      paint()
      const p = film.play()
      if (p)
        p.catch(() => {
          film.muted = true
          paint()
          const q = film.play()
          if (q) q.catch(fail)
        })
      setTimeout(fail, 4500)
    })
    snd.addEventListener('click', () => {
      film.muted = !film.muted
      paint()
    })
    skip.addEventListener('click', () => leave(0.7, true))
  }

  /* ---- the reply card folds down into the thank-you; "after" adds the design's own goodbye ---- */
  let folding = false
  const reply = (after) => {
    sendReply = (fm, done) => {
      if (folding) return
      folding = true
      const host = one('.sp-reply')
      const th = one('.sp-thanks')
      const h0 = fm.offsetHeight
      const top0 = fm.getBoundingClientRect().top
      const docTop = top0 + scrollY
      const base = host.getBoundingClientRect().top + scrollY
      th.style.cssText = 'position:absolute;visibility:hidden;width:' + fm.offsetWidth + 'px'
      th.hidden = false
      const h1 = th.offsetHeight
      th.hidden = true
      th.style.cssText = ''
      root.style.overflowAnchor = 'none'
      const kids = Array.from(fm.children)
      const o = { p: 0 }
      const top1 = docTop - base
      document.activeElement?.blur?.()
      gsap
        .timeline()
        .to(kids, { opacity: 0, duration: 0.5, ease: 'sine.inOut' }, 0)
        .set(fm, { height: h0, overflow: 'hidden', paddingBottom: 0 }, 0.5)
        .to(
          o,
          {
            p: 1,
            duration: 1.3,
            ease: 'power2.inOut',
            onUpdate: () => {
              const p = o.p
              fm.style.height = h0 + (h1 - h0) * p + 'px'
              scrollTo(0, docTop - (top0 + (top1 - top0) * p))
            },
          },
          0.5,
        )
        .add(() => {
          done()
          folding = false
          gsap.set(kids, { clearProps: 'opacity' })
          gsap.set(fm, { clearProps: 'height,overflow,paddingBottom' })
          root.style.overflowAnchor = ''
          gsap.delayedCall(1.4, ScrollTrigger.refresh)
          gsap.set(['.sp-thanksHead', '.sp-thanksText', '.sp-again'], { opacity: 0 })
          after(th)
        }, 1.85)
    }
  }

  /* ---- a needle with its thread: one small picture that only moves, so it costs the phone nothing ---- */
  function needle(host, color) {
    const s = mk('div', 'sp-needle', host)
    const NS = 'http://www.w3.org/2000/svg'
    const svg = document.createElementNS(NS, 'svg')
    svg.setAttribute('width', '92')
    svg.setAttribute('height', '60')
    svg.setAttribute('viewBox', '-6 -30 92 60')
    for (const a of [
      {
        d: 'M4 7Q24 11 48 6',
        stroke: '#4b3a24',
        'stroke-opacity': '.22',
        'stroke-width': '5',
        'stroke-linecap': 'round',
        fill: 'none',
      },
      {
        d: 'M1 1C10 13 30 15 40 0',
        fill: 'none',
        stroke: color,
        'stroke-width': '1.7',
        'stroke-linecap': 'round',
      },
      { d: 'M0 0L30 -2.1Q43 -3.4 45 0Q43 3.4 30 2.1Z', fill: '#c9a14a' },
      { d: 'M1 -.2L40 -1.6', stroke: '#fff3cf', 'stroke-width': '.9' },
      { d: 'M36 0H42', stroke: '#7a5a1e', 'stroke-width': '1.3', 'stroke-linecap': 'round' },
    ]) {
      const p = document.createElementNS(NS, 'path')
      for (const k in a) p.setAttribute(k, a[k])
      svg.append(p)
    }
    s.append(svg)
    let a = -0.8
    let px = null
    let py = 0
    return {
      el: s,
      to: (x, y, dx, dy, tm, k) => {
        if (px === null) {
          px = x
          py = y
        }
        px += (x - px) * 0.5
        py += (y - py) * 0.5
        const want = -0.85 + clamp(-0.35, 0.35, dx * 0.012)
        a += (want - a) * 0.08
        const up = Math.abs(Math.sin(tm * 8 + (k || 0)))
        s.style.transform =
          'translate3d(' +
          (px + up * 4).toFixed(1) +
          'px,' +
          (py - up * 9).toFixed(1) +
          'px,0) rotate(' +
          (a * 57.3).toFixed(1) +
          'deg)'
      },
      gone: () => gsap.to(s, { opacity: 0, duration: 0.6, onComplete: () => s.remove() }),
    }
  }

  /* ---- sewing: two needles follow the picture and lay the embroidery down stroke by stroke.
     Only the new stitches are drawn in each frame, never the whole picture ---- */
  const DUST = '#17606b'
  function sew(img, key, secs, color) {
    const S = STITCH[key]
    if (!S || !img) return null
    const box = mk('div', 'sp-sewbox ' + img.className)
    const src = img.getAttribute('src')
    img.before(box)
    box.append(img)
    img.className = ''
    img.loading = 'eager'
    const cv = mk('canvas', '', box)
    const c = cv.getContext('2d')
    const ready = img.decode().catch(() => {})
    img.style.opacity = 0.1
    let W0 = 0
    // the thread colours are mixed well before the needle arrives, while the phone is idle
    function set() {
      if (W0) return
      W0 = img.clientWidth
      const h = img.clientHeight
      const p = document.createElement('canvas')
      p.width = cv.width = Math.round(W0 * DPR)
      p.height = cv.height = Math.round(h * DPR)
      if (!p.width || !p.height || !img.naturalWidth) return
      p.getContext('2d').drawImage(img, 0, 0, p.width, p.height)
      c.strokeStyle = c.createPattern(p, 'no-repeat')
      c.lineCap = c.lineJoin = 'round'
      c.lineWidth = ((S.s * W0) / S.w) * DPR * 1.7
    }
    new IntersectionObserver(
      (e, ob) => {
        if (!e[e.length - 1].isIntersecting) return
        ob.disconnect()
        ready.then(() => {
          if (window.requestIdleCallback) requestIdleCallback(set, { timeout: 500 })
          else setTimeout(set, 60)
        })
      },
      { rootMargin: '1100px 0px' },
    ).observe(box)
    return {
      box,
      play: (delay, end) => {
        ready.then(() => {
          set()
          const w = W0
          const k = w / S.w
          const d = DPR
          const far = S.s * 4
          const hands = S.t.map((t, i) => ({
            t,
            n: t.length / 2,
            i: 0,
            nd: needle(box, i ? color[1] : color[0]),
          }))
          const o = { p: 0 }
          hands.forEach((q) =>
            gsap.fromTo(q.nd.el, { opacity: 0 }, { opacity: 1, duration: 0.5, delay: delay || 0 }),
          )
          const step = () => {
            hands.forEach((q, j) => {
              const f = o.p * (q.n - 1)
              const n = Math.floor(f)
              const t = q.t
              if (q.i < n) {
                c.beginPath()
                c.moveTo(t[q.i * 2] * k * d, t[q.i * 2 + 1] * k * d)
                while (q.i < n) {
                  const a = q.i * 2
                  const b = a + 2
                  if (Math.hypot(t[b] - t[a], t[b + 1] - t[a + 1]) > far)
                    c.moveTo(t[b] * k * d, t[b + 1] * k * d)
                  c.lineTo(t[b] * k * d + 0.01, t[b + 1] * k * d)
                  q.i++
                }
                c.stroke()
              }
              const a2 = Math.min(q.n - 1, n) * 2
              const b2 = Math.min(q.n - 1, n + 1) * 2
              const r = f - n
              q.nd.to(
                (t[a2] + (t[b2] - t[a2]) * r) * k,
                (t[a2 + 1] + (t[b2 + 1] - t[a2 + 1]) * r) * k,
                t[b2] - t[a2],
                0,
                gsap.ticker.time,
                j * 1.7,
              )
            })
          }
          gsap.to(o, {
            p: 1,
            duration: secs,
            delay: delay || 0,
            ease: 'sine.inOut',
            onUpdate: step,
            onComplete: () => {
              hands.forEach((q) => q.nd.gone())
              box.classList.add('sp-sewn')
              gsap.to(img, { opacity: 1, duration: 0.9 })
              gsap.to(cv, {
                opacity: 0,
                duration: 0.9,
                delay: 0.5,
                onComplete: () => {
                  cv.remove()
                  cv.width = 1
                  if (end) end()
                },
              })
              life(box, S, k, src)
            },
          })
        })
      },
    }
  }
  // afterwards the gold thread sparkles and light runs over the stitches, only while the picture is on screen.
  // The kit ran these two loops as CSS animations; here GSAP runs them with the same times and curves.
  function life(box, S, k, src) {
    const T = S.t[0].concat(S.t[1])
    const loops = []
    for (let i = 0; i < 7; i++) {
      const e = mk('i', 'sp-glint', box)
      const move = () => {
        const j = Math.floor((Math.random() * T.length) / 2)
        e.style.left = T[j * 2] * k + 'px'
        e.style.top = T[j * 2 + 1] * k + 'px'
      }
      move()
      const D = R(2.6, 4.4)
      const tl = gsap
        .timeline({ repeat: -1, paused: true, onRepeat: move })
        .set(e, { opacity: 0, scale: 0, rotation: 0 }, 0)
        .to(e, { opacity: 1, scale: 1.1, rotation: 45, duration: D * 0.2, ease: 'none' }, D * 0.55)
        .to(e, { opacity: 0, scale: 0, rotation: 90, duration: D * 0.25, ease: 'none' }, D * 0.75)
      tl.time((i * 0.55) % D)
      loops.push(tl)
    }
    const sh = mk('div', 'sp-shine', box)
    sh.style.webkitMaskImage = sh.style.maskImage = 'url(' + src + ')'
    const bar = mk('i', '', sh)
    loops.push(
      gsap
        .timeline({ repeat: -1, paused: true })
        .fromTo(
          bar,
          { xPercent: -130 },
          { xPercent: 330, duration: 6.5 * 0.48, ease: easeInOut },
          6.5 * 0.52,
        ),
    )
    near(box, (v) => {
      box.classList.toggle('sp-lit', v)
      loops.forEach((t) => t.paused(!v))
    })
  }

  /* ---- words are written in thread, with the needle running ahead ---- */
  function write(e, d, withNeedle) {
    const t = Math.min(2.6, 1.2 + (e.textContent ?? '').length * 0.05)
    gsap.fromTo(
      e,
      { '--sp-wipe': '0%' },
      {
        '--sp-wipe': '140%',
        duration: t,
        delay: d || 0,
        ease: 'sine.inOut',
        onComplete: () => e.classList.add('sp-done'),
      },
    )
    if (!withNeedle) return t
    const host = mk('div', 'sp-wn', e.parentNode)
    host.style.cssText =
      'position:absolute;left:' +
      e.offsetLeft +
      'px;top:' +
      e.offsetTop +
      'px;width:' +
      e.offsetWidth +
      'px;height:' +
      e.offsetHeight +
      'px'
    const rg = document.createRange()
    rg.selectNodeContents(e)
    const b = rg.getBoundingClientRect()
    const a = host.getBoundingClientRect()
    const x0 = b.left - a.left
    const w = b.width
    const wh = e.offsetHeight
    const y = wh * 0.62
    const n = needle(host, DUST)
    const o = { p: 0 }
    gsap.from(n.el, { opacity: 0, duration: 0.3, delay: d || 0 })
    gsap.to(o, {
      p: 1,
      duration: t * 0.82,
      delay: (d || 0) + t * 0.06,
      ease: 'sine.inOut',
      onUpdate: () => n.to(x0 + w * o.p, y + Math.sin(o.p * w * 0.16) * wh * 0.17, 6, 0, gsap.ticker.time),
      onComplete: () => {
        n.gone()
        gsap.delayedCall(0.8, () => host.remove())
      },
    })
    return t
  }
  all('.sp-page h2,.sp-fn h3,.sp-venue h3,.sp-names').forEach((e) => {
    e.dataset.write = ''
    e.style.setProperty('--sp-wipe', '0%')
  })
  const nm = one('.sp-cover .sp-names')
  const parts = all('span', nm)
  nm.style.setProperty('--sp-wipe', '140%')
  nm.classList.add('sp-done')
  parts.forEach((e) => {
    e.dataset.write = ''
    e.style.setProperty('--sp-wipe', '0%')
  })
  all('.sp-page h2:not(.sp-thanksHead)').forEach((e) => {
    if (!e.closest('form')) seen(e, () => write(e, 0, true), e.matches('.sp-names') ? 'top 80%' : 'top 86%')
  })

  /* ---- the embroideries ---- */
  const birds = sew(one('.sp-birds'), 'birds', 6.5, ['#17606b', '#a5505c'])
  const wr = sew(one('.sp-wreath'), 'wreath', 5, ['#17606b', '#7d8f5e'])
  const pa = sew(one('.sp-palace img'), 'palace', 6, ['#2f8792', '#c08a5a'])
  if (wr) seen(wr.box, () => wr.play(0), 'top 62%')
  if (pa) seen(pa.box, () => pa.play(0), 'top 74%')
  const INKS = {
    v1: ['#e0a92e', '#6f8a56'],
    v2: ['#6f8a56', '#c9566a'],
    v3: ['#d9574a', '#5a2346'],
    v4: ['#d98d9a', '#c9a14a'],
    v5: ['#3f5f7d', '#c9a14a'],
  }
  all('.sp-fn').forEach((f) => {
    const im = one('.sp-prop img', f)
    const k = im.getAttribute('src').replace(/.*\/(v\d).*/, '$1')
    const s = sew(im, k, 4.6, INKS[k] || INKS.v1)
    const h = one('h3', f)
    seen(
      f,
      () => {
        if (s) s.play(0)
        write(h, 1.5, true)
      },
      'top 66%',
    )
  })

  /* ---- silk panels unroll ---- */
  function unroll(e, start) {
    if (!e) return
    const w = mk('div', 'sp-unroll')
    const a = mk('div', 'sp-ua', w)
    e.before(w)
    a.append(e)
    const r = mk('div', 'sp-roller', w)
    gsap.set(a, { yPercent: -100 })
    gsap.set(e, { yPercent: 100 })
    r.style.opacity = 0
    a.style.overflow = 'hidden'
    seen(
      w,
      () => {
        const t = clamp(1.7, 3.2, w.offsetHeight / 330)
        const h = w.offsetHeight
        const E = 'power2.inOut'
        gsap.to(r, { opacity: 1, duration: 0.25 })
        const hd = e.matches('.sp-venue') ? one('h3', e) : e.matches('form') ? one('h2', e) : null
        if (hd) write(hd, t * 0.28)
        gsap.to(a, { yPercent: 0, duration: t, ease: E })
        gsap.to(e, { yPercent: 0, duration: t, ease: E })
        gsap.fromTo(
          r,
          { y: -14, scaleY: 1.25 },
          {
            y: h - 16,
            scaleY: 0.5,
            duration: t,
            ease: E,
            onComplete: () => {
              a.style.overflow = ''
              gsap.set([a, e], { clearProps: 'transform' })
              w.classList.add('sp-flat')
              gsap.to(r, { opacity: 0, duration: 0.4, onComplete: () => r.remove() })
            },
          },
        )
      },
      start || 'top 78%',
    )
  }
  unroll(one('.sp-cover .sp-portrait'), 'top 74%')
  all('.sp-venue').forEach((v) => unroll(v))
  unroll(one('.sp-form'), 'top 70%')
  if (one('.sp-spools'))
    gsap.fromTo(
      '.sp-spools',
      { xPercent: -70, rotation: -24, opacity: 0 },
      {
        xPercent: 0,
        rotation: 0,
        opacity: 1,
        duration: 1.9,
        ease: 'power3.out',
        scrollTrigger: { trigger: '.sp-dress', start: 'top 72%' },
      },
    )
  const fig = one('.sp-storyFig')
  if (fig) {
    gsap.fromTo(
      fig,
      { rotation: -5, y: 60, opacity: 0 },
      {
        rotation: 0,
        y: 0,
        opacity: 1,
        duration: 1.6,
        ease: 'power3.out',
        scrollTrigger: { trigger: fig, start: 'top 84%' },
      },
    )
    gsap.fromTo(
      '.sp-storyPhoto',
      { scale: 1.18 },
      {
        scale: 1,
        ease: 'none',
        scrollTrigger: { trigger: fig, start: 'top bottom', end: 'bottom top', scrub: 1 },
      },
    )
    fig.style.overflow = 'hidden'
  }
  all('.sp-album figure').forEach((b, i) => {
    gsap.fromTo(
      b,
      { opacity: 0, y: 60, rotation: i % 2 ? 5 : -5 },
      {
        opacity: 1,
        y: 0,
        rotation: 0,
        duration: 1.5,
        ease: 'power3.out',
        scrollTrigger: { trigger: b, start: 'top 92%' },
      },
    )
    gsap.fromTo(
      b.firstElementChild,
      { scale: 1.16 },
      {
        scale: 1,
        ease: 'none',
        scrollTrigger: { trigger: b, start: 'top bottom', end: 'bottom top', scrub: 1 },
      },
    )
  })

  /* ---- light slides over the silk as the guest scrolls ---- */
  {
    const sh = mk('div', 'sp-sheen')
    let sx = 0
    let lx = -1
    pg.prepend(sh)
    gsap.ticker.add((tm) => {
      sx += (Math.sin(scrollY * 0.003) * 30 + Math.sin(tm * 0.3) * 6 - sx) * 0.07
      if (Math.abs(sx - lx) < 0.03) return
      lx = sx
      sh.style.transform = 'translate3d(' + sx.toFixed(2) + '%,0,0)'
    })
  }

  /* ---- the night silk ---- */
  const close = one('.sp-closing')
  if (close) {
    const st = mk('canvas', 'sp-stars', close)
    const sc = st.getContext('2d')
    const P = []
    let on = false
    near(close, (v) => (on = v))
    for (let i = 0; i < 46; i++)
      P.push({ x: Math.random(), y: Math.random() * 0.8 + 0.06, f: R(0, 6), s: R(0.7, 2), z: R(1.5, 4.2) })
    gsap.ticker.add((tm) => {
      if (!on) return
      const w = close.clientWidth
      const h = close.clientHeight
      const d = Math.min(DPR, 1.5)
      if (st.width !== Math.round(w * d)) {
        st.width = Math.round(w * d)
        st.height = Math.round(h * d)
      }
      sc.setTransform(d, 0, 0, d, 0, 0)
      sc.clearRect(0, 0, w, h)
      sc.strokeStyle = '#ffe2a0'
      sc.lineWidth = 1.1
      sc.lineCap = 'round'
      P.forEach((p) => {
        const a = Math.max(0, Math.sin(tm * p.s + p.f))
        if (a < 0.05) return
        sc.globalAlpha = a * 0.95
        const z = p.z * (0.6 + 0.5 * a)
        const x = p.x * w
        const y = p.y * h
        sc.beginPath()
        sc.moveTo(x - z, y)
        sc.lineTo(x + z, y)
        sc.moveTo(x, y - z)
        sc.lineTo(x, y + z)
        sc.moveTo(x - z * 0.5, y - z * 0.5)
        sc.lineTo(x + z * 0.5, y + z * 0.5)
        sc.moveTo(x + z * 0.5, y - z * 0.5)
        sc.lineTo(x - z * 0.5, y + z * 0.5)
        sc.stroke()
      })
    })
    gsap.fromTo(
      '.sp-night img',
      { scale: 1.16, yPercent: -3 },
      {
        scale: 1,
        yPercent: 0,
        ease: 'none',
        scrollTrigger: { trigger: close, start: 'top bottom', end: 'bottom bottom', scrub: 1 },
      },
    )
  }

  /* ---- after a reply, a small pair of peacocks is sewn on the thank-you ---- */
  reply((th) => {
    let im = one('.sp-tiny', th)
    if (im) (im.closest('.sp-sewbox') ?? im).remove()
    im = mk('img', 'sp-tiny')
    im.src = th.dataset.spBirds ?? ''
    im.alt = ''
    th.prepend(im)
    const s = sew(im, 'birds', 3.4, ['#17606b', '#a5505c'])
    if (s) s.play(0.2)
    const h = one('.sp-thanksHead')
    h.classList.remove('sp-done')
    h.style.opacity = 1
    h.style.setProperty('--sp-wipe', '0%')
    write(h, 1.2)
    ink(one('.sp-thanksText'), 2)
    ink(one('.sp-again'), 2.4)
  })

  /* ---- opening: a tied silk bundle falls open onto the page's own silk ---- */
  const arrive = (t) => {
    gsap.set('.sp-cover .sp-hosts,.sp-invite,.sp-cover .sp-date', { opacity: 0 })
    all('.sp-cover .sp-hosts').forEach((e) => ink(e, t))
    let d = t + 0.3
    parts.forEach((p) => {
      d += write(p, d, !p.matches('.sp-amp')) * 0.62
    })
    ink(one('.sp-invite'), d + 0.2)
    ink(one('.sp-cover .sp-date'), d + 0.5)
    if (birds) birds.play(d * 0.55)
  }
  gsap.set('.sp-cover .sp-hosts,.sp-invite,.sp-cover .sp-date', { opacity: 0 })
  if (birds) one('img', birds.box).style.opacity = 0
  film(
    (k, w, h) => {
      const W = Math.max(w, (h * 9) / 16) * (1 + 0.06 * k)
      return { x: (w - W) / 2, y: (h - (W * 16) / 9) / 2, w: W }
    },
    (t) => {
      arrive(t)
      if (birds) gsap.to(one('img', birds.box), { opacity: 0.1, duration: 1.4, delay: t + 0.4 })
    },
    (show, first, leave) => {
      gsap.to(first, { scale: 2.6, opacity: 0, duration: 2, ease: 'power2.in' })
      gsap.delayedCall(1, () => leave(1.2, true))
    },
    1.7,
  )
  // A panel that opens or a choice in the form moves what lies below it.
  for (const n of ['change', 'toggle', 'click'])
    document.addEventListener(
      n,
      (e) => {
        if (e.target.closest?.('details,form,.sp-again')) setTimeout(() => ScrollTrigger.refresh(), 60)
      },
      true,
    )
  addEventListener('load', () => ScrollTrigger.refresh())
  document.fonts?.ready.then(() => ScrollTrigger.refresh())
}

// ================================================================ the needle paths (the kit's stitch.js)
// Where the needle goes for each embroidered picture. Made once from the artwork: w and h are the picture's size
// in the path's own units, s the width of a stitch, t the two needles' paths as x, y pairs.
function stitches() {
  return {
    birds: {
      w: 400,
      h: 364,
      s: 9.5,
      t: [
        [
          119, 352, 104, 342, 99, 334, 114, 346, 123, 343, 129, 352, 143, 342, 133, 345, 126, 335, 116, 333,
          106, 335, 103, 327, 90, 319, 91, 310, 100, 319, 107, 318, 113, 326, 125, 326, 133, 328, 137, 335,
          147, 335, 155, 335, 154, 325, 144, 327, 137, 322, 129, 317, 119, 320, 114, 312, 104, 312, 102, 301,
          91, 302, 86, 292, 94, 294, 106, 296, 107, 301, 120, 299, 123, 310, 135, 312, 147, 318, 156, 321,
          161, 327, 172, 327, 175, 317, 166, 318, 163, 312, 152, 312, 142, 312, 138, 303, 126, 303, 121, 291,
          114, 293, 100, 289, 89, 285, 91, 270, 95, 277, 106, 278, 108, 286, 119, 284, 129, 284, 134, 294,
          143, 293, 147, 299, 155, 303, 163, 304, 168, 312, 179, 312, 185, 316, 187, 304, 176, 302, 171, 293,
          163, 293, 152, 293, 146, 284, 140, 286, 134, 278, 122, 277, 113, 278, 109, 269, 98, 268, 98, 260,
          103, 261, 116, 259, 118, 268, 126, 270, 138, 269, 141, 278, 151, 277, 155, 284, 168, 285, 181, 294,
          189, 293, 186, 285, 176, 286, 173, 279, 162, 277, 155, 271, 149, 269, 134, 262, 125, 262, 118, 255,
          107, 254, 115, 246, 126, 247, 127, 250, 139, 251, 142, 262, 150, 258, 162, 261, 166, 269, 174, 267,
          194, 268, 183, 270, 166, 253, 155, 252, 146, 251, 143, 243, 134, 245, 131, 234, 120, 236, 109, 234,
          113, 229, 123, 228, 133, 230, 138, 233, 146, 233, 147, 244, 164, 245, 169, 243, 177, 253, 166, 236,
          157, 237, 153, 228, 141, 229, 127, 221, 131, 211, 138, 218, 150, 222, 156, 221, 162, 224, 171, 228,
          176, 235, 180, 228, 178, 220, 166, 222, 161, 211, 149, 214, 144, 213, 139, 203, 105, 194, 99, 187,
          93, 187, 95, 177, 104, 181, 129, 187, 147, 201, 157, 204, 166, 203, 171, 212, 178, 211, 184, 221,
          189, 212, 188, 203, 175, 203, 161, 193, 153, 198, 133, 178, 122, 179, 107, 168, 102, 169, 97, 164,
          100, 154, 107, 161, 113, 160, 128, 172, 172, 193, 179, 194, 190, 195, 195, 204, 199, 195, 195, 186,
          186, 189, 177, 187, 168, 179, 130, 160, 125, 163, 119, 151, 109, 152, 82, 140, 72, 136, 65, 129, 76,
          127, 86, 127, 92, 139, 101, 136, 105, 145, 113, 145, 122, 143, 129, 153, 138, 155, 140, 161, 152,
          162, 161, 163, 167, 168, 174, 171, 181, 175, 173, 163, 168, 153, 156, 152, 151, 153, 145, 144, 133,
          143, 128, 138, 117, 139, 110, 135, 104, 128, 95, 128, 89, 120, 79, 118, 85, 114, 93, 112, 99, 119,
          111, 120, 116, 128, 124, 128, 132, 130, 138, 138, 147, 135, 152, 145, 177, 152, 185, 151, 196, 152,
          187, 145, 182, 143, 169, 144, 165, 138, 156, 136, 153, 128, 143, 127, 126, 118, 122, 120, 114, 112,
          105, 112, 103, 102, 88, 102, 79, 105, 110, 102, 117, 103, 126, 108, 134, 111, 139, 119, 147, 118,
          155, 123, 163, 128, 170, 126, 175, 137, 199, 129, 179, 129, 176, 122, 169, 120, 160, 112, 142, 111,
          138, 102, 124, 96, 114, 95, 103, 94, 104, 78, 110, 87, 126, 88, 131, 95, 142, 93, 147, 104, 166,
          103, 170, 111, 180, 111, 195, 119, 200, 112, 185, 103, 177, 101, 162, 96, 152, 96, 137, 87, 124, 80,
          114, 77, 110, 73, 101, 71, 116, 72, 142, 75, 167, 85, 179, 95, 192, 95, 195, 107, 202, 96, 194, 85,
          184, 88, 176, 88, 173, 78, 161, 80, 158, 72, 138, 54, 143, 61, 150, 63, 166, 71, 173, 70, 180, 78,
          187, 79, 201, 80, 184, 71, 182, 58, 171, 63, 158, 57, 149, 55, 162, 47, 165, 54, 177, 57, 185, 54,
          190, 65, 199, 65, 193, 54, 190, 47, 182, 44, 170, 47, 165, 35, 177, 39, 200, 45,
        ],
        [
          315, 343, 306, 342, 288, 352, 284, 345, 290, 334, 299, 335, 310, 334, 318, 321, 312, 322, 304, 327,
          297, 327, 279, 336, 271, 334, 249, 333, 262, 334, 266, 327, 276, 327, 286, 326, 289, 317, 301, 319,
          303, 310, 313, 312, 325, 301, 322, 298, 320, 302, 310, 305, 299, 302, 296, 311, 286, 310, 283, 321,
          272, 320, 258, 320, 256, 328, 248, 327, 240, 319, 251, 318, 256, 310, 262, 312, 276, 312, 283, 302,
          287, 301, 293, 293, 304, 291, 314, 292, 319, 286, 327, 286, 313, 277, 306, 286, 302, 289, 292, 287,
          284, 296, 275, 294, 270, 302, 261, 302, 245, 310, 241, 310, 232, 320, 229, 309, 232, 304, 243, 302,
          254, 301, 257, 293, 268, 291, 270, 285, 281, 287, 297, 275, 305, 277, 308, 270, 317, 266, 313, 259,
          303, 262, 300, 272, 289, 267, 284, 276, 274, 278, 265, 274, 262, 286, 252, 286, 248, 294, 239, 295,
          229, 295, 231, 286, 242, 286, 245, 280, 257, 276, 259, 269, 271, 268, 280, 268, 286, 260, 294, 262,
          303, 251, 308, 251, 324, 243, 318, 236, 312, 243, 303, 241, 292, 244, 290, 252, 278, 252, 277, 262,
          266, 260, 253, 268, 240, 268, 240, 278, 225, 285, 225, 268, 233, 273, 248, 260, 256, 261, 263, 252,
          268, 252, 276, 245, 287, 245, 300, 234, 310, 239, 315, 228, 318, 222, 307, 219, 305, 229, 294, 228,
          289, 236, 280, 234, 271, 238, 265, 244, 258, 243, 252, 251, 244, 256, 241, 244, 248, 245, 252, 239,
          259, 238, 266, 230, 276, 227, 285, 229, 290, 220, 298, 216, 305, 212, 318, 203, 310, 202, 298, 203,
          296, 209, 287, 210, 279, 222, 271, 218, 261, 221, 258, 227, 248, 229, 241, 237, 233, 235, 227, 228,
          238, 227, 242, 221, 252, 221, 268, 212, 279, 210, 291, 203, 297, 197, 301, 193, 315, 196, 310, 186,
          300, 188, 285, 196, 272, 196, 269, 205, 261, 202, 257, 210, 246, 209, 237, 212, 234, 219, 225, 220,
          218, 212, 230, 211, 232, 203, 242, 202, 253, 203, 257, 194, 271, 187, 280, 190, 295, 181, 305, 177,
          308, 171, 299, 170, 289, 167, 275, 175, 267, 177, 246, 195, 238, 193, 225, 193, 220, 202, 216, 202,
          210, 193, 219, 194, 233, 187, 245, 187, 261, 169, 286, 161, 296, 162, 302, 151, 323, 147, 327, 136,
          318, 135, 295, 149, 291, 152, 279, 153, 268, 161, 236, 180, 229, 178, 222, 184, 213, 183, 220, 177,
          224, 173, 235, 168, 239, 164, 246, 160, 256, 159, 263, 150, 269, 153, 275, 146, 285, 145, 310, 134,
          313, 128, 309, 121, 303, 128, 296, 129, 289, 140, 284, 135, 271, 141, 258, 146, 251, 153, 242, 153,
          234, 153, 227, 160, 223, 152, 247, 147, 262, 138, 267, 129, 285, 128, 291, 119, 301, 121, 303, 111,
          312, 112, 322, 97, 298, 100, 293, 109, 285, 114, 281, 118, 270, 123, 257, 129, 249, 132, 235, 137,
          229, 146, 218, 144, 209, 144, 204, 154, 217, 136, 223, 137, 229, 130, 237, 127, 240, 119, 253, 121,
          260, 120, 266, 113, 275, 112, 277, 102, 306, 92, 313, 96, 318, 86, 328, 87, 313, 76, 309, 86, 298,
          88, 295, 97, 284, 97, 277, 97, 273, 104, 261, 105, 254, 113, 246, 112, 235, 111, 233, 122, 225, 120,
          204, 119, 219, 112, 229, 115, 233, 102, 241, 102, 250, 106, 257, 93, 267, 98, 270, 86, 280, 88, 291,
          89, 296, 81, 301, 72, 283, 79, 276, 79, 267, 79, 260, 90, 248, 96, 239, 97, 214, 100, 208, 112, 203,
          104, 211, 95, 217, 99, 227, 94, 233, 88, 241, 89, 246, 78, 257, 80, 270, 71, 280, 75, 284, 65, 280,
          54, 277, 64, 268, 63, 260, 70, 253, 72, 244, 72, 239, 81, 228, 77, 221, 85, 216, 86, 206, 88, 212,
          81, 223, 71, 233, 71, 246, 63, 273, 52, 257, 45, 243, 56, 233, 56, 226, 64, 218, 64, 214, 67, 203,
          71, 211, 63, 224, 52, 240, 49, 247, 46, 240, 39, 232, 47, 220, 47, 208, 48, 202, 54, 214, 39, 224,
          38, 217, 28, 209, 28,
        ],
      ],
    },
    wreath: {
      w: 400,
      h: 400,
      s: 9.5,
      t: [
        [
          195, 38, 190, 45, 199, 45, 195, 56, 189, 62, 200, 63, 195, 69, 185, 72, 178, 62, 182, 52, 178, 46,
          169, 46, 176, 54, 167, 62, 176, 71, 178, 78, 165, 70, 163, 61, 166, 56, 156, 54, 162, 46, 150, 63,
          159, 69, 149, 88, 151, 82, 144, 77, 147, 72, 137, 72, 142, 64, 126, 62, 133, 62, 128, 69, 132, 79,
          139, 89, 131, 94, 129, 84, 123, 79, 121, 72, 104, 79, 114, 81, 109, 87, 119, 87, 123, 94, 128, 103,
          121, 105, 114, 97, 104, 97, 100, 88, 93, 96, 97, 101, 109, 103, 105, 116, 113, 111, 110, 121, 99,
          120, 96, 113, 89, 104, 76, 111, 86, 111, 92, 121, 95, 128, 104, 126, 98, 138, 87, 138, 83, 130, 75,
          130, 81, 118, 83, 139, 85, 145, 90, 152, 82, 153, 76, 144, 61, 152, 73, 153, 77, 162, 84, 161, 89,
          170, 80, 170, 69, 169, 69, 161, 60, 171, 59, 160, 52, 169, 54, 179, 66, 178, 75, 179, 85, 178, 79,
          185, 73, 186, 62, 187, 52, 186, 48, 194, 57, 195, 68, 196, 77, 194, 83, 196, 82, 203, 77, 213, 73,
          205, 66, 214, 60, 204, 58, 213, 65, 222, 70, 217, 82, 218, 85, 213, 74, 225, 67, 228, 57, 228, 70,
          234, 80, 235, 83, 245, 76, 245, 70, 252, 74, 260, 81, 252, 91, 253, 103, 251, 96, 261, 85, 259, 80,
          270, 76, 278, 85, 279, 90, 266, 99, 266, 100, 260, 111, 269, 103, 276, 97, 278, 90, 286, 95, 295,
          101, 286, 108, 287, 113, 279, 117, 286, 114, 292, 107, 296, 109, 303, 100, 298, 110, 319, 105, 309,
          114, 310, 121, 303, 123, 296, 132, 293, 125, 305, 125, 312, 120, 319, 124, 327, 128, 319, 135, 311,
          138, 301, 146, 305, 143, 311, 137, 317, 142, 328, 151, 327, 147, 319, 154, 318, 151, 312, 165, 320,
          164, 327, 156, 336, 166, 334, 172, 330, 175, 319, 179, 311, 183, 317, 182, 326, 177, 338, 181, 344,
          193, 343, 184, 333, 190, 329, 196, 317, 198, 326, 195, 335, 200, 344,
        ],
        [
          204, 38, 209, 46, 205, 57, 210, 63, 202, 71, 211, 69, 220, 64, 214, 52, 218, 45, 229, 50, 233, 53,
          221, 54, 228, 61, 223, 69, 234, 72, 239, 62, 243, 54, 237, 46, 250, 52, 248, 62, 243, 72, 244, 78,
          257, 80, 251, 72, 262, 69, 255, 64, 267, 60, 278, 64, 273, 70, 266, 77, 265, 87, 273, 86, 276, 77,
          280, 72, 288, 72, 295, 78, 284, 78, 290, 87, 279, 87, 274, 94, 280, 105, 287, 104, 284, 94, 296, 95,
          302, 86, 305, 79, 308, 88, 313, 97, 304, 94, 299, 104, 296, 111, 299, 118, 305, 111, 306, 104, 320,
          102, 321, 111, 312, 113, 317, 119, 310, 119, 305, 127, 307, 134, 316, 128, 323, 129, 328, 121, 335,
          111, 330, 127, 326, 138, 319, 136, 321, 145, 335, 141, 348, 152, 339, 152, 327, 151, 322, 164, 319,
          169, 326, 167, 332, 162, 337, 170, 340, 162, 351, 180, 350, 170, 341, 178, 332, 177, 323, 177, 338,
          186, 347, 186, 355, 185, 361, 194, 352, 195, 340, 195, 330, 194, 323, 192, 328, 203, 332, 211, 337,
          202, 342, 211, 347, 201, 352, 212, 347, 219, 338, 217, 328, 220, 323, 212, 322, 228, 333, 229, 342,
          226, 352, 230, 339, 237, 325, 238, 318, 232, 314, 242, 321, 243, 330, 252, 333, 247, 335, 261, 323,
          259, 317, 253, 309, 253, 306, 260, 313, 262, 319, 271, 328, 269, 333, 276, 321, 278, 313, 278, 306,
          269, 298, 268, 291, 277, 305, 278, 308, 286, 319, 282, 313, 295, 310, 305, 306, 295, 300, 287, 289,
          286, 286, 297, 294, 294, 300, 304, 304, 313, 293, 310, 285, 312, 291, 300, 279, 303, 274, 292, 272,
          303, 276, 310, 282, 318, 291, 317, 284, 327, 270, 320, 266, 309, 261, 302, 258, 310, 261, 321, 269,
          330, 252, 336, 259, 327, 246, 327, 252, 318, 240, 317, 239, 326, 242, 336, 238, 343, 234, 334, 227,
          326, 234, 319, 222, 318, 218, 328, 221, 334, 218, 347, 229, 343, 215, 355, 209, 343, 216, 336, 210,
          326, 217, 321, 205, 320, 201, 336, 204, 353,
        ],
      ],
    },
    v1: {
      w: 400,
      h: 400,
      s: 9.5,
      t: [
        [
          138, 319, 104, 309, 99, 301, 105, 296, 109, 301, 119, 303, 124, 309, 147, 320, 155, 318, 182, 333,
          192, 335, 198, 344, 200, 327, 186, 326, 176, 319, 164, 318, 160, 309, 154, 309, 142, 312, 137, 302,
          128, 302, 122, 294, 116, 292, 106, 278, 108, 289, 120, 284, 128, 287, 133, 295, 142, 295, 159, 301,
          167, 302, 171, 309, 180, 310, 187, 321, 193, 318, 200, 308, 189, 310, 187, 303, 175, 302, 171, 296,
          161, 294, 153, 294, 147, 284, 138, 285, 135, 278, 123, 279, 113, 279, 109, 270, 98, 270, 97, 250,
          104, 260, 114, 264, 117, 268, 129, 270, 137, 269, 144, 278, 150, 277, 157, 284, 167, 284, 182, 294,
          190, 293, 195, 299, 198, 295, 192, 287, 183, 287, 174, 287, 171, 275, 163, 280, 157, 269, 147, 268,
          125, 260, 119, 251, 108, 251, 106, 244, 96, 244, 84, 244, 80, 236, 71, 236, 69, 218, 79, 227, 84,
          228, 92, 234, 99, 235, 111, 246, 142, 261, 165, 270, 175, 269, 179, 276, 192, 277, 200, 277, 194,
          268, 186, 269, 180, 261, 173, 262, 167, 252, 155, 254, 149, 252, 143, 246, 130, 238, 109, 238, 103,
          229, 96, 229, 93, 222, 79, 217, 77, 210, 85, 213, 93, 208, 100, 220, 109, 220, 113, 226, 123, 226,
          131, 229, 138, 237, 146, 235, 150, 243, 162, 243, 172, 245, 179, 251, 187, 253, 190, 259, 199, 262,
          195, 253, 190, 246, 180, 241, 165, 233, 152, 235, 154, 228, 141, 226, 130, 220, 119, 220, 114, 213,
          105, 212, 98, 204, 89, 205, 79, 203, 76, 193, 74, 189, 85, 196, 96, 191, 110, 203, 119, 201, 123,
          211, 135, 212, 138, 222, 146, 219, 154, 222, 163, 229, 172, 228, 176, 236, 185, 236, 197, 237, 199,
          244, 199, 230, 191, 228, 180, 226, 176, 221, 166, 219, 161, 212, 150, 211, 141, 213, 137, 204, 131,
          203, 123, 195, 114, 193, 105, 198, 99, 186, 84, 179, 74, 177, 73, 169, 82, 172, 95, 179, 107, 178,
          108, 185, 119, 189, 130, 185, 132, 194, 143, 195, 148, 204, 156, 203, 167, 203, 172, 214, 181, 211,
          183, 220, 192, 217, 201, 212, 190, 209, 185, 202, 177, 207, 162, 194, 150, 195, 147, 185, 138, 185,
          135, 180, 125, 178, 115, 178, 109, 170, 98, 168, 96, 161, 86, 163, 73, 161, 72, 154, 75, 147, 81,
          152, 89, 155, 100, 151, 107, 163, 116, 161, 118, 168, 132, 170, 145, 177, 152, 176, 156, 188, 164,
          188, 172, 193, 180, 194, 190, 194, 193, 203, 198, 193, 195, 188, 183, 187, 175, 185, 172, 178, 164,
          177, 157, 170, 146, 171, 138, 171, 133, 160, 123, 162, 120, 152, 109, 151, 96, 144, 83, 145, 82,
          135, 84, 128, 89, 138, 99, 136, 105, 144, 115, 144, 122, 142, 131, 153, 138, 153, 143, 162, 155,
          160, 159, 160, 164, 171, 177, 169, 178, 178, 192, 174, 200, 177, 196, 168, 185, 168, 179, 164, 172,
          161, 165, 151, 156, 153, 147, 153, 141, 145, 133, 147, 131, 137, 118, 137, 108, 136, 104, 127, 96,
          129, 100, 120, 108, 119, 114, 128, 124, 129, 131, 129, 136, 136, 147, 134, 152, 145, 161, 145, 175,
          152, 185, 153, 190, 160, 200, 162, 195, 153, 191, 143, 181, 146, 171, 146, 165, 137, 158, 138, 152,
          126, 143, 131, 130, 121, 116, 122, 114, 108, 105, 110, 107, 103, 121, 103, 124, 115, 135, 112, 137,
          119, 146, 121, 157, 121, 163, 128, 171, 130, 177, 139, 186, 137, 195, 135, 197, 146, 199, 129, 187,
          128, 180, 127, 172, 120, 168, 121, 161, 112, 153, 108, 142, 113, 139, 107, 130, 104, 124, 97, 127,
          87, 134, 99, 142, 96, 148, 106, 157, 106, 165, 104, 171, 113, 182, 110, 184, 121, 194, 118, 201,
          113, 191, 111, 187, 104, 177, 103, 160, 96, 151, 97, 148, 86, 138, 87, 144, 78, 151, 81, 160, 90,
          166, 88, 173, 95, 179, 96, 191, 94, 192, 102, 201, 95, 195, 88, 186, 87, 177, 86, 170, 78, 168, 71,
          175, 70, 180, 80, 188, 78, 199, 83, 196, 71, 186, 74, 190, 62, 201, 63,
        ],
        [
          315, 310, 226, 338, 234, 336, 258, 320, 270, 319, 281, 318, 282, 311, 298, 302, 308, 302, 310, 296,
          304, 296, 298, 294, 287, 301, 274, 310, 266, 308, 257, 308, 252, 319, 242, 319, 227, 326, 211, 335,
          207, 338, 211, 328, 217, 329, 223, 319, 232, 319, 237, 310, 245, 310, 274, 302, 275, 295, 286, 292,
          289, 287, 300, 286, 311, 285, 314, 277, 321, 266, 308, 268, 305, 278, 297, 275, 281, 285, 270, 287,
          265, 291, 256, 292, 251, 303, 243, 305, 232, 300, 227, 309, 217, 311, 213, 316, 205, 319, 210, 311,
          215, 302, 225, 303, 229, 295, 235, 294, 247, 294, 259, 288, 266, 276, 273, 277, 285, 276, 290, 268,
          300, 268, 304, 262, 313, 251, 299, 251, 296, 259, 284, 261, 279, 268, 261, 266, 254, 277, 247, 277,
          240, 285, 234, 287, 218, 293, 210, 293, 202, 301, 206, 286, 216, 285, 225, 285, 228, 281, 239, 277,
          252, 270, 268, 260, 287, 252, 304, 245, 316, 245, 329, 234, 334, 231, 315, 228, 309, 239, 298, 236,
          238, 262, 232, 270, 223, 269, 204, 267, 214, 271, 217, 261, 229, 259, 233, 251, 244, 256, 255, 252,
          258, 245, 266, 247, 269, 238, 280, 238, 295, 227, 304, 229, 309, 220, 317, 216, 334, 212, 337, 203,
          329, 202, 322, 211, 315, 209, 306, 210, 298, 222, 290, 218, 284, 229, 277, 227, 267, 229, 260, 237,
          252, 235, 246, 245, 238, 244, 227, 246, 224, 254, 216, 254, 212, 260, 205, 252, 212, 247, 216, 243,
          234, 237, 243, 236, 248, 229, 256, 229, 258, 221, 269, 221, 280, 218, 286, 210, 293, 209, 299, 204,
          310, 203, 320, 203, 323, 196, 334, 194, 332, 178, 328, 185, 315, 194, 305, 194, 295, 195, 289, 206,
          281, 206, 277, 210, 265, 212, 252, 220, 242, 217, 237, 225, 229, 227, 222, 236, 214, 234, 202, 235,
          206, 226, 221, 226, 224, 218, 233, 219, 237, 212, 250, 212, 257, 210, 262, 203, 272, 203, 278, 192,
          285, 196, 299, 185, 308, 184, 314, 182, 325, 177, 326, 169, 320, 169, 308, 171, 305, 178, 288, 184,
          279, 183, 272, 186, 267, 198, 258, 193, 253, 205, 241, 202, 233, 201, 230, 208, 217, 211, 213, 220,
          205, 219, 211, 208, 214, 202, 223, 203, 227, 194, 239, 195, 246, 198, 255, 184, 262, 190, 267, 179,
          289, 169, 299, 169, 305, 161, 313, 160, 323, 160, 327, 155, 324, 146, 309, 154, 299, 153, 296, 160,
          287, 162, 279, 169, 270, 170, 260, 172, 255, 175, 246, 175, 242, 188, 234, 185, 217, 198, 209, 195,
          206, 207, 206, 187, 214, 188, 222, 185, 242, 169, 252, 170, 270, 160, 275, 162, 281, 155, 289, 152,
          292, 144, 305, 145, 312, 145, 318, 138, 313, 128, 306, 135, 302, 134, 284, 146, 275, 144, 271, 154,
          261, 151, 256, 160, 246, 162, 238, 163, 232, 171, 225, 172, 211, 178, 204, 171, 212, 170, 218, 161,
          225, 160, 233, 155, 244, 153, 251, 152, 257, 145, 267, 148, 271, 135, 279, 135, 288, 139, 295, 126,
          305, 131, 308, 119, 303, 113, 300, 122, 292, 122, 287, 130, 273, 129, 266, 128, 263, 136, 250, 139,
          248, 146, 239, 147, 224, 150, 213, 153, 208, 162, 206, 153, 207, 148, 218, 143, 228, 146, 232, 138,
          242, 136, 247, 130, 256, 129, 271, 125, 279, 123, 285, 112, 296, 114, 301, 104, 289, 103, 281, 105,
          278, 113, 268, 115, 262, 118, 250, 118, 245, 119, 239, 130, 231, 130, 223, 137, 214, 137, 203, 137,
          211, 126, 219, 127, 224, 122, 233, 122, 235, 114, 246, 113, 257, 108, 260, 104, 273, 104, 276, 94,
          287, 98, 295, 95, 278, 89, 275, 88, 268, 96, 255, 98, 250, 104, 243, 105, 233, 105, 227, 110, 219,
          111, 212, 119, 204, 118, 207, 110, 214, 105, 226, 102, 236, 97, 247, 95, 254, 87, 259, 85, 267, 80,
          273, 78, 248, 80, 241, 88, 234, 85, 228, 96, 218, 92, 209, 97, 207, 101, 208, 86, 215, 89, 225, 88,
          226, 80, 236, 75, 247, 72, 255, 69, 235, 73, 226, 71, 217, 79, 206, 77, 204, 69, 214, 71, 221, 65,
          209, 64,
        ],
      ],
    },
    v2: {
      w: 400,
      h: 411,
      s: 9.5,
      t: [
        [
          200, 361, 194, 351, 199, 342, 195, 337, 199, 326, 200, 245, 190, 326, 185, 336, 188, 343, 182, 350,
          187, 360, 169, 361, 181, 360, 172, 351, 180, 344, 173, 335, 193, 235, 192, 243, 171, 345, 165, 352,
          162, 360, 155, 369, 164, 374, 158, 385, 161, 396, 153, 375, 147, 369, 156, 353, 152, 345, 164, 343,
          186, 252, 143, 342, 137, 352, 134, 362, 136, 367, 129, 365, 132, 377, 125, 378, 118, 368, 123, 362,
          132, 343, 176, 253, 180, 243, 185, 235, 130, 336, 119, 336, 123, 345, 114, 345, 107, 352, 111, 357,
          109, 367, 100, 372, 103, 376, 95, 377, 90, 385, 106, 344, 108, 335, 114, 325, 171, 243, 177, 236,
          109, 318, 104, 324, 93, 328, 97, 337, 88, 337, 94, 345, 81, 350, 73, 354, 66, 360, 47, 359, 59, 359,
          52, 351, 61, 350, 68, 343, 77, 344, 70, 335, 80, 335, 75, 327, 83, 326, 93, 318, 98, 319, 164, 242,
          166, 235, 97, 303, 90, 302, 84, 311, 75, 310, 79, 317, 73, 318, 67, 327, 56, 326, 63, 335, 57, 344,
          49, 345, 43, 334, 45, 329, 44, 319, 53, 320, 63, 320, 56, 313, 65, 312, 72, 304, 84, 305, 84, 291,
          153, 243, 157, 237, 83, 274, 81, 286, 71, 286, 75, 292, 66, 293, 55, 295, 62, 303, 51, 301, 41, 301,
          48, 309, 39, 311, 36, 317, 25, 319, 14, 300, 23, 303, 28, 294, 33, 304, 38, 291, 42, 283, 43, 293,
          54, 286, 60, 284, 68, 278, 76, 277, 105, 262, 110, 253, 160, 229, 165, 221, 98, 252, 76, 259, 60,
          280, 52, 270, 48, 274, 38, 277, 19, 292, 14, 285, 35, 270, 38, 263, 42, 269, 45, 263, 73, 254, 82,
          253, 86, 244, 95, 245, 107, 245, 157, 219, 89, 239, 77, 245, 56, 243, 52, 254, 47, 244, 42, 253, 31,
          252, 27, 262, 23, 254, 21, 244, 23, 236, 28, 243, 34, 239, 38, 244, 41, 237, 60, 234, 78, 227, 106,
          230, 162, 212, 93, 219, 80, 218, 52, 222, 49, 226, 37, 227, 29, 228, 19, 228, 14, 236, 10, 228, 6,
          222, 10, 211, 12, 220, 16, 209, 25, 221, 28, 209, 42, 219, 48, 215, 76, 210, 103, 211, 156, 201, 90,
          201, 82, 205, 54, 202, 25, 203, 18, 194, 12, 201, 11, 195, 5, 205, 12, 185, 24, 187, 33, 188, 57,
          193, 75, 196, 105, 192, 168, 204, 111, 186, 99, 185, 94, 186, 83, 186, 38, 176, 33, 172, 27, 180,
          24, 168, 18, 178, 14, 169, 8, 178, 3, 168, 9, 163, 17, 162, 28, 160, 39, 161, 45, 169, 72, 170, 75,
          179, 85, 179, 95, 177, 104, 178, 163, 193, 100, 167, 91, 168, 78, 170, 68, 159, 60, 152, 51, 154,
          42, 152, 39, 144, 34, 152, 27, 142, 27, 153, 19, 145, 10, 145, 27, 135, 26, 127, 31, 138, 44, 136,
          45, 145, 54, 133, 110, 168, 120, 168, 71, 135, 60, 139, 58, 128, 46, 126, 42, 120, 38, 129, 32, 120,
          33, 106, 46, 104, 37, 112, 47, 111, 57, 111, 53, 120, 62, 120, 70, 119, 66, 128, 124, 162, 159, 178,
          126, 153, 76, 109, 67, 112, 62, 103, 52, 102, 57, 95, 48, 94, 38, 96, 33, 87, 58, 77, 62, 88, 67,
          96, 75, 95, 72, 105, 81, 102, 86, 114, 97, 113, 131, 147, 138, 150, 143, 143, 98, 103, 92, 103, 86,
          98, 83, 87, 71, 85, 75, 80, 67, 79, 73, 70, 62, 72, 58, 64, 67, 46, 72, 53, 64, 63, 76, 63, 78, 70,
          89, 70, 82, 79, 96, 80, 89, 87, 110, 100, 138, 138, 163, 164, 144, 129, 129, 105, 118, 104, 125, 99,
          114, 96, 110, 89, 104, 81, 98, 71, 95, 64, 87, 60, 89, 55, 80, 52, 87, 47, 77, 45, 82, 37, 92, 36,
          98, 38, 94, 47, 105, 45, 100, 54, 111, 53, 104, 64, 117, 66, 109, 71, 121, 71, 113, 79, 124, 78,
          116, 85, 129, 86, 133, 96, 148, 120, 162, 144, 161, 127, 154, 112, 146, 103, 142, 97, 135, 86, 132,
          83, 130, 71, 120, 57, 114, 46, 111, 39, 115, 29, 107, 32, 120, 39, 125, 39, 123, 47, 134, 46, 126,
          55, 137, 54, 142, 62, 134, 73, 143, 81, 150, 87, 149, 94, 155, 103, 162, 109, 162, 93, 157, 87, 152,
          79, 156, 70, 149, 63, 150, 57, 145, 47, 146, 40, 138, 38, 142, 30, 156, 21, 150, 29, 160, 38, 152,
          47, 163, 44, 156, 56, 162, 63, 169, 70, 162, 78, 169, 84, 175, 87, 182, 80, 173, 77, 172, 62, 175,
          55, 165, 51, 170, 44, 165, 38, 171, 32, 161, 27, 165, 20, 174, 22, 184, 18, 177, 38, 186, 38, 181,
          46, 187, 55, 186, 71, 188, 79, 185, 88, 197, 98, 195, 86, 197, 79, 195, 70, 200, 62, 191, 62, 199,
          48, 194, 45, 194, 37, 201, 28, 194, 21, 198, 12, 189, 10,
        ],
        [
          202, 351, 204, 335, 206, 326, 215, 336, 209, 342, 215, 351, 207, 359, 230, 377, 230, 359, 225, 351,
          218, 347, 205, 235, 209, 245, 230, 343, 235, 343, 238, 360, 244, 369, 239, 375, 248, 380, 243, 385,
          252, 371, 246, 360, 248, 345, 213, 253, 251, 336, 256, 342, 261, 353, 255, 360, 267, 359, 262, 367,
          272, 372, 269, 376, 277, 377, 285, 379, 278, 370, 275, 362, 266, 343, 262, 336, 223, 253, 218, 241,
          215, 237, 276, 327, 272, 335, 279, 335, 287, 342, 282, 351, 283, 362, 290, 366, 299, 370, 296, 376,
          290, 336, 284, 328, 280, 318, 227, 245, 223, 235, 284, 312, 290, 320, 301, 320, 298, 326, 305, 327,
          302, 338, 306, 334, 315, 345, 329, 352, 338, 353, 332, 345, 320, 345, 326, 337, 318, 334, 324, 326,
          312, 325, 309, 320, 306, 310, 296, 311, 299, 303, 239, 244, 232, 236, 295, 293, 306, 293, 309, 301,
          314, 311, 322, 314, 319, 322, 329, 318, 332, 328, 337, 335, 346, 333, 342, 340, 352, 326, 346, 318,
          338, 317, 339, 309, 329, 309, 330, 301, 319, 300, 323, 294, 313, 295, 311, 286, 299, 284, 229, 228,
          305, 277, 316, 274, 318, 287, 327, 285, 332, 292, 342, 298, 339, 301, 345, 302, 358, 301, 360, 312,
          372, 293, 359, 292, 355, 282, 353, 293, 347, 289, 339, 284, 334, 279, 322, 276, 318, 267, 311, 266,
          288, 252, 280, 253, 238, 228, 234, 216, 285, 243, 309, 253, 326, 268, 338, 270, 341, 281, 350, 267,
          361, 281, 367, 286, 370, 277, 351, 260, 343, 260, 337, 251, 328, 251, 313, 246, 305, 245, 295, 245,
          290, 236, 286, 226, 301, 236, 308, 235, 331, 245, 341, 246, 346, 249, 350, 241, 356, 254, 367, 234,
          360, 247, 357, 236, 348, 240, 339, 236, 333, 229, 327, 235, 314, 226, 228, 212, 241, 210, 299, 219,
          309, 221, 337, 218, 340, 226, 362, 228, 369, 227, 380, 212, 374, 219, 363, 218, 363, 208, 356, 220,
          332, 210, 285, 211, 280, 200, 290, 202, 298, 203, 310, 204, 327, 205, 339, 205, 368, 203, 375, 204,
          378, 195, 365, 186, 358, 193, 332, 196, 315, 195, 285, 194, 233, 203, 300, 189, 309, 184, 326, 184,
          350, 180, 361, 176, 371, 180, 375, 169, 379, 162, 371, 164, 368, 172, 363, 163, 354, 170, 352, 161,
          348, 170, 336, 172, 315, 179, 305, 180, 286, 175, 298, 169, 307, 170, 325, 161, 340, 165, 346, 152,
          357, 154, 360, 146, 365, 152, 371, 146, 374, 154, 380, 150, 374, 139, 356, 137, 353, 147, 349, 137,
          341, 144, 333, 146, 330, 154, 315, 164, 304, 160, 288, 168, 283, 169, 230, 196, 273, 172, 313, 145,
          342, 129, 351, 129, 359, 101, 352, 111, 342, 113, 347, 122, 335, 122, 327, 121, 333, 125, 322, 129,
          321, 137, 309, 135, 306, 148, 295, 145, 273, 163, 270, 163, 235, 187, 255, 164, 288, 137, 300, 138,
          305, 129, 312, 127, 309, 119, 316, 119, 322, 109, 330, 110, 338, 105, 350, 102, 341, 97, 351, 95,
          349, 87, 335, 85, 333, 96, 321, 94, 329, 105, 317, 105, 314, 109, 304, 113, 298, 117, 294, 130, 287,
          125, 265, 152, 229, 180, 253, 154, 278, 121, 289, 117, 299, 113, 302, 103, 311, 106, 306, 96, 312,
          95, 324, 85, 323, 78, 328, 54, 335, 65, 323, 64, 317, 70, 315, 77, 304, 77, 309, 90, 298, 88, 293,
          94, 288, 106, 289, 113, 274, 113, 270, 122, 266, 129, 257, 144, 232, 167, 246, 143, 261, 119, 266,
          113, 269, 103, 279, 105, 288, 97, 289, 90, 292, 81, 298, 67, 308, 65, 312, 63, 308, 54, 316, 53,
          314, 46, 320, 38, 308, 28, 309, 35, 297, 40, 303, 47, 294, 44, 299, 54, 289, 55, 295, 62, 284, 63,
          290, 72, 284, 72, 285, 79, 274, 78, 279, 87, 270, 89, 275, 95, 264, 98, 262, 107, 243, 139, 232,
          155, 232, 160, 239, 131, 243, 122, 249, 111, 252, 103, 255, 95, 261, 88, 267, 77, 274, 73, 277, 62,
          280, 55, 286, 43, 291, 42, 273, 31, 281, 38, 273, 36, 276, 48, 266, 45, 271, 54, 264, 53, 267, 61,
          262, 71, 252, 79, 250, 87, 245, 102, 236, 114, 228, 148, 229, 127, 233, 106, 239, 96, 242, 87, 246,
          82, 252, 69, 256, 64, 258, 46, 260, 38, 254, 28, 267, 29, 248, 31, 253, 38, 246, 39, 246, 47, 238,
          45, 242, 54, 234, 62, 232, 87, 225, 95, 228, 112, 217, 97, 221, 87, 225, 70, 227, 64, 223, 54, 233,
          56, 225, 28, 236, 28, 231, 20, 224, 20, 223, 38, 213, 38, 221, 47, 213, 54, 217, 63, 215, 70, 213,
          89, 208, 96, 203, 86, 208, 82, 204, 70, 208, 62, 205, 55, 212, 46, 206, 38, 205, 19, 214, 21,
        ],
      ],
    },
    v3: {
      w: 400,
      h: 400,
      s: 9.5,
      t: [
        [
          81, 319, 76, 309, 85, 309, 95, 313, 104, 310, 100, 303, 90, 301, 81, 303, 102, 293, 116, 300, 130,
          310, 160, 311, 138, 302, 124, 301, 123, 294, 112, 293, 51, 251, 59, 260, 66, 262, 80, 269, 90, 269,
          103, 278, 135, 292, 149, 302, 156, 305, 167, 300, 185, 303, 171, 295, 161, 295, 116, 276, 110, 269,
          100, 267, 94, 261, 87, 263, 74, 260, 72, 250, 61, 253, 59, 245, 52, 236, 61, 238, 66, 244, 77, 244,
          80, 251, 90, 252, 102, 254, 104, 262, 113, 263, 119, 270, 126, 270, 135, 266, 180, 293, 190, 297,
          193, 301, 200, 295, 194, 285, 186, 287, 146, 269, 133, 259, 124, 260, 120, 253, 109, 252, 104, 241,
          93, 245, 82, 246, 78, 237, 70, 237, 67, 226, 59, 230, 62, 219, 71, 218, 78, 227, 85, 227, 89, 234,
          102, 236, 115, 244, 122, 244, 127, 253, 137, 252, 140, 260, 155, 260, 188, 278, 202, 275, 194, 268,
          183, 270, 180, 261, 170, 262, 156, 252, 146, 251, 145, 244, 133, 244, 128, 235, 120, 236, 109, 236,
          106, 229, 96, 227, 88, 221, 82, 219, 67, 213, 58, 213, 56, 197, 60, 204, 72, 204, 79, 214, 84, 209,
          96, 210, 100, 221, 107, 216, 114, 228, 133, 228, 136, 234, 147, 235, 150, 245, 161, 245, 169, 243,
          174, 251, 186, 252, 191, 261, 203, 259, 196, 253, 190, 242, 180, 246, 166, 236, 156, 238, 152, 225,
          141, 225, 123, 219, 121, 220, 112, 210, 106, 212, 100, 203, 90, 204, 82, 203, 74, 196, 65, 197, 60,
          186, 57, 176, 69, 181, 71, 188, 81, 183, 86, 195, 95, 193, 109, 203, 121, 204, 123, 214, 132, 211,
          135, 222, 149, 221, 158, 220, 162, 228, 171, 228, 178, 237, 185, 235, 194, 239, 200, 245, 199, 226,
          190, 229, 180, 228, 175, 220, 164, 219, 160, 213, 151, 212, 145, 211, 137, 203, 128, 202, 124, 198,
          114, 195, 103, 195, 98, 185, 92, 185, 87, 181, 76, 179, 65, 170, 56, 160, 67, 164, 73, 169, 79, 169,
          91, 170, 95, 179, 104, 178, 110, 186, 120, 189, 129, 187, 130, 195, 140, 193, 149, 204, 157, 201,
          166, 202, 172, 215, 181, 210, 183, 220, 194, 218, 200, 210, 192, 213, 187, 202, 177, 203, 161, 194,
          150, 193, 148, 186, 138, 188, 130, 177, 124, 179, 113, 180, 110, 168, 98, 171, 96, 159, 88, 163, 78,
          161, 71, 152, 80, 145, 83, 153, 90, 151, 99, 155, 103, 163, 115, 160, 118, 169, 128, 169, 141, 178,
          150, 176, 157, 188, 164, 187, 170, 193, 182, 194, 192, 194, 195, 203, 198, 196, 195, 187, 185, 185,
          176, 187, 172, 177, 161, 176, 158, 168, 145, 170, 139, 168, 131, 161, 122, 162, 118, 152, 110, 152,
          96, 144, 84, 142, 84, 137, 86, 129, 90, 137, 103, 135, 102, 144, 112, 146, 125, 144, 126, 153, 140,
          149, 143, 160, 154, 160, 161, 159, 165, 172, 177, 169, 179, 175, 189, 178, 199, 178, 193, 170, 185,
          172, 183, 162, 170, 162, 165, 152, 157, 152, 148, 153, 143, 145, 132, 144, 128, 136, 119, 137, 107,
          137, 102, 128, 95, 126, 90, 121, 100, 120, 109, 119, 114, 128, 124, 127, 133, 129, 138, 136, 148,
          134, 153, 146, 162, 146, 184, 153, 191, 162, 200, 159, 196, 155, 192, 146, 178, 147, 171, 141, 167,
          135, 155, 136, 154, 128, 143, 131, 131, 120, 118, 119, 113, 113, 105, 112, 111, 103, 119, 105, 124,
          114, 134, 112, 138, 119, 145, 121, 157, 121, 159, 128, 184, 136, 191, 136, 201, 146, 199, 129, 191,
          125, 166, 121, 144, 115, 130, 104, 124, 97, 113, 96, 149, 107, 195, 120, 200, 114,
        ],
        [
          323, 313, 312, 310, 327, 303, 320, 300, 307, 303, 298, 300, 282, 303, 290, 302, 306, 294, 301, 284,
          284, 294, 274, 295, 271, 301, 261, 302, 239, 310, 232, 304, 246, 305, 266, 294, 311, 269, 326, 253,
          324, 260, 311, 259, 305, 260, 299, 270, 291, 269, 286, 276, 275, 276, 268, 277, 246, 293, 237, 295,
          226, 292, 223, 306, 215, 302, 205, 305, 209, 293, 220, 295, 248, 277, 259, 280, 262, 270, 268, 270,
          280, 270, 286, 260, 292, 262, 298, 252, 308, 252, 315, 255, 323, 246, 336, 244, 335, 235, 331, 227,
          328, 233, 319, 234, 314, 244, 304, 244, 294, 244, 287, 253, 283, 256, 278, 262, 265, 263, 252, 269,
          242, 269, 213, 286, 203, 285, 212, 277, 223, 270, 234, 268, 237, 262, 247, 261, 259, 260, 261, 252,
          273, 250, 274, 244, 286, 245, 301, 234, 310, 236, 312, 229, 322, 225, 327, 217, 332, 212, 319, 222,
          308, 217, 303, 227, 293, 229, 289, 233, 281, 236, 271, 236, 267, 244, 258, 245, 252, 253, 240, 252,
          232, 253, 226, 263, 219, 259, 202, 269, 209, 260, 214, 252, 224, 252, 228, 246, 241, 243, 246, 243,
          253, 234, 261, 236, 265, 226, 275, 225, 283, 227, 290, 219, 297, 219, 305, 212, 313, 210, 324, 210,
          326, 202, 339, 203, 344, 194, 348, 186, 337, 190, 334, 194, 323, 195, 320, 202, 306, 203, 299, 203,
          297, 212, 286, 210, 282, 223, 272, 220, 261, 222, 255, 228, 248, 229, 242, 237, 232, 236, 218, 243,
          209, 246, 203, 252, 205, 235, 214, 235, 225, 240, 231, 228, 239, 228, 242, 222, 250, 221, 266, 214,
          276, 210, 281, 204, 290, 204, 294, 192, 305, 196, 314, 195, 320, 186, 327, 186, 334, 176, 344, 177,
          345, 172, 337, 168, 327, 171, 325, 178, 314, 179, 308, 187, 299, 186, 284, 195, 276, 194, 270, 205,
          262, 204, 258, 212, 250, 210, 239, 211, 236, 222, 220, 218, 220, 229, 210, 228, 205, 221, 214, 221,
          215, 212, 226, 213, 232, 202, 243, 202, 250, 201, 256, 196, 268, 195, 272, 187, 280, 187, 291, 186,
          294, 178, 304, 177, 310, 169, 319, 169, 333, 162, 341, 165, 347, 156, 343, 144, 337, 154, 328, 154,
          323, 159, 313, 158, 305, 161, 298, 170, 290, 168, 282, 177, 272, 177, 268, 177, 262, 184, 252, 186,
          247, 196, 240, 195, 228, 193, 224, 203, 215, 203, 212, 208, 204, 204, 208, 194, 218, 193, 233, 190,
          244, 185, 246, 178, 258, 177, 260, 171, 272, 169, 279, 168, 284, 158, 296, 161, 300, 156, 311, 152,
          320, 155, 322, 144, 332, 143, 339, 133, 345, 137, 342, 129, 333, 128, 329, 134, 318, 136, 314, 146,
          303, 144, 296, 146, 289, 157, 284, 151, 276, 166, 267, 162, 251, 169, 242, 169, 239, 178, 227, 176,
          223, 185, 213, 188, 205, 187, 210, 178, 218, 178, 224, 168, 235, 170, 236, 161, 246, 162, 255, 164,
          260, 150, 270, 150, 275, 147, 286, 143, 298, 140, 309, 137, 315, 132, 325, 129, 338, 121, 332, 111,
          328, 119, 318, 121, 312, 119, 304, 128, 295, 130, 289, 136, 278, 136, 272, 137, 264, 145, 257, 146,
          251, 153, 239, 152, 235, 150, 227, 162, 218, 161, 214, 170, 204, 167, 209, 160, 213, 154, 224, 155,
          237, 147, 249, 147, 254, 137, 261, 138, 264, 129, 275, 128, 282, 127, 290, 122, 301, 120, 304, 111,
          314, 112, 324, 115, 328, 102, 317, 102, 307, 106, 300, 102, 295, 114, 284, 111, 280, 121, 272, 122,
          258, 131, 249, 130, 240, 137, 233, 136, 229, 145, 217, 147, 210, 146, 206, 155, 205, 133, 213, 136,
          222, 137, 230, 128, 236, 132, 242, 119, 252, 121, 260, 122, 265, 111, 276, 113, 279, 104, 290, 108,
          303, 98, 313, 95, 310, 89, 301, 88, 294, 95, 286, 97, 278, 96, 272, 106, 262, 102, 255, 110, 249,
          111, 239, 113, 235, 122, 223, 120, 219, 129, 208, 129, 207, 118, 214, 119, 219, 113, 228, 113, 230,
          106, 241, 105, 252, 100, 255, 96, 268, 96, 271, 85, 282, 90, 290, 87, 292, 80, 308, 80, 292, 72,
          284, 81, 274, 79, 266, 80, 262, 88, 251, 85, 247, 95, 236, 94, 223, 101, 212, 101, 209, 113, 207,
          102, 208, 97, 218, 95, 231, 95, 231, 85, 243, 88, 245, 78, 257, 80, 270, 72, 281, 68, 237, 80, 222,
          84,
        ],
      ],
    },
    v4: {
      w: 400,
      h: 400,
      s: 9.5,
      t: [
        [
          195, 5, 166, 3, 175, 3, 185, 7, 199, 12, 200, 30, 181, 12, 171, 14, 155, 4, 144, 3, 125, 4, 136, 5,
          143, 13, 148, 12, 161, 13, 164, 21, 174, 20, 182, 28, 190, 31, 199, 46, 185, 38, 174, 38, 173, 27,
          163, 30, 156, 24, 148, 19, 138, 22, 133, 14, 123, 14, 121, 4, 110, 4, 100, 3, 80, 4, 92, 6, 102, 12,
          115, 10, 118, 21, 144, 31, 152, 29, 156, 40, 180, 46, 200, 62, 190, 61, 185, 54, 154, 47, 123, 31,
          109, 23, 100, 22, 84, 14, 73, 10, 71, 3, 62, 8, 32, 4, 43, 5, 52, 4, 58, 14, 65, 13, 90, 20, 110,
          37, 144, 46, 195, 70, 199, 76, 136, 55, 97, 39, 83, 31, 75, 31, 67, 27, 64, 23, 52, 21, 47, 12, 40,
          12, 24, 4, 13, 3, 7, 5, 11, 13, 18, 13, 28, 13, 42, 21, 45, 28, 60, 29, 136, 71, 197, 85, 199, 95,
          192, 105, 190, 96, 132, 80, 66, 46, 60, 36, 54, 37, 43, 38, 37, 29, 29, 29, 24, 21, 16, 22, 5, 20,
          7, 31, 20, 29, 25, 39, 39, 47, 47, 48, 55, 47, 63, 56, 141, 90, 188, 110, 201, 111, 133, 97, 126,
          84, 72, 71, 66, 63, 56, 60, 52, 53, 40, 55, 5, 38, 8, 45, 13, 53, 38, 61, 48, 63, 55, 69, 63, 71,
          123, 93, 128, 105, 138, 104, 142, 114, 138, 117, 132, 109, 119, 111, 121, 104, 65, 78, 59, 79, 48,
          79, 43, 72, 10, 63, 3, 55, 4, 73, 12, 71, 38, 77, 45, 90, 52, 89, 62, 83, 67, 96, 114, 111, 128,
          120, 140, 137, 133, 131, 123, 128, 106, 123, 63, 105, 58, 96, 48, 95, 38, 96, 45, 105, 52, 103, 56,
          115, 67, 112, 104, 127, 128, 138, 132, 145, 142, 162, 135, 153, 127, 155, 122, 146, 102, 137, 89,
          137, 62, 119, 53, 124, 47, 112, 36, 113, 31, 102, 45, 119, 49, 131, 57, 130, 69, 128, 85, 143, 124,
          164, 134, 160, 136, 169, 129, 170, 76, 146, 66, 145, 62, 137, 53, 140, 44, 137, 35, 129, 35, 143,
          49, 146, 57, 143, 61, 152, 124, 182, 133, 177, 136, 186, 142, 193, 133, 193, 130, 188, 68, 161, 58,
          162, 52, 153, 41, 151, 39, 161, 48, 163, 50, 169, 62, 171, 123, 196, 129, 201, 136, 204, 138, 217,
          135, 212, 126, 211, 118, 201, 70, 178, 59, 177, 48, 176, 42, 172, 31, 172, 43, 185, 51, 186, 62,
          186, 65, 194, 117, 218, 128, 221, 140, 228, 137, 235, 134, 227, 126, 227, 62, 203, 56, 196, 47, 196,
          38, 193, 33, 187, 44, 202, 52, 200, 58, 210, 116, 236, 130, 234, 131, 243, 136, 253, 127, 252, 124,
          243, 62, 218, 50, 217, 50, 211, 38, 211, 33, 203, 46, 218, 45, 226, 55, 229, 68, 226, 121, 260, 135,
          257, 139, 268, 130, 268, 118, 267, 65, 247, 63, 236, 51, 233, 42, 236, 38, 228, 32, 236, 47, 246,
          60, 244, 61, 253, 123, 276, 133, 276, 139, 286, 133, 294, 127, 284, 66, 260, 57, 261, 50, 253, 41,
          252, 38, 241, 33, 253, 38, 260, 47, 259, 52, 268, 62, 267, 124, 294, 128, 302, 139, 300, 143, 311,
          200, 328, 194, 335, 186, 336, 148, 317, 134, 312, 125, 311, 116, 304, 66, 274, 58, 275, 46, 277, 45,
          269, 34, 272, 40, 277, 42, 284, 51, 286, 62, 286, 120, 318, 128, 320, 139, 320, 143, 327, 191, 342,
          192, 353, 199, 361, 187, 360, 184, 351, 130, 327, 125, 328, 113, 327, 110, 315, 62, 303, 58, 297,
          49, 295, 34, 287, 37, 294, 44, 305, 52, 302, 57, 313, 66, 313, 170, 360, 180, 361, 187, 366, 193,
          369, 61, 317, 54, 320, 48, 310, 40, 310, 35, 301, 27, 311, 32, 320, 43, 317, 48, 327, 58, 326, 66,
          329, 70, 347, 62, 336, 55, 335, 41, 336, 39, 326, 31, 333, 49, 342, 57, 344, 63, 351, 67, 359, 56,
          359, 54, 352, 42, 351, 38, 345, 31, 350, 37, 364, 49, 360, 53, 372, 61, 368, 78, 377, 82, 384, 74,
          388, 67, 378, 54, 378, 47, 377, 44, 368, 31, 369, 27, 360, 28, 376, 34, 379, 53, 387, 65, 385, 64,
          392, 74, 392, 57, 390, 48, 391, 43, 385, 33, 385, 23, 384, 16, 377, 17, 388, 21, 394, 27, 395, 38,
          393,
        ],
        [
          204, 5, 213, 5, 222, 4, 236, 5, 251, 6, 243, 3, 228, 14, 219, 13, 216, 20, 204, 20, 211, 27, 217,
          29, 224, 22, 235, 19, 239, 13, 246, 14, 255, 10, 261, 2, 270, 5, 290, 7, 280, 2, 274, 12, 264, 14,
          251, 18, 243, 21, 229, 30, 215, 38, 211, 47, 219, 47, 240, 38, 247, 30, 254, 32, 271, 19, 278, 21,
          285, 12, 295, 12, 300, 4, 309, 6, 322, 3, 337, 3, 329, 3, 322, 13, 312, 12, 299, 18, 288, 21, 276,
          29, 259, 37, 253, 39, 247, 45, 224, 53, 202, 70, 216, 71, 220, 62, 282, 37, 290, 42, 305, 29, 309,
          22, 320, 21, 325, 21, 333, 13, 344, 13, 348, 3, 358, 8, 376, 5, 366, 7, 360, 13, 352, 14, 346, 22,
          337, 21, 323, 28, 309, 39, 298, 37, 262, 53, 205, 86, 263, 74, 269, 62, 319, 38, 333, 32, 340, 31,
          351, 32, 357, 20, 366, 22, 371, 14, 379, 10, 391, 14, 394, 5, 396, 21, 384, 21, 377, 19, 363, 29,
          355, 40, 347, 36, 337, 39, 334, 45, 210, 97, 203, 104, 209, 111, 213, 104, 261, 87, 265, 81, 338,
          56, 344, 47, 355, 45, 362, 46, 369, 40, 372, 36, 381, 31, 391, 29, 395, 39, 385, 39, 353, 55, 345,
          56, 342, 61, 328, 69, 269, 85, 266, 96, 263, 104, 272, 104, 275, 97, 339, 70, 346, 71, 352, 61, 363,
          62, 366, 53, 385, 55, 394, 57, 390, 65, 358, 70, 351, 80, 342, 79, 332, 76, 280, 101, 276, 111, 265,
          112, 262, 118, 268, 119, 277, 119, 287, 111, 333, 94, 338, 87, 347, 88, 359, 88, 361, 78, 386, 70,
          396, 71, 364, 93, 351, 97, 341, 94, 337, 102, 290, 124, 277, 127, 265, 128, 263, 136, 265, 147, 272,
          136, 279, 135, 293, 125, 343, 111, 347, 107, 358, 102, 367, 106, 360, 111, 351, 110, 349, 117, 336,
          120, 308, 137, 300, 137, 277, 142, 271, 152, 261, 154, 265, 161, 277, 162, 279, 157, 317, 143, 328,
          141, 334, 129, 342, 128, 351, 128, 357, 120, 365, 119, 361, 127, 356, 139, 347, 138, 338, 137, 332,
          145, 324, 144, 282, 170, 270, 169, 260, 170, 260, 188, 265, 175, 274, 175, 328, 155, 338, 151, 341,
          148, 352, 145, 367, 141, 363, 145, 357, 154, 346, 152, 342, 160, 332, 162, 284, 185, 271, 186, 267,
          196, 261, 202, 268, 202, 276, 195, 336, 169, 347, 171, 351, 161, 358, 160, 368, 167, 356, 170, 351,
          177, 342, 178, 280, 200, 275, 210, 265, 212, 262, 221, 270, 221, 282, 221, 335, 195, 337, 188, 345,
          187, 355, 186, 358, 177, 366, 188, 353, 195, 342, 194, 338, 203, 276, 231, 266, 226, 260, 234, 264,
          246, 271, 234, 281, 238, 341, 210, 346, 204, 357, 205, 363, 197, 368, 204, 359, 211, 352, 211, 348,
          219, 336, 222, 277, 245, 272, 254, 262, 249, 265, 260, 274, 261, 334, 227, 340, 231, 351, 226, 357,
          220, 365, 221, 370, 210, 361, 229, 355, 237, 347, 240, 336, 238, 332, 244, 281, 271, 273, 270, 260,
          268, 262, 287, 268, 278, 277, 280, 338, 250, 340, 242, 354, 243, 368, 237, 364, 246, 356, 252, 347,
          253, 341, 261, 283, 283, 271, 284, 266, 295, 204, 320, 259, 304, 270, 303, 276, 290, 336, 270, 349,
          270, 352, 259, 363, 264, 366, 252, 363, 271, 360, 270, 353, 278, 341, 280, 278, 302, 276, 312, 267,
          311, 251, 317, 214, 334, 202, 333, 204, 349, 207, 341, 247, 328, 260, 325, 260, 320, 270, 318, 283,
          318, 335, 284, 347, 286, 359, 276, 371, 278, 365, 287, 357, 283, 351, 295, 341, 291, 337, 303, 292,
          315, 289, 325, 277, 329, 267, 327, 212, 353, 208, 356, 209, 369, 217, 367, 221, 363, 230, 360, 293,
          327, 329, 308, 342, 309, 347, 302, 359, 304, 361, 296, 365, 302, 362, 309, 351, 309, 347, 321, 336,
          319, 331, 325, 340, 329, 355, 328, 355, 320, 365, 320, 371, 311, 362, 326, 346, 333, 337, 333, 332,
          342, 337, 353, 340, 342, 350, 345, 359, 337, 365, 338, 354, 354, 346, 348, 346, 363, 307, 385, 323,
          377, 335, 367, 347, 369, 353, 360, 365, 359, 366, 349, 364, 370, 355, 369, 351, 375, 341, 376, 332,
          378, 329, 384, 317, 385, 313, 395, 327, 394, 332, 393, 336, 384, 345, 384, 360, 378, 370, 376, 378,
          379, 376, 388, 367, 387, 356, 386, 356, 391, 344, 396, 362, 394, 372, 392, 381, 392, 384, 384,
        ],
      ],
    },
    v5: {
      w: 400,
      h: 400,
      s: 9.5,
      t: [
        [
          133, 361, 128, 351, 137, 350, 143, 362, 161, 359, 167, 369, 176, 367, 171, 361, 164, 351, 154, 350,
          144, 352, 141, 344, 133, 343, 124, 335, 123, 327, 131, 326, 136, 334, 149, 334, 152, 345, 161, 343,
          185, 352, 193, 352, 192, 341, 182, 344, 165, 338, 158, 334, 152, 328, 142, 328, 138, 320, 130, 318,
          148, 318, 157, 317, 161, 327, 172, 329, 174, 334, 186, 332, 194, 335, 201, 345, 199, 327, 190, 329,
          180, 327, 176, 319, 166, 317, 152, 310, 144, 312, 147, 303, 156, 304, 171, 311, 179, 311, 192, 316,
          199, 309, 171, 297, 160, 293, 152, 295, 152, 277, 167, 287, 188, 294, 195, 301, 200, 293, 196, 286,
          185, 285, 176, 283, 169, 278, 158, 279, 149, 262, 160, 262, 166, 267, 182, 280, 190, 277, 199, 276,
          196, 268, 185, 268, 180, 259, 173, 261, 158, 253, 146, 252, 151, 244, 161, 244, 169, 243, 188, 252,
          188, 261, 202, 259, 194, 252, 187, 246, 180, 245, 165, 237, 132, 211, 136, 218, 149, 219, 157, 220,
          170, 227, 177, 236, 185, 236, 197, 237, 200, 244, 197, 229, 191, 228, 181, 229, 177, 221, 166, 222,
          160, 213, 143, 213, 141, 205, 127, 201, 134, 193, 142, 196, 145, 200, 167, 203, 171, 211, 184, 217,
          194, 218, 197, 212, 176, 204, 136, 186, 131, 177, 143, 177, 167, 187, 174, 193, 191, 195, 195, 201,
          199, 196, 195, 187, 185, 188, 176, 183, 170, 175, 157, 178, 140, 170, 131, 160, 139, 154, 143, 162,
          162, 163, 167, 170, 179, 179, 189, 180, 198, 178, 195, 168, 188, 172, 170, 163, 167, 150, 157, 153,
          143, 144, 133, 145, 135, 129, 138, 139, 161, 145, 173, 156, 201, 163, 196, 154, 171, 145, 142, 129,
          164, 130, 171, 128, 194, 139, 200, 145, 199, 127, 166, 122, 142, 112, 137, 104, 164, 104, 193, 122,
          198, 113, 169, 87, 194, 104, 195, 86, 200, 82, 199, 46,
        ],
        [
          245, 361, 236, 358, 235, 351, 244, 354, 252, 353, 255, 335, 246, 342, 238, 346, 229, 342, 222, 351,
          214, 352, 219, 344, 223, 335, 233, 335, 248, 330, 262, 319, 249, 319, 239, 317, 239, 328, 228, 324,
          213, 334, 205, 339, 209, 326, 217, 327, 223, 317, 238, 309, 249, 312, 253, 302, 234, 302, 227, 310,
          217, 308, 215, 319, 205, 320, 206, 309, 224, 303, 237, 296, 247, 292, 250, 287, 262, 266, 259, 278,
          249, 277, 242, 284, 237, 285, 221, 293, 209, 291, 204, 304, 202, 287, 214, 284, 222, 285, 228, 277,
          236, 277, 241, 267, 252, 271, 264, 261, 260, 251, 258, 260, 249, 260, 224, 269, 217, 278, 209, 278,
          204, 268, 214, 269, 215, 251, 209, 258, 205, 251, 216, 244, 263, 217, 264, 210, 250, 220, 241, 219,
          215, 235, 205, 235, 236, 209, 259, 211, 262, 203, 271, 203, 269, 193, 254, 193, 250, 204, 234, 202,
          226, 211, 206, 215, 229, 193, 263, 185, 266, 176, 260, 172, 258, 178, 231, 184, 208, 195, 204, 203,
          203, 186, 214, 189, 226, 186, 227, 178, 237, 177, 266, 160, 262, 153, 257, 162, 236, 160, 232, 169,
          219, 178, 207, 178, 202, 169, 213, 167, 228, 162, 233, 153, 242, 152, 266, 144, 266, 127, 262, 137,
          237, 145, 215, 151, 205, 154, 233, 138, 265, 112, 238, 129, 205, 135, 234, 122, 239, 113, 230, 105,
          204, 117, 205, 102, 231, 86, 239, 79, 205, 90, 207, 71, 232, 52, 255, 47, 257, 30, 244, 37, 204, 55,
          238, 31,
        ],
      ],
    },
    palace: {
      w: 400,
      h: 300,
      s: 13,
      t: [
        [
          39, 290, 25, 287, 12, 287, 7, 281, 12, 265, 21, 279, 33, 276, 45, 279, 49, 288, 61, 287, 87, 289,
          75, 290, 72, 278, 53, 277, 39, 267, 23, 266, 17, 254, 9, 254, 13, 246, 25, 244, 33, 255, 43, 255,
          55, 263, 67, 267, 77, 271, 86, 275, 98, 279, 104, 291, 117, 291, 133, 288, 156, 288, 143, 287, 135,
          278, 125, 280, 108, 276, 105, 262, 90, 266, 87, 257, 71, 255, 58, 258, 51, 243, 40, 244, 32, 230,
          19, 232, 9, 234, 6, 211, 12, 224, 26, 223, 36, 222, 42, 228, 58, 231, 65, 249, 76, 243, 91, 245, 97,
          255, 112, 256, 115, 266, 130, 264, 150, 276, 165, 278, 169, 288, 182, 285, 193, 290, 184, 280, 172,
          280, 167, 268, 156, 263, 146, 270, 136, 255, 123, 253, 119, 243, 104, 242, 83, 230, 74, 232, 67,
          221, 51, 221, 44, 210, 32, 209, 17, 208, 16, 197, 4, 188, 22, 184, 26, 197, 35, 200, 58, 210, 70,
          211, 77, 221, 89, 219, 100, 232, 111, 233, 123, 232, 131, 243, 143, 244, 152, 257, 163, 254, 173,
          257, 184, 266, 196, 268, 190, 257, 181, 247, 166, 246, 157, 246, 153, 236, 134, 229, 132, 219, 117,
          223, 101, 217, 98, 210, 84, 210, 76, 196, 65, 197, 49, 200, 45, 188, 30, 186, 24, 174, 13, 175, 7,
          166, 24, 162, 34, 165, 39, 173, 51, 178, 58, 188, 71, 190, 84, 183, 90, 195, 97, 198, 113, 210, 121,
          208, 139, 210, 143, 221, 156, 223, 164, 233, 173, 234, 194, 246, 186, 232, 182, 219, 173, 224, 162,
          212, 150, 205, 131, 199, 117, 197, 110, 187, 100, 188, 91, 179, 77, 175, 61, 179, 61, 167, 47, 165,
          39, 153, 26, 154, 16, 155, 6, 141, 12, 134, 21, 142, 32, 140, 45, 144, 51, 153, 65, 154, 68, 164,
          83, 167, 102, 177, 120, 175, 122, 188, 136, 185, 144, 203, 155, 198, 167, 199, 173, 208, 191, 208,
          197, 225, 196, 200, 186, 198, 174, 185, 163, 191, 151, 186, 141, 175, 131, 176, 124, 165, 110, 165,
          98, 165, 92, 157, 79, 154, 68, 143, 54, 139, 41, 132, 26, 127, 19, 118, 27, 113, 33, 118, 43, 119,
          52, 129, 65, 129, 80, 133, 87, 141, 99, 142, 103, 153, 114, 151, 132, 153, 137, 167, 146, 163, 156,
          177, 168, 178, 182, 174, 187, 189, 196, 172, 178, 166, 165, 164, 155, 151, 148, 153, 140, 141, 124,
          139, 110, 144, 101, 133, 92, 129, 83, 119, 71, 118, 57, 119, 50, 106, 39, 110, 3, 97, 44, 95, 60,
          96, 68, 107, 79, 108, 89, 110, 97, 121, 110, 117, 117, 131, 132, 129, 149, 139, 164, 140, 165, 153,
          184, 150, 186, 163, 193, 154, 187, 141, 177, 141, 157, 129, 140, 127, 140, 119, 124, 120, 117, 108,
          108, 106, 81, 95, 69, 99, 67, 84, 49, 85, 74, 68, 79, 83, 93, 83, 97, 94, 108, 100, 125, 96, 128,
          104, 142, 108, 149, 119, 160, 119, 169, 111, 140, 97, 128, 86, 116, 84, 104, 83, 86, 74, 79, 63, 83,
          50, 123, 73, 143, 86, 173, 97, 166, 84, 136, 70, 130, 63, 45, 28, 38, 16, 25, 17, 13, 15, 7, 7, 19,
          6, 34, 3, 53, 18, 46, 7, 109, 6, 125, 7, 163, 3, 151, 9, 139, 7,
        ],
        [
          387, 291, 364, 284, 378, 286, 381, 277, 399, 277, 391, 270, 380, 266, 370, 275, 356, 279, 352, 289,
          340, 288, 325, 291, 300, 291, 313, 289, 319, 276, 328, 279, 344, 279, 347, 266, 363, 265, 366, 255,
          385, 256, 395, 255, 398, 227, 390, 245, 378, 248, 366, 245, 358, 257, 343, 255, 340, 271, 325, 267,
          312, 269, 305, 281, 290, 278, 286, 291, 275, 286, 232, 290, 246, 286, 262, 290, 268, 277, 282, 277,
          288, 265, 297, 267, 317, 257, 332, 253, 338, 243, 353, 243, 357, 235, 375, 237, 384, 233, 393, 221,
          394, 210, 384, 208, 374, 218, 365, 220, 344, 233, 333, 232, 326, 242, 311, 242, 308, 255, 291, 255,
          279, 257, 270, 264, 259, 272, 255, 278, 242, 282, 227, 277, 224, 290, 209, 288, 206, 281, 216, 279,
          217, 268, 234, 268, 248, 266, 250, 256, 265, 255, 272, 243, 281, 247, 300, 246, 310, 233, 315, 231,
          322, 220, 338, 217, 352, 218, 358, 210, 370, 210, 376, 197, 386, 199, 400, 192, 386, 189, 369, 190,
          364, 199, 350, 199, 344, 210, 329, 209, 323, 210, 312, 222, 300, 219, 292, 235, 280, 233, 270, 231,
          260, 243, 250, 240, 239, 254, 229, 257, 211, 263, 203, 255, 213, 256, 219, 240, 233, 241, 239, 233,
          254, 236, 273, 218, 284, 219, 290, 211, 304, 206, 326, 199, 339, 199, 346, 188, 360, 188, 365, 177,
          374, 176, 389, 177, 394, 168, 390, 151, 380, 164, 370, 163, 351, 175, 339, 175, 331, 189, 324, 185,
          311, 197, 301, 196, 285, 199, 277, 208, 266, 206, 257, 221, 247, 221, 230, 220, 229, 234, 214, 231,
          209, 243, 199, 231, 211, 222, 223, 220, 229, 209, 240, 215, 255, 209, 260, 199, 276, 198, 289, 187,
          306, 188, 315, 177, 327, 174, 333, 169, 346, 165, 358, 169, 362, 153, 378, 155, 383, 143, 396, 142,
          377, 129, 357, 144, 349, 153, 339, 151, 325, 151, 321, 170, 310, 164, 275, 176, 267, 191, 251, 190,
          247, 202, 234, 197, 215, 212, 202, 211, 207, 194, 223, 200, 228, 188, 243, 187, 246, 176, 262, 173,
          301, 152, 310, 156, 331, 140, 396, 99, 392, 107, 339, 132, 324, 132, 305, 141, 291, 142, 273, 152,
          266, 167, 254, 167, 243, 166, 239, 174, 223, 175, 218, 191, 197, 185, 209, 178, 216, 165, 228, 166,
          234, 156, 242, 155, 258, 156, 266, 140, 280, 140, 284, 128, 318, 121, 334, 119, 340, 108, 370, 98,
          392, 85, 383, 74, 377, 84, 334, 96, 326, 107, 313, 109, 305, 124, 254, 146, 242, 141, 227, 143, 221,
          154, 207, 150, 201, 160, 202, 141, 213, 142, 254, 117, 269, 106, 295, 106, 393, 61, 398, 49, 280,
          96, 240, 121, 231, 120, 208, 129, 255, 96, 268, 97, 277, 82, 285, 88, 363, 39, 389, 38, 397, 34,
          386, 27, 369, 28, 353, 39, 259, 88, 346, 28, 355, 26, 363, 13, 379, 16, 385, 10, 399, 4, 372, 9,
          356, 5, 351, 14, 341, 13, 329, 6, 344, 7, 319, 6,
        ],
      ],
    },
  }
}
