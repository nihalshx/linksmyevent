// Raj Bagh: the walk through the palace, taken from the owner's kit with its own numbers. The page arrives as
// halls drawn by the server; this script stands them side by side and lets the scroll move the camera through
// them. It also runs the opening film, the doves, the filmed elephant and horse, the petals and the small loops.
// With reduced motion there is no opening and nothing moves by itself; only the countdown's numbers change.
import { prefersReducedMotion } from '@linksmyevent/motion'

const RM = prefersReducedMotion()
const GAP = 0.32
const root = document.documentElement
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s))
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const canAnimate = typeof Element !== 'undefined' && 'animate' in Element.prototype
const motion = (el, frames, options) => (el && canAnimate ? el.animate(frames, options) : null)
const play = (el, frames, ms, o = {}) =>
  motion(el, frames, { duration: ms, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'both', ...o })

const view = $('#rj-view')
const track = $('#rj-track')
const opening = $('#rj-opening')

// The couple's song starts on the tap that opens the doors.
const startSong = () => {
  const button = $('[data-lme-song]')
  const audio = $('[data-lme-song-audio]')
  if (button && audio && audio.paused) button.click()
}

function walk() {
  const ASSETS = view.dataset.rjAssets || ''
  const PREVIEW = root.dataset.preview === 'true'

  // The kit's "easy for elders" font is 12.5% larger: the couple's font choice says which one is on.
  const body = getComputedStyle(root).getPropertyValue('--font-body')
  if (/Mukta/.test(body) && !/Jost/.test(body)) root.dataset.rjFonts = 'elders'
  // Hindi and Malayalam letters need more room than the display font's.
  for (const el of $$('.rj-n', track))
    if (/[\u0900-\u0DFF]/.test(el.textContent || '')) el.classList.add('rj-indic')

  // Linksmyevent's own pieces: the song button stays on the screen, "Leave a wish" goes into Good to know
  // (or under the reply when that hall is not there), as the kit's notes ask.
  for (const el of $$('.lme-song, [data-lme-song-audio]', track)) document.body.append(el)
  const wishes = $('#lme-wishes', track)
  if (wishes) {
    let slot = $('#know .rj-txt', track) || $('#reply .rj-txt', track)
    if (!slot) {
      const src = (name) => `${ASSETS}${name}.webp`
      wishes.insertAdjacentHTML(
        'beforebegin',
        `<section class="rj-hall" id="know" aria-label="Good to know" data-rj-label="Good to know" style="--c:#1B2360;--lit:rgba(96,110,220,.5)"><img class="rj-l rj-rail" src="${src('rail')}" alt=""><div class="rj-l" data-d="0.05" style="right:10%;top:8%;width:calc(76*var(--u));z-index:5"><img class="rj-sw" data-i="hang" src="${src('wisteria')}" alt=""></div><div class="rj-l" data-d="0.22" style="right:15%;bottom:calc(56*var(--u));width:calc(56*var(--u));z-index:6"><img src="${src('diya')}" alt="" style="scale:-1 1"></div><div class="rj-arch"></div><div class="rj-pane" style="--top:max(16%,27cqw);--low:24%"><div class="rj-txt"></div></div><svg class="rj-cue" style="--low:24%" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg></section>`,
      )
      slot = $('#know .rj-txt', track)
    }
    slot.append(wishes)
  }

  // ---------------------------------------------------------------- the halls, side by side
  const H = Array.from(track.children).filter((el) => el.classList.contains('rj-hall'))
  const N = H.length
  if (!N) return null
  H.forEach((h, i) => {
    h.style.left = `${i * (1 + GAP) * 100}%`
    if (i === N - 1) return
    const wall = document.createElement('div')
    wall.className = 'rj-wall'
    wall.setAttribute('aria-hidden', 'true')
    wall.style.left = `calc(${(i * (1 + GAP) + 1) * 100}% - 1px)`
    wall.innerHTML =
      (i % 2
        ? `<img src="${ASSETS}toran.webp" alt="" style="left:-6%;top:-2%;width:112%">`
        : `<img src="${ASSETS}lanterns.webp" alt="" style="left:4%;top:-3%;width:92%">`) +
      `<img src="${ASSETS}cypress.webp" alt="" style="left:-14%;bottom:-2%;width:128%">`
    h.after(wall)
  })
  const fore = document.createElement('div')
  fore.className = 'rj-fore'
  track.append(fore)
  const stopsBox = document.createElement('div')
  stopsBox.setAttribute('aria-hidden', 'true')
  for (let i = 0; i < N; i++) {
    const s = document.createElement('div')
    s.className = 'rj-stop'
    stopsBox.append(s)
  }
  document.body.append(stopsBox)
  const dotsBox = $('#rj-dots')
  const tools = $('#rj-tools')
  const autoBtn = $('#rj-auto')
  dotsBox.style.setProperty('--n', N)
  H.forEach((h, i) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.setAttribute('aria-label', h.dataset.rjLabel || h.getAttribute('aria-label') || `Part ${i + 1}`)
    b.dataset.go = i
    dotsBox.append(b)
  })
  dotsBox.hidden = false
  tools.hidden = false

  // ============================================================
  // THE WALK: scrolling down moves the camera sideways through the palace
  // ============================================================
  const deep = H.map((h) => $$('.rj-l[data-d]', h).map((el) => [el, RM ? 0 : +el.dataset.d * 1.7]))
  const dots = $$('button', dotsBox)
  let cur = -1
  let tween = 0
  let cam = -1
  const FORE = 1.28
  const stops = $$('.rj-stop', stopsBox)
  const panes = H.map((h) => $('.rj-pane', h))
  const texts = panes.map((p) => p && $('.rj-txt', p))
  const cues = H.map((h) => $('.rj-cue', h))
  let VH = 1
  const more = H.map(() => 0)
  const at = H.map(() => 0)
  const inner = H.map(() => -1)
  let live = false
  let sky = null
  // how much longer than its pane each hall's text is; the page grows by exactly that
  function lay() {
    VH = view.clientHeight
    let y = 0
    const mark = cur >= 0 ? clamp(scrollY - at[cur], 0, more[cur]) : 0
    panes.forEach((p, i) => {
      const e = p ? Math.max(0, texts[i].offsetHeight - p.clientHeight) : 0
      more[i] = e < 12 ? 0 : Math.ceil(e) + 40 + (p && $('form', p) ? VH * 0.2 : 0)
      p?.classList.toggle('rj-more', more[i] > 0)
      at[i] = y
      const h = VH + more[i] + 'px'
      if (stops[i].style.height !== h) stops[i].style.height = h
      y += VH + more[i]
    })
    inner.fill(-1)
    return mark
  }
  // where in the walk a scroll position is: hall number with a fraction, and how far its text is read
  function spot(y) {
    let i = N - 1
    while (i && y < at[i] - 0.5) i--
    const d = y - at[i]
    const e = more[i]
    return d <= e ? [i, 0, Math.max(0, d)] : [Math.min(i, N - 1), Math.min(1, (d - e) / VH), e]
  }
  // The hanging flowers of the lake halls sit just above the screen, where a browser never fetches a lazy picture:
  // on the kit's page they come only once another hall has shown the same painting. So the cover opens without
  // them, as in the kit, and the closing hall (which has them on the kit's page) asks for its own on the way in.
  const wakeEnd = () => {
    for (const img of $$('img[loading="lazy"]', H[N - 1])) img.loading = 'eager'
  }
  let dx = 0 // the hand-held drift, in pixels at depth 1
  let dy = 0
  function draw(force) {
    const [i, f, read] = spot(Math.max(0, scrollY))
    const s = Math.min(N - 1, i + f)
    const c = Math.min(N - 1, i + f * f * (3 - 2 * f)) * (1 + GAP)
    for (let k = 0; k < N; k++) {
      const v = k < i ? more[k] : k > i ? 0 : read
      if (texts[k] && inner[k] !== v) {
        inner[k] = v
        texts[k].style.transform = `translate3d(0,${-Math.min(v, Math.max(0, more[k]))}px,0)`
        panes[k].style.setProperty('--cut', Math.min(v, 62) + 'px')
        if (cues[k]) cues[k].style.opacity = more[k] - v > 30 ? 0.95 : 0
      }
    }
    if (Math.abs(c - cam) < 1e-5 && force !== 1) return
    const moved = c !== cam
    cam = c
    const W = view.clientWidth
    if (moved) {
      track.style.transform = `translate3d(${-c * W}px,0,0)`
      if (sky) sky.style.transform = `translate3d(${c * W}px,0,0)`
    }
    H.forEach((h, k) => {
      const x = k * (1 + GAP) - c
      const on = Math.abs(x) < 1.5
      if (moved) h.classList.toggle('rj-off', !on)
      if (on && k && k === N - 1) wakeEnd()
      if (on)
        deep[k].forEach(
          ([el, d]) => (el.style.transform = `translate3d(${(x * W + dx) * d}px,${dy * d}px,0)`),
        )
    })
    fore.style.transform = `translate3d(${-(FORE - 1) * (c - (1 + GAP)) * W + dx * 0.55}px,${Math.max(0, dy * 0.3)}px,0)`
    const n = Math.round(s)
    if (n !== cur) {
      cur = n
      dots.forEach((d, k) => d.setAttribute('aria-current', k === n))
      if (live) arrive(n)
    }
  }
  // the foreground garden begins at the second hall and ends before the farewell
  const layFore = () => {
    fore.hidden = N < 3
    fore.style.left = (1 + GAP) * 100 * 0.86 + '%'
    fore.style.width = ((N - 3) * (1 + GAP) * FORE + 1.62) * 100 + '%'
  }
  // the border is one painting laid again and again, every second piece mirrored so the flowers run on without a cut
  const plant = () => {
    if (fore.hidden) return
    const im = new Image()
    im.onload = () => {
      // the shape of the kit's own painting (3136 x 1185): the lighter copy is a hair narrower, and the
      // difference would add up along the walk
      const w = (fore.clientHeight * 3136) / 1185
      const n = Math.ceil(fore.clientWidth / w) + 1
      if (+fore.dataset.n === n && Math.abs(+fore.dataset.w - w) < 1) return
      fore.dataset.n = n
      fore.dataset.w = w
      fore.innerHTML = Array.from(
        { length: n },
        (_, i) =>
          `<img src="${ASSETS}garden.webp" alt="" style="position:absolute;max-width:none;height:100%;width:${w + 1}px;left:${i * w}px;top:0;${i % 2 ? 'scale:-1 1' : ''}">`,
      ).join('')
    }
    im.src = `${ASSETS}garden.webp`
  }
  layFore()
  plant()
  const ease = (t) => (t < 0.5 ? 16 * t ** 5 : 1 - (-2 * t + 2) ** 5 / 2)
  // read the rest of a long hall, slowly
  function read() {
    const n = cur
    const a = scrollY
    const b = at[n] + more[n]
    const ms = Math.max(900, ((b - a) / 62) * 1000)
    const id = ++tween
    const t0 = performance.now()
    root.classList.add('rj-free')
    const step = (t) => {
      if (id !== tween) return
      const k = Math.min(1, (t - t0) / ms)
      scrollTo(0, a + (b - a) * k * k * (3 - 2 * k))
      if (k < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
    return ms
  }
  function go(n, ms = 1900) {
    n = Math.max(0, Math.min(N - 1, n))
    const a = scrollY
    const b = at[n]
    const id = ++tween
    const t0 = performance.now()
    if (RM) return scrollTo(0, b)
    root.classList.add('rj-free')
    const step = (t) => {
      if (id !== tween) return
      const k = Math.min(1, (t - t0) / ms)
      scrollTo(0, a + (b - a) * (k < 1 ? 0.5 * k + 0.5 * ease(k) : 1))
      if (k < 1) requestAnimationFrame(step)
      else root.classList.remove('rj-free')
    }
    requestAnimationFrame(step)
  }
  const stopTween = () => {
    tween++
    root.classList.remove('rj-free')
  }
  addEventListener('scroll', () => draw(), { passive: true })
  // very long names, one name or three: the letters shrink until the cover holds them
  function fit() {
    $$('.rj-txt h2,.rj-tagline', track).forEach((e) => {
      e.style.fontSize = ''
      e.style.overflowWrap = 'normal'
      const r = e.scrollWidth / e.clientWidth
      if (r > 1.005)
        e.style.fontSize = Math.floor((parseFloat(getComputedStyle(e).fontSize) / r) * 9.8) / 10 + 'px'
      e.style.overflowWrap = ''
    })
    $$('.rj-names', track).forEach((n) => {
      const g = n.closest('.rj-stage')
      const h = $('h1,.rj-h1', n)
      if (!g || !h) return
      n.style.setProperty('--half', Math.min(g.clientWidth * 0.44, view.clientWidth * 0.46) + 'px')
      const room = g.clientHeight * 0.515
      const tall = () => n.offsetTop + n.offsetHeight > room
      const wide = () => {
        h.style.overflowWrap = 'normal'
        const w = h.scrollWidth > h.clientWidth + 1
        h.style.overflowWrap = ''
        return w
      }
      let f = 12.4
      let z = 1
      const set = () => {
        h.style.fontSize = f + 'cqw'
        n.style.setProperty('--z', z)
      }
      set()
      while (f > 4 && wide()) {
        f -= 0.4
        set()
      }
      const wish = Math.min(f, 11)
      while (f > wish && tall()) {
        f -= 0.4
        set()
      }
      while (z > 0.8 && tall()) {
        z -= 0.04
        set()
      }
      while (f > 4 && tall()) {
        f -= 0.4
        set()
      }
      // With larger letters chosen, long lines may still reach the palace: let them go down to the size the
      // kit stops at with its usual letters.
      const least = 12.8 / parseFloat(getComputedStyle(root).fontSize)
      while (z > least + 0.001 && tall()) {
        z = Math.max(least, z - 0.04)
        set()
      }
    })
  }
  const relay = () => {
    const was = cur
    const m = lay()
    fit()
    plant()
    cam = -1
    if (was > 0) scrollTo(0, at[was] + Math.min(m, more[was]))
    draw()
  }
  let rl
  const relaySoon = () => {
    clearTimeout(rl)
    rl = setTimeout(relay, 60)
  }
  addEventListener('resize', relaySoon)
  if (typeof ResizeObserver !== 'undefined') {
    const grown = new ResizeObserver(relaySoon)
    texts.forEach((t) => t && grown.observe(t))
  }
  new MutationObserver(relay).observe(root, {
    attributes: true,
    attributeFilter: ['data-easy', 'data-rj-fonts'],
  })
  document.fonts?.ready.then(relay)

  // ---------------------------------------------------------------- play by itself
  let auto = false
  let timer
  const DWELL = 5200
  function pause() {
    auto = false
    clearTimeout(timer)
    autoBtn.setAttribute('aria-pressed', 'false')
  }
  const next = () => {
    clearTimeout(timer)
    if (!auto) return
    if (cur >= N - 1) return pause()
    if (H[cur].id === 'reply') return pause() // the form is the guest's to fill in
    const left = at[cur] + more[cur] - scrollY
    timer = setTimeout(
      () => {
        if (left > 20) {
          timer = setTimeout(next, read() + 300)
          return
        }
        go(cur + 1, 2600)
        timer = setTimeout(next, 2700)
      },
      left > 20 ? 3000 : more[cur] ? 1800 : DWELL,
    )
  }
  autoBtn.addEventListener('click', () => {
    if (auto) return pause()
    auto = true
    autoBtn.setAttribute('aria-pressed', 'true')
    clearTimeout(timer)
    go(cur >= N - 1 ? 0 : cur + 1, 2600)
    timer = setTimeout(next, 2700)
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearTimeout(timer)
    else if (auto) next()
  })

  // a field that is tapped comes to the middle of its pane, clear of the keyboard
  addEventListener('focusin', (e) => {
    const i = panes.findIndex((p) => p?.contains(e.target))
    if (i < 0 || !live) return
    pause()
    stopTween()
    const p = panes[i].getBoundingClientRect()
    const t = texts[i].getBoundingClientRect()
    const f = e.target.getBoundingClientRect()
    const y = f.top - t.top
    if (cur !== i || f.top < p.top + 20 || f.bottom > p.bottom - 40)
      scrollTo(0, at[i] + clamp(y - p.height * 0.3, 0, more[i]))
  })
  dots.forEach((d) =>
    d.addEventListener('click', () => {
      pause()
      go(+d.dataset.go)
    }),
  )
  const locked = () => root.classList.contains('rj-locked')
  addEventListener('keydown', (e) => {
    const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!k || locked() || $('dialog[open]')) return
    if (e.target instanceof Element && e.target.closest('input,textarea,.rj-album')) return
    e.preventDefault()
    pause()
    go(cur + k)
  })
  // sideways swipes walk too
  {
    let x0 = null
    let y0 = 0
    addEventListener(
      'touchstart',
      (e) => {
        if (!(e.target instanceof Element) || e.target.closest('.rj-ui,.lme-song,.lme-easy,dialog')) return
        pause()
        stopTween()
        if (e.target.closest('.rj-album,input,textarea')) {
          x0 = null
          return
        }
        x0 = e.touches[0].clientX
        y0 = e.touches[0].clientY
      },
      { passive: true },
    )
    addEventListener(
      'touchend',
      (e) => {
        if (x0 == null) return
        const mx = e.changedTouches[0].clientX - x0
        const my = e.changedTouches[0].clientY - y0
        x0 = null
        if (Math.abs(mx) > 44 && Math.abs(mx) > Math.abs(my) * 1.4 && !locked())
          go(cur + (mx < 0 ? 1 : -1), 1300)
      },
      { passive: true },
    )
  }
  addEventListener(
    'wheel',
    () => {
      if (auto) pause()
      stopTween()
    },
    { passive: true },
  )

  // ---------------------------------------------------------------- each hall wakes up the first time it is reached
  const met = new Set()
  const words = $$('.rj-w', track)
  if (!RM && canAnimate) for (const w of words) w.style.opacity = '0'
  function arrive(n) {
    if (RM || !canAnimate || met.has(n)) return
    met.add(n)
    $$('.rj-w', H[n]).forEach((w, i) => {
      const big = w.classList.contains('rj-n')
      const frames = big
        ? [
            { opacity: 0, transform: 'translateY(26px) scale(.96)', filter: 'blur(7px)' },
            { opacity: 1, transform: 'none', filter: 'blur(0)' },
          ]
        : [
            { opacity: 0, transform: 'translateY(16px)' },
            { opacity: 1, transform: 'none' },
          ]
      play(w, frames, big ? 1500 : 1100, { delay: (n ? 120 : 250) + i * 190 }).onfinish = (a) => {
        w.style.opacity = ''
        a.target.cancel()
      }
    })
    if (n) flock.send(n % 2, 3 + (n % 2))
  }

  // ---------------------------------------------------------------- small life
  const IDLE = {
    hang: [[{ transform: 'rotate(-1.3deg)' }, { transform: 'rotate(1.3deg)' }], 3800, '50% 0'],
    sway: [[{ transform: 'rotate(-.9deg)' }, { transform: 'rotate(1deg)' }], 4300, '50% 100%'],
    bob: [
      [{ transform: 'translateY(-2px) rotate(-1deg)' }, { transform: 'translateY(3px) rotate(1deg)' }],
      3200,
      '50% 80%',
    ],
  }
  const swaying = []
  if (!RM && canAnimate) {
    $$('.rj-sw', track).forEach((el) => {
      const [frames, ms, origin] = IDLE[el.dataset.i] || IDLE.hang
      el.style.transformOrigin = origin
      const a = motion(el, frames, {
        duration: ms,
        iterations: Infinity,
        direction: 'alternate',
        easing: 'ease-in-out',
      })
      a.currentTime = ms / 2
      a.pause()
      el._rj = a
      swaying.push(el)
    })
    // The lamps of the music hall glow. (The kit also means a flame for the mandap, but its script never
    // finds the mandap's layer, so the kit's page shows none; neither does this one.)
    H.forEach((h) => {
      if (h.dataset.rjFlick !== 'glow') return
      const host = $$('.rj-l', h).find((l) => $('img', l)?.src.includes('music'))
      if (!host) return
      const lights = [
        [24.5, 80, 20],
        [62.5, 63.5, 20],
        [77, 86, 18],
      ]
      lights.forEach(([x, y, s], i) => {
        const g = document.createElement('span')
        g.className = 'rj-flick'
        g.style.cssText = `left:${x}%;top:${y}%;width:${s}%;aspect-ratio:1;translate:-50% -50%`
        host.append(g)
        const frames = [
          { opacity: 0.55, scale: 0.92 },
          { opacity: 0.95, scale: 1.08 },
          { opacity: 0.65, scale: 0.98 },
          { opacity: 1, scale: 1.04 },
        ]
        motion(g, frames, {
          duration: 900 + i * 260,
          iterations: Infinity,
          direction: 'alternate',
          easing: 'ease-in-out',
        })
      })
    })
    $$('.rj-glint', track).forEach((g, i) => {
      const frames = [
        { opacity: 0, transform: 'scaleX(.3)' },
        { opacity: 0.95, transform: 'scaleX(1.2)' },
        { opacity: 0, transform: 'translateX(30%) scaleX(.4)' },
      ]
      motion(g, frames, {
        duration: 1900 + ((i * 370) % 2100),
        delay: (i * 530) % 3000,
        iterations: Infinity,
        easing: 'ease-in-out',
      })
    })
    $$('.rj-star', track).forEach((s, i) => {
      const frames = [{ opacity: 0.2 }, { opacity: 1 }]
      if (!(i % 3))
        motion(s, frames, { duration: 1700 + i * 90, iterations: Infinity, direction: 'alternate' })
    })
  }
  // the doves: dove.webp holds one full wing beat in 32 frames. Each bird keeps its own rhythm along the flock's
  // curve, beats harder while it climbs, and now and then holds its wings open and glides
  const flock = (() => {
    const CELL = 200 // one frame of the sheet, 8 across
    const cv = document.createElement('canvas')
    cv.className = 'rj-sky'
    cv.setAttribute('aria-hidden', 'true')
    track.append(cv)
    sky = cv
    const g = cv.getContext('2d')
    const sheet = new Image()
    let birds = []
    let dirty = false
    if (!RM) sheet.src = `${ASSETS}dove.webp`
    const B = (p, t) => {
      const m = 1 - t
      return [0, 1].map(
        (k) => m * m * m * p[0][k] + 3 * m * m * t * p[1][k] + 3 * m * t * t * p[2][k] + t * t * t * p[3][k],
      )
    }
    const send = (left, n) => {
      const v = view.getBoundingClientRect()
      const names = $('.rj-names', H[Math.max(0, cur)])
      const edge = panes[cur]
        ? Math.min(panes[cur].getBoundingClientRect().bottom, texts[cur].getBoundingClientRect().bottom)
        : names
          ? names.getBoundingClientRect().bottom
          : v.top
      const low = Math.max(0.3, (edge - v.top) / v.height)
      if (low > 0.64) return
      // the flock keeps to the clear air just under the words
      const y = low + 0.1
      const path = [
        [-0.2, y + 0.22],
        [0.2, y + 0.2],
        [0.52, y - 0.03],
        [1.24, y - 0.07],
      ].map(([a, b]) => [left ? 1 - a : a, b])
      for (let i = 0; i < n; i++)
        birds.push({
          path,
          left,
          born: performance.now() + i * (260 + Math.random() * 330),
          dur: 5200 + Math.random() * 900,
          size: i ? 50 + Math.random() * 26 : 88,
          ox: (Math.random() - 0.5) * 0.06,
          oy: i ? (Math.random() - 0.3) * 0.13 : 0,
          ph: Math.random() * 32,
          beat: 0.88 + Math.random() * 0.3,
          rate: 1,
          glide: 0,
          next: 1200 + Math.random() * 1800,
          w: Math.random() * 6,
        })
    }
    const paint = (now, dt) => {
      if (!g) return
      const W = view.clientWidth
      const Ht = view.clientHeight
      const k = Math.min(2, devicePixelRatio || 1)
      if (cv.width !== Math.round(W * k)) {
        cv.width = Math.round(W * k)
        cv.height = Math.round(Ht * k)
      }
      if (!birds.length && !dirty) return
      g.setTransform(k, 0, 0, k, 0, 0)
      g.clearRect(0, 0, W, Ht)
      dirty = birds.length > 0
      if (!sheet.complete || !sheet.naturalWidth) return
      birds = birds.filter((b) => now - b.born < b.dur)
      ;[...birds]
        .sort((a, b) => a.size - b.size)
        .forEach((b) => {
          const age = now - b.born
          if (age < 0) return
          const t = age / b.dur
          const q = B(b.path, t)
          const r = B(b.path, Math.min(1, t + 0.012))
          const wob = Math.sin(age / 900 + b.w)
          const x = (q[0] + b.ox * wob) * W
          const y = (q[1] + b.oy + 0.012 * wob) * Ht
          const vx = (r[0] - q[0]) * W
          const vy = (r[1] - q[1]) * Ht
          const climb = -vy / (Math.hypot(vx, vy) || 1)
          if (age > b.next && !b.glide && b.ph > 21 && b.ph < 25) b.glide = 420 + Math.random() * 520
          if (b.glide) {
            b.glide = Math.max(0, b.glide - dt)
            if (!b.glide) b.next = age + 1300 + Math.random() * 1500
          }
          b.rate += ((b.glide ? 0.05 : 0.92 + climb * 0.38) - b.rate) * Math.min(1, dt / 130)
          b.ph = (b.ph + (dt / 1000) * 58 * b.beat * b.rate) % 32
          const f = Math.floor(b.ph)
          const lift = Math.sin((b.ph / 32) * Math.PI * 2 + 1.1) * b.size * 0.045
          g.save()
          g.translate(x, y + lift)
          if (b.left) g.scale(-1, 1)
          g.rotate(Math.atan2(vy, Math.abs(vx)) * 0.55 + 0.16)
          g.drawImage(
            sheet,
            (f % 8) * CELL,
            (f >> 3) * CELL,
            CELL,
            CELL,
            -b.size / 2,
            -b.size / 2,
            b.size,
            b.size,
          )
          g.restore()
        })
    }
    return { send, paint, busy: () => birds.length }
  })()
  // animals.mp4 carries the colours in its upper half and the transparency in its lower half; a small shader joins them
  const beasts = (() => {
    const cs = $$('.rj-alive', track)
    const src = `${ASSETS}animals.mp4`
    if (!cs.length || RM) return { start() {}, paint() {} }
    const v = document.createElement('video')
    let gl
    let cv
    let ok = false
    let on = false
    let seen = -1
    Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'none', src })
    v.setAttribute('playsinline', '')
    v.setAttribute('muted', '')
    const host = H.findIndex((h) => $('.rj-alive', h))
    const start = () => {
      try {
        cv = document.createElement('canvas')
        cv.width = 1280
        cv.height = 720
        gl = cv.getContext('webgl', { premultipliedAlpha: true, preserveDrawingBuffer: true })
        if (!gl) return
        const sh = (t, c) => {
          const x = gl.createShader(t)
          gl.shaderSource(x, c)
          gl.compileShader(x)
          return x
        }
        const p = gl.createProgram()
        gl.attachShader(
          p,
          sh(
            gl.VERTEX_SHADER,
            'attribute vec2 a;varying vec2 u;void main(){u=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}',
          ),
        )
        gl.attachShader(
          p,
          sh(
            gl.FRAGMENT_SHADER,
            'precision mediump float;varying vec2 u;uniform sampler2D t;void main(){vec3 c=texture2D(t,vec2(u.x,min(u.y*.5,.4993))).rgb;float a=texture2D(t,vec2(u.x,max(.5+u.y*.5,.5007))).r;gl_FragColor=vec4(c*a,a);}',
          ),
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
        ok = true
        setTimeout(() => {
          v.preload = 'auto'
          v.load()
        }, 2500)
      } catch {
        ok = false
      }
    }
    const paint = () => {
      if (!ok) return
      const near = Math.abs(host * (1 + GAP) - cam) < 1.2
      if (near !== on) {
        on = near
        if (on) v.play().catch(() => {})
        else v.pause()
      }
      if (!on || v.readyState < 2 || v.currentTime === seen) return
      seen = v.currentTime
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v)
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      } catch {
        ok = false
        return
      }
      cs.forEach((c) => {
        const [x, y, w, h] = c.dataset.f.split(',').map(Number)
        const g = c.getContext('2d')
        g.clearRect(0, 0, w, h)
        g.drawImage(cv, x, y, w, h, 0, 0, w, h)
        if (c.style.opacity === '0') {
          c.style.opacity = '1'
          c.previousElementSibling.style.visibility = 'hidden'
        }
      })
    }
    return { start, paint }
  })()
  // one clock for everything that lives
  let t0 = 0
  let last = 0
  let lonely = 0
  function tick(now) {
    requestAnimationFrame(tick)
    const dt = Math.min(50, now - last || 16)
    last = now
    if (document.hidden) return
    const t = (now - t0) / 1000
    const k = Math.min(1, t / 3)
    dx = (Math.sin(t * 0.42) * 26 + Math.sin(t * 0.23) * 14) * k
    dy = Math.sin(t * 0.35) * 13 * k
    draw(1)
    beasts.paint()
    flock.paint(now, dt)
    lonely = flock.busy() ? 0 : lonely + dt
    if (lonely > 6500) {
      lonely = 0
      flock.send(Math.random() < 0.5 ? 1 : 0, 3)
    }
  }
  function petals() {
    const P = ['petal', 'marigold', 'petal']
    let n = 0
    const drop = () => {
      if (document.hidden || $$('.rj-petal', view).length > 8) return
      const p = new Image()
      const s = 9 + Math.random() * 9
      const h = view.clientHeight * 1.12
      const x = (Math.random() - 0.5) * 140
      const t = Math.random() * 360
      p.src = `${ASSETS}${P[n++ % 3]}.webp`
      p.alt = ''
      p.className = 'rj-petal'
      p.style.cssText = `left:${Math.random() * 96}%;top:-4%;width:${s}px`
      view.append(p)
      const frames = [
        { transform: `rotate(${t}deg)` },
        { transform: `translate(${x}px,${h * 0.4}px) rotate(${t + 140}deg) rotateX(150deg)` },
        { transform: `translate(${x * 0.4}px,${h}px) rotate(${t + 330}deg) rotateX(20deg)` },
      ]
      const fall = motion(p, frames, { duration: 8000 + Math.random() * 4000 })
      if (fall) fall.onfinish = () => p.remove()
      else p.remove()
    }
    for (let i = 0; i < 4; i++) setTimeout(drop, i * 600)
    setInterval(drop, 1900)
  }

  // ---------------------------------------------------------------- countdown
  // The kit's numbers, plain ("5", not "05"). It leaves the closing hall 12 hours after the start.
  const clock = $('[data-rj-clock]', track)
  if (clock) {
    const target = Date.parse(clock.dataset.rjClock || '')
    const cells = $$('b[data-k]', clock)
    let ticking = 0
    const count = () => {
      if (!Number.isFinite(target) || Date.now() > target + 432e5) {
        clock.closest('.rj-hall')?.classList.remove('rj-counting')
        clearInterval(ticking)
        return
      }
      const d = (Math.max(0, target - Date.now()) / 1000) | 0
      const v = { days: (d / 86400) | 0, hours: ((d / 3600) % 24) | 0, min: ((d / 60) % 60) | 0, sec: d % 60 }
      for (const b of cells) {
        const x = String(v[b.dataset.k])
        if (b.textContent !== x) b.textContent = x
      }
    }
    ticking = setInterval(count, 1000)
    count()
  }

  // a link that ends in #rsvp (or in a function's id) goes to its hall
  function goToLink() {
    const id = decodeURIComponent(location.hash.slice(1))
    const el = id && document.getElementById(id)
    const i = el ? H.findIndex((h) => h.contains(el)) : -1
    if (i < 0) return false
    pause()
    stopTween()
    scrollTo(0, at[i])
    draw()
    return true
  }
  addEventListener('hashchange', goToLink)

  function reveal() {
    root.classList.remove('rj-locked')
    live = true
    arrive(cur)
    const linked = goToLink()
    if (RM) return
    if (swaying.length && typeof IntersectionObserver !== 'undefined') {
      const eye = new IntersectionObserver(
        (es) => es.forEach((e) => (e.isIntersecting ? e.target._rj.play() : e.target._rj.pause())),
        { root: view },
      )
      swaying.forEach((el) => eye.observe(el))
    }
    petals()
    setTimeout(() => flock.send(0, 5), 500)
    beasts.start()
    t0 = performance.now()
    requestAnimationFrame(tick)
    // the walk moves by itself until the guest touches the screen (not in the editor's preview)
    if (!PREVIEW && !linked) {
      auto = true
      autoBtn.setAttribute('aria-pressed', 'true')
      timer = setTimeout(next, 1200)
    }
  }
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
  scrollTo(0, 0)
  lay()
  fit()
  lay()
  draw(1)
  return { reveal }
}

