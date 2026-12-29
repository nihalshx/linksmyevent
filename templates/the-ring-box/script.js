// The Ring Box: the owner's kit (29 Dec 2026). This is the kit's own script with the kit's numbers; only the names
// carry the "rx-" prefix and the words come from the page instead of the kit's sample. It runs on the browser's own
// animations (no GSAP): the film behind "Open the box", the silk of the cover that moves under the finger (WebGL),
// the gold leaf heart that is rubbed away, the locket that opens, the stems that grow, the glints on the band of
// diamonds, the pile of prints and the reply card whose words change. The motion presets cover none of these, so
// none is used. With less motion there is no opening and nothing moves.
import { prefersReducedMotion } from '@linksmyevent/motion'

const root = document.documentElement
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => [...r.querySelectorAll(s)]
const RM = prefersReducedMotion()
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const mix = (a, b, t) => a + (b - a) * t
const rnd = (a, b) => a + Math.random() * (b - a)
const page = $('.rx-page')
const opening = $('.rx-opening')

// ---------------------------------------------------------------- the couple's words, as the kit writes them
const indic = (s) => /[\u0900-\u0DFF]/.test(s || '')
/** The first letter of a name, whole (a Malayalam or Hindi letter is more than one code point). */
const first = (n) => {
  const s = (n || '').trim()
  if (typeof Intl !== 'undefined' && Intl.Segmenter)
    return [...new Intl.Segmenter().segment(s)][0]?.segment || ''
  return Array.from(s)[0] || ''
}
const NAMES = $$('.rx-cover h1 .rx-n').map((e) => e.textContent ?? '')

