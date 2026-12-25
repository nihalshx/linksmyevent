// Kesar Mahal: every movement of the owner's kit, with the kit's own numbers. The opening film; the sky full of
// lanterns, each with its own distance, drift, sway and flicker; the parakeets; the climb down the palace; the
// fountain's falling water; the cars that roll up between the rooms; the painted windows with their petals and
// lamps; the blossoms that swing; words arriving; the countdown; the palace that lights up at the end. The motion
// presets cover none of these, so none is used. With reduced motion there is no opening and nothing moves by
// itself; only the countdown's numbers change.
import { prefersReducedMotion } from '@linksmyevent/motion'

const root = document.documentElement
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s))
const canAnimate = typeof Element !== 'undefined' && 'animate' in Element.prototype
const hasIO = typeof IntersectionObserver !== 'undefined'
const RM = prefersReducedMotion() || !canAnimate || !hasIO
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const mix = (a, b, t) => a + (b - a) * t
const smooth = (t) => t * t * (3 - 2 * t)
const page = $('main.page')
const ASSETS = page?.dataset.kmAssets || ''
const ARRIVE = 'cubic-bezier(.18,.8,.24,1)'

// ---------------------------------------------------------------- the couple's font choice, Hindi and Malayalam
// The kit's "easy for elders" letters are 12.5% larger: the couple's font choice says which one is on.
{
  const body = getComputedStyle(root).getPropertyValue('--font-body')
  if (/Mukta/.test(body) && !/Jost/.test(body)) root.dataset.kmFonts = 'elders'
}
for (const el of $$('.km-host, .km-nm, .km-tagline, .km-scene h3, .km-story h2, .km-bye p'))
  if (/[\u0900-\u0DFF]/.test(el.textContent || '')) el.classList.add('km-indic')

// "Play our song" floats over the page. The column is a size container (the kit's cqw sizes), and some browsers
// pin a floating button to a size container instead of the screen, so the button stands outside it.
{
  const song = $('[data-lme-song]')
  const audio = $('[data-lme-song-audio]')
  if (song && page?.contains(song)) document.body.append(song, ...(audio ? [audio] : []))
}
const startSong = () => {
  const button = $('[data-lme-song]')
  const audio = $('[data-lme-song-audio]')
  if (button && audio && audio.paused) button.click()
}

// ---------------------------------------------------------------- pictures the canvases draw
const load = (name) => Object.assign(new Image(), { src: `${ASSETS}${name}.webp` })
const PAPER = [1, 2, 3].map((n) => load(`lantern-${n}`))
const BIRD = RM ? null : load('parakeet')
const GLOW = (() => {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  if (!g) return c
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  r.addColorStop(0, 'rgba(255,190,90,.8)')
  r.addColorStop(0.35, 'rgba(255,130,40,.3)')
  r.addColorStop(1, 'rgba(255,100,20,0)')
  g.fillStyle = r
  g.fillRect(0, 0, 128, 128)
  return c
})()

