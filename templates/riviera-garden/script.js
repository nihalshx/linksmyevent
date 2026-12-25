// Riviera Garden: the motion of the owner's kit, with its own numbers: the opening film, the words written into
// the oval over its last picture, loose petals, the painted frames drawn to fit their words, how each painting
// arrives (bloom, grow, hang, arrive, drive, sail, hangkey) and how it lives afterwards (sway, breeze, swing,
// flutter, hover, palm, rock, key, hat, purr), the photographs drifting, the story opening.
// Nothing moves when the guest prefers reduced motion.
import { prefersReducedMotion } from '@linksmyevent/motion'

const reduce = prefersReducedMotion()
const root = document.documentElement
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s))
const EASE = 'cubic-bezier(.2,.7,.2,1)'
const canAnimate = typeof Element !== 'undefined' && 'animate' in Element.prototype
const moving = !reduce && canAnimate && typeof IntersectionObserver !== 'undefined'
const play = (el, kf, ms, o = {}) => el.animate(kf, { duration: ms, easing: EASE, fill: 'both', ...o })
// Scroll this page only. (An anchor jump or scrollIntoView would also scroll the website around the phone in "Try it live".)
const scrollToEl = (el) => el && scrollTo({ top: el.getBoundingClientRect().top + scrollY, behavior: 'auto' })

root.classList.add('rg-on')
if (moving) root.classList.add('rg-js')