function words() {
  // Hindi and Malayalam words take the kit's own size and line height.
  for (const e of $$('[data-rx-s]', page)) {
    if (!indic(e.textContent)) continue
    const span = document.createElement('span')
    span.className = 'rx-indic'
    span.append(...e.childNodes)
    e.append(span)
  }
  // A title stays with its name on the hosts' line.
  const hosts = $('.rx-hosts', page)
  if (hosts)
    hosts.textContent = (hosts.textContent ?? '').replace(
      /\b(Smt|Shri|Sri|Mrs|Mr|Ms|Dr|Late|Col|Lt)(\.?) /g,
      '$1$2\u00a0',
    )
  const ini = $('.rx-ini', page)
  if (ini) ini.textContent = NAMES.map(first).join(' ')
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
  for (const e of $$('h2, h3, .rx-names, .rx-tagline', page)) {
    e.style.fontSize = ''
    const r = wide(e)
    if (r > 1.005)
      e.style.fontSize = Math.floor((parseFloat(getComputedStyle(e).fontSize) / r) * 9.6) / 10 + 'px'
  }
  const h = $('.rx-cover h1', page)
  const box = $('.rx-words', page)
  const card = $('.rx-card', page)
  if (!h || !box || !card) return
  const hs = parseFloat(getComputedStyle(root).getPropertyValue('--hs')) || 1
  let f = 23 * hs
  let z = 1
  const set = () => {
    h.style.fontSize = f + 'cqw'
    box.style.setProperty('--z', z)
  }
  const tall = () =>
    box.offsetHeight >
    card.clientHeight * 0.485 - box.getBoundingClientRect().top + card.getBoundingClientRect().top
  set()
  while (f > 4.4 && $$('.rx-n', h).some((e) => wide(e) > 1.005)) {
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

// ---------------------------------------------------------------- a picture that behaves like silk (WebGL).
// Without WebGL the plain picture stays.
function liquid(card, src, o) {
  if (RM || !src) return
  const cv = document.createElement('canvas')
  const g = cv.getContext('webgl', { premultipliedAlpha: false, antialias: false })
  if (!g) return
  cv.className = 'rx-liquid'
  cv.setAttribute('aria-hidden', 'true')
  const W = 90
  const H = 160
  const px = new Uint8Array(W * H * 4)
  let a = new Float32Array(W * H)
  let b = new Float32Array(W * H)
  let ready = false
  const sh = (t, s) => {
    const x = g.createShader(t)
    g.shaderSource(x, s)
    g.compileShader(x)
    return x
  }
  const pr = g.createProgram()
  g.attachShader(
    pr,
    sh(
      g.VERTEX_SHADER,
      'attribute vec2 p;varying vec2 u;void main(){u=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}',
    ),
  )
  g.attachShader(
    pr,
    sh(
      g.FRAGMENT_SHADER,
      `precision mediump float;varying vec2 u;uniform sampler2D i,h;uniform float t;uniform vec2 r;
void main(){vec2 s=(texture2D(h,u).rg-vec2(.50196))*2.;float m=smoothstep(r.x,r.x+.05,u.y)*(1.-smoothstep(r.y-.02,r.y,u.y));
float f=sin(u.x*17.+sin(u.y*3.+t*.5)*1.6+t*.45)*.6+sin(u.x*31.-u.y*4.+t*.33)*.4;m*=1.-smoothstep(.50,.60,u.y);vec2 d=vec2(f*.0035,0.)+s*.050;vec3 c=texture2D(i,u+d*m).rgb;c*=1.+(f*.035+(s.x*.55+s.y*.35))*m;gl_FragColor=vec4(c,1.);}`,
    ),
  )
  g.linkProgram(pr)
  if (!g.getProgramParameter(pr, g.LINK_STATUS)) return
  g.useProgram(pr)
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer())
  g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW)
  const L = g.getAttribLocation(pr, 'p')
  g.enableVertexAttribArray(L)
  g.vertexAttribPointer(L, 2, g.FLOAT, false, 0, 0)
  const tex = (n) => {
    const x = g.createTexture()
    g.activeTexture(g.TEXTURE0 + n)
    g.bindTexture(g.TEXTURE_2D, x)
    for (const [k, v] of [
      [g.TEXTURE_MIN_FILTER, g.LINEAR],
      [g.TEXTURE_MAG_FILTER, g.LINEAR],
      [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE],
      [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE],
    ])
      g.texParameteri(g.TEXTURE_2D, k, v)
  }
  tex(0)
  tex(1)
  const U = (n) => g.getUniformLocation(pr, n)
  g.uniform1i(U('i'), 0)
  g.uniform1i(U('h'), 1)
  g.uniform2f(U('r'), ...o.area)
  const T = U('t')
  const im = new Image()
  // The picture comes from the design's own folder; asked for this way it may be drawn into WebGL from any host.
  im.crossOrigin = 'anonymous'
  im.onload = () => {
    try {
      g.activeTexture(g.TEXTURE0)
      g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, im)
      ready = true
      card.querySelector('img').after(cv)
    } catch {
      // the plain picture stays
    }
  }
  im.src = src
  const drop = (x, y, r, p) => {
    const X = x * W
    const Y = y * H
    for (let j = Math.max(1, (Y - r) | 0); j < Math.min(H - 1, Y + r + 1); j++)
      for (let i = Math.max(1, (X - r) | 0); i < Math.min(W - 1, X + r + 1); i++) {
        const d = Math.hypot(i - X, j - Y) / r
        if (d < 1) a[j * W + i] += p * (0.5 + 0.5 * Math.cos(d * Math.PI))
      }
  }
  const hit = (e, p) => {
    const r = card.getBoundingClientRect()
    drop((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, 9, p)
  }
  const host = card.parentNode
  host.addEventListener('pointerdown', (e) => hit(e, 0.55))
  host.addEventListener('pointermove', (e) => hit(e, 0.16))
  let next = 0
  let was = 0
  const run = (now) => {
    requestAnimationFrame(run)
    const q = card.getBoundingClientRect()
    if (!ready || q.bottom < 0 || q.top > innerHeight) return
    const k = Math.min(2, devicePixelRatio || 1)
    const w = Math.round(card.clientWidth * k)
    const h = Math.round(card.clientHeight * k)
    if (cv.width !== w || cv.height !== h) {
      cv.width = w
      cv.height = h
      g.viewport(0, 0, w, h)
    }
    if (now > next) {
      next = now + rnd(900, 2400)
      drop(rnd(0.1, 0.9), rnd(o.area[0] + 0.05, 0.5), 16, 0.25)
    }
    const steps = Math.min(4, Math.max(1, Math.round((now - was) / 16)))
    was = now
    for (let n = 0; n < steps; n++) {
      for (let j = 1; j < H - 1; j++)
        for (let i = 1, c = j * W + 1; i < W - 1; i++, c++)
          b[c] = ((a[c - 1] + a[c + 1] + a[c - W] + a[c + W]) * 0.5 - b[c]) * 0.93
      const s = a
      a = b
      b = s
    }
    for (let j = 1; j < H - 1; j++)
      for (let i = 1, c = j * W + 1; i < W - 1; i++, c++) {
        px[c * 4] = clamp(128 + (a[c - 1] - a[c + 1]) * 300, 0, 255)
        px[c * 4 + 1] = clamp(128 + (a[c - W] - a[c + W]) * 300, 0, 255)
      }
    for (const c of [0, W * H - 1]) px[c * 4] = px[c * 4 + 1] = 128
    g.activeTexture(g.TEXTURE1)
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, W, H, 0, g.RGBA, g.UNSIGNED_BYTE, px)
    g.uniform1f(T, now / 1000)
    g.drawArrays(g.TRIANGLE_STRIP, 0, 4)
  }
  for (let c = 0; c < W * H; c++) px[c * 4] = px[c * 4 + 1] = 128
  requestAnimationFrame(run)
}

