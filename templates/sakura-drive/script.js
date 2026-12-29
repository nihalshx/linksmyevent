// Sakura Drive: the owner's kit (29 Dec 2026). This is the kit's own script with the kit's numbers; only the names
// carry the "sd-" prefix and the words come from the page instead of the kit's sample. It runs on the browser's own
// animations and two canvases (no GSAP): the blossoms on the windscreen and the wipers that sweep them away, the
// road that is drawn from wherever the stops land, the trees that look for free grass, the car that drives down
// the road with the scroll, the petals in the air, the pile of prints and the reply card whose words change. The
// motion presets cover none of these, so none is used. With less motion there is no opening and nothing moves.
import { prefersReducedMotion } from '@linksmyevent/motion'

const root = document.documentElement
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => [...r.querySelectorAll(s)]
const RM = prefersReducedMotion()
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const page = $('.sd-page')
const opening = $('.sd-opening')
/** The design's own folder of pictures (the petals and blossoms are drawn by the script). */
const A = page?.dataset.sdA ?? ''

// ---------------------------------------------------------------- the couple's words, as the kit writes them
const indic = (s) => /[\u0900-\u0DFF]/.test(s || '')
/** The first letter of a name, whole (a Malayalam or Hindi letter is more than one code point). */
const first = (n) => {
  const s = (n || '').trim()
  if (typeof Intl !== 'undefined' && Intl.Segmenter)
    return [...new Intl.Segmenter().segment(s)][0]?.segment || ''
  return Array.from(s)[0] || ''
}
const NAMES = $$('.sd-cover h1 .sd-n').map((e) => e.textContent ?? '')

function words() {
  // Hindi and Malayalam words take the kit's own size and line height.
  for (const e of $$('[data-sd-s]', page)) {
    if (!indic(e.textContent)) continue
    const span = document.createElement('span')
    span.className = 'sd-indic'
    span.append(...e.childNodes)
    e.append(span)
  }
  // A title stays with its name on the hosts' line.
  const hosts = $('.sd-hosts', page)
  if (hosts)
    hosts.textContent = (hosts.textContent ?? '').replace(
      /\b(Smt|Shri|Sri|Mrs|Mr|Ms|Dr|Late|Col|Lt)(\.?) /g,
      '$1$2\u00a0',
    )
  // The couple's first letters on the key's tag.
  const tag = opening && $('.sd-key span', opening)
  if (tag)
    NAMES.slice(0, 2).forEach((n, j) => {
      if (j) {
        const amp = document.createElement('i')
        amp.textContent = '&'
        tag.append(amp)
      }
      tag.append(first(n))
    })
}

// ---------------------------------------------------------------- very long names: the letters shrink until the
// cover holds them; headings do the same (the kit's fit)
const wide = (e) => {
  e.style.overflowWrap = 'normal'
  const r = e.scrollWidth / e.clientWidth
  e.style.overflowWrap = ''
  return r
}
let ready = 0
function fit() {
  for (const e of $$('h2, h3, .sd-names, .sd-tagline', page)) {
    e.style.fontSize = ''
    const r = wide(e)
    if (r > 1.005)
      e.style.fontSize = Math.floor((parseFloat(getComputedStyle(e).fontSize) / r) * 9.6) / 10 + 'px'
  }
  const h = $('.sd-cover h1', page)
  const box = $('.sd-words', page)
  const cover = $('.sd-cover', page)
  if (h && box && cover) {
    const hs = parseFloat(getComputedStyle(root).getPropertyValue('--hs')) || 1
    let f = 17 * hs
    let z = 1
    const set = () => {
      h.style.fontSize = f + 'cqw'
      box.style.setProperty('--z', z)
    }
    // The picture keeps its shape on every phone (short phones see less of the road). Long names first get a
    // little smaller; if they still reach the bell tower, the sky above grows.
    cover.style.setProperty('--sky', '0px')
    cover.style.removeProperty('--tall')
    const H = Math.round(Math.max(cover.clientHeight, cover.clientWidth * 2.16))
    cover.style.setProperty('--tall', H + 'px')
    const over = () => box.offsetHeight - H * 0.232
    const tall = () => over() > 0
    set()
    while (f > 4.4 && $$('.sd-n', h).some((e) => wide(e) > 1.005)) {
      f -= 0.5
      set()
    }
    const best = f
    while (f > best * 0.8 && tall()) {
      f -= 0.5
      set()
    }
    while (z > 0.88 && tall()) {
      z -= 0.04
      set()
    }
    if (tall()) cover.style.setProperty('--sky', Math.ceil(over()) + 'px')
  }
  afterFit()
}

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