const page = view && track ? walk() : null

// ---------------------------------------------------------------- the opening
// One tap plays the film; reveal() then brings in the live names over its last frame.
// No film, or a stalled one: the still fades straight to the page. Reduced motion: no opening at all.
if (opening && page && !RM) {
  root.classList.add('rj-locked')
  const film = $('video', opening)
  const still = $('.rj-still', opening)
  const mono = $('.rj-mono', opening)
  const tip = $('.rj-tip', opening)
  // The seconds of the film to play; the file itself is untouched.
  const [IN, OUT] = (film?.dataset.cut ?? '0 0').split(' ').map(Number)
  let started = false
  let revealed = false
  if (film && IN) {
    if (film.readyState) film.currentTime = IN
    else film.addEventListener('loadedmetadata', () => (film.currentTime = IN), { once: true })
  }
  const show = () => {
    if (revealed) return
    revealed = true
    page.reveal()
  }
  // keeps the emblem on the doors' seal, whatever the screen's shape (the film is 9:16 and covers the screen)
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
    opening.classList.add('rj-opened')
    show()
    const gone = () => {
      removeEventListener('resize', placeMono)
      if (film) {
        film.removeAttribute('src')
        film.load()
      }
      opening.classList.add('rj-gone')
    }
    const fade = motion(opening, [{ opacity: 1 }, { opacity: 0 }], {
      duration: ms,
      easing: 'ease-in-out',
      fill: 'forwards',
    })
    if (fade) fade.onfinish = gone
    else gone()
  }
  const startOpening = () => {
    if (started) return
    started = true
    startSong()
    // Draw the page behind the film now, while the doors still stand closed. Its first painting takes a phone a
    // moment: left to the hand-over, the film would freeze just when the names arrive.
    opening.classList.add('rj-opened')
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
      if (film.ended || t >= OUT - 0.35) return end(900)
      // the network stalled: don't keep the guest waiting
      if (now - moved > 4000) return end(700)
      requestAnimationFrame(watch)
    }
    requestAnimationFrame(watch)
  }
  placeMono()
  addEventListener('resize', placeMono)
  $('button', opening)?.addEventListener('click', startOpening)
  motion(tip, [{ opacity: 1 }, { opacity: 0.5 }, { opacity: 1 }], {
    duration: 2600,
    iterations: Infinity,
    easing: 'ease-in-out',
  })
} else {
  opening?.classList.add('rj-gone')
  page?.reveal()
}