// ---------------------------------------------------------------- gold leaf to rub away. It gives way at 45 percent;
// a tap on the button does the same
function scratch(host, o) {
  const cv = $('canvas', host)
  const bt = $('button', host)
  const g = cv.getContext('2d')
  if (RM || !g) {
    host.classList.add('rx-open')
    cv.remove()
    bt?.remove()
    return
  }
  let k
  let W
  let H
  let down = false
  let last = null
  let done = false
  const cs = 22
  const seenCells = new Set()
  let total = 1
  const inside = o.inside
  const count = () => {
    total = 0
    for (let y = cs / 2; y < H; y += cs)
      for (let x = cs / 2; x < W; x += cs) if (inside(x / W, y / H)) total++
    total = total || 1
  }
  const paint = () => {
    if (done) return
    k = Math.min(2, devicePixelRatio || 1)
    W = cv.clientWidth
    H = cv.clientHeight
    if (!W) return
    cv.width = W * k
    cv.height = H * k
    g.setTransform(k, 0, 0, k, 0, 0)
    o.paint(g, W, H)
    g.globalCompositeOperation = 'destination-out'
    g.lineCap = g.lineJoin = 'round'
    seenCells.clear()
    count()
  }
  paint()
  // The gold is laid again only when the heart changes its width (a phone's address bar must not undo the rubbing).
  let laid = W
  addEventListener('resize', () => {
    if (cv.clientWidth === laid) return
    laid = cv.clientWidth
    paint()
  })
  document.fonts?.ready.then(() => {
    if (!seenCells.size) paint()
  })
  const clear = () => {
    if (done) return
    done = true
    host.classList.add('rx-open')
    cv.animate(
      [
        { opacity: 1, transform: 'none' },
        { opacity: 0, transform: 'scale(1.06)' },
      ],
      { duration: 900, easing: 'ease-out', fill: 'forwards' },
    ).onfinish = () => cv.remove()
    bt?.remove()
  }
  const full = () => seenCells.size / total > 0.45
  const rub = (e) => {
    if (done || !cv.isConnected) return
    const r = cv.getBoundingClientRect()
    const x = ((e.clientX - r.left) * W) / r.width
    const y = ((e.clientY - r.top) * H) / r.height
    const R = Math.max(17, W * 0.085)
    g.lineWidth = R * 2
    g.beginPath()
    g.moveTo(...(last || [x - 0.1, y]))
    g.lineTo(x, y)
    g.stroke()
    for (let i = 0; i < 5; i++) {
      g.beginPath()
      g.arc(x + rnd(-R, R) * 1.15, y + rnd(-R, R) * 1.15, rnd(1, 5), 0, 7)
      g.fill()
    }
    const L = last || [x, y]
    const n = Math.ceil(Math.hypot(x - L[0], y - L[1]) / 8) || 1
    for (let s = 0; s <= n; s++) {
      const X = mix(L[0], x, s / n)
      const Y = mix(L[1], y, s / n)
      for (let j = Math.floor((Y - R) / cs); j <= (Y + R) / cs; j++)
        for (let i = Math.floor((X - R) / cs); i <= (X + R) / cs; i++) {
          const cx = (i + 0.5) * cs
          const cy = (j + 0.5) * cs
          if (
            cx > 0 &&
            cy > 0 &&
            cx < W &&
            cy < H &&
            Math.hypot(cx - X, cy - Y) < R &&
            inside(cx / W, cy / H)
          )
            seenCells.add(j * 100 + i)
        }
    }
    last = [x, y]
    if (full()) clear()
  }
  cv.addEventListener('pointerdown', (e) => {
    down = true
    last = null
    cv.setPointerCapture?.(e.pointerId)
    rub(e)
  })
  cv.addEventListener('pointermove', (e) => {
    if (down) rub(e)
  })
  for (const t of ['pointerup', 'pointercancel'])
    cv.addEventListener(t, () => {
      down = false
      last = null
    })
  bt?.addEventListener('click', clear)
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

// ---------------------------------------------------------------- real metal leaf with the first letters in it
const HEART_INSIDE = (x, y) =>
  y < 0.9 && Math.abs(x - 0.5) < (y < 0.32 ? 0.47 : 0.47 * (1 - (y - 0.32) / 0.66))

function heart() {
  const hr = $('.rx-heart', page)
  if (!hr) return
  const gold = new Image()
  let begun = false
  const start = () => {
    if (begun) return
    begun = true
    scratch(hr, {
      paint: (g, W, H) => {
        if (gold.naturalWidth) g.drawImage(gold, 0, 0, W, H)
        const T = NAMES.map(first).join(' & ')
        g.textAlign = 'center'
        g.font = `400 ${W * 0.25}px ${getComputedStyle($('h2', hr.parentNode)).fontFamily}`
        g.fillStyle = 'rgba(255,248,220,.75)'
        g.fillText(T, W / 2, H * 0.47 + 1.5)
        g.fillStyle = 'rgba(96,60,10,.80)'
        g.fillText(T, W / 2, H * 0.47)
      },
      inside: HEART_INSIDE,
    })
  }
  gold.onload = gold.onerror = start
  gold.src = hr.dataset.rxGold ?? ''
}

// ---------------------------------------------------------------- the locket: opens by itself after a moment, and
// with every tap
function locket() {
  const lk = $('.rx-lk', page)
  if (!lk) return
  let used = false
  const set = (v) => {
    lk.classList.toggle('rx-open', v)
    lk.setAttribute('aria-expanded', String(v))
    lk.setAttribute('aria-label', v ? 'Close the locket' : 'Open the locket')
  }
  lk.addEventListener('click', () => {
    used = true
    set(!lk.classList.contains('rx-open'))
  })
  if (RM || typeof IntersectionObserver === 'undefined') return set(true)
  new IntersectionObserver(
    (e, io) => {
      if (!e[0].isIntersecting) return
      io.disconnect()
      setTimeout(() => {
        if (!used) set(true)
      }, 1600)
    },
    { threshold: 0.8 },
  ).observe(lk)
}

// ---------------------------------------------------------------- stems grow from the foot upward, blooms open
// where they lie, the wreath turns into place; then the air moves the stems a little
function stems() {
  if (RM || typeof IntersectionObserver === 'undefined') return
  const io = new IntersectionObserver(
    (es) =>
      es.forEach((e) => {
        if (!e.isIntersecting) return
        io.unobserve(e.target)
        const b = e.target
        const m = $('img', b)
        const n = b.classList.contains('rx-pop')
        const spin = b.classList.contains('rx-spin')
        const grown = spin
          ? m.animate(
              [
                { opacity: 0, transform: 'rotate(-46deg) scale(.86)' },
                { opacity: 1, offset: 0.35 },
                { opacity: 1, transform: 'none' },
              ],
              { duration: 2400, easing: 'cubic-bezier(.2,.75,.2,1)', fill: 'both' },
            )
          : n
            ? m.animate(
                [
                  { transform: 'scale(.05) rotate(-38deg)', opacity: 0 },
                  { transform: 'scale(.6) rotate(-14deg)', opacity: 1, offset: 0.4 },
                  { transform: 'none', opacity: 1 },
                ],
                { duration: 1500, easing: 'cubic-bezier(.2,.8,.25,1)', fill: 'both' },
              )
            : m.animate(
                [
                  { clipPath: 'inset(100% -20% 0 -20%)', transform: 'rotate(-3deg) scale(.96)' },
                  { clipPath: 'inset(-4% -20% 0 -20%)', transform: 'none' },
                ],
                { duration: 2600, easing: 'cubic-bezier(.3,.1,.2,1)', fill: 'both' },
              )
        grown.onfinish = () => {
          m.getAnimations().forEach((a) => a.cancel())
          m.style.opacity = ''
          if (!n && !spin)
            m.animate(
              [
                { transform: 'rotate(0)' },
                { transform: 'rotate(1.3deg)' },
                { transform: 'rotate(0)' },
                { transform: 'rotate(-1.1deg)' },
                { transform: 'rotate(0)' },
              ],
              { duration: 7000 + Math.random() * 2500, iterations: Infinity, easing: 'ease-in-out' },
            )
        }
      }),
    { rootMargin: '0px 0px -22% 0px', threshold: 0.12 },
  )
  for (const c of $$('.rx-cutout', page)) {
    const m = c.firstElementChild
    const hid = m.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: 'both' })
    const ob = new IntersectionObserver(
      (e) => {
        if (!e[0].isIntersecting) return
        hid.cancel()
        ob.disconnect()
      },
      { rootMargin: '0px 0px -22% 0px', threshold: 0.12 },
    )
    io.observe(c)
    ob.observe(c)
  }
}

