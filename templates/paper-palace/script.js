// Paper Palace: the owner's kit (29 Dec 2026). The first half fits the couple's words into the kit's page (name
// sizes, the countdown, the reply's card). The second half is the kit's own movement, with the kit's numbers: the
// film of the paper crane with its music, which ends exactly on the cover; the cover that stands up from separate
// sheets of paper; the paper letters; the lit paper rooms (one hidden WebGL canvas gives each real depth and
// flickering light); the hills, lotus and elephants; the sheets that unfold; the paper boat that leaves when a reply
// is saved; and the palace at night. The motion presets cover none of these, so none is used. With less motion
// there is no opening and nothing moves.
import { prefersReducedMotion } from '@linksmyevent/motion'
import { gsap, ScrollTrigger } from '@linksmyevent/motion/scroll'

const root = document.documentElement
const one = (s, r = document) => r.querySelector(s)
const all = (s, r = document) => Array.from(r.querySelectorAll(s))
const RM = prefersReducedMotion()
const cover = one('.pp-cover')
const topOf = (el) => el.getBoundingClientRect().top + scrollY
const indic = (s) => /[\u0900-\u0DFF]/.test(s)

// ---------------------------------------------------------------- letters
// Hindi and Malayalam words take the kit's own size and line height.
for (const e of all(
  '.pp-hosts, .pp-invite, .pp-date, .pp-tagline, .pp-storyHead, .pp-fn h3, .pp-venue h3, .pp-dressList dt',
))
  if (indic(e.textContent ?? '')) e.classList.add('pp-indic')