// ---------------------------------------------------------------- a pile of prints: swipe the top one away and it
// goes to the bottom. Buttons and arrow keys do the same
function deck(host) {
  const P = $$('figure', host)
  if (P.length < 2) return
  const lay = () =>
    P.forEach((p, i) => {
      p.style.zIndex = P.length - i
      p.style.transform = i
        ? `translate(${(i % 2 ? 1 : -1) * Math.min(i, 3) * 2.2}%, ${Math.min(i, 3) * 1.8}%) rotate(${(i % 2 ? 1 : -1) * (2 + Math.min(i, 3) * 2)}deg)`
        : 'none'
      p.toggleAttribute('inert', i > 0)
    })
  const slow = RM ? 'none' : 'transform .55s cubic-bezier(.2,.8,.3,1)'
  for (const p of P) p.style.transition = slow
  lay()
  const send = (d) => {
    const p = P.shift()
    P.push(p)
    if (RM) return lay()
    p.style.transform = `translate(${d * 118}%, -4%) rotate(${d * 16}deg)`
    setTimeout(lay, 300)
  }
  let x0 = 0
  let dx = 0
  let on = false
  host.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return
    on = true
    x0 = e.clientX
    dx = 0
    P[0].style.transition = 'none'
    host.setPointerCapture?.(e.pointerId)
  })
  host.addEventListener('pointermove', (e) => {
    if (!on) return
    dx = e.clientX - x0
    P[0].style.transform = `translateX(${dx}px) rotate(${dx * 0.05}deg)`
  })
  const up = (e) => {
    if (!on) return
    on = false
    P[0].style.transition = slow
    if (Math.abs(dx) > 46) return send(Math.sign(dx))
    lay()
    // A plain tap on the top print opens it large in Linksmyevent's photo viewer.
    if (e.type === 'pointerup' && Math.abs(dx) < 6)
      $('img', P[0])?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  }
  host.addEventListener('pointerup', up)
  host.addEventListener('pointercancel', up)
  for (const b of $$('[data-go]', host.parentNode)) b.addEventListener('click', () => send(+b.dataset.go))
  host.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') send(1)
    if (e.key === 'ArrowLeft') send(-1)
  })
}