// ---------------------------------------------------------------- light runs through the stones: a glint on one of
// them with every second, and small ones in between
function glints() {
  const dl = $('.rx-dial canvas', page)
  const sec = $('.rx-count [data-k=sec]', page)
  if (!dl || !sec || RM) return
  const g = dl.getContext('2d')
  if (!g) return
  const G = []
  let was = ''
  let near = 0
  let t0 = 0
  const add = (n, s, l) => {
    const a = (n * Math.PI * 2) / 30
    G.push({ x: 0.5 + Math.sin(a) * 0.436, y: 0.5 - Math.cos(a) * 0.436, s, l, a: 0, r: rnd(-0.3, 0.3) })
  }
  const run = (t) => {
    requestAnimationFrame(run)
    const dt = Math.min(0.05, (t - t0) / 1000 || 0)
    t0 = t
    const q = dl.getBoundingClientRect()
    if (q.bottom < 0 || q.top > innerHeight) return
    const k = Math.min(2, devicePixelRatio || 1)
    const W = dl.clientWidth
    if (dl.width !== Math.round(W * k)) dl.width = dl.height = Math.round(W * k)
    const s = sec.textContent
    if (s !== was) {
      was = s
      add((60 - s) % 30, 0.075, 1)
    }
    if (t > near) {
      near = t + rnd(120, 420)
      add((Math.random() * 30) | 0, rnd(0.018, 0.036), rnd(0.35, 0.7))
    }
    g.setTransform(k, 0, 0, k, 0, 0)
    g.clearRect(0, 0, W, W)
    g.globalCompositeOperation = 'lighter'
    for (let i = G.length; i--;) {
      const p = G[i]
      p.a += dt
      if (p.a > p.l) {
        G.splice(i, 1)
        continue
      }
      const o = Math.sin((p.a / p.l) * Math.PI)
      const R = p.s * W * (0.5 + 0.5 * o)
      g.save()
      g.translate(p.x * W, p.y * W)
      g.rotate(p.r + p.a * 0.5)
      g.globalAlpha = o
      let c = g.createRadialGradient(0, 0, 0, 0, 0, R * 0.55)
      c.addColorStop(0, 'rgba(255,255,255,1)')
      c.addColorStop(0.25, 'rgba(255,248,235,.55)')
      c.addColorStop(1, 'rgba(255,235,215,0)')
      g.fillStyle = c
      g.beginPath()
      g.arc(0, 0, R * 0.55, 0, 7)
      g.fill()
      for (const [h, m] of [
        [R, 0],
        [R * 0.7, Math.PI / 2],
      ]) {
        g.save()
        g.rotate(m)
        c = g.createLinearGradient(-h, 0, h, 0)
        c.addColorStop(0, 'rgba(255,255,255,0)')
        c.addColorStop(0.5, 'rgba(255,255,255,.95)')
        c.addColorStop(1, 'rgba(255,255,255,0)')
        g.fillStyle = c
        g.fillRect(-h, -0.7, h * 2, 1.4)
        g.restore()
      }
      g.restore()
    }
  }
  requestAnimationFrame(run)
}

