// Balloon Post: the owner's kit (29 Dec 2026). This is the kit's own script with the kit's numbers; only the names
// carry the "bp-" prefix and the words come from the page instead of the kit's sample. It runs on the browser's own
// animations and two canvases (no GSAP): the film behind the soft ring, the balloon that travels with the scroll
// and changes sides between stops, the clouds that drift at their own speeds, the kites and the floating clouds
// that rock, the paper confetti, the stars over the cloud town, and the airmail letter whose words change. The
// motion presets cover none of these, so none is used. With less motion there is no opening and nothing moves.
import { prefersReducedMotion } from '@linksmyevent/motion'

const root = document.documentElement
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => [...r.querySelectorAll(s)]
const RM = prefersReducedMotion()
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const mix = (a, b, t) => a + (b - a) * t
const ease = (t) => t * t * (3 - 2 * t)
const rnd = (a, b) => a + Math.random() * (b - a)
const page = $('.bp-page')
const opening = $('.bp-opening')

// ---------------------------------------------------------------- the family's words, as the kit writes them
const indic = (s) => /[\u0900-\u0DFF]/.test(s || '')

function words() {
  // Hindi and Malayalam words take the kit's own size and line height.
  for (const e of $$('[data-bp-s]', page)) {
    if (!indic(e.textContent)) continue
    const span = document.createElement('span')
    span.className = 'bp-indic'
    span.append(...e.childNodes)
    e.append(span)
  }
  // A title stays with its name on the hosts' line.
  const hosts = $('.bp-hosts', page)
  if (hosts)
    hosts.textContent = (hosts.textContent ?? '').replace(
      /\b(Smt|Shri|Sri|Mrs|Mr|Ms|Dr|Late|Col|Lt)(\.?) /g,
      '$1$2\u00a0',
    )
}

// ---------------------------------------------------------------- very long names: the letters shrink until the
// cover holds them; headings do the same (the kit's fit)
const wide = (e) => {
  e.style.overflowWrap = 'normal'
  const r = e.scrollWidth / e.clientWidth
  e.style.overflowWrap = ''
  return r
}
function fit() {
  for (const e of $$('h2, h3, .bp-names, .bp-tagline', page)) {
    e.style.fontSize = ''
    const r = wide(e)
    if (r > 1.005)
      e.style.fontSize = Math.floor((parseFloat(getComputedStyle(e).fontSize) / r) * 9.6) / 10 + 'px'
  }
  const h = $('.bp-cover h1', page)
  const box = $('.bp-words', page)
  const card = $('.bp-card', page)
  if (!h || !box || !card) return
  const hs = parseFloat(getComputedStyle(root).getPropertyValue('--hs')) || 1
  let f = 25 * hs
  let z = 1
  const set = () => {
    h.style.fontSize = f + 'cqw'
    box.style.setProperty('--z', z)
  }
  const tall = () =>
    box.offsetHeight >
    card.clientHeight * 0.4 - box.getBoundingClientRect().top + card.getBoundingClientRect().top
  set()
  while (f > 4.4 && $$('.bp-n', h).some((e) => wide(e) > 1.005)) {
    f -= 0.5
    set()
  }
  const best = f
  while (f > best * 0.72 && tall()) {
    f -= 0.5
    set()
  }
  while (z > 0.78 && tall()) {
    z -= 0.04
    set()
  }
  while (f > 4.4 && tall()) {
    f -= 0.5
    set()
  }
}

/** The floating clouds and the kites rock a little. */
const sway = (q, kf, ms, o) => {
  if (RM) return
  $$(q, page).forEach((e, i) => {
    if (o) e.style.transformOrigin = o
    e.animate(kf, {
      duration: ms * (1 + (i % 3) * 0.11),
      delay: -i * 470,
      iterations: Infinity,
      direction: 'alternate',
      easing: 'ease-in-out',
    })
  })
}
// anything that moves with the scroll: one listener, one frame
const onView = []
let busy = false
const view = () => {
  busy = false
  onView.forEach((f) => f())
}