// ---------------------------------------------------------------- the lantern sky
// A lantern is [across, down, size, which paper]. Two layers hang in the first sky and one in the closing night.
class Air {
  constructor(cv, lanterns, glow = 0.8) {
    this.cv = cv
    this.g = cv?.getContext('2d')
    this.L = lanterns.map(([x, y, z, k = 0], i) => ({ x, y, z, k, v: 0.012 + z * 0.016, s: i * 1.7 }))
    this.glow = glow
    this.birds = []
    this.W = this.H = this.k = 0
  }
  size() {
    if (!this.cv) return
    this.W = this.cv.clientWidth
    this.H = this.cv.clientHeight
    this.k = Math.min(2, devicePixelRatio || 1)
    const w = Math.round(this.W * this.k)
    const h = Math.round(this.H * this.k)
    if (this.cv.width !== w || this.cv.height !== h) {
      this.cv.width = w
      this.cv.height = h
    }
  }
  draw(t, lift, dt, fade = 1) {
    const { g, W, H, k } = this
    if (!g || !W) return
    g.setTransform(k, 0, 0, k, 0, 0)
    g.clearRect(0, 0, W, H)
    if (fade <= 0) return
    g.globalAlpha = fade
    for (const l of this.L) {
      const im = PAPER[l.k]
      if (!im.naturalWidth) continue
      const w = U * 0.19 * l.z
      const h = (w * im.naturalHeight) / im.naturalWidth
      const span = H * 1.5 + h
      const up = t * l.v * H + lift * l.z * 0.8
      const y = ((((l.y * H - up + h) % span) + span) % span) - h
      const x =
        (l.x + Math.sin(t * 0.31 + l.s) * 0.022 * l.z + Math.sin(t * 0.12 + l.s * 2) * 0.03 - 0.5) * U + W / 2
      const r = Math.sin(t * 0.62 + l.s) * 0.085 + Math.sin(t * 0.29 + l.s) * 0.05
      if (y > H + h) continue
      const f = this.glow * (0.78 + 0.13 * Math.sin(t * 7.3 + l.s * 9) + 0.09 * Math.sin(t * 12.1 + l.s * 4))
      g.save()
      g.translate(x, y)
      g.rotate(r)
      g.globalCompositeOperation = 'lighter'
      g.globalAlpha = fade * f
      g.drawImage(GLOW, -w * 1.25, -w * 1.05, w * 2.5, w * 2.5)
      g.globalCompositeOperation = 'source-over'
      g.globalAlpha = fade
      g.drawImage(im, -w / 2, -h / 2, w, h)
      g.globalCompositeOperation = 'lighter'
      g.globalAlpha = fade * f * 0.5
      g.drawImage(GLOW, -w * 0.5, -h * 0.02, w, h * 0.62)
      g.restore()
    }
    this.fly(dt)
  }
  // Parakeets: assets/parakeet.webp holds one filmed wing beat in 15 frames. They climb with quick beats and
  // shoot down with folded wings.
  send(left, n, y0, y1) {
    for (let i = 0; i < n; i++)
      this.birds.push({
        left,
        age: -i * (190 + Math.random() * 260),
        dur: 3300 + Math.random() * 700,
        a: y0 + (Math.random() - 0.5) * 0.1 + i * 0.02,
        b: y1 + (Math.random() - 0.5) * 0.12,
        c: (Math.random() - 0.5) * 0.3,
        size: ((i ? 78 + Math.random() * 44 : 132) * this.W) / 400,
        ph: Math.random() * 15,
        beat: 0.9 + Math.random() * 0.25,
        w: Math.random() * 6,
      })
  }
  fly(dt) {
    const { g, W, H } = this
    if (!BIRD?.naturalWidth || !this.birds.length) return
    this.birds = this.birds.filter((b) => b.age < b.dur)
    for (const b of [...this.birds].sort((p, q) => p.size - q.size)) {
      b.age += dt
      if (b.age < 0) continue
      const at = (t) => [
        -0.28 + 1.56 * t,
        mix(b.a, b.b, smooth(t)) + Math.sin(t * Math.PI) * b.c + Math.sin(t * 9 + b.w) * 0.012,
      ]
      const t = b.age / b.dur
      const p = at(t)
      const q = at(t + 0.01)
      const dx = (q[0] - p[0]) * W
      const dy = (q[1] - p[1]) * H
      const climb = -dy / Math.hypot(dx, dy)
      b.ph = (b.ph + (dt / 1000) * 47 * b.beat * clamp(1 + climb * 0.45, 0.7, 1.3)) % 15
      const f = b.ph | 0
      g.save()
      g.globalAlpha = 1
      g.translate((b.left ? 1 - p[0] : p[0]) * W, p[1] * H)
      if (b.left) g.scale(-1, 1)
      g.rotate(Math.atan2(dy, dx) * 0.7)
      g.drawImage(
        BIRD,
        (f % 6) * 340,
        ((f / 6) | 0) * 340,
        340,
        340,
        -b.size / 2,
        -b.size / 2,
        b.size,
        b.size,
      )
      g.restore()
    }
  }
}
// prettier-ignore
const far = new Air($('#km-far'), [[.2,.08,.3,2],[.36,.05,.22,1],[.62,.09,.26],[.84,.2,.34,1],[.1,.36,.34],[.5,.5,.24,2],[.9,.46,.36],[.28,.56,.3,1],[.72,.62,.28,2],[.06,.74,.38,1],[.44,.84,.3],[.93,.86,.26,1],[.66,1.0,.34,2],[.16,1.08,.28],[.82,1.2,.36],[.34,1.3,.3,2],[.55,1.38,.24,1]], .9)
// prettier-ignore
const near = new Air($('#km-near'), [[.1,.2,.7,1],[.91,.1,.86],[.95,.56,.6,2],[.05,.6,1.15],[.7,.98,.74,1],[.24,1.18,.9,2],[.88,1.34,1.2,1],[.5,1.44,.62]], .95)
// prettier-ignore
const late = new Air($('#km-late'), [[-.01,.2,.5],[1,.1,.6,1],[0,.6,.34,2],[1,.5,.4],[1,.86,.7,2],[-.01,.98,.6,1],[1,1.2,.36],[0,1.32,.46,2],[1.01,1.4,.5,1]], 1)