// A long word in a function's or a place's name steps down until it fits on its line, so it never breaks in two.
function fitWords() {
  for (const e of all('.pp-fn h3, .pp-venue h3, .pp-dressList dt')) {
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
  const names = all('span:not(.pp-amp)', e).map((s) => s.textContent ?? '')
  if (names.some(indic)) e.classList.add('pp-indic')
  if (names.join('').length < 9) e.classList.add('pp-inline')
  const wide = () =>
    e.scrollWidth > e.clientWidth + 1 ||
    Array.from(e.children).some((c) => c.clientWidth && c.scrollWidth > c.clientWidth + 1)
  return () => {
    e.style.overflowWrap = 'normal'
    e.style.fontSize = ''
    let s = parseFloat(getComputedStyle(e).fontSize)
    if (names.some(indic)) s *= 0.72
    e.style.fontSize = s + 'px'
    while (s > 17 && (wide() || e.offsetHeight > max())) {
      s -= 1
      e.style.fontSize = s + 'px'
    }
    e.style.overflowWrap = ''
  }
}
// The kit gives the cover's names 142 px. Ours: when the hosts' line, the names and the date together would reach
// down onto the paper sun (many long words on a narrow phone), the hosts' line and then the names step down a
// little more, so no word lies on the picture. Words that fit are untouched.
{
  const nm = one('.pp-cover .pp-names')
  const hosts = one('.pp-cover .pp-hosts')
  const last = one('.pp-coverDate')
  let room = 142
  const fitNames = nm ? setNames(nm, () => room) : null
  // where the paper sun begins: on the standing sheets (with motion) or in the flat picture (without)
  const sun = () => {
    const w = Math.min(innerWidth, 480)
    return (RM ? 178 + 0.74 * w : 452 * Math.min(1.232, Math.max(0.94, w / 390))) - 12
  }
  const low = () => last.getBoundingClientRect().bottom - cover.getBoundingClientRect().top
  const fit = () => {
    if (!fitNames || !last) return
    room = 142
    if (hosts) hosts.style.fontSize = ''
    fitNames()
    let hs = hosts ? parseFloat(getComputedStyle(hosts).fontSize) : 0
    for (let i = 0; i < 40 && low() > sun(); i++) {
      if (hosts && hs > 13) {
        hs -= 1
        hosts.style.fontSize = hs + 'px'
      } else if (room > 56) {
        room -= 8
        fitNames()
      } else break
    }
  }
  fit()
  document.fonts?.ready.then(fit)
  addEventListener('resize', fit)
  const close = one('.pp-closeNames')
  if (close) {
    const fitClose = setNames(close, () => 230)
    fitClose()
    document.fonts?.ready.then(fitClose)
    addEventListener('resize', fitClose)
  }
}
// The opening's letters: the first letter of each name, as the kit takes them.
{
  const mono = one('.pp-mono')
  if (mono)
    mono.textContent = all('.pp-cover .pp-names span:not(.pp-amp)')
      .map((s) => Array.from((s.textContent ?? '').trim())[0] ?? '')
      .join(' & ')
}

// ---------------------------------------------------------------- the countdown
let onTick = null
{
  const sec = one('.pp-count')
  const when = sec ? Date.parse(sec.dataset.ppClock ?? '') : NaN
  if (sec && Number.isFinite(when)) {
    one('.pp-hms', sec).hidden = false
    const cell = {
      D: one('.pp-cdD', sec),
      H: one('.pp-cdH', sec),
      M: one('.pp-cdM', sec),
      S: one('.pp-cdS', sec),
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
  }
}

// ---------------------------------------------------------------- reply saved: the kit's card takes the form's place
let sendReply = null
{
  const form = one('form[data-rsvp]')
  const thanks = one('.pp-thanks')
  if (form && thanks && typeof MutationObserver !== 'undefined') {
    const show = () => {
      form.hidden = true
      thanks.hidden = false
      thanks.focus({ preventScroll: true })
      scrollTo({ top: topOf(one('.pp-reply')), behavior: 'instant' })
    }
    const saved = () => {
      const name = String(form.elements.name?.value ?? '').trim()
      const coming = all('input[type=radio]:checked', form).some(
        (r) => r.value === 'coming' || r.value === 'yes',
      )
      one('.pp-thanksHead', thanks).textContent = coming ? 'See you there' : 'We’ll miss you'
      one('.pp-thanksText', thanks).textContent = coming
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
    one('.pp-again', thanks).addEventListener('click', () => {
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
const op = one('.pp-opening')
if (RM || !cover) {
  op?.remove()
} else {
  ScrollTrigger.config({ ignoreMobileResize: true })
  root.classList.add('pp-move')
  const R = gsap.utils.random
  const clamp = (a, b, v) => Math.min(b, Math.max(a, v))
  const mk = (t, c, h) => {
    const e = document.createElement(t)
    e.className = c || ''
    if (h) h.append(e)
    return e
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
    '.pp-storyText p,.pp-fn .pp-txt p,.pp-dress dt,.pp-dress dd,.pp-live p,.pp-closing .pp-date,.pp-closing .pp-tagline,.pp-hms,.pp-dial span,.pp-know details,.pp-links a,.pp-live a,.pp-venue p,.pp-venue .pp-btn,.pp-venue li,.pp-cover .pp-tagline',
  ).forEach((e) => {
    e.dataset.ink = ''
    seen(e, ink, 'top 90%')
  })
  const num = one('.pp-cdD')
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
    const q = all('.pp-page img').filter((i) => i.src)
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
     seat(k) says where the picture sits: 0 fills the screen, 1 is exactly where the page shows the same thing ---- */
  function film(seat, arrive, fallback, melt) {
    if (!op || scrollY > 200) {
      op?.remove()
      arrive(0.3, false)
      if (location.hash) goFromLink()
      return
    }
    op.hidden = false
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
    scrollTo(0, 0)
    root.classList.add('pp-locked')
    const pg = one('.pp-page')
    const tag = one('.pp-openCard')
    const film = one('.pp-film')
    const show = one('.pp-show')
    const skip = one('.pp-skip')
    const snd = one('.pp-sound')
    const first = one('.pp-still')
    const K = { k: 0 }
    let state = 0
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
    gsap.from('.pp-mono', { opacity: 0, y: 14, duration: 1.2, delay: 0.4, ease: 'power2.out' })
    gsap.from('.pp-openCard .pp-tap', { opacity: 0, y: 14, duration: 1.1, delay: 0.9, ease: 'power2.out' })
    const finish = () => {
      film.pause()
      film.removeAttribute('src')
      film.load()
      op.remove()
      removeEventListener('resize', place)
      ScrollTrigger.refresh()
      if (location.hash) goFromLink()
    }
    const leave = (d, cut) => {
      if (state === 3) return
      state = 3
      gsap.ticker.remove(watch)
      pg.inert = false
      root.classList.remove('pp-locked')
      op.style.pointerEvents = 'none'
      op.style.background = 'none'
      gsap.to(skip, { opacity: 0, duration: 0.4, onComplete: () => (skip.hidden = true) })
      arrive(d * 0.35, !cut)
      gsap.to(show, {
        opacity: 0,
        duration: d,
        ease: 'sine.inOut',
        onComplete: () => ScrollTrigger.refresh(),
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
        // the music plays to its end over the page, and the Sound button stays within reach until it does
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
      gsap.killTweensOf(['.pp-mono', '.pp-openCard .pp-tap'])
      gsap.to(first, { scale: 1, duration: 0.4, ease: 'sine.out' })
      gsap.to(tag, { opacity: 0, duration: 0.55, ease: 'sine.inOut' })
      skip.hidden = false
      snd.hidden = false
      gsap.from([skip, snd], { opacity: 0, duration: 0.6, delay: 0.5 })
      gsap.ticker.add(watch)
      // the kit's own default: the music plays after the tap. A phone that refuses sound gets the film without it.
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

  // the reply card folds down into the thank-you; "after" adds the design's own goodbye
  function reply(after) {
    let folding = false
    sendReply = (fm, done) => {
      if (folding) return
      folding = true
      const host = one('.pp-reply')
      const th = one('.pp-thanks')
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
          gsap.set(['.pp-thanksHead', '.pp-thanksText', '.pp-again'], { opacity: 0 })
          after(th)
        }, 1.85)
    }
  }

  /* ---- where the guest is looking from: a slow sway, the finger or mouse, and the phone's tilt when it is allowed ---- */
  const eye = { x: 0, y: 0, tx: 0, ty: 0 }
  addEventListener(
    'pointermove',
    (e) => {
      eye.tx = (e.clientX / innerWidth - 0.5) * 1.6
      eye.ty = (e.clientY / innerHeight - 0.5) * 1.2
    },
    { passive: true },
  )
  addEventListener('deviceorientation', (e) => {
    if (e.gamma == null) return
    eye.tx = clamp(-1, 1, e.gamma / 24)
    eye.ty = clamp(-1, 1, (e.beta - 48) / 30)
  })
  gsap.ticker.add((tm) => {
    eye.x += (eye.tx + Math.sin(tm * 0.55) * 0.45 - eye.x) * 0.06
    eye.y += (eye.ty + Math.cos(tm * 0.43) * 0.3 - eye.y) * 0.06
  })

  /* ---- paper letters stand up one by one ---- */
  function letters(e) {
    if (e.dataset.cut) return
    e.dataset.cut = 1
    if (indic(e.textContent)) {
      e.dataset.whole = 1
      return
    }
    const walk = document.createTreeWalker(e, 4)
    const list = []
    let n
    while ((n = walk.nextNode())) list.push(n)
    e.setAttribute('aria-label', e.textContent)
    if (!/^H\d$/.test(e.tagName)) e.setAttribute('role', 'text')
    list.forEach((t) => {
      const f = document.createDocumentFragment()
      t.data.split(/(\s+)/).forEach((w) => {
        if (!w) return
        if (/^\s+$/.test(w)) return f.append(' ')
        const s = document.createElement('span')
        s.className = 'pp-w'
        s.setAttribute('aria-hidden', 'true')
        Array.from(w).forEach((c) => {
          const i = document.createElement('i')
          i.className = 'pp-ch'
          i.textContent = c
          s.append(i)
        })
        f.append(s)
      })
      t.replaceWith(f)
    })
  }
  function stand(e, d) {
    gsap.set(e, { opacity: 1 })
    if (e.dataset.whole) return ink(e, d)
    return gsap.fromTo(
      all('.pp-ch', e),
      { rotationX: -100, opacity: 0, y: 6 },
      {
        rotationX: 0,
        opacity: 1,
        y: 0,
        duration: 0.95,
        delay: d || 0,
        stagger: Math.min(0.055, 0.7 / e.textContent.length),
        ease: 'back.out(1.7)',
        transformOrigin: '50% 100%',
        transformPerspective: 420,
      },
    )
  }
  const nm = one('.pp-cover .pp-names')
  // Linksmyevent's own "Leave a wish" heading is not the kit's, so it is left as it is.
  const words = all('.pp-page h2:not(.pp-thanksHead),.pp-fn h3,.pp-venue h3').filter(
    (e) => !e.closest('.lme-wishes'),
  )
  const cut = () =>
    setTimeout(() => {
      words.concat(nm, one('.pp-closeNames')).forEach((e) => e && letters(e))
      dispatchEvent(new Event('resize'))
      fitWords()
    }, 60)
  if (document.fonts) document.fonts.ready.then(cut)
  else cut()
  words.forEach((e) => {
    e.style.opacity = 0
    if (!e.closest('.pp-venue') && !e.closest('form'))
      seen(
        e,
        () => {
          letters(e)
          stand(e, 0)
        },
        e.matches('.pp-names') ? 'top 82%' : 'top 88%',
      )
  })
  onTick = (e) =>
    gsap.fromTo(
      e,
      { rotationX: -82 },
      {
        rotationX: 0,
        duration: 0.55,
        ease: 'back.out(1.6)',
        transformOrigin: '50% 0%',
        transformPerspective: 300,
      },
    )

  /* ---- the cover is a pop-up: sheets of paper at different depths ---- */
  const stage = one('.pp-stage')
  const art = stage.dataset.ppArt ?? ''
  const win = one('.pp-near')
  const far = one('.pp-far')
  const L = [
    ['sky', 'clouds', 0.1],
    ['sunp', 'sun', 0.05],
    ['pal', 'palace', 0.3],
    ['mid', 'mid', 0.55],
    ['boat', 'boat', 0.62],
    ['front', 'front', 1],
  ].map((k) => {
    const e = mk('img', 'pp-lay pp-' + k[0], stage)
    e.src = art + k[1] + '.webp'
    e.alt = ''
    return { e, z: k[2], n: k[0], up: 0 }
  })
  far.remove()
  stage.append(win)
  stage.insertBefore(one('.pp-sunp'), one('.pp-sky'))
  const lay = {}
  L.forEach((l) => {
    lay[l.n] = l
    l.up = 0
  })
  const C = { s: 0, win: 0, boat: 0, t0: 1e6 }
  let live = true
  near(stage, (v) => (live = v))
  gsap.to(C, {
    s: 1,
    ease: 'none',
    scrollTrigger: { trigger: cover, start: 'top top', end: '+=760', scrub: 0.6 },
  })
  gsap.ticker.add((tm) => {
    if (!live) return
    const s = C.s
    L.forEach((l) => {
      const u = l.up
      let x = -eye.x * 15 * l.z
      let y = -eye.y * 7 * l.z
      let r = 0
      let sc = 1 + s * 0.16 * l.z
      if (l.n === 'sunp') {
        y += (1 - u) * 250 - s * 66
        r = Math.sin(tm * 0.3) * 1.5
      } else if (l.n === 'sky') {
        y += -s * 14
        x += Math.sin(tm * 0.21) * 4
        sc = 1.02
        l.e.style.opacity = u
      } else if (l.n === 'boat') {
        x += (C.boat - 1) * 150 + Math.sin(tm * 0.24) * 26
        y += Math.sin(tm * 1.5) * 1.4 + s * 60 * l.z
        r = Math.sin(tm * 1.2) * 2.2
        l.e.style.opacity = u
      } else y += s * 74 * l.z
      const fold = l.n === 'pal' || l.n === 'mid' || l.n === 'front' ? (1 - u) * -94 : 0
      l.e.style.transform =
        'translate3d(' +
        x.toFixed(2) +
        'px,' +
        y.toFixed(2) +
        'px,0) rotateX(' +
        fold.toFixed(2) +
        'deg) rotate(' +
        r.toFixed(2) +
        'deg) scale(' +
        sc.toFixed(4) +
        ')'
      if (l.dim !== u) l.e.style.visibility = u < 0.02 ? 'hidden' : 'visible'
      l.dim = u
    })
    win.style.transform =
      'translate3d(' +
      -eye.x * 7 +
      'px,' +
      -eye.y * 4 +
      'px,0) scale(' +
      (1.27 - 0.25 * C.win + s * 0.2) +
      ')'
    win.style.opacity = C.win
  })
  const flock = [0, 1, 2].map((n) => {
    const b = mk('div', 'pp-pbird')
    const wl = mk('b', 'pp-wl', b)
    const wr = mk('b', 'pp-wr', b)
    mk('u', '', b)
    stage.insertBefore(b, win)
    return { e: b, l: wl, r: wr, n, s: [1, 0.74, 0.58][n] }
  })
  gsap.ticker.add((tm) => {
    if (!live || !C.win) return
    flock.forEach((b) => {
      const W = stage.clientWidth + 160
      const T = 21
      const u = ((tm - C.t0 + b.n * 1.1) % T) / T
      const x = u * W * 1.25 - 80 - b.n * 34
      const y = 452 - Math.sin(u * 3.1) * 34 + b.n * 16 + Math.sin(tm * 1.4 + b.n) * 6 - C.s * 50
      const f = Math.sin(tm * 8.5 + b.n * 1.9)
      b.e.style.transform =
        'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) rotate(-8deg) scale(' + b.s + ')'
      b.l.style.transform = 'scaleY(' + (0.25 + 0.9 * f).toFixed(2) + ')'
      b.r.style.transform = 'scaleY(' + (0.25 + 0.9 * f).toFixed(2) + ')'
    })
  })
  const popup = (t) => {
    C.t0 = gsap.ticker.time + t + 2.6
    return gsap
      .timeline({ delay: t })
      .to(lay.front, { up: 1, duration: 1.5, ease: 'back.out(1.25)' }, 0)
      .to(lay.mid, { up: 1, duration: 1.5, ease: 'back.out(1.2)' }, 0.28)
      .to(lay.pal, { up: 1, duration: 1.9, ease: 'back.out(1.15)' }, 0.6)
      .to(lay.sky, { up: 1, duration: 0.9, ease: 'sine.inOut' }, 1.05)
      .to(lay.sunp, { up: 1, duration: 3, ease: 'power3.out' }, 1.25)
      .to(C, { win: 1, duration: 2, ease: 'power3.out' }, 0.5)
      .to(lay.boat, { up: 1, duration: 1 }, 1.7)
      .to(C, { boat: 1, duration: 5, ease: 'power1.out' }, 1.7)
  }
  const rest = ['.pp-cover .pp-hosts', '.pp-invite', '.pp-coverDate'].map((s) => one(s)).filter(Boolean)
  nm.style.opacity = 0
  gsap.set(rest, { opacity: 0 })
  // after the film the palace already stands, so only the names have to rise; without the film everything pops up
  const arrive = (t, standing) => {
    if (standing) {
      L.forEach((l) => (l.up = 1))
      C.win = 1
      C.boat = 1
      C.t0 = gsap.ticker.time + t + 2
    } else popup(t)
    const d = standing ? t + 0.2 : t + 1.6
    if (one('.pp-cover .pp-hosts')) ink(one('.pp-cover .pp-hosts'), d)
    gsap.delayedCall(d + 0.2, () => {
      letters(nm)
      dispatchEvent(new Event('resize'))
      stand(nm, 0)
    })
    ink(one('.pp-invite'), d + 1.1)
    ink(one('.pp-coverDate'), d + 1.3)
  }

  /* ---- opening: a paper crane flies to the palace; the film ends exactly on the cover ---- */
  const unit = () => root.style.setProperty('--pp-u', clamp(0.94, 1.232, Math.min(innerWidth, 480) / 390))
  unit()
  addEventListener('resize', unit)
  film(
    (k, w, h) => {
      const F = Math.max(w, (h * 9) / 16)
      const u = parseFloat(root.style.getPropertyValue('--pp-u')) || 1
      const E = 474.75 * u
      const W = F + (E - F) * k
      return { x: (w - W) / 2, y: ((h - (W * 16) / 9) / 2) * (1 - k), w: W }
    },
    arrive,
    // if the film cannot play, the first picture grows and melts into the page
    (show, first, leave) => {
      gsap.to(first, { scale: 2.4, opacity: 0, duration: 1.8, ease: 'power2.in' })
      gsap.delayedCall(0.9, () => leave(1.1, true))
    },
  )

  /* ---- paper rooms: one hidden WebGL canvas gives each scene real depth and flickering light ---- */
  const Room = (() => {
    let c
    let g
    let swap = false
    const list = []
    const U = {}
    let q = Math.min(DPR, 1.5)
    let slow = 0
    let lt = 0
    let turn = 0
    try {
      c = new OffscreenCanvas(8, 8)
      g = c.getContext('webgl2', { alpha: false, antialias: false })
      swap = !!(g && c.transferToImageBitmap && window.ImageBitmapRenderingContext)
    } catch {
      g = null
    }
    if (!swap) {
      c = document.createElement('canvas')
      g = c.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true })
    }
    let dead = !g
    if (g) {
      const sh = (t, s) => {
        const x = g.createShader(t)
        g.shaderSource(x, s)
        g.compileShader(x)
        return x
      }
      const P = g.createProgram()
      const fs = sh(
        g.FRAGMENT_SHADER,
        '#version 300 es\nprecision highp float;in vec2 v;out vec4 o;uniform sampler2D T;uniform vec2 A,e,B;uniform float t,z,gl;' +
          'float dep(vec2 u){return max(smoothstep(.06,.60,length((u-vec2(.5,.54))*vec2(1.05,.80))),smoothstep(.66,1.,u.y)*.9);}' +
          'void main(){vec2 u=(v-.5)*A+.5;u.x+=B.x;u.y+=B.y;vec2 p=u;for(int i=0;i<4;i++){float d=dep(p);p=u+e*(d-.45)*vec2(.052,.030);p=(p-vec2(.5,.54))*(1.-z*(1.-d)*.17-.05)+vec2(.5,.54);}vec3 k=texture(T,clamp(p,.002,.998)).rgb;float w=smoothstep(.62,.95,k.r)*smoothstep(.10,.34,k.r-k.b);float f=.5*sin(t*4.3+p.x*21.)+.3*sin(t*7.1+p.y*17.)+.2*sin(t*11.+p.x*37.);k+=vec3(1.,.72,.38)*gl*w*(.10+.13*f);o=vec4(k,1);}',
      )
      g.attachShader(
        P,
        sh(
          g.VERTEX_SHADER,
          '#version 300 es\nin vec2 p;out vec2 v;void main(){v=p*.5+.5;v.y=1.-v.y;gl_Position=vec4(p,0,1);}',
        ),
      )
      g.attachShader(P, fs)
      g.linkProgram(P)
      if (!g.getProgramParameter(P, g.LINK_STATUS)) dead = true
      else {
        g.useProgram(P)
        for (const n of ['A', 'e', 't', 'z', 'gl', 'B']) U[n] = g.getUniformLocation(P, n)
        g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer())
        g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW)
        g.enableVertexAttribArray(0)
        g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0)
      }
    }
    // A room that cannot be lit goes back to its plain picture.
    const plain = () => {
      dead = true
      list.forEach((r) => r.cv.remove())
    }
    function up(s) {
      if (dead || s.tex) return
      s.tex = g.createTexture()
      g.bindTexture(g.TEXTURE_2D, s.tex)
      try {
        g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, s.im)
      } catch {
        plain()
        return
      }
      g.generateMipmap(g.TEXTURE_2D)
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR)
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE)
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE)
    }
    // every second frame is enough for this slow movement; slower phones get a slightly softer picture instead of a jerky one
    gsap.ticker.add((tm) => {
      if (dead) return
      const gap = tm - lt
      lt = tm
      if (gap > 0.026 && gap < 0.2) slow++
      else if (slow > 0) slow -= 0.5
      if (slow > 40 && q > 0.8) {
        q -= 0.2
        slow = 0
      }
      turn ^= 1
      list.forEach((s, n) => {
        if (!s.on || !s.ok || (n & 1) !== turn || !s.bw) return
        if (!s.tex) up(s)
        if (dead) return
        const k = s.bh > 600 ? q * 0.74 : q
        const w = Math.round(s.bw * k)
        const h = Math.round(s.bh * k)
        if (c.width !== w || c.height !== h) {
          c.width = w
          c.height = h
        }
        if (!swap && (s.cv.width !== w || s.cv.height !== h)) {
          s.cv.width = w
          s.cv.height = h
        }
        const ia = s.im.naturalWidth / s.im.naturalHeight
        const ba = w / h
        g.viewport(0, 0, w, h)
        g.bindTexture(g.TEXTURE_2D, s.tex)
        g.uniform2f(U.A, ba < ia ? ba / ia : 1, ba < ia ? 1 : ia / ba)
        g.uniform2f(U.B, s.bx || 0, 0)
        g.uniform2f(U.e, eye.x * 1.5, eye.y * 1.5 + s.sy)
        g.uniform1f(U.t, tm % 1000)
        g.uniform1f(U.z, s.z)
        g.uniform1f(U.gl, s.glow)
        g.drawArrays(g.TRIANGLES, 0, 3)
        if (swap) s.cx.transferFromImageBitmap(c.transferToImageBitmap())
        else s.cx.drawImage(c, 0, 0)
        if (!s.shown) {
          s.shown = 1
          s.cv.style.opacity = 1
        }
      })
    })
    return (box, glow, trig, bx) => {
      const im = one('img', box)
      const s = { box, im, glow, z: 0, sy: 0, bx, cv: mk('canvas', 'pp-room', box) }
      s.cx = s.cv.getContext(swap ? 'bitmaprenderer' : '2d')
      im.loading = 'eager'
      im.decode()
        .then(() => {
          s.ok = true
          setTimeout(() => up(s), 400 + list.length * 90)
        })
        .catch(() => {})
      new IntersectionObserver(
        (e) => {
          s.on = e[e.length - 1].isIntersecting
          s.bw = box.clientWidth
          s.bh = box.clientHeight
        },
        { rootMargin: '120px' },
      ).observe(box)
      list.push(s)
      ScrollTrigger.create({
        trigger: trig || box,
        start: 'top bottom',
        end: 'bottom top',
        scrub: true,
        onUpdate: (st) => {
          s.z = st.progress * 1.25
          s.sy = (st.progress - 0.5) * -1.6
        },
      })
      return s
    }
  })()
  all('.pp-fn .pp-prop').forEach((w) => {
    const im = one('img', w)
    const v = mk('div', 'pp-view', w)
    v.append(im)
    const r1 = mk('i', 'pp-ring pp-r1')
    const r2 = mk('i', 'pp-ring pp-r2')
    w.prepend(r2, r1)
    Room(v, /v[35]\.webp/.test(im.src) ? 1 : 0.45, w)
    gsap
      .timeline({ scrollTrigger: { trigger: w, start: 'top 80%' } })
      .fromTo(
        w,
        { rotationX: -88, opacity: 0 },
        {
          rotationX: 0,
          opacity: 1,
          duration: 1.5,
          ease: 'back.out(1.2)',
          transformOrigin: '50% 100%',
          transformPerspective: 1100,
        },
        0,
      )
      .fromTo(r1, { scale: 0.86 }, { scale: 1, duration: 1.1, ease: 'back.out(1.8)' }, 0.75)
      .fromTo(r2, { scale: 0.8 }, { scale: 1, duration: 1.2, ease: 'back.out(1.8)' }, 0.95)
  })

  /* ---- hills, lotus, elephants ---- */
  all('.pp-hills img').forEach((p, i) => {
    gsap.fromTo(
      p,
      { y: 60 + i * 30 },
      {
        y: 0,
        ease: 'none',
        scrollTrigger: { trigger: '.pp-functions', start: 'top 100%', end: 'top 45%', scrub: 0.8 },
      },
    )
    gsap.fromTo(
      p,
      { x: -14 + i * 9 },
      { x: 14 - i * 9, duration: 5 + i, repeat: -1, yoyo: true, ease: 'sine.inOut' },
    )
  })
  const lo = one('.pp-lotus')
  if (lo) {
    gsap.fromTo(
      lo,
      { rotationX: -96, opacity: 0 },
      {
        rotationX: 0,
        opacity: 1,
        duration: 1.7,
        ease: 'back.out(1.5)',
        transformOrigin: '50% 100%',
        transformPerspective: 700,
        scrollTrigger: { trigger: lo, start: 'top 90%' },
      },
    )
    gsap.to(lo, { y: -5, duration: 2.6, repeat: -1, yoyo: true, ease: 'sine.inOut' })
  }
  const el = one('.pp-eleph')
  if (el) {
    const pr = mk('div', 'pp-herd')
    const from = el.dataset.ppArt ?? art
    el.before(pr)
    el.remove()
    ;[1, 2].forEach((n) => {
      const e = mk('img', 'pp-e' + n, pr)
      e.src = from + 'ele' + n + '.webp'
      e.alt = ''
    })
    ScrollTrigger.create({
      trigger: pr,
      start: 'top 84%',
      once: true,
      onEnter: () => {
        ;[
          ['pp-e1', -1],
          ['pp-e2', 1],
        ].forEach((k) => {
          const e = one('.' + k[0], pr)
          const t = 4
          gsap.fromTo(e, { xPercent: 135 * k[1] }, { xPercent: 0, duration: t, ease: 'power1.out' })
          gsap.fromTo(
            e,
            { rotation: -2.4 },
            {
              rotation: 2.4,
              duration: 0.34,
              repeat: 11,
              yoyo: true,
              ease: 'sine.inOut',
              transformOrigin: '50% 100%',
            },
          )
          gsap.to(e, { y: -5, duration: 0.17, repeat: 23, yoyo: true, ease: 'sine.out' })
          gsap.to(e, { rotation: 0, duration: 0.4, delay: t + 0.1 })
          gsap.to(e, {
            rotation: 2.6 * -k[1],
            duration: 1.5,
            delay: t + 0.6,
            repeat: -1,
            yoyo: true,
            repeatDelay: 0.7,
            ease: 'sine.inOut',
            transformOrigin: (k[1] < 0 ? '20%' : '80%') + ' 100%',
          })
        })
      },
    })
  }
  if (one('.pp-dots'))
    gsap.fromTo(
      '.pp-dots i',
      { y: -70, opacity: 0, rotation: (i) => (i % 2 ? 90 : -90) },
      {
        y: 0,
        opacity: 1,
        rotation: 0,
        duration: 1.1,
        stagger: 0.12,
        ease: 'bounce.out',
        scrollTrigger: { trigger: '.pp-dots', start: 'top 90%' },
      },
    )

  /* ---- photos and cards: sheets slide out and unfold ---- */
  const pw = one('.pp-portrait .pp-win')
  if (pw) {
    gsap.fromTo(
      pw,
      { rotationX: -94 },
      {
        rotationX: 0,
        duration: 1.9,
        ease: 'back.out(1.15)',
        transformOrigin: '50% 100%',
        transformPerspective: 1200,
        scrollTrigger: { trigger: '.pp-cover .pp-portrait', start: 'top 72%' },
      },
    )
    gsap.fromTo(
      '.pp-coverPhoto',
      { clipPath: 'inset(100% 0% 0% 0%)', scale: 1.1 },
      {
        clipPath: 'inset(0% 0% 0% 0%)',
        scale: 1,
        duration: 1.9,
        ease: 'power2.inOut',
        scrollTrigger: { trigger: '.pp-cover .pp-portrait', start: 'top 72%' },
      },
    )
  }
  const fig = one('.pp-storyFig')
  if (fig) {
    const f1 = mk('i', 'pp-sheetb pp-b1')
    const f2 = mk('i', 'pp-sheetb pp-b2')
    fig.prepend(f2, f1)
    gsap
      .timeline({ scrollTrigger: { trigger: fig, start: 'top 80%' } })
      .from(fig, {
        rotationY: -70,
        x: -60,
        opacity: 0,
        duration: 1.5,
        ease: 'power3.out',
        transformPerspective: 1000,
      })
      .from([f1, f2], { inset: '0px', duration: 0.9, stagger: 0.14, ease: 'back.out(2)' }, 0.8)
  }
  function card(e, start) {
    const w = mk('div', 'pp-stack')
    e.before(w)
    const a = mk('i', 'pp-un pp-u2', w)
    const b = mk('i', 'pp-un pp-u1', w)
    w.append(e)
    const h = e.closest('.pp-venues') ? one('h3', e) : one('h2', e)
    gsap
      .timeline({ scrollTrigger: { trigger: w, start: start || 'top 80%' } })
      .fromTo(
        e,
        { rotationX: 86, opacity: 0 },
        {
          rotationX: 0,
          opacity: 1,
          duration: 1.4,
          ease: 'power3.out',
          transformOrigin: '50% 0%',
          transformPerspective: 1300,
          clearProps: 'transform',
        },
        0,
      )
      .fromTo(
        b,
        { x: -8, y: -8, opacity: 0 },
        { x: 0, y: 0, opacity: 1, duration: 0.8, ease: 'back.out(2)' },
        0.9,
      )
      .fromTo(
        a,
        { x: -16, y: -16, opacity: 0 },
        { x: 0, y: 0, opacity: 1, duration: 0.9, ease: 'back.out(2)' },
        1.02,
      )
      .add(() => {
        letters(h)
        stand(h, 0)
      }, 0.7)
  }
  all('.pp-venue').forEach((v) => card(v))
  if (one('.pp-form')) card(one('.pp-form'), 'top 76%')
  all('.pp-album figure').forEach((b, i) => {
    gsap.fromTo(
      b,
      { rotationY: i % 2 ? 85 : -85, opacity: 0, y: 40 },
      {
        rotationY: 0,
        opacity: 1,
        y: 0,
        duration: 1.5,
        ease: 'power3.out',
        transformPerspective: 1000,
        scrollTrigger: { trigger: b, start: 'top 90%' },
      },
    )
  })

  /* ---- night ---- */
  const ni = one('.pp-night')
  if (ni) {
    const closing = one('.pp-closing')
    ni.style.overflow = 'hidden'
    Room(ni, 1.5, closing, 0.05)
    const sk = mk('canvas', 'pp-stars', closing)
    const sc = sk.getContext('2d')
    const P = []
    let on = false
    near(closing, (v) => (on = v))
    for (let i = 0; i < 30; i++)
      P.push({ x: Math.random(), y: 0.1 + Math.random() * 0.42, f: R(0, 6), s: R(0.5, 1.4), z: R(1.6, 4) })
    gsap.ticker.add((tm) => {
      if (!on || !sc) return
      const w = sk.clientWidth
      const h = sk.clientHeight
      const d = Math.min(DPR, 1.5)
      if (sk.width !== Math.round(w * d)) {
        sk.width = Math.round(w * d)
        sk.height = Math.round(h * d)
      }
      sc.setTransform(d, 0, 0, d, 0, 0)
      sc.clearRect(0, 0, w, h)
      sc.fillStyle = '#fbe7bd'
      P.forEach((p) => {
        const a = 0.35 + 0.65 * Math.max(0, Math.sin(tm * p.s + p.f))
        const z = p.z * (0.7 + 0.4 * a)
        const x = p.x * w - eye.x * 5 * p.z
        const y = p.y * h
        sc.globalAlpha = a
        sc.beginPath()
        for (let j = 0; j < 10; j++) {
          const q = j * 0.6283 - 1.571
          const r = j % 2 ? z * 0.45 : z
          sc.lineTo(x + Math.cos(q) * r, y + Math.sin(q) * r)
        }
        sc.fill()
      })
    })
  }

  /* ---- after a reply, the card leaves as a paper boat ---- */
  reply((th) => {
    const NS = 'http://www.w3.org/2000/svg'
    const b = mk('div', 'pp-pboat', document.body)
    const svg = document.createElementNS(NS, 'svg')
    svg.setAttribute('viewBox', '0 0 160 100')
    for (const [d, fill] of [
      ['M80 6L118 62H42Z', '#fffaf3'],
      ['M80 6L118 62H80Z', '#f1dccb'],
      ['M6 52L42 62H118L154 52L126 94H34Z', '#fff4e8'],
      ['M80 62H118L154 52L126 94H80Z', '#edd0bd'],
      ['M42 62L80 94L118 62Z', '#f8e6d8'],
    ]) {
      const p = document.createElementNS(NS, 'path')
      p.setAttribute('d', d)
      p.setAttribute('fill', fill)
      svg.append(p)
    }
    b.append(svg)
    const r = th.getBoundingClientRect()
    const y = r.top + r.height / 2 - 50
    gsap.set(b, { x: innerWidth / 2 - 80, y })
    gsap
      .timeline({ onComplete: () => b.remove() })
      .fromTo(b, { scale: 0, rotation: -50 }, { scale: 1, rotation: 0, duration: 1, ease: 'back.out(1.6)' })
      .to(b, { x: innerWidth + 60, duration: 3.6, ease: 'power1.in' }, 0.9)
      .to(b, { y: y - 26, rotation: 5, duration: 0.62, repeat: 5, yoyo: true, ease: 'sine.inOut' }, 0.9)
    const h = one('.pp-thanksHead')
    h.removeAttribute('data-cut')
    h.removeAttribute('aria-label')
    letters(h)
    h.style.opacity = 0
    gsap.delayedCall(2.2, () => stand(h, 0))
    ink(one('.pp-thanksText'), 2.8)
    ink(one('.pp-again'), 3.1)
  })
  // Opening a question or changing the reply changes the page's height: the scroll-led parts are measured again.
  for (const n of ['change', 'toggle', 'click'])
    document.addEventListener(
      n,
      (e) => {
        if (e.target.closest?.('details,form,.pp-again')) setTimeout(() => ScrollTrigger.refresh(), 60)
      },
      true,
    )
  addEventListener('load', () => ScrollTrigger.refresh())
  document.fonts?.ready.then(() => ScrollTrigger.refresh())
}
