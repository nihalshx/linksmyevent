// Thirumanam: every movement of the owner's kit, with the kit's own numbers. The opening film; the sky lanterns and
// the parakeets; the climb down the tower and the walk through its doorway; the hanging cards and bells; the cars
// that roll up and the filmed elephant; the words arriving; the countdown; the tower that lights up at night.
// The motion presets cover none of these, so none is used.
// With reduced motion there is no opening and nothing moves; only the countdown's numbers change.
import { prefersReducedMotion } from '@linksmyevent/motion'

const root = document.documentElement
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s))
const canAnimate = typeof Element !== 'undefined' && 'animate' in Element.prototype
const RM = prefersReducedMotion() || !canAnimate
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const mix = (a, b, t) => a + (b - a) * t
const smooth = (t) => t * t * (3 - 2 * t)
const page = $('#tm-page')
// Scroll this page only. (scrollIntoView would also scroll the website around the phone in "Try it live".)
const scrollToEl = (el) => el && scrollTo({ top: el.getBoundingClientRect().top + scrollY, behavior: 'auto' })

root.classList.add('tm-js')

// ---------------------------------------------------------------- the couple's font choice
// "Easy for elders" is 12.5% larger (the kit's "elders").
if (/^\s*['"]?Mukta/i.test(getComputedStyle(root).getPropertyValue('--font-body')))
  root.dataset.tmFonts = 'elders'

// "Play our song" floats over the page. The column is a size container (the kit's cqw sizes), and some
// browsers pin a floating button to a size container instead of the screen, so the button stays out of it.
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

// Hindi, Malayalam and Tamil names and headings stand without letter spacing, as in the kit.
for (const el of $$('.tm-host,.tm-nm,.tm-card h3,#story h2,.tm-bye'))
  if (/[\u0900-\u0DFF]/.test(el.textContent || '')) el.classList.add('tm-indic')

// ---------------------------------------------------------------- the gold plate
// The same arch on every card, whatever its height.
const PLATE = (H, y = 0.62) =>
  `M100 ${5 * y}C112 ${24 * y} 133 ${22 * y} 148 ${32 * y}C178 ${50 * y} 193 ${82 * y} 193 ${122 * y}V${H - 42}C193 ${H - 17} 179 ${H - 5} 156 ${H - 5}H44C21 ${H - 5} 7 ${H - 17} 7 ${H - 42}V${122 * y}C7 ${82 * y} 22 ${50 * y} 52 ${32 * y}C67 ${22 * y} 88 ${24 * y} 100 ${5 * y}Z`
const plate = (H, y) => {
  const d = PLATE(H, y)
  const line = (e, w, c) =>
    `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" transform="translate(100 ${H / 2}) scale(${1 - e / 100} ${1 - (e * 2) / H}) translate(-100 ${-H / 2})"/>`
  return `<path d="${d}" fill="url(#tm-gd)"/>` + line(6, 0.8, '#7A1236') + line(7.8, 0.5, '#A87414')
}

// the tower: its width against the opening film's frame, its shape, and where its doorway is
const TW = 1.5
const AR = 2692 / 1522
const DOOR = { x: 762.5 / 1522, y: 2434.5 / 2692, w: 181 / 1522, h: 355 / 2692 }

const stage = $('.tm-stage')
const gate = $('.tm-gate')
const skyEl = $('.tm-sky')
const hall = $('.tm-hall')
const tower = $('.tm-tower')
const ground = $('.tm-ground')
const names = $('.tm-names')
const welcome = $('.tm-welcome')
const night = $('#tm-night')
const lit = $('.tm-lit')
const litOn = $('.tm-on')
const aura = $('.tm-aura')
const flames = $$('.tm-flame')
let V = 0
let W = 0
let U = 0
let TP = 0
let TH = 0
let walk = 0
let zoom = 0
let nightTop = 0
let cars = []
let sway = []

// ---------------------------------------------------------------- lanterns
// Every one has its own distance, drift, sway and flicker.
const near$ = $('#tm-near')
const picture = (src) => Object.assign(new Image(), src ? { src } : {})
const PAPER = [picture(near$?.dataset['lantern-1']), picture(near$?.dataset['lantern-2'])]
const BIRD = picture(near$?.dataset.parakeet)
const GLOW = (() => {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  if (!g) return c
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  r.addColorStop(0, 'rgba(255,196,130,.75)')
  r.addColorStop(0.35, 'rgba(255,120,120,.28)')
  r.addColorStop(1, 'rgba(255,90,140,0)')
  g.fillStyle = r
  g.fillRect(0, 0, 128, 128)
  return c
})()
class Air {
  constructor(id, lanterns, glow = 0.8) {
    this.cv = $(id)
    this.g = this.cv?.getContext('2d') || null
    this.L = lanterns.map(([x, y, z, k = 0], i) => ({ x, y, z, k, v: 0.012 + z * 0.016, s: i * 1.7 }))
    this.glow = glow
    this.birds = []
  }
  size() {
    if (!this.g) return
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
    if (!g) return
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
  // Parakeets: parakeet.webp holds one filmed wing beat in 15 frames. They climb with quick beats and shoot down
  // with folded wings.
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
    if (!BIRD.naturalWidth) return
    this.birds = this.birds.filter((b) => b.age < b.dur)
    for (const b of [...this.birds].sort((a, b) => a.size - b.size)) {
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
const far = new Air('#tm-far', [[.16,.1,.32],[.38,.055,.26,1],[.7,.12,.3],[.9,.3,.36,1],[.09,.44,.4],[.55,.62,.3],[.8,.56,.42,1],[.3,.82,.36],[.62,1.02,.34,1],[.12,1.2,.4],[.86,1.16,.3]])
// prettier-ignore
const near = new Air('#tm-near', [[.13,.27,.78],[.89,.135,.9,1],[.92,.62,.66],[.07,.7,1.05,1],[.62,1.2,.8],[.22,1.36,.7]])
// prettier-ignore
const late = new Air('#tm-late', [[.06,.2,.5],[.94,.1,.62,1],[.04,.6,.34],[.95,.5,.4,1],[.96,.86,.7],[.05,.98,.62,1],[.93,1.2,.36],[.08,1.32,.46],[.97,1.4,.5,1]], 1)

// ---------------------------------------------------------------- where everything is
function measure() {
  if (!page) return
  V = stage ? stage.clientHeight : innerHeight
  W = page.clientWidth
  U = Math.max(W, V * 0.5625)
  TP = U * TW
  TH = TP * AR
  walk = TH - V * 0.27
  zoom = RM ? V * 0.3 : V * 1.15
  if (stage && gate) {
    skyEl.style.width = U + 'px'
    skyEl.style.left = (W - U) / 2 + 'px'
    tower.style.width = TP + 'px'
    tower.style.marginLeft = -TP / 2 + 'px'
    gate.style.height = V + walk + zoom + V * 0.28 + 'px'
  }
  for (const a of [far, near, late]) a.size()
  const y = scrollY
  nightTop = night ? night.getBoundingClientRect().top + y : Infinity
  cars = $$('.tm-car').map((c) => ({
    c,
    y: c.closest('.tm-seam').getBoundingClientRect().top + y,
    on: false,
    h: W * 0.86 * 0.72,
  }))
  const old = sway
  sway = $$('.tm-swing').map((e, i) => {
    let o = e
    let t = 0
    while (o) {
      t += o.offsetTop
      o = o.offsetParent
    }
    const big = e.classList.contains('tm-bell')
    return {
      e,
      y: t,
      h: e.offsetHeight,
      a: old[i] ? old[i].a : (i % 2 ? 1 : -1) * (big ? 13 : 3),
      v: 0,
      s: i * 1.9,
      big,
    }
  })
}
// Headings keep every word whole: one that is too wide gets smaller letters.
function fitHeads() {
  for (const e of $$('.tm-page h2,.tm-page h3,.tm-bye')) {
    e.style.fontSize = ''
    // The room there is, read first: an unbroken word would stretch the card and hide that it is too wide.
    const room = e.clientWidth
    e.style.overflowWrap = 'normal'
    const px = parseFloat(getComputedStyle(e).fontSize)
    const r = e.scrollWidth / room
    if (r > 1) e.style.fontSize = Math.floor((px / r) * 0.985 * 10) / 10 + 'px'
    e.style.overflowWrap = ''
  }
}
// Very long names, one name or two: the letters shrink until the cover holds them.
function fit() {
  const h = names && $('h1', names)
  if (!h) return
  let f = 15.2
  h.style.fontSize = ''
  const tall = () => names.offsetTop + names.offsetHeight > V * 0.7
  const wide = () =>
    $$('.tm-nm', h).some((e) => {
      e.style.overflowWrap = 'normal'
      const w = e.scrollWidth > e.clientWidth + 1
      e.style.overflowWrap = ''
      return w
    })
  while (f > 3.6 && (tall() || wide())) {
    f -= 0.6
    h.style.fontSize = f + 'cqw'
  }
}
// A very long tagline would climb off the carpet and over the lamp: its letters shrink until it stays below.
function fitCarpet() {
  const b = welcome && $('b', welcome)
  if (!b) return
  let f = 7.6
  b.style.fontSize = ''
  while (f > 4 && V > 480 && welcome.offsetHeight > V * 0.27) {
    f -= 0.4
    b.style.fontSize = f + 'cqw'
  }
}
// A plate for every card, drawn to its size.
function plates() {
  for (const c of $$('.tm-card')) {
    const H = (c.offsetHeight / c.offsetWidth) * 200
    const v = $('.tm-plate', c)
    if (!v || !Number.isFinite(H) || v._h === H) continue
    v._h = H
    v.setAttribute('viewBox', `0 0 200 ${H}`)
    v.innerHTML = plate(H)
  }
}
// The tower climbs past, then its doorway grows until the guest has walked in.
function place() {
  if (!stage || !names) return
  const s = scrollY
  if (s > walk + zoom + V * 1.4) {
    stage.style.visibility = 'hidden'
    return
  }
  stage.style.visibility = ''
  const a = Math.min(s, walk)
  const p = clamp((s - walk) / zoom)
  const y0 = V * 0.73 - a
  skyEl.style.transform = `translate3d(0,${(-a / walk) * V * 0.2}px,0)`
  names.style.transform = `translate3d(0,${-s * 0.92}px,0)`
  names.style.visibility = s > V ? 'hidden' : ''
  const dw = TP * DOOR.w
  const dh = TH * DOOR.h
  const S = RM ? 1 : Math.max((V * 1.04) / dh, (W * 1.04) / dw)
  const z = Math.pow(S, smooth(p) * 0.6 + p * 0.4)
  const k = S > 1 ? (1 - 1 / z) / (1 - 1 / S) : 0
  const cx = W / 2 + (DOOR.x - 0.5) * TP
  const cy = y0 + TH * DOOR.y
  const X = mix(cx, W / 2, k)
  const Y = mix(cy, V / 2, k)
  const ox = TP * DOOR.x
  const oy = TH * DOOR.y
  tower.style.transform = `translate3d(${X - (W / 2 - TP / 2) - ox * z}px,${Y - oy * z}px,0) scale(${z})`
  tower.style.opacity = RM ? 1 - p : clamp((1 - p) / 0.09)
  tower.style.visibility = p >= 1 ? 'hidden' : ''
  const base0 = Y - oy * z + TH * z
  ground.style.visibility = p > 0 && p < 1 && base0 < V ? 'visible' : 'hidden'
  ground.style.transform = `translate3d(${X - (W / 2 + (DOOR.x - 0.5) * TP) * z}px,${base0 - 1}px,0) scale(${z})`
  ground.style.opacity = tower.style.opacity
  const show = cy < V * 1.6
  hall.style.visibility = show ? 'visible' : 'hidden'
  if (show) {
    const base = 0.44
    const h = RM
      ? 1
      : Math.max(
          base * Math.pow(1 / base, Math.log(z) / Math.log(S)),
          (dh * z * 1.02) / (V * 1.04),
          (dw * z * 1.02) / (W * 1.04),
        )
    hall.style.transform = `translate3d(${(RM ? W / 2 : X) - W * 0.52 * h + W * 0.02}px,${(RM ? V / 2 : Y) - V * 0.52 * h + V * 0.02}px,0) scale(${h})`
    const L = X - (dw * z) / 2
    const T0 = Y - (dh * z) / 2
    const hx = X - W * 0.52 * h
    const hy = Y - V * 0.52 * h
    hall.style.clipPath =
      !RM && p < 0.995
        ? `inset(${Math.max(0, (T0 - hy) / h - 1)}px ${Math.max(0, (hx + W * 1.04 * h - L - dw * z) / h - 1)}px ${Math.max(0, (hy + V * 1.04 * h - T0 - dh * z) / h - 1)}px ${Math.max(0, (L - hx) / h - 1)}px)`
        : 'none'
  }
  const w = smooth(clamp((p - 0.86) / 0.14))
  if (welcome) {
    welcome.style.opacity = w
    welcome.style.transform = `translateY(${(1 - w) * 40}px)`
  }
}

// ---------------------------------------------------------------- the lamps of the cars, the windows of the night tower
// prettier-ignore
const wins = lit
  ? [[763,2024,82],[762,1754,74],[762,1504,78],[761,1268,68],[762,1043,59],[762,831,53],[764,636,45],[365,2353,52],[1159,2354,51],[366,2059,49],[1159,2059,49]].map(([x, y, w]) => {
      const e = document.createElement('i')
      e.className = 'tm-window'
      e.style.cssText = `left:${50 + (x / 1522 - .5) * 154}cqw;bottom:${(1 - y / 2692) * 154 * AR}cqw;width:${w / 1522 * 154 * .84}cqw;height:${w / 1522 * 154 * 1.18}cqw`
      lit.append(e)
      return { e, y: y / 2692 }
    })
  : []
for (const c of $$('.tm-car'))
  for (const l of (c.dataset.lamps || '').split(' ').filter(Boolean)) {
    const [x, y] = l.split(',')
    const b = document.createElement('i')
    b.className = 'tm-beam'
    b.style.left = x + '%'
    b.style.top = y + '%'
    c.append(b)
  }

// The seams: cars roll up out of the distance and settle on their springs; the night tower lights from the ground up.
const BLINK = [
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
    const q = clamp((s + V - r.y + r.h * 0.1) / (V * 0.62))
    if (q <= 0 && r.q === 0) continue
    r.q = q
    const e = 1 - Math.pow(1 - q, 2.2)
    const run = (1 - e) * 30
    const still = clamp((1 - q) * 5)
    r.c.style.transform = `translateY(${-(1 - e) * r.h * 0.5 + Math.sin(run * 2.1) * 3 * still}px) scale(${mix(0.34, 1, e)}) rotate(${Math.sin(run * 1.3) * 0.9 * still + Math.sin(t * 9) * 0.05}deg)`
    r.c.style.opacity = clamp(q * 7)
    if (q > 0.97 !== r.on) {
      r.on = q > 0.97
      if (!RM)
        for (const b of $$('.tm-beam', r.c))
          b.animate(r.on ? BLINK : [{ opacity: 0.62 }, { opacity: 0.25 }], {
            duration: r.on ? 1500 : 300,
            fill: 'forwards',
          })
    }
  }
  if (lit && s + V > nightTop) {
    const box = lit.getBoundingClientRect()
    const p = RM ? 1 : clamp((V * 0.98 - box.top) / (box.height - V * 0.08))
    const m = clamp(p * 1.18 - 0.1)
    litOn.style.setProperty('--m', m * 100 + '%')
    aura.style.opacity = m * (0.85 + 0.1 * Math.sin(t * 1.7))
    wins.forEach((w, i) => {
      w.e.style.opacity =
        clamp((m - (1 - w.y) * 0.82) * 9) * (0.82 + 0.18 * Math.sin(t * (2 + (i % 3)) + i * 2))
    })
  }
}

// ---------------------------------------------------------------- the elephant's film
// elephant.mp4 carries the colours in its upper half and the transparency in its lower half; a small shader joins
// them over the painting. It loads 2.5 s after the page opens and plays only while the elephant is near the screen.
// No film, or no WebGL: the painting stays.
const tusker = (() => {
  const cv = $('#tm-ele')
  const none = { start() {}, draw() {} }
  if (!cv) return none
  const painting = cv.previousElementSibling
  if (RM || !cv.dataset.film) {
    cv.remove()
    return none
  }
  const v = document.createElement('video')
  let gl = null
  let ok = false
  let on = false
  let last = -1
  let seen = false
  // "Try it live" boxes the page in as a stranger to its own address: without crossOrigin the shader may not read
  // the film there, and the elephant would stay a painting.
  Object.assign(v, {
    crossOrigin: 'anonymous',
    muted: true,
    loop: true,
    playsInline: true,
    preload: 'none',
    src: cv.dataset.film,
  })
  v.setAttribute('playsinline', '')
  const stop = () => {
    ok = false
    cv.remove()
    if (painting) painting.style.visibility = ''
  }
  const start = () => {
    try {
      gl = cv.getContext('webgl', { premultipliedAlpha: true })
      if (!gl) return
      const p = gl.createProgram()
      const sh = (t, c) => {
        const x = gl.createShader(t)
        gl.shaderSource(x, c)
        gl.compileShader(x)
        gl.attachShader(p, x)
      }
      sh(
        gl.VERTEX_SHADER,
        'attribute vec2 a;varying vec2 u;void main(){u=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}',
      )
      sh(
        gl.FRAGMENT_SHADER,
        'precision mediump float;varying vec2 u;uniform sampler2D t;void main(){vec3 c=texture2D(t,vec2(u.x,min(u.y*.5,.4995))).rgb;float a=texture2D(t,vec2(u.x,max(.5+u.y*.5,.5005))).r;gl_FragColor=vec4(c*a,a);}',
      )
      gl.linkProgram(p)
      gl.useProgram(p)
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
      const l = gl.getAttribLocation(p, 'a')
      gl.enableVertexAttribArray(l)
      gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0)
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
      for (const [a, b] of [
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
        [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      ])
        gl.texParameteri(gl.TEXTURE_2D, a, b)
      // The phone may take the picture maker back (many tabs open): the painting returns.
      cv.addEventListener('webglcontextlost', stop)
      ok = true
      setTimeout(() => {
        v.preload = 'auto'
        v.load()
      }, 2500)
    } catch {
      ok = false
    }
  }
  const draw = () => {
    if (!ok) return
    const r = cv.getBoundingClientRect()
    const nearby = r.top < V * 1.3 && r.bottom > -V * 0.3
    if (nearby !== on) {
      on = nearby
      if (on) v.play().catch(() => {})
      else v.pause()
    }
    if (!on || v.readyState < 2 || v.currentTime === last) return
    last = v.currentTime
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      if (!seen) {
        seen = true
        cv.dataset.playing = 'true'
        if (painting) painting.style.visibility = 'hidden'
      }
    } catch {
      stop()
    }
  }
  return { start, draw }
})()

// ---------------------------------------------------------------- one clock for everything that lives
let T = 0
let prev = 0
let lastS = 0
let wind = 0
let wait = 900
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
  if (stage && s < walk + zoom + V) {
    const p = clamp((s - walk) / zoom)
    far.draw(T, s, dt, 1 - p * 3)
    near.draw(T, s, dt, 1 - p * 2.4)
    wait -= dt
    if (wait < 0 && p < 0.1) {
      const top = s < V * 0.3
      near.send(flown++ % 2, top ? 4 : 3, top ? 0.74 : 0.66, top ? 0.5 : 0.28)
      wait = 6200
    }
    flames.forEach((f, i) => {
      const n = 0.82 + 0.12 * Math.sin(T * 8.1 + i * 3) + 0.1 * Math.sin(T * 13.7 + i * 5)
      f.style.scale = n
      f.style.opacity = (f.classList.contains('tm-big') ? 0.5 : 1) * n
    })
  }
  if (s + V > nightTop) late.draw(T, (s + V - nightTop) * 0.6, dt)
  // the cards and the bells swing on their strings, pushed by the scrolling and by a light air
  for (const c of sway)
    if (c.y < s + V * 1.15 && c.y + c.h > s - V * 0.15) {
      const push = wind * (c.big ? 95 : 21) + Math.sin(T * 1.3 + c.s) * (c.big ? 14 : 9)
      c.v += ((push - c.a * (c.big ? 30 : 24) - c.v * 1.7) * dt) / 1000
      c.a = clamp(c.a + (c.v * dt) / 1000, c.big ? -16 : -4, c.big ? 16 : 4)
      c.e.style.transform = `rotate(${c.a}deg)`
    }
  ride(T)
  tusker.draw()
}

const layout = () => {
  fitHeads()
  plates()
  measure()
  fit()
  fitCarpet()
  place()
}
let again
const later = (fn, ms) => {
  clearTimeout(again)
  again = setTimeout(fn, ms)
}
addEventListener('scroll', place, { passive: true })
addEventListener('resize', () => later(layout, 60))
layout()
addEventListener('load', layout)
document.fonts?.ready.then(layout)
if (typeof ResizeObserver !== 'undefined' && page)
  new ResizeObserver(() =>
    later(() => {
      plates()
      measure()
      place()
    }, 120),
  ).observe(page)
if (typeof MutationObserver !== 'undefined')
  new MutationObserver(layout).observe(root, { attributes: true, attributeFilter: ['data-easy'] })

// ---------------------------------------------------------------- words arrive
const words = $$('.tm-w').filter((e) => !names?.contains(e))
if (!RM && typeof IntersectionObserver !== 'undefined') {
  for (const e of words) e.style.opacity = '0'
  const seen = new IntersectionObserver(
    (es) => {
      let i = 0
      for (const e of es) {
        if (!e.isIntersecting) continue
        seen.unobserve(e.target)
        const el = e.target
        el.animate(
          el.matches('.tm-emblem')
            ? [
                { opacity: 0, transform: 'scale(.6) rotate(-14deg)' },
                { opacity: 1, transform: 'none' },
              ]
            : [
                { opacity: 0, transform: 'translateY(34px)' },
                { opacity: 1, transform: 'none' },
              ],
          { duration: 1050, delay: i++ * 90, easing: 'cubic-bezier(.18,.8,.24,1)', fill: 'both' },
        ).onfinish = (a) => {
          el.style.opacity = '1'
          a.target.cancel()
        }
      }
    },
    { rootMargin: '0px 0px -9% 0px' },
  )
  for (const e of words) seen.observe(e)
}
if (!RM) {
  // the photo in the carved frame breathes; the ring turns, faster under a pointer, and its glow goes out from it
  $('.tm-win img')?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }], {
    duration: 9000,
    direction: 'alternate',
    iterations: Infinity,
    easing: 'ease-in-out',
  })
  for (const ring of $$('.tm-ring')) {
    const turn = $('.tm-o', ring)?.animate([{ rotate: '0deg' }, { rotate: '360deg' }], {
      duration: 26000,
      iterations: Infinity,
    })
    $('.tm-p', ring)?.animate(
      [
        { scale: 0.82, opacity: 0.9 },
        { scale: 1.32, opacity: 0 },
      ],
      { duration: 2800, iterations: Infinity, easing: 'ease-out' },
    )
    ring.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse') turn?.updatePlaybackRate(26 / 7)
    })
    ring.addEventListener('pointerleave', () => turn?.updatePlaybackRate(1))
  }
}