// ---------------------------------------------------------------- where everything is
// Palace and courtyard: width against the opening film's frame, shape, and where the palace stands behind the
// fountain.
const PAL = { w: 1.24, r: 2598 / 1463 }
const CRT = { w: 1.06, r: 1995 / 1536, base: 0.372 }
const gate = $('.km-gate')
const stage = $('.km-stage')
const skyEl = $('.km-sky')
const palace = $('.km-palace')
const court = $('.km-court')
const water = $('.km-water')
const names = $('.km-names')
const night = $('.km-night')
const lit = $('.km-lit')
const litOn = $('.km-lit .km-on')
const sparks = $('#km-sparks')
let V = innerHeight
let W = 1
let U = 1
let CH = 0
let y0 = 0
let base = 0
let walk = 0
let cars = []
let tops = { night: Infinity, lit: Infinity, end: 0 }
let sway = []
let panes = []
const topOf = (el) => el.getBoundingClientRect().top + scrollY

function measure() {
  const k = Math.min(2, devicePixelRatio || 1)
  const size = (cv, w, h) => {
    if (!cv) return
    cv.width = Math.round(w * k)
    cv.height = Math.round(h * k)
  }
  if (stage) {
    V = stage.clientHeight
    W = stage.clientWidth
    U = Math.max(W, V * 0.5625)
    const PW = U * PAL.w
    const CW = U * CRT.w
    CH = CW * CRT.r
    y0 = V * 0.69
    base = y0 + PW * PAL.r
    walk = base - CH * CRT.base + CH - V
    skyEl.style.width = U + 'px'
    skyEl.style.left = (W - U) / 2 + 'px'
    palace.style.width = PW + 'px'
    palace.style.marginLeft = -PW / 2 + 'px'
    court.style.width = CW + 'px'
    court.style.marginLeft = -CW / 2 + 'px'
    gate.style.height = V + walk + 'px'
    size(water, W, V)
  } else {
    W = page?.clientWidth || innerWidth
    V = innerHeight
    U = Math.max(W, V * 0.5625)
  }
  for (const a of [far, near, late]) a.size()
  if (sparks) size(sparks, sparks.clientWidth, sparks.clientHeight)
  tops = {
    night: night ? topOf(night) : Infinity,
    lit: lit ? topOf(lit) : Infinity,
    end: root.scrollHeight - innerHeight,
  }
  cars = $$('.km-car').map((c) => ({
    c,
    y: topOf(c.closest('.km-seam')),
    on: false,
    h: c.offsetHeight || W * 0.6,
    wick: c.classList.contains('km-wick'),
  }))
  panes = $$('.km-pane').map((p) => ({
    im: $('.km-in img', p),
    y: topOf(p),
    h: p.offsetHeight,
    gl: $$('.km-gl', p),
  }))
  sway = $$('.km-swing').map((e, i) => {
    const old = sway[i]
    return {
      e,
      y: topOf(e.closest('.km-pane')),
      h: W,
      a: old ? old.a : (i % 2 ? 1 : -1) * 6,
      v: 0,
      s: i * 1.9,
    }
  })
}