// ---------------------------------------------------------------- things in the air: one canvas, each piece a
// drawing, turned over by its own spin and pushed by the scroll
function air(o) {
  if (RM) return
  const cv = document.createElement('canvas')
  const g = cv.getContext('2d')
  if (!g) return
  cv.className = o.cls || 'bp-air'
  cv.setAttribute('aria-hidden', 'true')
  ;(o.at || document.body).append(cv)
  let W
  let H
  let k
  let last = scrollY
  let gust = 0
  let then = 0
  const size = () => {
    k = Math.min(2, devicePixelRatio || 1)
    W = cv.clientWidth
    H = cv.clientHeight
    cv.width = W * k
    cv.height = H * k
  }
  size()
  addEventListener('resize', size)
  const P = Array.from({ length: o.n }, (_, i) => ({
    i,
    x: rnd(0, W),
    y: rnd(0, H),
    s: rnd(...o.size),
    r: rnd(0, 6.28),
    f: rnd(0, 6.28),
    vr: rnd(-0.8, 0.8),
    vf: rnd(1, 2.6),
    v: rnd(...o.fall),
    ph: rnd(0, 6.28),
    n: i,
  }))
  const run = (now) => {
    const dt = Math.min(0.05, (now - then) / 1000 || 0)
    then = now
    gust += ((scrollY - last) * 0.5 - gust) * 0.12
    last = scrollY
    if (!o.at || (cv.getBoundingClientRect().bottom > 0 && cv.getBoundingClientRect().top < innerHeight)) {
      g.setTransform(k, 0, 0, k, 0, 0)
      g.clearRect(0, 0, W, H)
      for (const p of P) {
        p.ph += dt
        p.x += (Math.sin(p.ph * 1.2) * (o.sway ?? 18) + (o.wind || 0)) * dt
        p.y += p.v * dt - (o.at ? 0 : gust * (o.push ?? 0.45))
        p.r += p.vr * dt
        p.f += p.vf * dt
        const m = p.s * 2
        if (p.y > H + m) {
          p.y = -m
          p.x = rnd(0, W)
        }
        if (p.y < -m) {
          p.y = H + m
          p.x = rnd(0, W)
        }
        if (p.x < -m) p.x = W + m
        if (p.x > W + m) p.x = -m
        g.save()
        o.draw(g, p, now / 1000, W, H)
        g.restore()
      }
    }
    requestAnimationFrame(run)
  }
  requestAnimationFrame(run)
}

// ---------------------------------------------------------------- the balloon travels with you, from side to side
// past every stop; the clouds drift at their own speeds
function balloon() {
  const sky = $('.bp-sky', page)
  const bal = $('.bp-balloon', page)
  if (!sky || !bal) return
  if (RM) {
    bal.style.display = 'none'
    return
  }
  // The balloon flies down to the reply; with no reply on the page, to whatever stands under the stops.
  const end = bal.nextElementSibling
  let pos = null
  let want = [0, 0]
  const flyTo = () => {
    const r = sky.getBoundingClientRect()
    const W = sky.clientWidth
    const y = clamp(innerHeight * 0.6 - r.top, -W * 0.1, (end ? end.offsetTop : sky.clientHeight) - W * 0.52)
    const gaps = $$('.bp-stop', sky).map((s) => s.offsetTop + s.parentNode.offsetTop)
    let k = gaps.findIndex((g) => g > y - W * 0.15)
    if (k < 0) k = gaps.length
    const a = k ? gaps[k - 1] : -W * 0.3
    const b = k < gaps.length ? gaps[k] : a + W * 2
    const g = W * 0.52
    const t = ease(clamp((y - b + g * 0.9) / g))
    const side = k % 2 ? 1 : 0
    const L = -W * 0.11
    const R = W * 0.84
    return [mix(side ? L : R, side ? R : L, t), y - W * 0.2]
  }
  const step = () => {
    pos = pos || want.slice()
    pos[0] += (want[0] - pos[0]) * 0.06
    pos[1] += (want[1] - pos[1]) * 0.1
    const lean = clamp((want[0] - pos[0]) * 0.12, -9, 9)
    bal.style.transform = `translate(${pos[0].toFixed(1)}px,${pos[1].toFixed(1)}px) rotate(${(lean + Math.sin(performance.now() / 900) * 2).toFixed(2)}deg)`
    requestAnimationFrame(step)
  }
  onView.push(() => {
    want = flyTo()
  })
  view()
  requestAnimationFrame(step)
  const puffs = $$('.bp-puff', sky)
  onView.push(() => {
    const y = scrollY
    for (const p of puffs)
      p.style.transform = `translateY(${((sky.offsetTop + p.offsetTop - y - innerHeight / 2) * +p.dataset.s * -1).toFixed(1)}px)`
  })
}

// ---------------------------------------------------------------- countdown
function countdown() {
  const box = $('.bp-count', page)
  const at = Date.parse(box?.dataset.bpClock ?? '')
  if (!box || Number.isNaN(at)) return
  for (const d of $$('div[hidden]', box)) d.hidden = false
  const tick = () => {
    const d = (Math.max(0, at - Date.now()) / 1000) | 0
    const v = { days: (d / 86400) | 0, hours: ((d / 3600) % 24) | 0, min: ((d / 60) % 60) | 0, sec: d % 60 }
    for (const b of $$('b', box)) {
      const x = String(v[b.dataset.k])
      if (b.textContent !== x) b.textContent = x
    }
  }
  tick()
  setInterval(tick, 1000)
}

