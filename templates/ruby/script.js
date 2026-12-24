// Ruby: the motion of the owner's kit, with its own timings: the opening film behind the glitter, the names
// writing on, the envelope and its letter moving with the scroll, the flip calendar, the gold sparkles, the
// blocks fading up and the reply button that stays at the bottom. Nothing moves when the guest prefers
// reduced motion.
import { prefersReducedMotion } from '@linksmyevent/motion'

const reduce = prefersReducedMotion()
const root = document.documentElement
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s))
const EASE = 'cubic-bezier(.6,0,.2,1)'
const canAnimate = typeof Element !== 'undefined' && 'animate' in Element.prototype
const play = (el, frames, opts) =>
  el && canAnimate ? el.animate(frames, { fill: 'forwards', easing: EASE, ...opts }) : null
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const DPR = Math.min(2, devicePixelRatio || 1)
// Scroll this page only. (scrollIntoView would also scroll the website around the phone in "Try it live".)
const scrollToEl = (el, behavior = 'auto') =>
  el && scrollTo({ top: el.getBoundingClientRect().top + scrollY, behavior })

root.classList.add('rb-js')

// ---------------------------------------------------------------- blocks fade up as they come into view
const blocks = $$('.rb-rv, [data-rb="line"]')
if (reduce || typeof IntersectionObserver === 'undefined') {
  for (const el of blocks) el.classList.add('on')
} else {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        e.target.classList.add('on')
        io.unobserve(e.target)
      }
    },
    { threshold: 0.18 },
  )
  for (const el of blocks) io.observe(el)
}
// The photo in the arch slowly zooms.
if (!reduce)
  play($('[data-rb="zoom"]'), [{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }], {
    duration: 16000,
    iterations: Infinity,
    direction: 'alternate',
    easing: 'ease-in-out',
    fill: 'none',
  })

// ---------------------------------------------------------------- gold sparkles drift down the page (canvas)
const spark = $('[data-rb="spark"]')
const sx = !reduce && spark ? spark.getContext('2d') : null
if (sx) {
  let SW = 0
  let SH = 0
  const sizeSpark = () => {
    SW = spark.clientWidth
    SH = spark.clientHeight
    spark.width = SW * DPR
    spark.height = SH * DPR
    sx.setTransform(DPR, 0, 0, DPR, 0, 0)
  }
  sizeSpark()
  addEventListener('resize', sizeSpark)
  const GOLD = ['#F2D08A', '#E9C886', '#FFF6E6', '#D4A954']
  const motes = Array.from({ length: 26 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 0.6 + Math.random() * 1.4,
    v: 0.006 + Math.random() * 0.014,
    p: Math.random() * 6.28,
    c: GOLD[(Math.random() * 4) | 0],
  }))
  const frame = (t) => {
    sx.clearRect(0, 0, SW, SH)
    for (const m of motes) {
      m.y += m.v / 60
      if (m.y > 1.02) {
        m.y = -0.02
        m.x = Math.random()
      }
      const a = 0.35 + 0.45 * Math.sin(t / 700 + m.p)
      sx.globalAlpha = Math.max(0, a)
      sx.fillStyle = m.c
      sx.beginPath()
      sx.arc(m.x * SW + Math.sin(t / 2000 + m.p) * 6, m.y * SH, m.r, 0, 6.28)
      sx.fill()
    }
    sx.globalAlpha = 1
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}

// ---------------------------------------------------------------- the letter: scroll moves the envelope and the card
const letter = $('.rb-letter:not(.is-flow)')
const env = $('[data-rb="env"]')
const card = $('[data-rb="card"]')
const dock = $('[data-rb="dock"]')
const hero = $('.rb-hero')
const reply = $('#rsvp')
const clamp = (v) => Math.max(0, Math.min(1, v))
const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2)
const placeDock = () => {
  if (!dock || !reply) return
  const heroEnd = hero ? hero.getBoundingClientRect().bottom : 0
  dock.classList.toggle('show', heroEnd < 80 && reply.getBoundingClientRect().top > innerHeight * 0.6)
}
const onScroll = () => {
  if (letter && env && card && !reduce) {
    const r = letter.getBoundingClientRect()
    const p = clamp(-r.top / (r.height - innerHeight))
    const a = ease(clamp((p + 0.4) / 0.6))
    const b = ease(clamp((p - 0.1) / 0.75))
    env.style.transform = `translate(-50%, ${(1 - a) * 35}%)`
    card.style.transform = `translateY(${40 - b * 58}%)`
  }
  placeDock()
}
addEventListener('scroll', () => requestAnimationFrame(onScroll), { passive: true })
addEventListener('resize', onScroll)
onScroll()
$('a', dock ?? undefined)?.addEventListener('click', (e) => {
  if (!dock || !reply) return
  e.preventDefault()
  scrollToEl(reply, reduce ? 'auto' : 'smooth')
})
// A reminder link that ends in #rsvp goes to the reply form (after the opening, when there is one).
function openFromLink() {
  if (location.hash === '#rsvp') scrollToEl(reply)
}
addEventListener('hashchange', openFromLink)