// Headings keep every word whole: one that is too wide gets smaller letters.
function fitHeads() {
  for (const e of $$('.km-room h2, .km-scene h3, .km-left h2, .km-bye p, .km-tagline')) {
    e.style.fontSize = ''
    e.style.overflowWrap = 'normal'
    const px = parseFloat(getComputedStyle(e).fontSize)
    const r = e.scrollWidth / e.clientWidth
    if (r > 1) e.style.fontSize = Math.floor((px / r) * 0.985 * 10) / 10 + 'px'
    e.style.overflowWrap = ''
  }
}
// Very long names: the letters shrink until the sky above the palace holds them.
function fit() {
  const h = names && $('h1', names)
  if (!h) return
  let f = 19
  h.style.fontSize = ''
  const tall = () => names.offsetTop + names.offsetHeight > V * 0.665
  const wide = () =>
    $$('.km-nm', h).some((e) => {
      e.style.overflowWrap = 'normal'
      const w = e.scrollWidth > e.clientWidth + 1
      e.style.overflowWrap = ''
      return w
    })
  while (f > 4.4 && (tall() || wide())) {
    f -= 0.6
    h.style.fontSize = f + 'cqw'
  }
}

// The palace stands further away than the courtyard, so it moves more slowly and the fountain slides up in front
// of it.
const lag = (s) => (walk - s) * 0.13
function place() {
  if (!stage) return
  const s = scrollY
  if (s > walk + V * 1.1) {
    stage.style.visibility = 'hidden'
    return
  }
  stage.style.visibility = ''
  near.cv.style.opacity = clamp((walk - s) / (V * 0.5))
  const a = clamp(s, 0, walk)
  const q = a / walk
  const k = RM ? 0 : 1
  const start = walk * 0.13 * k
  skyEl.style.transform = `translate3d(0,${-q * V * 0.24}px,0)`
  names.style.transform = `translate3d(0,${-a * 0.94}px,0)`
  names.style.visibility = a > V ? 'hidden' : ''
  palace.style.transform = `translate3d(0,${y0 - a + start - lag(a) * k}px,0) scale(${mix(1, 1.05, q)})`
  const cy = base + start - CH * CRT.base - a
  const near2 = clamp((V * 1.1 - cy) / (V * 1.1))
  court.style.transform = `translate3d(0,${cy - start + (1 - near2) * V * 0.16 * k}px,0) scale(${mix(1 + 0.12 * k, 1, Math.min(1, near2 * 1.35))})`
  court.style.visibility = cy < V * 1.35 ? '' : 'hidden'
}

// ---------------------------------------------------------------- the fountain
// Drops leave both bowls, fall on their own weight and ring the pool: [across, down, push, where they land].
const jets = []
const rings = []
// prettier-ignore
const JET = [[.436,.176,-1,.262],[.566,.176,1,.262],[.462,.182,-.5,.262],[.541,.182,.5,.262],[.389,.262,-1,.372],[.611,.262,1,.372],[.43,.281,-.6,.385],[.572,.281,.6,.385],[.4,.27,-.8,.378],[.6,.27,.8,.378]]
function run(dt) {
  const g = water?.getContext('2d')
  if (!g) return
  const rnd = Math.random
  const k = water.width / W
  const r = court.getBoundingClientRect()
  const f = stage.getBoundingClientRect()
  const X = r.left - f.left
  const Y = r.top - f.top
  const w = r.width
  const h = r.height
  g.setTransform(k, 0, 0, k, 0, 0)
  g.clearRect(0, 0, W, V)
  if (court.style.visibility === 'hidden' || Y > V || Y + h * 0.42 < 0) {
    jets.length = 0
    return
  }
  const d = dt / 1000
  for (const [x, y, vx, e] of JET)
    for (let i = 0; i < 2; i++)
      jets.push({
        x: x + (rnd() - 0.5) * 0.006,
        y: y + rnd() * 0.006,
        vx: vx * (0.018 + rnd() * 0.012),
        vy: 0.01 + rnd() * 0.02,
        e: e + (rnd() - 0.5) * 0.012,
        z: 0.7 + rnd() * 0.8,
      })
  for (let i = 0; i < 2; i++)
    jets.push({
      x: 0.5 + (rnd() - 0.5) * 0.008,
      y: 0.112,
      vx: (rnd() - 0.5) * 0.05,
      vy: -0.085 - rnd() * 0.035,
      e: 0.166,
      z: 0.6 + rnd() * 0.7,
    })
  g.lineCap = 'round'
  for (let i = jets.length; i--;) {
    const p = jets[i]
    p.vy += 0.34 * d
    p.x += p.vx * d
    const oy = p.y
    p.y += p.vy * d
    if (p.y > p.e) {
      if (p.e > 0.3 && rnd() < 0.13) rings.push({ x: p.x, y: p.y, t: 0 })
      jets.splice(i, 1)
      continue
    }
    g.strokeStyle = `rgba(236,250,255,${0.34 + p.z * 0.3})`
    g.lineWidth = (p.z * w) / 420
    g.beginPath()
    g.moveTo(X + (p.x - p.vx * d * 1.6) * w, Y + (oy - p.vy * d * 0.8) * h)
    g.lineTo(X + p.x * w, Y + p.y * h)
    g.stroke()
  }
  for (let i = rings.length; i--;) {
    const o = rings[i]
    o.t += d
    if (o.t > 1.1) {
      rings.splice(i, 1)
      continue
    }
    g.strokeStyle = `rgba(230,255,246,${0.55 * (1 - o.t / 1.1)})`
    g.lineWidth = 1
    g.beginPath()
    g.ellipse(X + o.x * w, Y + o.y * h, w * (0.006 + o.t * 0.034), w * (0.002 + o.t * 0.008), 0, 0, 7)
    g.stroke()
  }
}