/** The locket and the garland swing a little. */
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

// ---------------------------------------------------------------- countdown
function countdown() {
  const box = $('.rx-count', page)
  const at = Date.parse(box?.dataset.rxClock ?? '')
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

// ---------------------------------------------------------------- the reply: the card stays where it is, its words
// change, and one quiet sign of thanks appears: the ring itself
function reply() {
  const form = $('form[data-rsvp]', page)
  const L = $('.rx-letter', page)
  const ask = $('.rx-ask', page)
  const thanks = $('.rx-thanks', page)
  if (!form || !L || !ask || !thanks || typeof MutationObserver === 'undefined') return
  const done = $('.rx-done', thanks)
  const put = () => {
    ask.hidden = true
    thanks.hidden = false
    if (!RM)
      $('.rx-thx', thanks).animate(
        [
          {
            opacity: 0,
            transform: 'translateY(18px) scale(.86) rotate(-7deg)',
            filter: 'brightness(1.6)',
          },
          { opacity: 1, transform: 'none', filter: 'none' },
        ],
        { duration: 1500, delay: 500, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'both' },
      )
  }
  const to = () =>
    scrollTo({
      top: L.getBoundingClientRect().top + scrollY - innerHeight * 0.22,
      behavior: RM ? 'instant' : 'smooth',
    })
  const sent = async () => {
    $('.rx-who', thanks).textContent = String(form.elements.name?.value ?? '').trim()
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
  $('.rx-again', thanks).addEventListener('click', () => {
    thanks.hidden = true
    ask.hidden = false
    form.elements.name?.focus()
  })
}

// ---------------------------------------------------------------- words arrive
const WRITE = [
  { opacity: 0, clipPath: 'inset(-30% 100% -30% -14%)' },
  { opacity: 1, offset: 0.2 },
  { opacity: 1, clipPath: 'inset(-30% -14% -30% -14%)' },
]
const play = (el, kf, ms, o = {}) =>
  el.animate(kf, { duration: ms, easing: 'cubic-bezier(.3,.6,.2,1)', fill: 'both', ...o })
let coverWords = []
function arrive() {
  if (RM || typeof IntersectionObserver === 'undefined') return
  coverWords = $$('.rx-w0', page)
  for (const e of coverWords) e.style.opacity = 0
  const late = $$('.rx-w, .rx-write', page)
  for (const e of late) e.style.opacity = 0
  const io = new IntersectionObserver(
    (es) =>
      es.forEach((e) => {
        if (!e.isIntersecting) return
        io.unobserve(e.target)
        const el = e.target
        const s = el.classList.contains('rx-write')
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
/** The cover's words are written, one after another. */
function reveal() {
  root.classList.remove('rx-locked')
  coverWords.forEach((w, i) => {
    const b = w.classList.contains('rx-big')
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

// ---------------------------------------------------------------- the opening: one tap plays the film; at 6.1 s,
// when the film is at rest, the page takes over and the names are written
const HANDOVER = 6.1
function open() {
  if (!opening || RM || scrollY > 200) {
    opening?.remove()
    reveal()
    if (location.hash) goFromLink()
    return
  }
  root.classList.add('rx-locked')
  if (history.scrollRestoration) history.scrollRestoration = 'manual'
  scrollTo(0, 0)
  const v = $('video', opening)
  const tip = $('.rx-tip', opening)
  const button = $('button', opening)
  let started = false
  v.muted = true
  tip.animate([{ transform: 'none' }, { transform: 'translateY(-5px)' }, { transform: 'none' }], {
    duration: 1700,
    iterations: Infinity,
    easing: 'ease-in-out',
  })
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
      attributeFilter: ['data-easy', 'data-rx-fonts'],
    })
  const card = $('.rx-cover .rx-card', page)
  if (card)
    setTimeout(
      () => liquid(card, $('img', card)?.currentSrc || $('img', card)?.src, { area: [0, 0.52] }),
      200,
    )
  heart()
  locket()
  stems()
  glints()
  $$('.rx-pile', page).forEach(deck)
  sway('.rx-lk', [{ transform: 'rotate(-1.2deg)' }, { transform: 'rotate(1.2deg)' }], 3100, '50% -48%')
  sway('.rx-gar0 img', [{ transform: 'rotate(-1deg)' }, { transform: 'rotate(1.2deg)' }], 2600)
  reply()
  arrive()
  countdown()
  addEventListener('hashchange', goFromLink)
  open()
} else {
  opening?.remove()
}