// ---------------------------------------------------------------- the flip calendar
const cal = $('[data-rb="cal"]')
const pages = $('[data-rb="pages"]')
if (cal && pages && /^\d{4}-\d{2}-\d{2}$/.test(cal.dataset.date ?? '')) {
  const MONTHS =
    'January February March April May June July August September October November December'.split(' ')
  const DAYS = 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' ')
  const [year, month, day] = cal.dataset.date.split('-').map(Number)
  const mono = $('[data-rb="mono"]', pages)?.textContent ?? ''
  const hint = $('[data-rb="hint"]')
  const el = (tag, cls, text) => {
    const node = document.createElement(tag)
    if (cls) node.className = cls
    if (text !== undefined) node.textContent = text
    return node
  }
  // Five pages: the four months before, then the month of the day. Weeks start on Monday.
  const sheets = []
  for (let i = -4; i <= 0; i++) {
    const first = new Date(year, month - 1 + i, 1)
    const y = first.getFullYear()
    const m = first.getMonth()
    const pg = el('div', 'rb-pg')
    pg.style.zIndex = String(6 - i)
    pg.setAttribute('aria-label', `${MONTHS[m]} ${y}`)
    pg.append(el('p', 'rb-pg-hd', mono), el('p', 'rb-mo', MONTHS[m]), el('p', 'rb-yr', String(y)))
    const grid = el('div', 'rb-gr')
    for (const d of 'MTWTFSS') grid.append(el('b', '', d))
    for (let k = (first.getDay() + 6) % 7; k > 0; k--) grid.append(el('span'))
    const last = new Date(y, m + 1, 0).getDate()
    for (let d = 1; d <= last; d++) grid.append(el('span', i === 0 && d === day ? 'rb-day' : '', String(d)))
    pg.append(grid)
    sheets.push(pg)
  }
  pages.replaceChildren(...sheets)
  const ordinal = (n) =>
    n + (n % 100 > 10 && n % 100 < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'))
  let cur = 0
  let flipping = false
  const turn = async () => {
    if (flipping || cur >= sheets.length - 1) return
    flipping = true
    const pg = sheets[cur]
    if (!reduce) {
      const a = play(
        pg,
        [
          { transform: 'rotateX(0deg)', opacity: 1 },
          { transform: 'rotateX(-80deg)', opacity: 1, offset: 0.7 },
          { transform: 'rotateX(-100deg)', opacity: 0 },
        ],
        { duration: 720, easing: 'cubic-bezier(.5,0,.3,1)' },
      )
      if (a) await a.finished.catch(() => {})
    }
    pg.hidden = true
    cur++
    flipping = false
    if (cur === sheets.length - 1) {
      const weekday = DAYS[new Date(year, month - 1, day).getDay()]
      if (hint) hint.textContent = `${weekday} the ${ordinal(day)}: our day`
      cal.setAttribute('aria-label', `${MONTHS[month - 1]} ${year}: the ${ordinal(day)} is our day`)
    }
  }
  cal.setAttribute('role', 'button')
  cal.tabIndex = 0
  cal.setAttribute('aria-label', 'Turn the calendar page')
  cal.addEventListener('click', turn)
  cal.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    turn()
  })
  let touchY = null
  cal.addEventListener('touchstart', (e) => (touchY = e.touches[0].clientY), { passive: true })
  cal.addEventListener('touchend', (e) => {
    if (touchY !== null && touchY - e.changedTouches[0].clientY > 30) turn()
    touchY = null
  })
  // The pearl strand sways.
  if (!reduce)
    play($('[data-rb="pearls"]'), [{ transform: 'rotate(-2.5deg)' }, { transform: 'rotate(2.5deg)' }], {
      duration: 3200,
      iterations: Infinity,
      direction: 'alternate',
      easing: 'ease-in-out',
      fill: 'none',
    })
}

// ---------------------------------------------------------------- add to my calendar: closes on a tap outside or Escape
const adds = $$('details.rb-add')
document.addEventListener('click', (e) => {
  const keep = e.target instanceof Element ? e.target.closest('details.rb-add') : null
  for (const d of adds) if (d !== keep && d.open) d.open = false
})
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') for (const d of adds) d.open = false
})