// ---------------------------------------------------------------- the reply: the letter stays where it is, its
// words change, and the balloon from the stamp waits beside the thank-you, rocking a little
function reply() {
  const form = $('form[data-rsvp]', page)
  const L = $('.bp-letter', page)
  const ask = $('.bp-ask', page)
  const thanks = $('.bp-thanks', page)
  if (!form || !L || !ask || !thanks || typeof MutationObserver === 'undefined') return
  const done = $('.bp-done', thanks)
  const thx = $('.bp-thx', thanks)
  const put = () => {
    ask.hidden = true
    thanks.hidden = false
    if (RM) return
    thx.getAnimations().forEach((a) => a.cancel())
    thx.animate(
      [{ transform: 'translateY(-1.5%) rotate(-1.5deg)' }, { transform: 'translateY(1.5%) rotate(1.5deg)' }],
      { duration: 2200, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' },
    )
  }
  const to = () =>
    scrollTo({
      top: L.getBoundingClientRect().top + scrollY - innerHeight * 0.22,
      behavior: RM ? 'instant' : 'smooth',
    })
  const sent = async () => {
    $('.bp-who', thanks).textContent = String(form.elements.name?.value ?? '').trim()
    if (RM) {
      put()
      to()
      done.focus({ preventScroll: true })
      return
    }
    const h = L.offsetHeight
    await L.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, fill: 'forwards' }).finished
    put()
    const n = L.offsetHeight
    L.style.overflow = 'hidden'
    to()
    await L.animate(
      [
        { height: h + 'px', opacity: 0 },
        { height: n + 'px', opacity: 1 },
      ],
      { duration: 800, easing: 'cubic-bezier(.4,0,.2,1)' },
    ).finished
    L.getAnimations().forEach((a) => a.cancel())
    L.style.overflow = ''
    done.focus({ preventScroll: true })
  }
  // The page's own script marks the form once the reply is saved; a changed reply is saved the same way.
  let was = form.dataset.sent
  new MutationObserver(() => {
    if (form.dataset.sent === 'true' && (was !== 'true' || !ask.hidden)) sent()
    was = form.dataset.sent
  }).observe(form, { attributes: true, attributeFilter: ['data-sent'] })
  form.addEventListener('submit', () => delete form.dataset.sent, true)
  $('.bp-again', thanks).addEventListener('click', () => {
    thanks.hidden = true
    ask.hidden = false
    form.elements.name?.focus()
  })
}

// ---------------------------------------------------------------- words arrive
const WRITE = [
  { opacity: 0, transform: 'translateY(22px) scale(.8)' },
  { opacity: 1, transform: 'translateY(-5px) scale(1.04)', offset: 0.6 },
  { opacity: 1, transform: 'none' },
]
const play = (el, kf, ms, o = {}) =>
  el.animate(kf, { duration: ms, easing: 'cubic-bezier(.3,.6,.2,1)', fill: 'both', ...o })
let coverWords = []
function arrive() {
  if (RM || typeof IntersectionObserver === 'undefined') return
  coverWords = $$('.bp-w0', page)
  for (const e of coverWords) e.style.opacity = 0
  const late = $$('.bp-w, .bp-write', page)
  for (const e of late) e.style.opacity = 0
  const io = new IntersectionObserver(
    (es) =>
      es.forEach((e) => {
        if (!e.isIntersecting) return
        io.unobserve(e.target)
        const el = e.target
        const s = el.classList.contains('bp-write')
        play(
          el,
          s
            ? WRITE
            : [
                { opacity: 0, transform: 'translateY(18px)' },
                { opacity: 1, transform: 'none' },
              ],
          s ? 1300 : 1000,
        ).onfinish = (a) => {
          el.style.opacity = ''
          a.target.cancel()
        }
      }),
    { rootMargin: '0px 0px -8% 0px' },
  )
  for (const e of late) io.observe(e)
}
/** The cover's words arrive, one after another. */
function reveal() {
  root.classList.remove('bp-locked')
  coverWords.forEach((w, i) => {
    const b = w.classList.contains('bp-big')
    play(w, b ? WRITE : [{ opacity: 0 }, { opacity: 1 }], b ? 1500 : 1000, {
      delay: 250 + i * 380,
    }).onfinish = (a) => {
      w.style.opacity = ''
      a.target.cancel()
    }
  })
}

// A link that ends in #rsvp (a reminder) goes to the reply, after the opening when there is one. Only this page
// scrolls: scrollIntoView would also move the website around the phone in "Try it live".
function goFromLink() {
  const id = location.hash.slice(1)
  const el = id && document.getElementById(id)
  if (el) scrollTo({ top: el.getBoundingClientRect().top + scrollY, behavior: 'auto' })
}