// ---------------------------------------------------------------- days to go
// To the first celebration of the day. It hides itself 12 hours after the start.
{
  const clock = $('[data-tm-clock]')
  const target = clock ? Date.parse(clock.dataset.tmClock || '') : NaN
  if (clock && Number.isFinite(target)) {
    const cells = $$('b[data-k]', clock)
    let first = true
    const secs = () => {
      if (Date.now() > target + 432e5) {
        const sec = clock.closest('.tm-left')
        if (sec) sec.hidden = true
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
        if (!RM && !first)
          b.animate(
            [
              { opacity: 0.2, transform: 'translateY(-.28em)' },
              { opacity: 1, transform: 'none' },
            ],
            { duration: 320, easing: 'ease-out' },
          )
      }
      first = false
    }
    secs()
    setInterval(secs, 1000)
  }
}

// ---------------------------------------------------------------- reply sent: thanks in the form's place
{
  const form = $('form[data-rsvp]')
  const done = $('.tm-done')
  if (form && done && typeof MutationObserver !== 'undefined') {
    new MutationObserver(() => {
      if (form.dataset.sent !== 'true' || !done.hidden) return
      const name = String(form.elements.name?.value ?? '').trim()
      done.textContent = `Thank you, ${name}.`
      form.hidden = true
      done.hidden = false
      done.focus({ preventScroll: true })
      scrollTo({ top: done.getBoundingClientRect().top + scrollY - innerHeight * 0.4, behavior: 'instant' })
    }).observe(form, { attributes: true, attributeFilter: ['data-sent'] })
  }
}