// ---------------------------------------------------------------- painted frames, drawn to fit whatever is inside them
const FR = {
  plaque(w, h) {
    const r = 24
    const x = w / 2
    const y = h / 2
    const m = 6
    return `M${r + m} ${m}L${x - 52} ${m}C${x - 26} ${m} ${x - 18} ${m - 1} ${x} ${m - 13}C${x + 18} ${m - 1} ${x + 26} ${m} ${x + 52} ${m}L${w - r - m} ${m}C${w - r - m} ${m + 15} ${w - m - 15} ${m + r} ${w - m} ${m + r}L${w - m} ${y - 40}C${w - m} ${y - 20} ${w - m + 1} ${y - 12} ${w - m + 11} ${y}C${w - m + 1} ${y + 12} ${w - m} ${y + 20} ${w - m} ${y + 40}L${w - m} ${h - m - r}C${w - m - 15} ${h - m - r} ${w - r - m} ${h - m - 15} ${w - r - m} ${h - m}L${x + 52} ${h - m}C${x + 26} ${h - m} ${x + 18} ${h - m + 1} ${x} ${h - m + 13}C${x - 18} ${h - m + 1} ${x - 26} ${h - m} ${x - 52} ${h - m}L${r + m} ${h - m}C${r + m} ${h - m - 15} ${m + 15} ${h - m - r} ${m} ${h - m - r}L${m} ${y + 40}C${m} ${y + 20} ${m - 1} ${y + 12} ${m - 11} ${y}C${m - 1} ${y - 12} ${m} ${y - 20} ${m} ${y - 40}L${m} ${m + r}C${m + 15} ${m + r} ${r + m} ${m + 15} ${r + m} ${m}Z`
  },
  wave(w, h) {
    const r = 26
    const a = 4.5
    const S = [w - 2 * r, (Math.PI * r) / 2, h - 2 * r, (Math.PI * r) / 2]
    const P = 2 * (S[0] + S[1] + S[2] + S[3])
    const n = Math.round(P / 46)
    const pts = []
    const at = (s) => {
      const seg = [
        [r, 0, 0],
        [w, r, 90],
        [w - r, h, 180],
        [0, h - r, 270],
      ]
      const L = [S[0], S[2], S[0], S[2]]
      for (let i = 0; i < 4; i++) {
        const [x, y, d] = seg[i]
        const t = (d * Math.PI) / 180
        if (s <= L[i]) return [x + Math.cos(t) * s, y + Math.sin(t) * s, t]
        s -= L[i]
        if (s <= S[1]) {
          const q = s / r
          const cx = [w - r, w - r, r, r][i]
          const cy = [r, h - r, h - r, r][i]
          return [cx + Math.sin(t + q) * r, cy - Math.cos(t + q) * r, t + q]
        }
        s -= S[1]
      }
      return [r, 0, 0]
    }
    for (let i = 0; i < n * 10; i++) {
      const s = (P * i) / (n * 10)
      const [x, y, t] = at(s)
      const k = a * Math.sin((2 * Math.PI * n * s) / P)
      pts.push(`${(x + Math.sin(t) * k).toFixed(1)} ${(y - Math.cos(t) * k).toFixed(1)}`)
    }
    return 'M' + pts.join('L') + 'Z'
  },
  arch(w, h) {
    const top = 158
    const bot = 70
    const n = 7
    const k = 5
    const x = w / 2
    const p = []
    const pt = (t, ry, cy) => [x - Math.cos(t) * (x - 4), cy - Math.sin(t) * ry]
    for (let i = 0; i <= n; i++) p.push(pt((Math.PI * i) / n, top - 8, top))
    const q = []
    for (let i = 0; i <= k; i++) q.push(pt(-Math.PI * (1 - i / k), bot - 6, h - bot))
    const arcs = (a) =>
      a
        .slice(1)
        .map((b, i) => {
          const c = Math.hypot(b[0] - a[i][0], b[1] - a[i][1])
          return `A${(c * 0.62).toFixed(1)} ${(c * 0.62).toFixed(1)} 0 0 1 ${b[0].toFixed(1)} ${b[1].toFixed(1)}`
        })
        .join('')
    const side = (y0, x1, y1) => {
      const m = Math.max(2, Math.round(Math.abs(y1 - y0) / 74))
      let s = ''
      for (let i = 1; i <= m; i++) {
        const y = y0 + ((y1 - y0) * i) / m
        const l = Math.abs(y1 - y0) / m
        s += `A${(l * 0.9).toFixed(1)} ${(l * 0.9).toFixed(1)} 0 0 1 ${x1} ${y.toFixed(1)}`
      }
      return s
    }
    return `M${p[0][0].toFixed(1)} ${p[0][1]}${arcs(p)}${side(top, w - 4, h - bot)}${arcs(q)}${side(h - bot, 4, top)}Z`
  },
}
const LOOK = {
  plaque: [
    ['#FFFBF4', 'none', 0],
    ['none', '#E3A3B4', 7],
    ['none', '#B66A86', 1.1],
    ['none', '#9DB08C', 2.2, 0.955, 0.93],
  ],
  wave: [['none', '#6E7F62', 1.5]],
  arch: [
    ['#FFFBF4', 'none', 0],
    ['none', '#7C976B', 7],
    ['none', '#FFFBF4', 2, 0.955, 0.985],
    ['none', '#7C976B', 1.3, 0.945, 0.98],
  ],
}
const SVG = 'http://www.w3.org/2000/svg'
for (const el of $$('[data-rg-frame]')) {
  const kind = el.dataset.rgFrame
  if (!FR[kind]) continue
  const svg = document.createElementNS(SVG, 'svg')
  svg.setAttribute('class', 'rg-fr')
  svg.setAttribute('aria-hidden', 'true')
  el.prepend(svg)
  const draw = () => {
    const w = el.clientWidth
    const h = el.clientHeight
    if (!w || !h) return
    const d = FR[kind](w, h)
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`)
    svg.replaceChildren(
      ...LOOK[kind].map(([f, s, sw, kx, ky]) => {
        const path = document.createElementNS(SVG, 'path')
        path.setAttribute('d', d)
        path.setAttribute('fill', f)
        path.setAttribute('stroke', s)
        path.setAttribute('stroke-width', String(sw))
        if (kx)
          path.setAttribute(
            'transform',
            `translate(${(w * (1 - kx)) / 2} ${(h * (1 - ky)) / 2}) scale(${kx} ${ky})`,
          )
        return path
      }),
    )
  }
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(draw).observe(el)
  draw()
}

// ---------------------------------------------------------------- how a painting lives: idle movement, only on screen
const opened = []
let isOpen = false
const whenOpen = (fn) => (isOpen ? fn() : opened.push(fn))
const IDLE = {
  sway: [[{ transform: 'rotate(-1.4deg)' }, { transform: 'rotate(1.6deg)' }], 4200, '50% 100%'],
  breeze: [[{ transform: 'skewX(-.7deg)' }, { transform: 'skewX(.9deg)' }], 5200, '50% 100%'],
  swing: [[{ transform: 'rotate(-.55deg)' }, { transform: 'rotate(.55deg)' }], 4600, '50% 0'],
  palm: [[{ transform: 'skewX(-1.1deg)' }, { transform: 'skewX(1.5deg)' }], 4400, '50% 100%'],
  rock: [
    [{ transform: 'rotate(-3deg) translateY(1px)' }, { transform: 'rotate(2.5deg) translateY(-2px)' }],
    2700,
    '50% 92%',
  ],
  key: [[{ transform: 'rotate(-5deg)' }, { transform: 'rotate(5deg)' }], 2300, '10% 5%'],
  hat: [[{ transform: 'rotate(-2deg)' }, { transform: 'rotate(3deg) translateY(-3px)' }], 3100, '50% 60%'],
  purr: [[{ transform: 'translateY(0)' }, { transform: 'translateY(-1.2px)' }], 260, '50% 100%'],
  hover: [
    [
      { transform: 'translate(0,0) rotate(0)' },
      { transform: 'translate(3px,-7px) rotate(-3deg)', offset: 0.3 },
      { transform: 'translate(-3px,-3px) rotate(1deg)', offset: 0.6 },
      { transform: 'translate(2px,4px) rotate(2deg)' },
    ],
    2100,
    '50% 50%',
  ],
}
if (moving) {
  const idles = new WeakMap()
  const seen = new IntersectionObserver(
    (es) =>
      es.forEach((e) =>
        (idles.get(e.target) ?? []).forEach((a) => (e.isIntersecting ? a.play() : a.pause())),
      ),
    { rootMargin: '60px' },
  )
  for (const el of $$('[data-idle]')) {
    const kind = el.dataset.idle
    // On the cover: starts from the film's last picture.
    const c = el.classList.contains('rg-c')
    const list = []
    idles.set(el, list)
    const add = (n, kf, o) => {
      const a = n.animate(kf, { iterations: Infinity, direction: 'alternate', easing: 'ease-in-out', ...o })
      a.currentTime = c ? (kind === 'sway' ? o.duration * 0.47 : 0) : Math.random() * 4000
      a.pause()
      list.push(a)
    }
    if (kind === 'flutter') {
      const [l, r] = el.children
      const o = { duration: 300 + Math.random() * 130 }
      const f = (d) => [{ transform: 'rotateY(0)' }, { transform: `rotateY(${d}deg)` }]
      add(l, f(62), o)
      add(r, f(-62), o)
      list[1].currentTime = list[0].currentTime
      add(
        el,
        [
          { transform: 'translate(0,0)' },
          { transform: 'translate(10px,-12px) rotate(9deg)' },
          { transform: 'translate(-8px,-20px) rotate(-7deg)' },
          { transform: 'translate(4px,5px) rotate(3deg)' },
        ],
        { duration: 6400 },
      )
    } else if (IDLE[kind]) {
      const [kf, ms, org] = IDLE[kind]
      el.style.transformOrigin = org
      add(el, kf, { duration: ms * (0.9 + Math.random() * 0.2), composite: 'add' })
    }
    if (c) whenOpen(() => seen.observe(el))
    else seen.observe(el)
  }
}

// ---------------------------------------------------------------- how a painting arrives; `bloom` grows like wet paint spreading
const ARRIVE = {
  bloom: [
    [
      { opacity: 0, clipPath: 'circle(0% at 50% 60%)', transform: 'scale(.86)' },
      { opacity: 1, offset: 0.3 },
      { opacity: 1, clipPath: 'circle(76% at 50% 50%)', transform: 'none' },
    ],
    1500,
  ],
  grow: [
    [
      { opacity: 0, clipPath: 'inset(100% 0 0 0)', transform: 'translateY(16%)' },
      { opacity: 1, offset: 0.25 },
      { opacity: 1, clipPath: 'inset(-5% 0 0 0)', transform: 'none' },
    ],
    1800,
  ],
  hang: [
    [
      { opacity: 0, clipPath: 'inset(0 0 100% 0)', transform: 'translateY(-14%)' },
      { opacity: 1, offset: 0.25 },
      { opacity: 1, clipPath: 'inset(0 0 -5% 0)', transform: 'none' },
    ],
    1700,
  ],
  hangkey: [
    [
      { opacity: 0, transform: 'translateY(-30px) rotate(-26deg)' },
      { opacity: 1, transform: 'translateY(0) rotate(14deg)', offset: 0.45 },
      { opacity: 1, transform: 'rotate(-7deg)', offset: 0.72 },
      { opacity: 1, transform: 'none' },
    ],
    1700,
  ],
  arrive: [
    [
      { opacity: 0, clipPath: 'inset(0 100% 0 0)', transform: 'translateY(18px)' },
      { opacity: 1, offset: 0.15 },
      { opacity: 1, clipPath: 'inset(0 0% 0 0)', transform: 'none' },
    ],
    2200,
  ],
  drive: [
    [
      { opacity: 0, transform: 'translateX(120%)' },
      { opacity: 1, offset: 0.15 },
      { opacity: 1, transform: 'translateX(-3%)', offset: 0.86 },
      { opacity: 1, transform: 'none' },
    ],
    1900,
  ],
  sail: [
    [
      { opacity: 0, transform: 'translateX(70%) rotate(5deg)' },
      { opacity: 1, offset: 0.3 },
      { opacity: 1, transform: 'none' },
    ],
    2200,
  ],
}
if (moving) {
  let batch = 0
  let reset
  const settle = (el) => (a) => {
    el.style.opacity = '1'
    a.target.cancel()
  }
  const enter = new IntersectionObserver(
    (es) =>
      es.forEach((e) => {
        if (!e.isIntersecting) return
        enter.unobserve(e.target)
        const el = e.target
        const go = () => {
          const kind = ARRIVE[el.dataset.in]
          if (kind) play(el, kind[0], kind[1]).onfinish = settle(el)
          else
            play(
              el,
              [
                { opacity: 0, transform: 'translateY(18px)' },
                { opacity: 1, transform: 'none' },
              ],
              950,
              { delay: Math.min(batch++, 6) * 90 },
            ).onfinish = settle(el)
        }
        clearTimeout(reset)
        reset = setTimeout(() => (batch = 0), 120)
        if (el.tagName === 'IMG' && !el.complete) el.decode().then(go, go)
        else go()
      }),
    { rootMargin: '0px 0px -9% 0px', threshold: 0.01 },
  )
  whenOpen(() => $$('.rg-r,.rg-paint').forEach((el) => enter.observe(el)))
}

// ---------------------------------------------------------------- the cover: the film ends on this picture, then the words are written into the oval
const cover = $('#cover')
const words = $$('#cover .rg-t')
if (moving) for (const w of words) w.style.opacity = '0'
function petals() {
  // A few loose petals cross the cover, then stop.
  const src = cover?.dataset.petal
  if (!cover || !src) return
  for (let i = 0; i < 7; i++) {
    const p = new Image()
    p.src = src
    p.alt = ''
    p.className = 'rg-s'
    const s = 12 + Math.random() * 14
    p.style.cssText = `left:${Math.random() * 92}%;top:-6%;width:${s}px;z-index:4`
    cover.append(p)
    const x = (Math.random() - 0.3) * 130
    const h = cover.clientHeight * 1.12
    const t = Math.random() * 360
    p.animate(
      [
        { transform: `translate(0,0) rotate(${t}deg) rotateX(0)` },
        { transform: `translate(${x * 0.9}px,${h * 0.35}px) rotate(${t + 130}deg) rotateX(160deg)` },
        { transform: `translate(${x * 0.2}px,${h * 0.7}px) rotate(${t + 210}deg) rotateX(40deg)` },
        { transform: `translate(${x}px,${h}px) rotate(${t + 380}deg) rotateX(200deg)` },
      ],
      { duration: 7500 + Math.random() * 5000, delay: i * 900, iterations: 2, fill: 'both' },
    ).onfinish = () => p.remove()
  }
}
let revealed = false
function reveal() {
  if (revealed) return
  revealed = true
  root.classList.remove('rg-locked')
  isOpen = true
  for (const fn of opened.splice(0)) fn()
  if (!moving) return
  words.forEach((w, i) => {
    const name = w.classList.contains('rg-n')
    play(
      w,
      name
        ? [
            { opacity: 0, clipPath: 'inset(-20% 100% -30% -5%)' },
            { opacity: 1, offset: 0.2 },
            { opacity: 1, clipPath: 'inset(-20% -10% -30% -5%)' },
          ]
        : [{ opacity: 0 }, { opacity: 1 }],
      name ? 1300 : 900,
      { delay: 200 + i * 300 },
    )
  })
  petals()
}

// ---------------------------------------------------------------- the countdown: a number that changes fades up
for (const el of $$('[data-countdown-clock] [data-unit]')) {
  let shown = null
  const changed = () => {
    let t = el.textContent ?? ''
    if (t.length === 1) {
      t = '0' + t
      el.textContent = t
    }
    if (t === shown) return
    const first = shown === null
    shown = t
    if (moving && !first)
      play(
        el,
        [
          { opacity: 0, transform: 'translateY(6px)' },
          { opacity: 1, transform: 'none' },
        ],
        600,
      )
  }
  changed()
  if (typeof MutationObserver !== 'undefined')
    new MutationObserver(changed).observe(el, { childList: true, characterData: true, subtree: true })
}

// ---------------------------------------------------------------- photographs drift by themselves until someone touches them
const strip = $('[data-rg="strip"]')
if (strip && typeof IntersectionObserver !== 'undefined') {
  let on = false
  let x = 0
  let dir = 1
  let held = reduce
  let last = 0
  const step = (t) => {
    if (!on || held) return
    const dt = Math.min(50, t - last || 16)
    last = t
    x += dir * dt * 0.02
    const m = strip.scrollWidth - strip.clientWidth
    if (x > m) {
      x = m
      dir = -1
    }
    if (x < 0) {
      x = 0
      dir = 1
    }
    strip.scrollLeft = x
    requestAnimationFrame(step)
  }
  new IntersectionObserver((e) => {
    on = e[0].isIntersecting
    last = 0
    if (on) requestAnimationFrame(step)
  }).observe(strip)
  for (const n of ['pointerdown', 'wheel', 'keydown', 'touchstart'])
    strip.addEventListener(n, () => (held = true), { passive: true })
}

// ---------------------------------------------------------------- the story opens under its button
const storyBtn = $('[data-rg="story-btn"]')
storyBtn?.addEventListener('click', () => {
  const open = $('#rg-more')?.classList.toggle('is-open')
  storyBtn.setAttribute('aria-expanded', String(Boolean(open)))
})

// ---------------------------------------------------------------- the guests stepper: − and + stop at the ends, as in the kit
for (const box of $$('[data-stepper]')) {
  const input = $('input', box)
  if (!input) continue
  const sync = () => {
    const n = Number(input.value || input.min || 1)
    const less = $('[data-step="-1"]', box)
    const more = $('[data-step="1"]', box)
    if (less) less.disabled = n <= Number(input.min || 1)
    if (more) more.disabled = n >= Number(input.max || 20)
  }
  input.addEventListener('change', sync)
  input.addEventListener('input', sync)
  sync()
}

// ---------------------------------------------------------------- reply saved: the thank-you takes the form's place, as in the kit
const form = $('form[data-rsvp]')
const done = $('[data-rg="done"]')
if (form && done && typeof MutationObserver !== 'undefined')
  new MutationObserver(() => {
    if (form.dataset.sent !== 'true') return
    const said = form.dataset.coming === 'no' ? 'no' : 'yes'
    for (const line of $$('[data-when]', done)) line.hidden = line.dataset.when !== said
    const fields = $('.rg-fields', form)
    if (fields) fields.hidden = true
    done.hidden = false
    done.focus({ preventScroll: true })
    const box = done.getBoundingClientRect()
    scrollTo({
      top: box.top + scrollY - (innerHeight - box.height) / 2,
      behavior: reduce ? 'auto' : 'smooth',
    })
    if (moving) play(done, [{ opacity: 0 }, { opacity: 1 }], 800)
  }).observe(form, { attributes: true, attributeFilter: ['data-sent'] })

// ---------------------------------------------------------------- links inside the page move this page only
const jump = () => {
  const id = location.hash.slice(1)
  const target = id ? document.getElementById(id) : null
  if (target) scrollToEl(target)
}
$('.rg-discover')?.addEventListener('click', (e) => {
  const id = e.currentTarget.getAttribute('href')?.slice(1)
  const target = id ? document.getElementById(id) : null
  if (!target) return
  e.preventDefault()
  scrollTo({ top: target.getBoundingClientRect().top + scrollY, behavior: reduce ? 'auto' : 'smooth' })
})

// The couple's song starts on the tap that opens the envelope.
const startSong = () => {
  const button = $('[data-lme-song]')
  const audio = $('[data-lme-song-audio]')
  if (button && audio && audio.paused) button.click()
}

// ---------------------------------------------------------------- the opening
// One tap plays the film; reveal() then brings in the live names over its last picture. No film, or a stalled
// one: the envelope fades straight to the page. Reduced motion: no opening at all. Timings are the kit's.
const opening = $('#rg-opening')
if (opening && moving) {
  root.classList.add('rg-locked')
  const film = $('video', opening)
  const still = $('.rg-still', opening)
  const mono = $('.rg-mono', opening)
  const tip = $('.rg-tip', opening)
  // The seconds of the film to play; the file itself is untouched.
  const [IN, OUT] = (film?.dataset.cut ?? '0 0').split(' ').map(Number)
  let started = false
  if (film && IN) {
    if (film.readyState) film.currentTime = IN
    else film.addEventListener('loadedmetadata', () => (film.currentTime = IN), { once: true })
  }
  // Keeps the initials on the wax, whatever the screen's shape (the film is 9:16 and covers the screen).
  const placeMono = () => {
    if (!mono) return
    const W = opening.clientWidth
    const H = opening.clientHeight
    const k = Math.max(W / 9, H / 16)
    const [x, y, size] = mono.dataset.at.split(' ').map(Number)
    mono.style.left = W / 2 + (x - 0.5) * 9 * k + 'px'
    mono.style.top = H / 2 + (y - 0.5) * 16 * k + 'px'
    mono.style.fontSize = size * 16 * k + 'px'
  }
  const endOpening = (ms) => {
    opening.style.pointerEvents = 'none'
    opening.classList.add('is-opening')
    scrollTo(0, 0)
    reveal()
    opening.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: ms,
      easing: 'ease-in-out',
      fill: 'forwards',
    }).onfinish = () => {
      removeEventListener('resize', placeMono)
      if (film) {
        film.removeAttribute('src')
        film.load()
      }
      opening.classList.add('is-gone')
      jump()
    }
  }
  const startOpening = () => {
    if (started) return
    started = true
    startSong()
    if (tip) {
      tip.getAnimations?.().forEach((a) => a.cancel())
      tip.style.opacity = '0'
    }
    if (mono) mono.style.opacity = '0'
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
      // Draw the page behind the running film, so the hand-over starts on time with everything ready (the kit's
      // page is there from the start). Drawn only at the end, the first picture of the page held the fade up.
      if (t > IN + 1) opening.classList.add('is-opening')
      if (film.ended || t >= OUT - 0.35) return end(900)
      // The network stalled: don't keep the guest waiting.
      if (now - moved > 4000) return end(700)
      requestAnimationFrame(watch)
    }
    requestAnimationFrame(watch)
  }
  placeMono()
  addEventListener('resize', placeMono)
  $('button', opening)?.addEventListener('click', startOpening)
  tip?.animate([{ opacity: 1 }, { opacity: 0.5 }, { opacity: 1 }], {
    duration: 2600,
    iterations: Infinity,
    easing: 'ease-in-out',
  })
} else {
  opening?.classList.add('is-gone')
  reveal()
}
addEventListener('hashchange', jump)