// ---------------------------------------------------------------- the road
// HERO is the street painted on the cover, in parts of the picture: x, y, size of the car. The drawn road takes
// over at the bottom edge, passes every stop on its free side in long curves, and goes out through the garden gate.
const HERO = [
  [0.545, 0.752, 0.2],
  [0.55, 0.8, 0.3],
  [0.545, 0.87, 0.5],
  [0.52, 0.94, 0.76],
  [0.5, 1, 0.96],
]
const SVG = 'http://www.w3.org/2000/svg'
const road = page && $('.sd-road', page)
const smooth = (t) => t * t * (3 - 2 * t)
let LINE = []
let TOP = 0
function afterFit() {
  if (!ready || !road) return
  const W = road.clientWidth
  const u = W / 100
  const r0 = road.getBoundingClientRect()
  const card = $('.sd-card', page)?.getBoundingClientRect()
  const at = card
    ? HERO.map(([x, y, s]) => [
        card.top - r0.top + y * card.height,
        (card.left - r0.left + x * card.width) / u,
        20,
        s,
      ])
    : []
  const start = -18 * u
  while (at.length && at[at.length - 1][0] > start - 2 * u) at.pop()
  at.push([start, 50, 50, 0.96], [2 * u, 50, 50, 0.97], [26 * u, 37, 32, 1])
  $$('.sd-stop', road).forEach((s, i) => {
    const x = s.classList.contains('sd-r') ? 18.5 : 81.5
    const d = x < 50 ? 1 : -1
    const a = s.offsetTop + (i ? -3 : 50) * u
    const b = s.offsetTop + s.offsetHeight + 1 * u
    const n = Math.max(1, Math.round((b - a) / (46 * u)))
    for (let k = 0; k <= n; k++) at.push([a + ((b - a) * k) / n, x + (k % 2 ? 1 : -1) * d, 15.5, 1])
  })
  const g = $('.sd-wall', road).offsetTop
  at.push(
    [g - 4 * u, 50, 12, 0.9],
    [g + 25 * u, 50, 12, 0.9],
    [g + 30 * u, 50, 14, 1],
    [g + 42 * u, 50, 27, 1],
    [g + 50 * u, 50, 27, 1],
    [g + 62 * u, 50, 3, 1],
  )
  TOP = at[0][0]
  const L = []
  const step = 6
  const end = g + 62 * u
  for (let y = TOP, k = 0; y <= end; y += step) {
    while (k < at.length - 2 && y > at[k + 1][0]) k++
    const [y0, x0, w0, s0] = at[k]
    const [y1, x1, w1, s1] = at[k + 1]
    const t = clamp((y - y0) / Math.max(1, y1 - y0))
    const s = smooth(t)
    L.push([
      (x0 + (x1 - x0) * s) * u,
      y,
      (w0 + (w1 - w0) * (y > g + 30 * u ? Math.sqrt(1 - (1 - t) * (1 - t)) : s)) * u,
      s0 + (s1 - s0) * s,
    ])
  }
  // the middle line, rounded once more; then each edge is the outside of all circles along it, rounded too: no
  // corner can appear
  const soft = (v, s) => {
    const q = Math.max(1, Math.round((s * u) / step))
    for (let k = 0; k < 3; k++) {
      const o = v.slice()
      let sum = 0
      for (let j = -q; j <= q; j++) sum += o[clamp(j, 0, o.length - 1)]
      for (let i = 0; i < o.length; i++) {
        v[i] = sum / (2 * q + 1)
        sum += o[Math.min(o.length - 1, i + q + 1)] - o[Math.max(0, i - q)]
      }
    }
    return v
  }
  const free = L.findIndex((p) => p[1] >= start)
  const sx = soft(
    L.slice(free).map((p) => p[0]),
    5,
  )
  sx.forEach((x, i) => {
    const t = clamp((i * step) / (12 * u))
    L[free + i][0] += (x - L[free + i][0]) * t
  })
  LINE = L
  const D = L.slice(free)
  const edge = (m, e) =>
    soft(
      D.map(([, y], i) => {
        let best = m * -1e9
        for (let j = Math.max(0, i - 40); j < Math.min(D.length, i + 41); j++) {
          const w = D[j][2] + e
          const d = D[j][1] - y
          if (Math.abs(d) < w) {
            const x = D[j][0] + m * Math.sqrt(w * w - d * d)
            if (m * x > m * best) best = x
          }
        }
        return best
      }),
      2.6,
    )
  const pts = (v) => v.map((x, i) => `${x.toFixed(1)} ${(D[i][1] - start).toFixed(1)}`)
  const shape = (e) => `M${pts(edge(-1, e)).join('L')}L${pts(edge(1, e)).reverse().join('L')}Z`
  const both = (e) => `M${pts(edge(-1, e)).join('L')}M${pts(edge(1, e)).join('L')}`
  for (const e of $$('.sd-way, .sd-stones', road)) e.style.height = end - start + 'px'
  $('.sd-stones', road).style.clipPath = `path('${shape(0)}')`
  $('.sd-low', road).setAttribute('d', shape(17))
  $('.sd-kerb', road).setAttribute('d', shape(12))
  $('.sd-top', road).setAttribute('d', shape(10.5))
  $('.sd-gap', road).setAttribute('d', both(5.6))
  $('.sd-in1', road).setAttribute('d', shape(1.2))
  plant(D, u, g)
  // fallen petals lie on the paving, always the same ones
  let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const F1 = []
  for (let i = 8; i < D.length - 20; i += (4 + rnd() * 5) | 0) {
    const [x, y, w] = D[i]
    const z = 7 + rnd() * 8
    const im = document.createElementNS(SVG, 'image')
    im.setAttribute('href', `${A}petal-${(rnd() * 11) | 0}.webp`)
    im.setAttribute('width', z.toFixed(1))
    im.setAttribute('height', z.toFixed(1))
    im.setAttribute(
      'transform',
      `translate(${(x + (rnd() * 2 - 1) * (w - 14)).toFixed(1)} ${(y - start).toFixed(1)}) scale(1 .66) rotate(${(rnd() * 360) | 0})`,
    )
    F1.push(im)
  }
  $('.sd-fallen', road).replaceChildren(...F1)
  place(1)
}