// ---------------------------------------------------------------- the seams, the windows, the last palace
// Cars roll up out of the distance and settle on their springs; the last lamp lights the palace.
for (const c of $$('.km-car[data-lamps]'))
  for (const l of c.dataset.lamps.split(' ')) {
    const [x, y] = l.split(',')
    const b = document.createElement('i')
    b.className = 'km-beam'
    b.style.left = x + '%'
    b.style.top = y + '%'
    c.append(b)
  }
const FLASH = [
  { opacity: 0.25 },
  { opacity: 1, offset: 0.12 },
  { opacity: 0.1, offset: 0.3 },
  { opacity: 1, offset: 0.45 },
  { opacity: 0.1, offset: 0.62 },
  { opacity: 0.62 },
]
function ride(t) {
  const s = scrollY
  for (const r of cars) {
    // With reduced motion each car simply stands on its line.
    const q = RM ? 1 : clamp((s + V - r.y + r.h * 0.1) / (V * 0.62))
    if (q <= 0 && r.q === 0) continue
    r.q = q
    const e = 1 - Math.pow(1 - q, 2.2)
    const roll = (1 - e) * 30
    const still = clamp((1 - q) * 5)
    if (r.wick) {
      r.c.style.transform = `translateY(${(1 - e) * r.h * 0.7}px) scale(${mix(0.7, 1, e)})`
      const h = r.c.firstElementChild
      h.style.scale = mix(0.4, 1, e) * (0.94 + 0.05 * Math.sin(t * 8.3) + 0.04 * Math.sin(t * 13.1))
      h.style.opacity = e * (0.86 + 0.1 * Math.sin(t * 9.7))
    } else
      r.c.style.transform = `translateY(${-(1 - e) * r.h * 0.5 + Math.sin(roll * 2.1) * 3 * still}px) scale(${mix(0.34, 1, e)}) rotate(${Math.sin(roll * 1.3) * 0.9 * still + Math.sin(t * 9) * 0.05}deg)`
    r.c.style.opacity = clamp(q * 7)
    if (q > 0.97 !== r.on) {
      r.on = q > 0.97
      if (!RM)
        for (const b of $$('.km-beam', r.c))
          b.animate(r.on ? FLASH : [{ opacity: 0.62 }, { opacity: 0.25 }], {
            duration: r.on ? 1500 : 300,
            fill: 'forwards',
          })
    }
  }
  for (const p of panes) {
    const q = (s + V / 2 - p.y - p.h / 2) / V
    if (Math.abs(q) > 1) continue
    if (p.im)
      p.im.style.transform = RM ? '' : `translateY(${q * 7}%) scale(${1.03 + 0.02 * Math.sin(t * 0.5)})`
    p.gl.forEach((g, i) => {
      g.style.opacity = 0.55 + 0.25 * Math.sin(t * (5 + i) + i * 2) + 0.12 * Math.sin(t * 11.3 + i)
    })
  }
  if (litOn && s + V > tops.lit) {
    const p = RM ? 1 : clamp((s + V - tops.lit - W * 0.62) / Math.max(1, tops.end + V - tops.lit - W * 0.72))
    litOn.style.setProperty('--r', smooth(p) * 125 + '%')
    glint(t, p)
  }
}
// Windows and lamps flicker once they are lit, and the pool catches them.
const SPOT = Array.from({ length: 70 }, (_, i) => {
  const a = (i * 0.618) % 1
  const b = (i * 0.377) % 1
  return i < 48
    ? [a, 0.42 + b * 0.2, 0.5 + (i % 5) * 0.16]
    : [0.34 + a * 0.42, 0.7 + b * 0.13, 0.4 + (i % 3) * 0.14]
})
function glint(t, p) {
  const g = sparks?.getContext('2d')
  if (!g) return
  const w = sparks.width
  const h = sparks.height
  g.clearRect(0, 0, w, h)
  if (p < 0.1) return
  const tall = (w * 1.12 * 2736) / 1536
  g.globalCompositeOperation = 'lighter'
  SPOT.forEach(([x, y, z], i) => {
    const d = Math.hypot(x - 0.5, (y - 0.78) * 1.8) / 1.1
    if (smooth(p) * 1.25 < d) return
    const f = Math.max(0, Math.sin(t * (1.1 + (i % 7) * 0.37) + i * 2.4))
    if (f < 0.2) return
    const r = w * 0.03 * z
    g.globalAlpha = f * 0.62
    g.drawImage(GLOW, x * w - r, h - tall + y * tall - r, r * 2, r * 2)
  })
  g.globalAlpha = 1
}

