// Moonrise: the owner's kit (29 Dec 2026). This is the kit's own code (js/core.js, shared by its designs, js/sky.js
// and js/theme.js) with the kit's numbers: the sky on one canvas behind the page (colour from sunset to night to
// dawn, stars, clouds, shooting stars, one moon, the painted lanterns), the live reflection of the palace, the names
// that shrink to fit, the moon that fills on the countdown, the star figures and the comet that flies their route,
// the gold arches, the lotus that opens, the lantern after a yes, and the film behind the names. The page's words
// are written in Liquid, the reply is saved by Linksmyevent, and photos open in Linksmyevent's viewer. The motion
// presets cover none of this, so none is used. With less motion there is no opening and nothing moves.
import { prefersReducedMotion } from '@linksmyevent/motion'
import { gsap, ScrollTrigger } from '@linksmyevent/motion/scroll'

const root = document.documentElement
const calm = prefersReducedMotion()
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => [...r.querySelectorAll(s)]
const page = $('.mr-page')
const K = { filmed: false }

/* ================================================================ the sky (the kit's sky.js) */
/* One fixed canvas behind the page. It holds the whole night: colour, stars, clouds, one moon, and the lanterns. */
const SKY = (() => {
  const lerp = (a, b, t) => a + (b - a) * t,
    clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
    ease = (t) => t * t * (3 - 2 * t)
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)),
    mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)),
    rgb = (c, a = 1) => `rgba(${c.map(Math.round).join()},${a})`
  const SETS = {
    moonrise: [
      ['#33204f', '#8d3f68', '#ec9a6c'],
      ['#1d1a47', '#4c2c6b', '#a5557a'],
      ['#0d0f2e', '#1a1a4c', '#33296b'],
      ['#8fa9d6', '#f3c3bd', '#ffe6c4'],
    ],
    emerald: [
      ['#17324a', '#476a76', '#efb27a'],
      ['#0f2a3d', '#1d4a58', '#5d8480'],
      ['#061a26', '#0b2c38', '#17474c'],
      ['#8fbcc4', '#f0d3b4', '#fff0cf'],
    ],
  }
  let cv,
    g,
    W = 0,
    H = 0,
    D = 1,
    keys,
    stars = [],
    clouds = [],
    lamps = [],
    moonTex,
    slots = [],
    night = 0,
    dawn = 0,
    last = 0,
    shoot = null,
    intro = 0
  let seed = 11
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  function moonTexture() {
    const c = document.createElement('canvas'),
      S = (c.width = c.height = 420),
      x = c.getContext('2d')
    seed = 23
    x.beginPath()
    x.arc(S / 2, S / 2, S / 2 - 2, 0, 7)
    x.clip()
    const b = x.createRadialGradient(S * 0.42, S * 0.38, 10, S / 2, S / 2, S * 0.55)
    b.addColorStop(0, '#fffaf0')
    b.addColorStop(0.7, '#f8e7cd')
    b.addColorStop(1, '#e6c7a8')
    x.fillStyle = b
    x.fillRect(0, 0, S, S)
    /* soft grey seas, laid down like washes */
    for (const [mx, my, r] of [
      [0.36, 0.34, 0.15],
      [0.5, 0.28, 0.11],
      [0.62, 0.37, 0.1],
      [0.33, 0.52, 0.13],
      [0.44, 0.62, 0.1],
      [0.68, 0.54, 0.07],
      [0.56, 0.47, 0.07],
    ])
      for (let i = 0; i < 16; i++) {
        const a = rnd() * 6.3,
          d = rnd() * r * 0.8
        x.fillStyle = `rgba(150,122,140,${0.035 + rnd() * 0.03})`
        x.beginPath()
        x.ellipse(
          (mx + Math.cos(a) * d) * S,
          (my + Math.sin(a) * d) * S,
          r * S * (0.35 + rnd() * 0.5),
          r * S * (0.3 + rnd() * 0.4),
          rnd() * 3,
          0,
          7,
        )
        x.fill()
      }
    for (let i = 0; i < 70; i++) {
      const a = rnd() * 6.3,
        d = Math.sqrt(rnd()) * 0.47
      x.fillStyle = `rgba(255,252,240,${rnd() * 0.3})`
      x.beginPath()
      x.arc((0.5 + Math.cos(a) * d) * S, (0.5 + Math.sin(a) * d) * S, 1 + rnd() * 5, 0, 7)
      x.fill()
    }
    return c
  }
  function cloudTexture(k) {
    const c = document.createElement('canvas')
    c.width = 420
    c.height = 120
    const x = c.getContext('2d')
    seed = 40 + k * 7
    for (let i = 0; i < 42; i++) {
      const u = rnd(),
        px = 60 + u * 300,
        r = (18 + rnd() * 34) * Math.sin(Math.PI * clamp(u, 0.08, 0.92)),
        q = x.createRadialGradient(px, 66, 0, px, 66, r)
      q.addColorStop(0, 'rgba(255,255,255,.16)')
      q.addColorStop(1, 'rgba(255,255,255,0)')
      x.save()
      x.translate(0, 34 + rnd() * 6)
      x.scale(1, 0.5)
      x.fillStyle = q
      x.fillRect(0, 0, 420, 200)
      x.restore()
    }
    return c
  }
  function size() {
    D = Math.min(2, devicePixelRatio || 1)
    W = cv.clientWidth
    H = cv.clientHeight
    cv.width = W * D
    cv.height = H * D
    seed = 5
    stars = Array.from({ length: 150 }, () => ({
      x: rnd() * W,
      y: Math.pow(rnd(), 1.25) * H,
      r: 0.45 + Math.pow(rnd(), 3) * 1.5,
      k: rnd() * 6.3,
      s: 0.5 + rnd() * 1.6,
      a: rnd(),
    }))
  }
  /* the moon at any phase: 0 new, 1 full */
  function moon(x, y, r, phase, alpha, warm) {
    if (alpha < 0.01 || r <= 0) return
    g.save()
    g.globalAlpha = alpha
    const glow = g.createRadialGradient(x, y, r * 0.7, x, y, r * 4)
    glow.addColorStop(0, `rgba(255,236,206,${0.34 * (0.35 + 0.65 * phase)})`)
    glow.addColorStop(0.35, `rgba(255,214,180,${0.1 * (0.35 + 0.65 * phase)})`)
    glow.addColorStop(1, 'rgba(255,214,180,0)')
    g.fillStyle = glow
    g.fillRect(x - r * 4, y - r * 4, r * 8, r * 8)
    g.globalAlpha = alpha * 0.13
    g.drawImage(moonTex, x - r, y - r, r * 2, r * 2)
    g.globalAlpha = alpha
    g.beginPath()
    g.arc(x, y, r, -Math.PI / 2, Math.PI / 2)
    const e = r * (2 * phase - 1)
    g.ellipse(x, y, Math.abs(e), r, 0, Math.PI / 2, -Math.PI / 2, e < 0)
    g.clip()
    g.drawImage(moonTex, x - r, y - r, r * 2, r * 2)
    if (warm) {
      g.fillStyle = `rgba(255,150,96,${0.3 * warm})`
      g.fillRect(x - r, y - r, r * 2, r * 2)
    }
    g.restore()
  }
  /* the painted lantern: glow first, then the picture. It fades out wherever a heading or a name is, so it never covers one */
  const lan = new Image(),
    small = document.createElement('canvas')
  let words = null
  lan.onload = () => {
    small.width = 108
    small.height = Math.round((108 * lan.height) / lan.width)
    const x = small.getContext('2d')
    x.imageSmoothingQuality = 'high'
    x.drawImage(lan, 0, 0, small.width, small.height)
  }
  function lamp(l, t, clear) {
    if (!small.height || !lan.width) return
    const s = l.s,
      x = l.x + Math.sin(t * l.w + l.k) * 9 * s,
      y = l.y,
      f = 0.84 + 0.16 * Math.sin(t * 9 + l.k * 5) * Math.sin(t * 5.3 + l.k),
      w = 34,
      h = (w * lan.height) / lan.width
    let near = 1
    for (const b of clear) {
      const dx = Math.max(b.left - x, 0, x - b.right),
        dy = Math.max(b.top - y, 0, y - b.bottom)
      near = Math.min(near, clamp((Math.hypot(dx, dy) - 20 * s) / 34))
    }
    l.n = l.n === undefined ? near : l.n + (near - l.n) * 0.12
    if (l.n * l.a < 0.01) return
    g.save()
    g.globalAlpha = l.a * l.n
    g.translate(x, y)
    g.rotate(Math.sin(t * l.w + l.k + 1) * 0.07)
    g.scale(s, s)
    let q = g.createRadialGradient(0, 6, 2, 0, 6, 58)
    q.addColorStop(0, `rgba(255,190,96,${0.55 * f})`)
    q.addColorStop(0.4, `rgba(255,160,76,${0.2 * f})`)
    q.addColorStop(1, 'rgba(255,150,70,0)')
    g.fillStyle = q
    g.fillRect(-58, -52, 116, 116)
    g.drawImage(small, -w / 2, -h / 2, w, h)
    q = g.createRadialGradient(0, h * 0.3, 0, 0, h * 0.3, 15)
    q.addColorStop(0, `rgba(255,244,200,${0.5 * f})`)
    q.addColorStop(1, 'rgba(255,220,150,0)')
    g.globalCompositeOperation = 'lighter'
    g.fillStyle = q
    g.fillRect(-15, h * 0.3 - 15, 30, 30)
    g.restore()
  }
  function draw(ms) {
    const t = ms / 1000,
      dt = Math.min(0.05, t - last || 0.016)
    last = t
    g.setTransform(D, 0, 0, D, 0, 0)
    const n = clamp(night),
      a =
        n < 0.5
          ? keys[0].map((c, i) => mix(c, keys[1][i], n * 2))
          : keys[1].map((c, i) => mix(c, keys[2][i], n * 2 - 1)),
      col = a.map((c, i) => mix(c, keys[3][i], ease(dawn))),
      sky = g.createLinearGradient(0, 0, 0, H)
    sky.addColorStop(0, rgb(col[0]))
    sky.addColorStop(0.55, rgb(col[1]))
    sky.addColorStop(1, rgb(col[2]))
    g.fillStyle = sky
    g.fillRect(0, 0, W, H)
    const up = scrollY,
      vis = clamp(0.25 + n * 1.1) * (1 - ease(clamp(dawn * 1.5)))
    if (vis > 0.01)
      stars.forEach((s) => {
        const y = (((s.y - up * (0.02 + s.r * 0.03)) % H) + H) % H,
          tw = calm ? 0.8 : 0.6 + 0.4 * Math.sin(t * s.s * 2 + s.k),
          v = clamp(vis * 1.7 - s.a * 0.8) * tw * clamp(1.25 - (y / H) * 0.7)
        if (v < 0.02) return
        g.globalAlpha = v
        g.fillStyle = s.a > 0.8 ? '#ffdcb8' : '#fffaf0'
        g.beginPath()
        g.arc(s.x, y, s.r, 0, 7)
        g.fill()
        if (s.r > 1.45) {
          g.globalAlpha = v * 0.28
          g.fillRect(s.x - s.r * 4, y - 0.3, s.r * 8, 0.6)
          g.fillRect(s.x - 0.3, y - s.r * 4, 0.6, s.r * 8)
        }
      })
    g.globalAlpha = 1
    /* one moon. It only ever shows in the clear places kept for it (cover, countdown, lake), so it never sits behind words */
    let best = null,
      bw = 0
    const c0 = cv.getBoundingClientRect()
    slots.forEach((s) => {
      if (!s.el.isConnected) return
      const b = s.el.getBoundingClientRect(),
        cy = b.top + b.height / 2,
        w = calm
          ? +(b.bottom > -60 && b.top < innerHeight + 60)
          : ease(clamp(1.75 - Math.abs(cy - innerHeight * 0.47) / (innerHeight * 0.42)))
      if (w > bw) {
        bw = w
        best = { s, x: b.left + b.width / 2 - c0.left, y: cy, r: b.width / 2 }
      }
    })
    if (best) {
      const s = best.s,
        lift = s.rise && !calm ? (1 - intro) * 130 : 0
      moon(
        best.x,
        best.y + lift,
        best.r,
        clamp(s.phase * s.fill, 0.001, 1),
        bw * (s.rise ? clamp(intro * 1.8) : 1) * (1 - ease(clamp(dawn * 1.6))),
        s.rise ? 1 - n * 0.7 : 0,
      )
    }
    clouds.forEach((c) => {
      const w = c.w * W,
        x = (((c.x + (calm ? 0 : t * c.v)) % 1.7) - 0.45) * W,
        y = c.y * H - ((up * c.p) % (H * 1.5))
      g.globalAlpha = (0.75 - 0.35 * n) * (1 - 0.3 * dawn)
      g.drawImage(c.tex, x, y, w, w * 0.29)
    })
    g.globalAlpha = 1
    if (!calm) {
      if (!shoot && n > 0.9 && dawn < 0.1 && Math.random() < dt / 7)
        shoot = {
          x: W * (0.2 + Math.random() * 0.7),
          y: H * Math.random() * 0.35,
          t: 0,
          d: Math.random() < 0.5 ? -1 : 1,
        }
      if (shoot) {
        shoot.t += dt / 0.9
        const k = shoot.t,
          x = shoot.x + shoot.d * k * W * 0.5,
          y = shoot.y + k * H * 0.14,
          q = g.createLinearGradient(x, y, x - shoot.d * 80, y - 24)
        q.addColorStop(0, `rgba(255,250,235,${Math.sin(Math.min(1, k) * Math.PI) * 0.9})`)
        q.addColorStop(1, 'rgba(255,250,235,0)')
        g.strokeStyle = q
        g.lineWidth = 1.5
        g.beginPath()
        g.moveTo(x, y)
        g.lineTo(x - shoot.d * 80, y - 24)
        g.stroke()
        if (k >= 1) shoot = null
      }
    }
    lamps = lamps.filter((l) => l.y > -80 && l.a > 0.01)
    if (lamps.length && !words)
      words = $$('.mr-cover h1 > span, .mr-closing h2, .mr-page h2, .mr-page h3', document)
    const clear = lamps.length
      ? words.map((e) => e.getBoundingClientRect()).filter((b) => b.bottom > -60 && b.top < H + 60 && b.width)
      : []
    lamps.forEach((l) => {
      l.y -= l.v * dt
      l.s = Math.max(l.min, l.s * Math.pow(0.955, dt))
      l.a = Math.min(l.a + dt * 1.2, 1) * (dawn > 0.15 ? 0.975 : 1)
      lamp(l, t, clear)
    })
  }
  const loop = (ms) => {
    if (!document.hidden) draw(ms)
    requestAnimationFrame(loop)
  }
  return {
    start(canvas, palette, lantern) {
      cv = canvas
      g = cv.getContext('2d')
      keys = (SETS[palette] || SETS.moonrise).map((k) => k.map(hex))
      moonTex = moonTexture()
      if (lantern) lan.src = lantern
      clouds = [0, 1, 2, 3].map((i) => ({
        tex: cloudTexture(i),
        x: i * 0.41,
        y: 0.16 + i * 0.17,
        w: 1 + (i % 2) * 0.35,
        v: 0.0035 + i * 0.0012,
        p: 0.05 + i * 0.02,
      }))
      size()
      addEventListener('resize', () => {
        if (cv.clientWidth !== W || Math.abs(cv.clientHeight - H) > 120) {
          size()
          if (calm) draw(0)
        }
      })
      if (calm) {
        intro = 1
        const f = () => requestAnimationFrame(() => draw(0))
        addEventListener('scroll', f, { passive: true })
        f()
      } else requestAnimationFrame(loop)
    },
    set night(v) {
      night = v
    },
    set dawn(v) {
      dawn = v
      if (calm) requestAnimationFrame(() => draw(0))
    },
    get dawn() {
      return dawn
    },
    set intro(v) {
      intro = v
    },
    get intro() {
      return intro
    },
    slot(el, phase, rise) {
      const s = { el, phase, fill: 1, rise }
      slots.push(s)
      return s
    },
    release(n = 1, y = H + 30) {
      if (calm) return
      for (let i = 0; i < n; i++)
        lamps.push({
          x: W * (Math.random() < 0.5 ? 0.03 + Math.random() * 0.17 : 0.8 + Math.random() * 0.17),
          y: y + i * 34 + Math.random() * 60,
          s: 0.7 + Math.random() * 0.7,
          min: 0.4,
          v: 26 + Math.random() * 26,
          w: 0.5 + Math.random() * 0.6,
          k: Math.random() * 6,
          a: 0.02,
        })
    },
  }
})()
/* water: the picture above, upside down, broken into slow ripples */
const WATER = (
  canvas,
  src,
  { squash = 0.62, tint = 'rgba(24,18,62,.42)', glint = '255,214,160', crop = [0, 0, 1, 1] } = {},
) => {
  const g = canvas.getContext('2d')
  let W,
    H,
    D,
    on = false,
    flip
  const o = { tint }
  const size = () => {
    D = Math.min(2, devicePixelRatio || 1)
    W = canvas.clientWidth
    H = canvas.clientHeight
    if (!W || !src.naturalWidth) return
    canvas.width = W * D
    canvas.height = H * D
    flip = document.createElement('canvas')
    const sw = src.naturalWidth * crop[2],
      sh = src.naturalHeight * crop[3],
      h = ((W * sh) / sw) * squash
    flip.width = W * D
    flip.height = Math.max(1, h * D)
    const x = flip.getContext('2d')
    x.translate(0, flip.height)
    x.scale(1, -1)
    x.drawImage(
      src,
      src.naturalWidth * crop[0],
      src.naturalHeight * crop[1],
      sw,
      sh,
      0,
      0,
      flip.width,
      flip.height,
    )
  }
  const draw = (ms) => {
    if (!W || !flip) return
    const t = ms / 1000
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.clearRect(0, 0, canvas.width, canvas.height)
    const step = 2 * D
    for (let y = 0; y < canvas.height; y += step) {
      const k = y / canvas.height,
        a = (1 + k * 9) * D,
        dx = calm
          ? 0
          : Math.sin((y / D) * 0.34 - t * 1.9) * a * 0.5 + Math.sin((y / D) * 0.11 + t * 1.1) * a * 0.5
      if (y < flip.height) {
        g.globalAlpha = 1 - k * 0.75
        g.drawImage(flip, 0, y, flip.width, step, dx - a, y, canvas.width + a * 2, step)
      }
    }
    g.globalAlpha = 1
    g.globalCompositeOperation = 'source-atop'
    g.fillStyle = o.tint
    g.fillRect(0, 0, canvas.width, canvas.height)
    g.globalCompositeOperation = 'source-over'
    if (!calm)
      for (let i = 0; i < 26; i++) {
        const s = Math.sin(t * (0.6 + (i % 5) * 0.17) + i * 2.4)
        if (s < 0.15) continue
        const y = 6 + (((i * 37) % 97) / 97) * (H - 12),
          w = (8 + (i % 7) * 5) * s * (0.5 + y / H)
        g.fillStyle = `rgba(${glint},${0.3 * s})`
        g.fillRect(
          ((((i * 61) % 100) / 100) * W + Math.sin(t * 0.4 + i) * 8 - w / 2) * D,
          y * D,
          w * D,
          1.1 * D,
        )
      }
  }
  const loop = (ms) => {
    if (!on) return
    draw(ms)
    requestAnimationFrame(loop)
  }
  const go = () => {
    size()
    new IntersectionObserver((e) => {
      const was = on
      on = e[0].isIntersecting
      if (calm) {
        if (on) draw(0)
      } else if (on && !was) requestAnimationFrame(loop)
    }).observe(canvas)
  }
  if (src.complete && src.naturalWidth) go()
  else src.addEventListener('load', go)
  return {
    size: () => {
      size()
      if (calm) draw(0)
    },
    o,
  }
}