// ---------------------------------------------------------------- the opening: one tap plays the film; at 6.5 s
// the page takes over with a 1.1 s cross-fade and the words arrive
const HANDOVER = 6.5
function open() {
  // A page opened again half way down has no opening. A link to a part of the page (#rsvp) is not that: the browser
  // has already gone there, so the film plays first and the page goes to the part afterwards.
  const linked = location.hash.length > 1 && document.getElementById(location.hash.slice(1))
  if (!opening || RM || (scrollY > 200 && !linked)) {
    opening?.remove()
    reveal()
    if (location.hash) goFromLink()
    return
  }
  root.classList.add('bp-locked')
  if (history.scrollRestoration) history.scrollRestoration = 'manual'
  scrollTo(0, 0)
  // The browser goes to a linked part (#rsvp) by itself, also after this script has run: the film keeps the top.
  const hold = () => {
    if (root.classList.contains('bp-locked')) {
      if (scrollY) scrollTo(0, 0)
    } else removeEventListener('scroll', hold)
  }
  addEventListener('scroll', hold)
  const v = $('video', opening)
  const tip = $('.bp-tip', opening)
  const button = $('button', opening)
  let started = false
  v.muted = true
  tip.animate([{ transform: 'none' }, { transform: 'translateY(-5px)' }, { transform: 'none' }], {
    duration: 1700,
    iterations: Infinity,
    easing: 'ease-in-out',
  })
  // the kit's "tapring": a second ring widens and fades around the first
  $('i', tip)?.animate(
    [
      { transform: 'none', opacity: 0.95 },
      { transform: 'scale(2.1)', opacity: 0 },
    ],
    { duration: 1900, iterations: Infinity, easing: 'ease-out' },
  )
  button.addEventListener('click', async () => {
    if (started) return
    started = true
    tip.style.opacity = 0
    await new Promise((r) => {
      v.onended = v.onerror = r
      setTimeout(r, 15000)
      // A film that has not started after 4 s (no data, or a phone that will not play it) gives way to the page.
      setTimeout(() => {
        if (v.currentTime < 0.1) r()
      }, 4000)
      if (v.error) r()
      const p = v.play()
      if (p) p.catch(r)
      const c = () => (v.currentTime >= HANDOVER ? r() : requestAnimationFrame(c))
      requestAnimationFrame(c)
    })
    opening.style.pointerEvents = 'none'
    reveal()
    await opening.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 1100,
      easing: 'ease-in-out',
      fill: 'forwards',
    }).finished
    v.pause()
    opening.remove()
    if (location.hash) goFromLink()
  })
}

if (page) {
  words()
  fit()
  addEventListener('resize', fit)
  document.fonts?.ready.then(fit)
  if (typeof MutationObserver !== 'undefined')
    new MutationObserver(fit).observe(root, {
      attributes: true,
      attributeFilter: ['data-easy', 'data-bp-fonts'],
    })
  if (!RM) {
    addEventListener(
      'scroll',
      () => {
        if (!busy) {
          busy = true
          requestAnimationFrame(view)
        }
      },
      { passive: true },
    )
    addEventListener('resize', view)
  }
  balloon()
  sway(
    '.bp-isle',
    [{ transform: 'translateY(-1.3cqw) rotate(-.7deg)' }, { transform: 'translateY(1.3cqw) rotate(.7deg)' }],
    2600,
    '50% 60%',
  )
  sway(
    '.bp-count div',
    [{ transform: 'rotate(-4deg)' }, { transform: 'rotate(4deg) translateY(-1cqw)' }],
    1500,
    '50% 0',
  )
  // paper confetti in the air
  const paper = ['#F6A9BB', '#FBE4A1', '#A8D8C8', '#9CC9E8', '#FFFFFF']
  air({
    n: 20,
    size: [4, 8],
    fall: [14, 34],
    draw: (g, p) => {
      g.translate(p.x, p.y)
      g.rotate(p.r)
      g.scale(1, Math.cos(p.f))
      g.fillStyle = paper[p.n % 5]
      g.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.62)
    },
  })
  // stars over the cloud town
  const closing = $('.bp-closing', page)
  if (closing)
    air({
      at: closing,
      cls: 'bp-fx',
      n: 46,
      size: [1, 2.6],
      fall: [0, 0],
      sway: 0,
      draw: (g, p, t) => {
        g.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.9 + p.n))
        g.fillStyle = '#FFF6D8'
        g.beginPath()
        g.arc(p.x, p.y * 0.5, p.s, 0, 7)
        g.fill()
      },
    })
  reply()
  arrive()
  countdown()
  addEventListener('hashchange', goFromLink)
  open()
} else {
  opening?.remove()
}