// ---------------------------------------------------------------- the names write on, line by line
const lines = $$('.rb-names [data-w]')
const hideNames = () => {
  if (!reduce && canAnimate) for (const el of lines) el.style.opacity = '0'
}
const writeNames = async () => {
  if (reduce || !canAnimate) return
  play($('[data-rb="glow"]'), [{ opacity: 0.6 }, { opacity: 0.9 }], { duration: 1600, easing: 'ease-out' })
  // The couple sway.
  play(
    $('[data-rb="couple"]'),
    [
      { transform: 'translateX(-50%) rotate(0deg)' },
      { transform: 'translateX(-48.5%) rotate(1.2deg)' },
      { transform: 'translateX(-50%) rotate(0deg)' },
      { transform: 'translateX(-51%) rotate(-1.2deg)' },
      { transform: 'translateX(-50%) rotate(0deg)' },
    ],
    { duration: 8400, delay: 900, iterations: Infinity, easing: 'ease-in-out', fill: 'none' },
  )
  await wait(250)
  for (const el of lines) {
    const name = el.dataset.w === 'name'
    play(
      el,
      [
        { opacity: 0, clipPath: 'inset(0 100% 0 0)', transform: 'translateY(6px)' },
        { opacity: 1, clipPath: 'inset(0 0% 0 0)', transform: 'none' },
      ],
      { duration: name ? 1300 : 800, easing: 'ease-out' },
    )
    await wait(name ? 650 : 280)
  }
}

// ---------------------------------------------------------------- the couple's song starts on the tap
const startSong = () => {
  const button = $('[data-lme-song]')
  const audio = $('[data-lme-song-audio]')
  if (button && audio && audio.paused) button.click()
}

// ---------------------------------------------------------------- the opening
// One tap plays the film over the glitter; the live names then write on over its last picture. No film, or
// a stalled one: it fades straight to the page. Reduced motion: no opening at all. Timings are the kit's.
const opening = $('#rb-opening')
if (opening && !reduce) {
  root.classList.add('rb-locked')
  hideNames()
  const film = $('video', opening)
  const filmBox = $('.rb-film', opening)
  const glints = $('.rb-glints', opening)
  // The seconds of the film to play; the file itself is untouched.
  const [IN, OUT] = (film?.dataset.cut ?? '0 0').split(' ').map(Number)
  let started = false
  let revealed = false
  if (film && IN) {
    if (film.readyState) film.currentTime = IN
    else film.addEventListener('loadedmetadata', () => (film.currentTime = IN), { once: true })
  }
  // A few gold glints flash on the glitter while it waits.
  const gx = glints?.getContext('2d')
  let GW = 0
  let GH = 0
  const sizeGlints = () => {
    if (!gx) return
    GW = glints.clientWidth
    GH = glints.clientHeight
    glints.width = GW * DPR
    glints.height = GH * DPR
    gx.setTransform(DPR, 0, 0, DPR, 0, 0)
  }
  sizeGlints()
  addEventListener('resize', sizeGlints)
  const twinkle = setInterval(() => {
    if (started || !gx || !GW) return
    for (let i = 0; i < 6; i++) {
      const x = Math.random() * GW
      const y = Math.random() * GH
      const g = gx.createRadialGradient(x, y, 0, x, y, 3.2)
      g.addColorStop(0, 'rgba(255,240,200,.95)')
      g.addColorStop(1, 'rgba(255,200,120,0)')
      gx.fillStyle = g
      gx.fillRect(x - 4, y - 4, 8, 8)
    }
  }, 260)
  const reveal = () => {
    if (revealed) return
    revealed = true
    root.classList.remove('rb-locked')
    scrollTo(0, 0)
    onScroll()
    writeNames()
  }
  const endOpening = (ms) => {
    opening.style.pointerEvents = 'none'
    opening.classList.add('is-opening')
    // The glitter is lifted: only the film's last picture fades over the stage.
    clearInterval(twinkle)
    for (const el of $$('.rb-still, .rb-glints, .rb-gtx', opening)) el.hidden = true
    if (filmBox) filmBox.style.background = 'none'
    opening.style.background = 'none'
    reveal()
    const gone = () => {
      removeEventListener('resize', sizeGlints)
      if (film) {
        film.removeAttribute('src')
        film.load()
      }
      opening.classList.add('is-gone')
      openFromLink()
    }
    const fade = play(opening, [{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'ease-in-out' })
    if (fade) fade.onfinish = gone
    else gone()
  }
  const startOpening = () => {
    if (started) return
    started = true
    startSong()
    play(filmBox, [{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: 'linear' })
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
      if (film.ended || t >= OUT - 0.35) return end(900)
      // The network stalled: don't keep the guest waiting.
      if (now - moved > 4000) return end(700)
      requestAnimationFrame(watch)
    }
    requestAnimationFrame(watch)
  }
  $('button', opening)?.addEventListener('click', startOpening)
} else {
  opening?.classList.add('is-gone')
  if (!opening) {
    hideNames()
    writeNames()
  }
  openFromLink()
}