// ---------------------------------------------------------------- the names come in once the doors have opened
let revealed = false
function reveal() {
  if (revealed) return
  revealed = true
  root.classList.remove('tm-locked')
  if (RM) {
    const still = () => {
      far.draw(0, 0, 0)
      near.draw(0, 0, 0)
      late.draw(0, 0, 0)
    }
    still()
    papers.then(still)
    ride(0)
    addEventListener('scroll', () => ride(0), { passive: true })
    addEventListener('resize', () => setTimeout(still, 80))
    return
  }
  if (names)
    $$('.tm-w', names).forEach((e, i) => {
      e.animate(
        [
          { opacity: 0, transform: 'translateY(26px) scale(.96)', filter: 'blur(7px)' },
          { opacity: 1, transform: 'none', filter: 'blur(0)' },
        ],
        { duration: 1300, delay: 150 + i * 190, easing: 'cubic-bezier(.18,.8,.24,1)', fill: 'both' },
      ).onfinish = (a) => {
        e.style.opacity = ''
        a.target.cancel()
      }
    })
  tusker.start()
  prev = performance.now()
  requestAnimationFrame(tick)
}
const papers = Promise.all(PAPER.map((p) => p.decode().catch(() => {})))
// The film ends on the cover as it stands at the first moment, so the lanterns wait there.
papers.then(() => {
  if (T) return
  far.draw(0, 0, 0)
  near.draw(0, 0, 0)
})

// A reminder link that ends in #rsvp goes to the reply (after the opening, when there is one).
function goFromLink() {
  if (location.hash === '#rsvp') scrollToEl($('#rsvp'))
}
addEventListener('hashchange', goFromLink)

// ---------------------------------------------------------------- the opening
// One tap plays the film; reveal() then brings in the live names over its last frame. No film, or a stalled one:
// the still fades straight to the page. Reduced motion: no opening at all.
const opening = $('#tm-opening')
if (opening && !RM) {
  root.classList.add('tm-locked')
  history.scrollRestoration = 'manual'
  scrollTo(0, 0)
  place()
  if (names) for (const e of $$('.tm-w', names)) e.style.opacity = '0'
  const film = $('video', opening)
  const still = $('.tm-still', opening)
  const tip = $('.tm-tip', opening)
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
    opening.classList.add('is-playing')
    startSong()
    if (tip) {
      for (const a of tip.getAnimations?.() ?? []) a.cancel()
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
    const playing = film.play()
    if (playing?.catch) playing.catch(() => end(700))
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