// ---------------------------------------------------------------- petals fall inside the painted windows
if (!RM)
  for (const n of $$('.km-in[data-petals]'))
    for (let i = 0; i < Number(n.dataset.petals); i++) {
      const e = document.createElement('i')
      e.className = 'km-pt'
      e.style.opacity = '0'
      n.append(e)
      const go = () => {
        e.style.opacity = ''
        const w = n.clientWidth
        const h = n.clientHeight
        const x = Math.random() * w
        const z = 0.6 + Math.random() * 0.7
        const r = Math.random() * 360
        e.animate(
          [0, 0.25, 0.5, 0.75, 1].map((t, j) => ({
            transform: `translate3d(${x + Math.sin(j * 1.9 + i) * w * 0.09}px,${mix(-20, h + 20, t)}px,0) scale(${z}) rotate3d(${0.4 + (i % 3) * 0.3},.6,1,${r + t * 520}deg)`,
          })),
          { duration: 5200 + Math.random() * 4200, easing: 'linear' },
        ).onfinish = () => (document.hidden ? setTimeout(go, 3000) : go())
      }
      setTimeout(go, i * 700)
    }

// ---------------------------------------------------------------- one clock for everything that lives
let T = 0
let prev = 0
let lastS = 0
let wind = 0
let wait = 2600
let flown = 0
function tick(now) {
  requestAnimationFrame(tick)
  const dt = Math.min(50, now - prev || 16)
  prev = now
  if (document.hidden) return
  T += dt / 1000
  const s = scrollY
  const vel = clamp((s - lastS) / dt, -4, 4)
  lastS = s
  wind += (vel - wind) * Math.min(1, dt / 90)
  if (stage && s < walk + V) {
    const p = clamp((s - walk) / V)
    far.draw(T, s, dt)
    near.draw(T, s, dt, 1 - p * 1.6)
    run(dt)
    wait -= dt
    if (wait < 0 && s < walk - V * 0.3) {
      near.send(flown++ % 2, 3, s < V * 0.3 ? 0.7 : 0.5, s < V * 0.3 ? 0.62 : 0.24)
      wait = 9000
    }
  }
  if (s + V > tops.night) late.draw(T, (s + V - tops.night) * 0.6, dt)
  for (const c of sway)
    if (c.y < s + V * 1.1 && c.y + c.h > s - V * 0.1) {
      const push = wind * 34 + Math.sin(T * 1.3 + c.s) * 26 + Math.sin(T * 2.9 + c.s * 2) * 9
      c.v += ((push - c.a * 16 - c.v * 1.9) * dt) / 1000
      c.a = clamp(c.a + (c.v * dt) / 1000, -13, 13)
      c.e.style.transform = `rotate(${c.a}deg)`
    }
  ride(T)
}
const settle = () => {
  fitHeads()
  measure()
  fit()
  place()
  if (RM) stand()
}
// Nothing moves: the lanterns hang where they are.
function stand() {
  far.draw(0, 0, 0)
  near.draw(0, 0, 0)
  late.draw(0, 0, 0)
  ride(0)
}
let rs = 0
const later = (fn, ms) => {
  clearTimeout(rs)
  rs = setTimeout(fn, ms)
}
addEventListener('scroll', place, { passive: true })
if (RM) addEventListener('scroll', () => ride(0), { passive: true })
addEventListener('resize', () => later(settle, 60))
addEventListener('load', settle)
document.fonts?.ready.then(settle)
if (page && typeof ResizeObserver !== 'undefined')
  new ResizeObserver(() =>
    later(() => {
      measure()
      place()
      if (RM) stand()
    }, 120),
  ).observe(page)