// ---------------------------------------------------------------- the green: every tree looks for free grass at the
// outer edge of the page. It has to keep clear of the road, of all words and of the other plants; if there is no
// room it stays away
function plant(D, u, wall) {
  const W = road.clientWidth
  const y0 = D[0][1]
  const step = 6
  const boxes = $$('.sd-stop', road).map((s) => {
    const l = s.offsetLeft
    const p = parseFloat(getComputedStyle(s).paddingTop) || 0
    return [l, s.offsetTop + p - 1 * u, l + s.offsetWidth, s.offsetTop + s.offsetHeight + 1 * u]
  })
  const used = []
  const road1 = (a, b) => {
    let l = 1e9
    let r = -1e9
    for (
      let i = clamp(((a - y0) / step) | 0, 0, D.length - 1),
        e = clamp(((b - y0) / step) | 0, 0, D.length - 1);
      i <= e;
      i += 2
    ) {
      l = Math.min(l, D[i][0] - D[i][2])
      r = Math.max(r, D[i][0] + D[i][2])
    }
    return [l - 13, r + 13]
  }
  const hit = (q, m = 0) =>
    boxes.concat(used).some((b) => q[0] < b[2] + m && q[2] > b[0] - m && q[1] < b[3] + m && q[3] > b[1] - m)
  const put = (e, small, from) => {
    const w0 = +e.dataset.w
    const img = e.lastElementChild
    const ra = img.getAttribute('height') / img.getAttribute('width')
    for (const k of small ? [1, 0.8] : [1, 0.92, 0.84, 0.76, 0.68, 0.6])
      for (let y = from; y < wall - 10 * u; y += 3 * u)
        for (const side of Math.round(from / u) % 2 ? [0, 1] : [1, 0]) {
          const w = w0 * k * u
          const h = w * ra
          const out = small ? -1.5 * u : w * 0.36
          const x = side ? W - w + out : -out
          const q = [Math.max(0, x + w * 0.04), y + h * 0.04, Math.min(W, x + w * 0.96), y + h]
          const [l, r] = road1(q[1], q[3] + 2 * u)
          if (side ? q[0] < r : q[2] > l) continue
          if (hit(q, small ? 1 * u : 2 * u)) continue
          if (y - from > 95 * u) break
          used.push(q)
          e.style.width = w + 'px'
          e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`
          e.classList.add('sd-in')
          return y + h * 0.45
        }
    e.classList.remove('sd-in')
    return 0
  }
  let y = 4 * u
  for (const e of $$('.sd-dec.sd-big', road)) {
    const n = put(e, 0, y)
    y = n || y + 30 * u
  }
  y = 10 * u
  for (const e of $$('.sd-dec.sd-sml', road)) {
    const n = put(e, 1, y)
    y = n ? n + 26 * u : y + 40 * u
  }
}

// ---------------------------------------------------------------- the car: three drawings, chosen by the way the
// road bends
const car = page && $('.sd-car', page)
const views = car ? $$('img', car) : []
let at = null
let want = 0
let going = 0
let tilt = 0
let parked = !RM
const spot = (y) => {
  const i = clamp((y - TOP) / 6, 1, LINE.length - 4) | 0
  const a = LINE[Math.max(0, i - 5)]
  const b = LINE[Math.min(LINE.length - 1, i + 5)]
  const p = LINE[i]
  return [p[0], y, Math.atan2(b[0] - a[0], b[1] - a[1]) * 57.3, p[3]]
}
const aim = () => {
  const r = road.getBoundingClientRect()
  const u = road.clientWidth / 100
  const end = $('.sd-wall', road).offsetTop - 7 * u
  return RM ? -6 * u : clamp(innerHeight * 0.58 - r.top, TOP + 4, end)
}
function place(jump) {
  if (!LINE.length || !car) return
  want = parked ? TOP + 4 : aim()
  if (jump) at = at === null ? want : Math.min(at, LINE[LINE.length - 1][1])
  if (RM) at = want
  const [x, y, a, s] = spot(at)
  const k = Math.abs(a) < 15 ? 2 : a < 0 ? 0 : 1
  views.forEach((v, i) => v.classList.toggle('sd-on', i === k))
  car.disabled = s < 0.4
  const lean = k === 2 ? -a * 0.35 : clamp((Math.abs(a) - 38) * 0.3, -7, 7) * (a < 0 ? 1 : -1)
  tilt = jump ? lean : tilt + (lean - tilt) * 0.16
  car.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${s.toFixed(3)}) rotate(${tilt.toFixed(2)}deg)`
}

// ---------------------------------------------------------------- sakura on the wind: a few petals in front of
// everything, blown harder by scrolling
const SHAPES = RM
  ? []
  : Array.from({ length: 11 }, (_, i) => {
      const m = new Image()
      m.src = `${A}petal-${i}.webp`
      return m
    })
const drawPetal = (g, p, k) => {
  const m = SHAPES[p.n]
  if (!m.naturalWidth) return
  const w = p.s * k
  const h = (w * m.naturalHeight) / m.naturalWidth
  g.save()
  g.translate(p.x * k, p.y * k)
  g.rotate(p.r)
  g.scale(1, p.flip === undefined ? 1 : 0.25 + 0.75 * Math.abs(Math.cos(p.flip)))
  g.globalAlpha = p.o === undefined ? 1 : p.o
  g.drawImage(m, -w / 2, -h / 2, w, h)
  g.restore()
}
/** A burst of petals at a point of the screen. */
let puff = null
/** After the opening the car comes out of the house and down the painted street. */
let go = null
function air() {
  if (RM || !road || !car) return
  const cv = document.createElement('canvas')
  cv.className = 'sd-air'
  cv.setAttribute('aria-hidden', 'true')
  document.body.append(cv)
  const g = cv.getContext('2d')
  if (!g) return
  const R = (a, b) => a + Math.random() * (b - a)
  let W
  let H
  let k
  let gust = 0
  let lastY = scrollY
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
  const P = Array.from({ length: 14 }, () => ({
    n: (Math.random() * SHAPES.length) | 0,
    x: R(0, 460),
    y: R(-900, 900),
    s: R(9, 21),
    r: R(0, 6),
    flip: R(0, 6),
    vr: R(-1, 1),
    vf: R(1, 2.6),
    v: R(24, 52),
    ph: R(0, 6),
    o: R(0.7, 1),
  }))
  const X0 = () => cv.getBoundingClientRect().left
  puff = (x, y) => {
    for (let i = 0; i < 26; i++) {
      const a = R(0, 6.28)
      const v = R(60, 260)
      P.push({
        n: (Math.random() * SHAPES.length) | 0,
        x: x - X0(),
        y,
        s: R(9, 20),
        r: R(0, 6),
        flip: R(0, 6),
        vr: R(-3, 3),
        vf: R(2, 5),
        v: R(40, 80),
        ph: R(0, 6),
        o: 1,
        bx: Math.cos(a) * v,
        by: Math.sin(a) * v - 90,
        life: 2.6,
      })
    }
  }
  const blow = (now) => {
    const dt = Math.min(0.05, (now - then) / 1000 || 0)
    then = now
    const y = scrollY
    gust += ((y - lastY) * 0.55 - gust) * 0.12
    lastY = y
    g.clearRect(0, 0, cv.width, cv.height)
    for (let i = P.length; i--;) {
      const p = P[i]
      if (p.life !== undefined) {
        p.life -= dt
        if (p.life <= 0) {
          P.splice(i, 1)
          continue
        }
        p.x += p.bx * dt
        p.y += p.by * dt
        p.bx *= 1 - 1.8 * dt
        p.by *= 1 - 1.8 * dt
        p.o = clamp(p.life)
      }
      p.ph += dt
      p.x += (Math.sin(p.ph * 1.3) * 22 - 13) * dt - Math.abs(gust) * 0.1
      p.y += p.v * dt - gust * 0.5
      p.r += p.vr * dt * (1 + Math.abs(gust) * 0.2)
      p.flip += p.vf * dt
      if (p.y > H + 26) {
        p.y = -26
        p.x = R(0, W * 1.2)
      }
      if (p.y < -60) {
        p.y = H + 20
        p.x = R(0, W * 1.2)
      }
      if (p.x < -26) p.x = W + 24
      drawPetal(g, p, k)
    }
    requestAnimationFrame(blow)
  }
  requestAnimationFrame(blow)
  const drive = () => {
    going = 0
    const d = want - at
    if (Math.abs(d) > innerHeight * 1.5) at = want - Math.sign(d) * innerHeight * 1.5
    if (Math.abs(d) > 0.3) {
      at += d * 0.075
      place()
      going = requestAnimationFrame(drive)
    }
  }
  const wake = () => {
    if (parked) return
    want = aim()
    if (!going) going = requestAnimationFrame(drive)
  }
  onView.push(wake)
  view()
  for (const v of views)
    v.animate(
      [{ translate: '0 0' }, { translate: '0 -.8px' }, { translate: '0 .3px' }, { translate: '0 0' }],
      { duration: 340, iterations: Infinity, easing: 'ease-in-out' },
    )
  go = () => {
    parked = false
    want = aim()
    at = TOP + 4
    if (!going) going = requestAnimationFrame(drive)
  }
}

/** Tap the car: a small hop, and petals. (The kit's two notes of an old horn are left out: the page is silent.) */
function horn() {
  car?.addEventListener('click', () => {
    if (RM) return
    car.animate(
      [
        { translate: '0 0' },
        { translate: '0 -9px' },
        { translate: '0 0' },
        { translate: '0 -4px' },
        { translate: '0 0' },
      ],
      { duration: 520, easing: 'ease-out' },
    )
    const r = car.getBoundingClientRect()
    puff?.(r.left + r.width / 2, r.top + r.height * 0.4)
  })
}

/** Rings open on the water of the fountain. */
function fountain() {
  if (RM) return
  $$('.sd-fount i', page).forEach((e, i) =>
    e.animate(
      [
        { transform: 'scale(.2)', opacity: 0 },
        { opacity: 0.9, offset: 0.25 },
        { transform: 'scale(1.25)', opacity: 0 },
      ],
      { duration: 2400, delay: i * 800, iterations: Infinity, easing: 'ease-out' },
    ),
  )
}

// ---------------------------------------------------------------- countdown
function countdown() {
  const box = $('.sd-count', page)
  const when = Date.parse(box?.dataset.sdClock ?? '')
  if (!box || Number.isNaN(when)) return
  for (const d of $$('div[hidden]', box)) d.hidden = false
  const tick = () => {
    const d = (Math.max(0, when - Date.now()) / 1000) | 0
    const v = { days: (d / 86400) | 0, hours: ((d / 3600) % 24) | 0, min: ((d / 60) % 60) | 0, sec: d % 60 }
    for (const b of $$('b', box)) {
      const x = String(v[b.dataset.k])
      if (b.textContent !== x) b.textContent = x
    }
  }
  tick()
  setInterval(tick, 1000)
}

// ---------------------------------------------------------------- the reply: the card stays where it is, its words
// change, and the couple says thank you
function reply() {
  const form = $('form[data-rsvp]', page)
  const L = $('.sd-letter', page)
  const ask = $('.sd-ask', page)
  const thanks = $('.sd-thanks', page)
  if (!form || !L || !ask || !thanks || typeof MutationObserver === 'undefined') return
  const done = $('.sd-done', thanks)
  const put = () => {
    ask.hidden = true
    thanks.hidden = false
  }
  const to = () =>
    scrollTo({
      top: L.getBoundingClientRect().top + scrollY - innerHeight * 0.2,
      behavior: RM ? 'instant' : 'smooth',
    })
  const sent = async () => {
    $('.sd-who', thanks).textContent = String(form.elements.name?.value ?? '').trim()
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
    const r = $('.sd-thx', L).getBoundingClientRect()
    puff?.(r.left + r.width / 2, r.top + r.height * 0.4)
    done.focus({ preventScroll: true })
  }
  // The page's own script marks the form once the reply is saved; a changed reply is saved the same way.
  let was = form.dataset.sent
  new MutationObserver(() => {
    if (form.dataset.sent === 'true' && (was !== 'true' || !ask.hidden)) sent()
    was = form.dataset.sent
  }).observe(form, { attributes: true, attributeFilter: ['data-sent'] })
  form.addEventListener('submit', () => delete form.dataset.sent, true)
  $('.sd-again', thanks).addEventListener('click', () => {
    thanks.hidden = true
    ask.hidden = false
    form.elements.name?.focus()
  })
}

// ---------------------------------------------------------------- words arrive
const WRITE = [
  { opacity: 0, clipPath: 'inset(-30% 100% -30% -12%)' },
  { opacity: 1, offset: 0.2 },
  { opacity: 1, clipPath: 'inset(-30% -12% -30% -12%)' },
]
const play = (el, kf, ms, o = {}) =>
  el.animate(kf, { duration: ms, easing: 'cubic-bezier(.3,.6,.2,1)', fill: 'both', ...o })
function arrive() {
  if (RM || typeof IntersectionObserver === 'undefined') return
  const late = $$('.sd-w, .sd-write', page)
  for (const e of late) e.style.opacity = 0
  const io = new IntersectionObserver(
    (es) =>
      es.forEach((e) => {
        if (!e.isIntersecting) return
        io.unobserve(e.target)
        const el = e.target
        const s = el.classList.contains('sd-write')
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
    { rootMargin: '0px 0px -7% 0px' },
  )
  for (const e of late) io.observe(e)
}
/** The page is free to scroll, and the car sets off. */
function reveal() {
  root.classList.remove('sd-locked')
  if (RM) return
  go?.()
}

// A link that ends in #rsvp (a reminder) goes to the reply, after the opening when there is one. Only this page
// scrolls: scrollIntoView would also move the website around the phone in "Try it live".
function goFromLink() {
  const id = location.hash.slice(1)
  const el = id && document.getElementById(id)
  if (el) scrollTo({ top: el.getBoundingClientRect().top + scrollY, behavior: 'auto' })
}

// ---------------------------------------------------------------- the opening
// The page itself is behind the windscreen, under a blanket of blossoms. Every petal is its own piece: the wipers
// push them along, they drop off the end of each stroke, the wind takes the rest, and the view moves out through
// the glass. Less motion: no opening at all.
function open() {
  if (!opening || RM || scrollY > 200) {
    opening?.remove()
    reveal()
    if (location.hash) goFromLink()
    return
  }
  root.classList.add('sd-locked')
  if (history.scrollRestoration) history.scrollRestoration = 'manual'
  const key = $('.sd-key', opening)
  const box = $('.sd-in', opening)
  const pane = $('canvas', opening)
  const pg = pane.getContext('2d')
  const W1 = $('.sd-w1', opening)
  const W2 = $('.sd-w2', opening)
  const coverWords = $('.sd-cover .sd-words', page)
  const REST = 84
  const LEFT = -40
  let started = false
  let angle = REST
  let stroke = 0
  let blown = false
  let B = []
  let pk = 1
  let live1 = true
  const wipe = (a) => {
    angle = a
    W1.style.transform = W2.style.transform = `rotate(${a}deg)`
  }
  const RR = (a, b) => a + Math.random() * (b - a)
  // whole blossoms over single petals; every one carries its own soft shadow
  const BLOOMS = Array.from({ length: 8 }, (_, i) => {
    const m = new Image()
    m.src = `${A}blossom-${i}.webp`
    return m
  })
  const cast = new Map()
  const drawBloom = (g, p, k) => {
    const m = p.b === undefined ? SHAPES[p.n] : BLOOMS[p.b]
    if (!m.naturalWidth) return
    let c = cast.get(m)
    if (!c) {
      const z = 300 / Math.max(m.naturalWidth, m.naturalHeight)
      c = document.createElement('canvas')
      c.width = c.height = 352
      const q = c.getContext('2d')
      q.shadowColor = 'rgba(150,40,80,.42)'
      q.shadowBlur = 18
      q.shadowOffsetY = 8
      q.drawImage(
        m,
        176 - (m.naturalWidth * z) / 2,
        176 - (m.naturalHeight * z) / 2,
        m.naturalWidth * z,
        m.naturalHeight * z,
      )
      cast.set(m, c)
    }
    const w = (p.s * k * 176) / 150
    g.save()
    g.translate(p.x * k, p.y * k)
    g.rotate(p.r)
    g.scale(1, p.flip === undefined ? 1 : 0.25 + 0.75 * Math.abs(Math.cos(p.flip)))
    g.globalAlpha = p.o === undefined ? 1 : p.o
    g.drawImage(c, -w / 2, -w / 2, w, w)
    g.restore()
  }
  function strew() {
    if (!live1) return
    pk = Math.min(2, devicePixelRatio || 1)
    const w = pane.clientWidth
    const h = pane.clientHeight
    pane.width = w * pk
    pane.height = h * pk
    if (started) return
    B = []
    const lay = (s, gap, bloom) => {
      const L = []
      const g = s * gap
      const cols = Math.ceil(w / g) + 1
      const rows = Math.ceil(h / g) + 1
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++)
          L.push({
            n: (Math.random() * SHAPES.length) | 0,
            ...(bloom && { b: (Math.random() * 8) | 0 }),
            x: (c + (r % 2) * 0.5 + RR(-0.3, 0.3)) * g,
            y: (r + RR(-0.3, 0.3)) * g,
            s: s * RR(0.8, 1.28),
            r: RR(0, 6.3),
            q: RR(0, 6.3),
            a: Math.random() < 0.3 ? RR(0.04, 0.12) : 0.02,
            m: 0,
          })
      B.push(...L.sort(() => Math.random() - 0.5))
    }
    lay(w / 9, 0.52)
    lay(w / 6.8, 0.68, 1)
  }
  const pivots = () =>
    [W1, W2].map((w) => ({
      x: w.offsetLeft + w.offsetWidth / 2,
      y: w.offsetTop + w.offsetHeight,
      l: w.offsetHeight,
    }))
  let before = 0
  let prev = REST
  function fly(p, vx, vy) {
    p.m = 2
    p.vx = vx
    p.vy = vy
    p.vr = RR(-4, 4)
    p.flip = 0
    p.vf = RR(3, 8)
    p.o = 1
    p.age = 0
  }
  function blossoms(now) {
    if (!live1) return
    const dt = Math.min(0.04, (now - before) / 1000 || 0)
    before = now
    const P = pivots()
    const h = pane.clientHeight
    pg.clearRect(0, 0, pane.width, pane.height)
    const lo = Math.min(prev, angle)
    const hi = Math.max(prev, angle)
    const dir = Math.sign(angle - prev)
    if (!started && Math.random() < dt * 2.6) {
      const p = B[B.length - 1 - ((Math.random() * 60) | 0)]
      if (p && !p.m) {
        B.push({ ...p, a: 0.02 })
        p.m = 2
        p.vx = RR(-30, 20)
        p.vy = RR(20, 60)
        p.vr = RR(-2, 2)
        p.flip = 0
        p.vf = RR(2, 5)
        p.o = 1
        p.age = 0
        B.splice(B.indexOf(p), 1)
        B.push(p)
      }
    }
    for (let i = B.length; i--;) {
      const p = B[i]
      if (p.m === 0) {
        if (stroke && dir)
          for (const v of P) {
            const dx = p.x - v.x
            const dy = p.y - v.y
            const d = Math.hypot(dx, dy)
            if (d < v.l * 0.97 && d > v.l * 0.06) {
              const t = Math.atan2(dx, -dy) * 57.3
              if (t > lo - 3 && t < hi + 3) {
                p.m = 1
                p.v = v
                p.d = d
                p.lead = RR(0, 7) * dir
                p.vr = RR(-3, 3)
                break
              }
            }
          }
        if (blown && Math.random() < dt * 5) fly(p, RR(-260, 120), RR(-420, -90))
      }
      if (p.m === 1) {
        const t = (angle + p.lead) / 57.3
        const nx = p.v.x + Math.sin(t) * p.d
        const ny = p.v.y - Math.cos(t) * p.d
        p.px = nx - p.x
        p.py = ny - p.y
        p.x = nx
        p.y = ny
        p.r += p.vr * dt * 2
        if (!stroke || Math.random() < dt * 0.9)
          fly(
            p,
            (p.px / Math.max(dt, 0.008)) * 0.5 + RR(-60, 60),
            (p.py / Math.max(dt, 0.008)) * 0.4 + RR(-130, 20),
          )
      }
      if (p.m === 2) {
        p.age += dt
        p.vy += 260 * dt
        p.vx *= 1 - 1.1 * dt
        p.vy *= 1 - 1.5 * dt
        p.x += (p.vx + Math.sin(p.age * 5 + p.q) * 46) * dt
        p.y += p.vy * dt
        p.r += p.vr * dt
        p.flip += p.vf * dt
        p.o = clamp((2.3 - p.age) / 0.8)
        if (p.o <= 0 || p.y > h + 40) B.splice(i, 1)
      }
    }
    prev = angle
    const wind = Math.sin(now / 900)
    for (const p of B) {
      const r = p.r
      if (p.m === 0) p.r = r + Math.sin(now / 700 + p.q) * p.a + wind * p.a * 0.5
      drawBloom(pg, p, pk)
      p.r = p.m === 0 ? r : p.r
    }
    requestAnimationFrame(blossoms)
  }
  const swing = (from, to, ms) =>
    new Promise((done) => {
      const t0 = performance.now()
      stroke = 1
      const f = (now) => {
        const t = clamp((now - t0) / ms)
        wipe(from + (to - from) * (0.5 - Math.cos(t * Math.PI) / 2))
        if (t < 1) requestAnimationFrame(f)
        else {
          stroke = 0
          setTimeout(done, 50)
        }
      }
      requestAnimationFrame(f)
    })
  // while the glass is closed the town and the names stand a little lower, in the middle of the windscreen
  const down = $$('.sd-cover .sd-card, .sd-cover .sd-words', page)
  async function startOpening() {
    if (started) return
    started = true
    if (coverWords) coverWords.style.visibility = ''
    key.getAnimations().forEach((a) => a.cancel())
    key.animate(
      [
        { transform: 'none' },
        { transform: 'rotate(15deg)' },
        { transform: 'rotate(-10deg)' },
        { transform: 'rotate(6deg)' },
        { transform: 'rotate(-3deg)' },
        { transform: 'none' },
      ],
      { duration: 2200, easing: 'ease-out' },
    )
    $('.sd-lit', opening).animate(
      [{ opacity: 0 }, { opacity: 0.9, offset: 0.2 }, { opacity: 0.3, offset: 0.35 }, { opacity: 0.85 }],
      { duration: 700, fill: 'forwards' },
    )
    box.animate(
      [
        { transform: 'none' },
        { transform: 'scale(1.012)' },
        { transform: 'none' },
        { transform: 'scale(1.008)' },
        { transform: 'none' },
      ],
      { duration: 420 },
    )
    await new Promise((r) => setTimeout(r, 380))
    const hum = box.animate(
      [{ translate: '0 0' }, { translate: '.5px -.9px' }, { translate: '-.5px .7px' }, { translate: '0 0' }],
      { duration: 120, iterations: Infinity, composite: 'add' },
    )
    await swing(REST, LEFT, 1050)
    await swing(LEFT, REST, 950)
    await swing(REST, LEFT, 900)
    blown = true
    await swing(LEFT, REST, 900)
    hum.cancel()
    opening.style.pointerEvents = 'none'
    setTimeout(reveal, 500)
    for (const e of down)
      e.animate([{ translate: e.style.translate }, { translate: '0 0' }], {
        duration: 1900,
        easing: 'cubic-bezier(.4,0,.2,1)',
      })
    for (const e of down) e.style.translate = ''
    await box.animate(
      [
        { transform: 'none', opacity: 1 },
        { transform: 'scale(.985)', opacity: 1, offset: 0.12 },
        { transform: 'scale(2.500)', opacity: 1, offset: 0.8 },
        { transform: 'scale(3.300)', opacity: 0 },
      ],
      { duration: 1900, easing: 'cubic-bezier(.45,0,.55,1)', fill: 'forwards' },
    ).finished
    live1 = false
    opening.remove()
    if (car) car.style.visibility = ''
    if (location.hash) goFromLink()
  }
  if (coverWords) coverWords.style.visibility = 'hidden'
  scrollTo(0, 0)
  for (const e of down) e.style.translate = `0 ${Math.round(innerHeight * 0.12)}px`
  if (car) car.style.visibility = 'hidden'
  wipe(REST)
  strew()
  addEventListener('resize', strew)
  requestAnimationFrame(blossoms)
  $('button', opening).addEventListener('click', startOpening)
  key.animate([{ transform: 'rotate(-3deg)' }, { transform: 'rotate(4deg)' }], {
    duration: 1500,
    iterations: Infinity,
    direction: 'alternate',
    easing: 'ease-in-out',
  })
  $('.sd-garland', opening).animate([{ transform: 'rotate(-2.500deg)' }, { transform: 'rotate(2.500deg)' }], {
    duration: 1900,
    iterations: Infinity,
    direction: 'alternate',
    easing: 'ease-in-out',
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
      attributeFilter: ['data-easy', 'data-sd-fonts'],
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
  ready = 1
  fit()
  if (road && typeof ResizeObserver !== 'undefined') new ResizeObserver(() => afterFit()).observe(road)
  air()
  sway(
    '.sd-dec.sd-big img:not(.sd-sh)',
    [{ transform: 'rotate(-.8deg)' }, { transform: 'rotate(1deg)' }],
    3100,
    '50% 100%',
  )
  $$('.sd-pile', page).forEach(deck)
  horn()
  fountain()
  reply()
  arrive()
  countdown()
  addEventListener('hashchange', goFromLink)
  open()
} else {
  opening?.remove()
}