/* ================================================================ shared by the kit's designs (its core.js) */
/* names: Indian scripts get their own serif; anything too wide or tall shrinks to fit */
$$('h1 span,h2,h2 span,h3', page).forEach((e) => {
  if (/[\u0900-\u0d7f]/.test(e.textContent) && !e.children.length) e.classList.add('mr-indic')
})
/* "Leave a wish" is Linksmyevent's own part: its heading lights up word by word like the kit's. */
{
  const h = $('.mr-wishbox h2', page)
  if (h && !h.children.length) {
    const t = h.textContent.replace(/\s+/g, ' ').trim()
    h.setAttribute('aria-label', t)
    h.classList.add('mr-lit')
    h.textContent = ''
    t.split(' ').forEach((w, i) => {
      const s = document.createElement('span')
      s.className = 'mr-w'
      s.textContent = w
      if (i) h.append(' ')
      h.append(s)
    })
  }
}
/* The kit's heading font takes its letter I from the plain cut (its swash I reads as a J): each I is marked. */
if (!root.dataset.mrFonts) {
  const marks = $$(
    '.mr-page h1 > span, .mr-page h2 > span, .mr-page h3, .mr-onames > span, .mr-bloom strong',
    document,
  )
  marks.forEach((e) => {
    if (e.children.length || !e.textContent.includes('I')) return
    const parts = e.textContent.split('I')
    e.textContent = ''
    parts.forEach((p, i) => {
      if (i) {
        const s = document.createElement('i')
        s.className = 'mr-i'
        s.textContent = 'I'
        e.append(s)
      }
      if (p) e.append(p)
    })
  })
}
const fit = () => {
  $$('.mr-fit', page).forEach((h) => {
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
const clock = $('.mr-countdown', page)
const when = clock ? Date.parse(clock.dataset.mrClock ?? '') : NaN
if (clock && Number.isFinite(when)) {
  const cells = $$('[data-u]', clock)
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
      clock.remove()
      clearInterval(id)
      ScrollTrigger.refresh()
    }
  }
  const id = setInterval(tick, 1000)
  tick()
}

/* taps */
// Photos open in Linksmyevent's viewer, which listens for a tap on the photo itself: a key press on its button, and
// "View all photos", are passed on to the photo.
const tapPhoto = (img) => img?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
$$('.mr-grid button', page).forEach((b) =>
  b.addEventListener('click', (e) => {
    if (e.target === b) tapPhoto($('img', b))
  }),
)
$('.mr-viewall', page)?.addEventListener('click', () => tapPhoto($('.mr-grid img', page)))

/* a yes sends up one large lantern, and the others follow it */
function lantern() {
  const l = document.createElement('div')
  l.className = 'mr-mine'
  l.setAttribute('aria-hidden', 'true')
  const glow = document.createElement('i'),
    img = document.createElement('img')
  img.src = page.dataset.mrLantern
  img.alt = ''
  l.append(glow, img)
  document.body.append(l)
  /* the kit's flicker: 0.8, 1, 0.86, 1, there and back in 1.7 s each way */
  gsap.fromTo(
    glow,
    { opacity: 0.8 },
    {
      keyframes: {
        '40%': { opacity: 1 },
        '70%': { opacity: 0.86 },
        '100%': { opacity: 1 },
        easeEach: 'sine.inOut',
      },
      duration: 1.7,
      yoyo: true,
      repeat: -1,
      ease: 'none',
    },
  )
  const y = innerHeight * 0.74
  gsap
    .timeline({
      onComplete: () => {
        gsap.killTweensOf(glow)
        l.remove()
      },
    })
    .fromTo(l, { y, opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1, duration: 0.9, ease: 'back.out(1.5)' })
    .to(l, { y: -innerHeight * 0.1, duration: 6.4, ease: 'power1.in' }, 0.7)
    .to(l, { x: innerWidth > 700 ? 260 : innerWidth * 0.36, duration: 4.4, ease: 'sine.inOut' }, 1)
    .to(l, { rotation: 4, duration: 1.7, yoyo: true, repeat: 3, ease: 'sine.inOut' }, 0.7)
    .to(l, { scale: 0.34, duration: 6, ease: 'power1.in' }, 1.1)
    .to(l, { opacity: 0, duration: 0.8 }, 6.2)
  gsap.delayedCall(1.3, () => SKY.release(12))
}

/* reply: Linksmyevent saves it and marks the form; then the kit's words take the form's place */
{
  const form = $('form[data-rsvp]', page),
    d = $('.mr-done', page)
  if (form && d && typeof MutationObserver !== 'undefined') {
    const out = $('.mr-step input', form)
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
      $('.mr-doneHead', d).textContent = going ? 'See you there!' : 'Thank you for telling us'
      $('.mr-doneText', d).textContent = going ? `Your reply is in, ${gname}.` : `We'll miss you, ${gname}.`
      form.hidden = true
      d.hidden = false
      // The form is gone, so the page under it has moved up: stay with the reply. Only this page scrolls.
      d.focus({ preventScroll: true })
      ScrollTrigger.refresh()
      scrollTo({ top: $('.mr-reply', page).getBoundingClientRect().top + scrollY, behavior: 'instant' })
      if (!calm) {
        gsap.from(d.children, { filter: 'blur(12px)', opacity: 0, y: 14, duration: 0.8, stagger: 0.15 })
        if (going) lantern()
      }
    }
    // The page's own script marks the form once the reply is saved; a changed reply is saved the same way.
    let was = form.dataset.sent
    new MutationObserver(() => {
      if (form.dataset.sent === 'true' && (was !== 'true' || !form.hidden)) saved()
      was = form.dataset.sent
    }).observe(form, { attributes: true, attributeFilter: ['data-sent'] })
    form.addEventListener('submit', () => delete form.dataset.sent, true)
    $('.mr-again', d).addEventListener('click', () => {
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

/* ---------- a line through every function, drawn by whatever flies along it ---------- */
function trail({ svg, mask, box, stops, guide, end = 30, off = [37, 50] }) {
  let P,
    len = 0,
    last = 0,
    rot = 0,
    cur = 0
  const lines = $$('path.mr-line', svg)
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
  let aimR = 0,
    pos = { x: 0, y: 0 }
  function fly(v) {
    const l = v * len,
      a = P.getPointAtLength(l),
      b = P.getPointAtLength(Math.min(len, l + 9)),
      c = P.getPointAtLength(Math.max(0, l - 9)),
      back = v < last - 1e-5
    cur = v
    mask.style.strokeDashoffset = len + 2 - l
    const dx = (b.x - c.x) * (back ? -1 : 1),
      dy = (b.y - c.y) * (back ? -1 : 1)
    if (Math.abs(v - last) > 1e-5) aimR = Math.max(-30, Math.min(30, Math.atan2(dy, Math.abs(dx) + 4) * 40))
    last = v
    pos = a
  }
  function live() {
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
/* ---------- line drawings that draw themselves ---------- */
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
      if (+p.style.getPropertyValue('--l')) return +p.style.getPropertyValue('--l')
      const v = p.ownerSVGElement,
        r = v.getBoundingClientRect(),
        b = v.viewBox.baseVal
      return p.getTotalLength() * Math.max(r.width / b.width, r.height / b.height) * 1.04
    }),
    all = L.reduce((a, b) => a + b, 0)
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
  const o = $('.mr-opening')
  if (!o || calm) {
    o?.remove()
    run()
    if (location.hash) goFromLink()
    return
  }
  o.classList.add('mr-on')
  root.classList.add('mr-locked')
  if (history.scrollRestoration) history.scrollRestoration = 'manual'
  scrollTo(0, 0)
  const v = $('.mr-film', o),
    copy = $('.mr-ocopy', o),
    btn = $('.mr-oopen', o),
    skip = $('.mr-oskip', o),
    nm = $('.mr-onames', o)
  let s = 3.3
  const k = parseFloat(getComputedStyle(root).getPropertyValue('--ds')) || 1
  $$(':scope > span', nm).forEach((e) => /[\u0900-\u0d7f]/.test(e.textContent) && e.classList.add('mr-indic'))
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
    root.classList.remove('mr-locked')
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

/* ================================================================ Moonrise (the kit's theme.js) */
ready(() => {
  /* The kit counts whole days to the day itself; the moon is a thin crescent until 29 days before, then grows. */
  const days = Number.isFinite(when) ? Math.max(0, (when - Date.now()) / 864e5) : 0,
    phase = days > 29 ? 0.07 : 1 - (days / 29.5) * 0.93
  SKY.start($('.mr-sky', page), root.dataset.mrPalette, page.dataset.mrLantern)
  const cover = $('.mr-cover', page),
    closing = $('.mr-closing', page)
  const waters = []
  if (cover) waters.push(WATER($('.mr-water', cover), $('.mr-palace', cover), { crop: [0, 0, 1, 0.865] }))
  if (closing)
    waters.push(
      WATER($('.mr-water', closing), $('.mr-palace', closing), {
        crop: [0, 0, 1, 0.865],
        tint: 'rgba(238,178,160,.38)',
        glint: '255,250,230',
      }),
    )
  const moonslot = $('.mr-moonslot', page)
  const slot = moonslot && SKY.slot(moonslot, phase)
  if ($('.mr-moon0', page)) SKY.slot($('.mr-moon0', page), 1, true)
  if ($('.mr-moon1', page)) SKY.slot($('.mr-moon1', page), 1)
  /* lotus */
  const pose = (l, o) =>
    $$('img', l).forEach((p) =>
      gsap.set(p, {
        rotation: p.dataset.a * (0.1 + 0.9 * o),
        scale: p.dataset.s * (0.8 + 0.2 * o),
        scaleX: p.dataset.s * (0.62 + 0.38 * o),
        transformOrigin: '50% 97%',
      }),
    )
  const bloom = (l, open) => {
    const im = $$('img', l)
    if (calm) {
      pose(l, open ? 1 : 0)
      gsap.set($('.mr-halo', l), { opacity: open ? 1 : 0 })
      return
    }
    gsap.to(im, {
      rotation: (i, p) => p.dataset.a * (open ? 1 : 0.1),
      scaleY: (i, p) => p.dataset.s * (open ? 1 : 0.8),
      scaleX: (i, p) => p.dataset.s * (open ? 1 : 0.62),
      duration: open ? 1.5 : 0.8,
      stagger: open ? { each: 0.045, from: 'end' } : 0,
      ease: open ? 'elastic.out(1,.72)' : 'power2.inOut',
    })
    gsap.to($('.mr-halo', l), { opacity: open ? 1 : 0, scale: open ? 1 : 0.4, duration: 1 })
  }
  $$('.mr-lotus', page).forEach((l) => pose(l, 0))
  $$('.mr-bloom', page).forEach((b) =>
    b.addEventListener('click', () => {
      const o = b.getAttribute('aria-expanded') !== 'true'
      b.setAttribute('aria-expanded', String(o))
      bloom($('.mr-lotus', b), o)
    }),
  )
  const again = [...waters.map((w) => w.size)]
  const box = $('.mr-trail', page)
  if (box) {
    const tr = trail({
      svg: $('.mr-way', box),
      mask: $('mask path', box),
      box,
      stops: $$('.mr-node', box),
      guide: $('.mr-comet', box),
      off: [14, 14],
      end: 8,
    })
    again.unshift(tr.build)
  }
  const DUSK = 0.42 /* the cover sits just after sunset, so it follows on from the night of the opening film */
  if (calm) {
    SKY.night = 1
    // Ours: the kit turned to dawn at once when the closing was 55% up the screen, which left the light words above
    // it on a light sky. Here dawn waits until no words above the closing are on the screen (the gap above it is
    // 112 px), and until then the closing's own words keep the night's light colours.
    const f = () => {
      SKY.night = scrollY < innerHeight * 0.8 ? DUSK : 1
      const on = !!closing && closing.getBoundingClientRect().top < 100
      SKY.dawn = on ? 1 : 0
      closing?.classList.toggle('mr-before', !on)
    }
    f()
    addEventListener('scroll', f, { passive: true })
    return again
  }
  const soft = { opacity: 0, y: 14, filter: 'blur(10px)' },
    now = { trigger: cover, start: 'top top', end: 'bottom top', scrub: 0.5 }
  /* cover: the palace lights up, the moon climbs from behind it, the names appear */
  const sky = { n: DUSK, d: 0, i: K.filmed ? 0.9 : 0 }
  SKY.night = DUSK
  SKY.intro = sky.i
  gsap.to(sky, { i: 1, duration: 4.2, delay: 0.5, ease: 'power2.out', onUpdate: () => (SKY.intro = sky.i) })
  if (cover) {
    const tl = gsap
      .timeline()
      .fromTo(
        '.mr-cover .mr-palace',
        {
          y: K.filmed ? 14 : 46,
          opacity: K.filmed ? 1 : 0,
          filter: K.filmed ? 'brightness(.7)' : 'brightness(.25)',
        },
        { y: 0, opacity: 1, filter: 'brightness(1)', duration: 2.6, ease: 'power2.out' },
        0,
      )
      .from('.mr-cover .mr-water', { opacity: 0, duration: 2 }, 0.6)
      .from('.mr-cover .mr-pond', { yPercent: 70, duration: 2.2, ease: 'power3.out' }, 0.3)
      .from(
        '.mr-branch',
        { yPercent: -80, xPercent: 12, rotation: 5, duration: 2.2, ease: 'power3.out' },
        0.2,
      )
    if ($('.mr-hosts', cover)) tl.from('.mr-cover .mr-hosts', { ...soft, duration: 1 }, 1.4)
    tl.fromTo(
      '.mr-cover h1 > span',
      { opacity: 0, filter: 'blur(22px) brightness(2.4)', scale: 1.08 },
      {
        opacity: 1,
        filter: 'blur(0px) brightness(1)',
        scale: 1,
        duration: 1.5,
        stagger: 0.28,
        ease: 'power2.out',
      },
      1.7,
    )
      .from('.mr-cover .mr-rise:not(.mr-hosts)', { ...soft, duration: 1, stagger: 0.18 }, 2.8)
      .from('.mr-s1', { x: -190, duration: 7, ease: 'power1.out' }, 1)
      .from('.mr-s2', { x: -250, duration: 8.5, ease: 'power1.out' }, 1)
    gsap.to('.mr-branch', {
      rotation: 1.1,
      transformOrigin: '100% 0',
      duration: 4.2,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inOut',
      delay: 2.5,
    })
    gsap.to('.mr-cover .mr-palace', { yPercent: -7, ease: 'none', scrollTrigger: now })
    gsap.to('.mr-cover .mr-pond', { yPercent: 16, ease: 'none', scrollTrigger: now })
    gsap.to('.mr-cover .mr-copy', { yPercent: 26, opacity: 0.2, ease: 'none', scrollTrigger: now })
  }
  $$('.mr-swan', page).forEach((s, i) =>
    gsap.to(s.firstElementChild, {
      y: 2.2,
      rotation: 0.7,
      duration: 1.6 + i * 0.2,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inOut',
    }),
  )
  gsap.to(sky, {
    n: 1,
    ease: 'none',
    onUpdate: () => (SKY.night = sky.n),
    scrollTrigger: { start: 0, end: () => innerHeight * 1.5, scrub: 0.6 },
  })
  if (closing)
    gsap.to(sky, {
      d: 1,
      ease: 'none',
      onUpdate: () => {
        SKY.dawn = sky.d
      },
      scrollTrigger: { trigger: closing, start: 'top 48%', end: 'top 2%', scrub: 0.5 },
    })
  setTimeout(() => SKY.release(3), 5200)
  /* headings light up word by word */
  $$('.mr-lit', page).forEach((h) =>
    gsap.fromTo(
      $$('.mr-w', h),
      { opacity: 0, y: 10, filter: 'blur(12px) brightness(2.6)' },
      {
        opacity: 1,
        y: 0,
        filter: 'blur(0px) brightness(1)',
        duration: 1.1,
        stagger: 0.13,
        ease: 'power2.out',
        clearProps: 'all',
        scrollTrigger: { trigger: h, start: 'top 90%', once: true },
      },
    ),
  )
  arrive($$('.mr-in', page), { opacity: 0, y: 16, filter: 'blur(8px)' })
  $$('.mr-arch', page).forEach((a) => {
    draw($('svg', a), { dur: 2.4, trigger: a, start: 'top 78%' })
    gsap.from($('.mr-pane', a), {
      opacity: 0,
      filter: 'blur(12px)',
      duration: 1.8,
      ease: 'power2.out',
      scrollTrigger: { trigger: a, start: 'top 74%', once: true },
    })
    gsap.fromTo(
      $('.mr-pane img', a),
      { yPercent: -5 },
      {
        yPercent: 5,
        ease: 'none',
        scrollTrigger: { trigger: a, start: 'top bottom', end: 'bottom top', scrub: 0.5 },
      },
    )
  })
  if (slot) {
    slot.fill = 0
    gsap.to(slot, {
      fill: 1,
      duration: 2.4,
      ease: 'power2.inOut',
      scrollTrigger: { trigger: moonslot, start: 'center 74%', once: true },
    })
    gsap.from($$('.mr-cell', page), {
      ...soft,
      duration: 0.8,
      stagger: 0.12,
      scrollTrigger: { trigger: '.mr-count', start: 'top 90%', once: true },
    })
  }
  /* constellations: stars come out, then the lines join them */
  $$('.mr-const', page).forEach((c) => {
    const t = gsap.timeline({ scrollTrigger: { trigger: c, start: 'top 72%', once: true } })
    t.from(
      $$('.mr-st>g', c),
      { scale: 0, opacity: 0, rotation: 90, duration: 0.7, stagger: 0.09, ease: 'back.out(2.6)' },
      0,
    )
      .fromTo(
        $$('line', c),
        { strokeDasharray: 1, strokeDashoffset: 1 },
        { strokeDashoffset: 0, duration: 0.42, stagger: 0.13, ease: 'power1.inOut' },
        0.45,
      )
      .fromTo(
        $('.mr-fig', c),
        { filter: 'drop-shadow(0 0 0px #ffe2b0)' },
        { filter: 'drop-shadow(0 0 7px #ffe2b0)', duration: 0.6, yoyo: true, repeat: 1 },
        '>',
      )
    $$('.mr-st>g', c).forEach((s, i) =>
      gsap.to(s, {
        opacity: 0.5,
        duration: 0.9 + (i % 4) * 0.35,
        delay: 2.4 + i * 0.2,
        yoyo: true,
        repeat: -1,
        ease: 'sine.inOut',
      }),
    )
  })
  if ($('.mr-passage', page)) {
    gsap.fromTo(
      '.mr-boat',
      { xPercent: -70 },
      {
        xPercent: 185,
        ease: 'none',
        scrollTrigger: { trigger: '.mr-passage', start: 'top bottom', end: 'bottom top', scrub: 0.8 },
      },
    )
    gsap.to('.mr-boat>img:first-child', {
      y: 2.4,
      rotation: 0.8,
      duration: 1.9,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inOut',
    })
    /* the kit's stylesheet ran these two: the moon's path on the water shimmers, and the nine lamps bob */
    gsap.to('.mr-path', {
      scaleX: 1.7,
      opacity: 0.55,
      duration: 2.6,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inOut',
    })
    $$('.mr-diya', page).forEach((e, i) =>
      gsap
        .to(e, { x: 9, y: -2, duration: 3.4, yoyo: true, repeat: -1, ease: 'sine.inOut' })
        .totalTime(i * 0.7),
    )
  }
  if ($('.mr-reply', page))
    ScrollTrigger.create({
      trigger: '.mr-reply',
      start: 'top 70%',
      once: true,
      onEnter: () => SKY.release(4),
    })
  if ($('.mr-photos', page))
    ScrollTrigger.create({
      trigger: '.mr-photos',
      start: 'top 80%',
      once: true,
      onEnter: () => SKY.release(5),
    })
  /* dawn: the sun comes up behind the palace and the swans meet */
  if (closing) {
    gsap.fromTo(
      '.mr-sun',
      { y: 190, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        ease: 'none',
        scrollTrigger: { trigger: closing, start: 'top 55%', end: 'bottom bottom', scrub: 0.8 },
      },
    )
    gsap.from('.mr-closing h2 > span', {
      opacity: 0,
      filter: 'blur(16px)',
      y: 10,
      duration: 1.2,
      stagger: 0.22,
      ease: 'power2.out',
      scrollTrigger: { trigger: closing, start: 'top 32%', once: true },
    })
    gsap.fromTo(
      '.mr-e1',
      { x: -170 },
      {
        x: 0,
        duration: 6,
        ease: 'power2.out',
        scrollTrigger: { trigger: closing, start: 'top 30%', once: true },
      },
    )
    gsap.fromTo(
      '.mr-e2',
      { x: 170 },
      {
        x: 0,
        duration: 6,
        ease: 'power2.out',
        scrollTrigger: { trigger: closing, start: 'top 30%', once: true },
      },
    )
  }
  return again
})