if (typeof MutationObserver !== 'undefined')
  new MutationObserver(settle).observe(root, { attributes: true, attributeFilter: ['data-easy'] })
settle()

// ---------------------------------------------------------------- words arrive
const nameWords = names ? $$('.km-w', names) : []
if (!RM) {
  const words = $$('.km-w').filter((e) => !nameWords.includes(e))
  for (const e of [...words, ...nameWords]) e.style.opacity = '0'
  const seen = new IntersectionObserver(
    (es) => {
      let i = 0
      for (const e of es) {
        if (!e.isIntersecting) continue
        seen.unobserve(e.target)
        const el = e.target
        el.animate(
          [
            { opacity: 0, transform: 'translateY(34px)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 1050, delay: i++ * 90, easing: ARRIVE, fill: 'both' },
        ).onfinish = (a) => {
          el.style.opacity = ''
          a.target.cancel()
        }
      }
    },
    { rootMargin: '0px 0px -9% 0px' },
  )
  words.forEach((e) => seen.observe(e))

  // the story's photo breathes, and the ring around "Watch live" turns (faster under the pointer)
  $('.km-win img')?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }], {
    duration: 9000,
    direction: 'alternate',
    iterations: Infinity,
    easing: 'ease-in-out',
  })
  const watchRing = $('.km-ring')
  if (watchRing) {
    const turn = $('.km-o', watchRing).animate([{ rotate: '0deg' }, { rotate: '360deg' }], {
      duration: 26000,
      iterations: Infinity,
    })
    $('.km-pulse', watchRing).animate(
      [
        { scale: 0.82, opacity: 0.9, easing: 'ease-out' },
        { scale: 1.32, opacity: 0 },
      ],
      { duration: 2800, iterations: Infinity },
    )
    watchRing.addEventListener('pointerenter', () => turn.updatePlaybackRate(26 / 7))
    watchRing.addEventListener('pointerleave', () => turn.updatePlaybackRate(1))
  }
}

// ---------------------------------------------------------------- days to go
// Days, hours, minutes and seconds to the first function of the day. It leaves the page 12 hours after the start.
{
  const clock = $('[data-km-clock]')
  const target = clock ? Date.parse(clock.dataset.kmClock || '') : NaN
  if (clock && Number.isFinite(target)) {
    const cells = $$('b[data-k]', clock)
    let every = 0
    const count = () => {
      if (Date.now() > target + 432e5) {
        clearInterval(every)
        clock.closest('.km-left')?.remove()
        return
      }
      const d = (Math.max(0, target - Date.now()) / 1000) | 0
      const v = {
        days: (d / 86400) | 0,
        hours: ((d / 3600) % 24) | 0,
        min: ((d / 60) % 60) | 0,
        sec: d % 60,
      }
      for (const b of cells) {
        const n = String(v[b.dataset.k])
        if (b.textContent === n) continue
        b.textContent = n
        if (!RM)
          b.animate(
            [
              { opacity: 0.2, transform: 'translateY(-.28em)' },
              { opacity: 1, transform: 'none' },
            ],
            { duration: 320, easing: 'ease-out' },
          )
      }
    }
    every = setInterval(count, 1000)
    count()
  }
}

// ---------------------------------------------------------------- reply sent: "Thank you" takes the form's place
{
  const form = $('form[data-rsvp]')
  const done = $('.km-done')
  if (form && done && typeof MutationObserver !== 'undefined')
    new MutationObserver(() => {
      if (form.dataset.sent !== 'true') return
      done.textContent = `Thank you, ${String(form.elements.name?.value ?? '').trim()}.`
      form.hidden = true
      done.hidden = false
      done.focus({ preventScroll: true })
      scrollTo({ top: topOf(done) - innerHeight * 0.4, behavior: 'instant' })
    }).observe(form, { attributes: true, attributeFilter: ['data-sent'] })
}

// A reminder link that ends in #rsvp goes to the reply (after the opening, when there is one). Only this page
// scrolls: scrollIntoView would also move the website around the phone in "Try it live".
function goFromLink() {
  const el = location.hash === '#rsvp' && $('#rsvp')
  if (el) scrollTo({ top: topOf(el), behavior: 'auto' })
}
addEventListener('hashchange', goFromLink)

// ---------------------------------------------------------------- the names come in once the lantern has flown
let revealed = false
function reveal() {
  if (revealed) return
  revealed = true
  root.classList.remove('km-locked')
  if (RM) {
    stand()
    return
  }
  nameWords.forEach((e, i) => {
    e.animate(
      [
        { opacity: 0, transform: 'translateY(26px) scale(.96)', filter: 'blur(7px)' },
        { opacity: 1, transform: 'none', filter: 'blur(0)' },
      ],
      { duration: 1300, delay: 150 + i * 190, easing: ARRIVE, fill: 'both' },
    ).onfinish = (a) => {
      e.style.opacity = ''
      a.target.cancel()
    }
  })
  prev = performance.now()
  lastS = scrollY
  requestAnimationFrame(tick)
}
Promise.all(PAPER.map((p) => p.decode().catch(() => {}))).then(() => {
  if (!T) {
    far.draw(0, 0, 0)
    near.draw(0, 0, 0)
    late.draw(0, 0, 0)
  }
})

// ---------------------------------------------------------------- the opening
// One tap plays the film; reveal() then brings in the live names over its last frame. No film, or a stalled one:
// the still fades straight to the page. Reduced motion: no opening at all.
const opening = $('#km-opening')
if (opening) {
  // A guest who comes back or reloads starts at the top again: the film ends on the sky, not on the middle of the page.
  history.scrollRestoration = 'manual'
  scrollTo(0, 0)
}
if (opening && !RM) {
  root.classList.add('km-locked')
  const film = $('video', opening)
  const still = $('.km-still', opening)
  const tip = $('.km-tip', opening)
  // The seconds of the film to play; the file itself is untouched.
  const [IN, OUT] = (film?.dataset.cut ?? '0 0').split(' ').map(Number)
  let started = false
  if (film && IN) {
    if (film.readyState) film.currentTime = IN
    else film.addEventListener('loadedmetadata', () => (film.currentTime = IN), { once: true })
  }
  const endOpening = (ms) => {
    opening.style.pointerEvents = 'none'
    opening.classList.add('is-opening')
    reveal()
    opening.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: ms,
      easing: 'ease-in-out',
      fill: 'forwards',
    }).onfinish = () => {
      if (film) {
        film.removeAttribute('src')
        film.load()
      }
      opening.classList.add('is-gone')
      goFromLink()
    }
  }
  const startOpening = () => {
    if (started) return
    started = true
    startSong()
    if (tip) {
      tip.getAnimations().forEach((a) => a.cancel())
      tip.style.opacity = '0'
    }
    let last = -1
    let moved = performance.now()
    let over = false
    const end = (ms) => {
      if (over) return
      over = true
      endOpening(ms)
    }
    if (!film) return end(700)
    film.addEventListener('error', () => end(700))
    film.play().catch(() => end(700))
    const watch = (now) => {
      if (over) return
      const t = film.currentTime
      if (t !== last) {
        last = t
        moved = now
      }
      if (t > IN + 0.02 && still) still.style.opacity = '0'
      if (film.ended || t >= OUT - 0.35) return end(900)
      // Stalled for 4 s: don't keep the guest waiting.
      if (now - moved > 4000) return end(700)
      requestAnimationFrame(watch)
    }
    requestAnimationFrame(watch)
  }
  $('button', opening)?.addEventListener('click', startOpening)
  tip?.animate([{ opacity: 1 }, { opacity: 0.5 }, { opacity: 1 }], {
    duration: 2600,
    iterations: Infinity,
    easing: 'ease-in-out',
  })
} else {
  opening?.classList.add('is-gone')
  reveal()
  goFromLink()
}
