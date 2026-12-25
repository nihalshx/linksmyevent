// Jacaranda House: every movement of the owner's kit, with the kit's own numbers. The opening film; the light on the
// house that follows the start time of each celebration; the little train behind the hedge; the station board that
// flips; jacaranda flowers, chimney smoke and fireflies; objects that sway on the tickets; words arriving; the letter
// that is folded and posted. The motion presets cover none of these, so none is used. With reduced motion there is no
// opening and nothing moves; only the countdown's numbers change.
import { prefersReducedMotion } from '@linksmyevent/motion'

const root = document.documentElement
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s))
const canAnimate = typeof Element !== 'undefined' && 'animate' in Element.prototype
const RM = prefersReducedMotion() || !canAnimate || typeof IntersectionObserver === 'undefined'
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const rnd = (a, b) => a + Math.random() * (b - a)
const topOf = (el) => el.getBoundingClientRect().top + scrollY
const page = $('main.page')
if (RM) root.classList.add('jh-still')

// ---------------------------------------------------------------- the couple's font choice, Hindi and Malayalam
// Both choices have wider letters, so headings step down; "easy for elders" is also 12.5% larger. As in the kit.
{
  const body = getComputedStyle(root).getPropertyValue('--font-body')
  if (/Jost/.test(body)) root.dataset.jhFonts = 'modern'
  else if (/Mukta/.test(body)) root.dataset.jhFonts = 'elders'
}
for (const el of $$('.jh-n, .jh-tagline, .jh-fn h3, .jh-story h2, .jh-names span')) {
  if (!/[\u0900-\u0DFF]/.test(el.textContent || '')) continue
  const span = document.createElement('span')
  span.className = 'jh-indic'
  span.append(...el.childNodes)
  el.append(span)
}
// "Smt Geetha" never breaks after the title.
for (const el of $$('.jh-hosts'))
  el.textContent = el.textContent.replace(/\b(Smt|Shri|Sri|Mrs|Mr|Ms|Dr|Late|Col|Lt)(\.?) /g, '$1$2\u00a0')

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

// ---------------------------------------------------------------- anything that moves with the scroll: one listener, one frame
const onView = []
let busy = false
const view = () => {
  busy = false
  onView.forEach((f) => f())
}
if (!RM) {
  addEventListener(
    'scroll',
    () => {
      if (busy) return
      busy = true
      requestAnimationFrame(view)
    },
    { passive: true },
  )
  addEventListener('resize', view)
}

// ---------------------------------------------------------------- very long names: the letters shrink until the cover holds them; headings do the same
const wide = (e) => {
  e.style.overflowWrap = 'normal'
  const r = e.scrollWidth / e.clientWidth
  e.style.overflowWrap = ''
  return r
}
function fit() {
  // A single word too long even for small letters breaks instead of becoming unreadable.
  const least = parseFloat(getComputedStyle(root).fontSize) * 1.25
  for (const e of $$('h2, h3, .jh-names, .jh-tagline', page)) {
    e.style.fontSize = ''
    const r = wide(e)
    if (r > 1.005) {
      const px = parseFloat(getComputedStyle(e).fontSize)
      e.style.fontSize = Math.max(Math.min(px, least), Math.floor((px / r) * 9.6) / 10) + 'px'
    }
  }
  const h = $('.jh-words h1')
  const box = $('.jh-words')
  const card = $('.jh-card')
  if (h && box && card) {
    const hs = parseFloat(getComputedStyle(root).getPropertyValue('--jh-hs')) || 1
    let f = 15 * hs
    let z = 1
    const set = () => {
      h.style.fontSize = f + 'cqw'
      box.style.setProperty('--z', z)
    }
    const tall = () => box.offsetHeight > card.clientHeight * 0.265
    set()
    while (f > 4.4 && $$('.jh-n', h).some((e) => wide(e) > 1.005)) {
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
  view()
}
fit()
addEventListener('resize', fit)
document.fonts?.ready.then(fit)
if (typeof MutationObserver !== 'undefined')
  new MutationObserver(fit).observe(root, { attributes: true, attributeFilter: ['data-easy'] })

// ---------------------------------------------------------------- the day goes by: the light changes as each ticket comes up
const spark = (cls, box) => {
  const e = document.createElement('i')
  e.className = cls
  box.append(e)
  return e
}
if (!RM) {
  const flies = (air, n) => {
    for (let i = 0; i < n; i++) {
      const f = spark('jh-fly', air)
      f.style.left = rnd(4, 94) + '%'
      f.style.top = rnd(52, 94) + '%'
      f.animate(
        Array.from({ length: 6 }, (_, k) => ({
          transform: k % 5 ? `translate(${rnd(-46, 46)}px,${rnd(-38, 38)}px)` : 'none',
        })),
        { duration: rnd(9000, 16000), iterations: Infinity, easing: 'ease-in-out' },
      )
      f.animate(
        [
          { opacity: 0 },
          { opacity: 1, offset: 0.3 },
          { opacity: 0.9, offset: 0.45 },
          { opacity: 0, offset: 0.8 },
          { opacity: 0 },
        ],
        { duration: rnd(2200, 4600), delay: rnd(0, 3000), iterations: Infinity, fill: 'backwards' },
      )
    }
  }
  const blooms = (box, n) => {
    for (let i = 0; i < n; i++) {
      const b = spark('jh-bloom', box)
      b.style.left = rnd(4, 44) + '%'
      b.style.top = rnd(30, 48) + '%'
      b.animate(
        [
          { transform: 'none', opacity: 0 },
          { opacity: 1, offset: 0.08 },
          {
            transform: `translate(${rnd(10, 60)}px,${rnd(150, 210)}px) rotate(300deg)`,
            opacity: 1,
            offset: 0.6,
          },
          { transform: `translate(${rnd(20, 90)}px,${rnd(330, 400)}px) rotate(640deg)`, opacity: 0 },
        ],
        { duration: rnd(7000, 11000), delay: rnd(0, 8000), iterations: Infinity, fill: 'backwards' },
      )
    }
  }
  const smoke = (box) => {
    for (let i = 0; i < 4; i++)
      spark('jh-smoke', box).animate(
        [
          { transform: 'scale(.5)', opacity: 0 },
          { opacity: 0.8, offset: 0.2 },
          { transform: 'translate(-26px,-92px) scale(4)', opacity: 0 },
        ],
        { duration: 6400, delay: i * 1600, iterations: Infinity, fill: 'backwards' },
      )
  }
  const last = $('.jh-closing .jh-air')
  if (last) flies(last, 26)
  const card = $('.jh-card')
  if (card) {
    blooms(card, 9)
    smoke(card)
  }

  const days = $('.jh-days')
  if (days) {
    const lights = $$('.jh-scene img', days)
    const scene = $('.jh-scene', days)
    const air = $('.jh-air', scene)
    const tickets = $$('.jh-ticket', days)
    // Each function's light comes from the page server: the hour it starts, by the clock at the venue.
    const seq = ['day', ...$$('.jh-fn', days).map((e) => e.dataset.light)]
    const dark = { day: 0, gold: 0, dusk: 0.7, night: 1 }
    const petals = document.createElement('div')
    scene.append(petals)
    blooms(petals, 7)
    smoke(scene)
    flies(air, 24)
    onView.push(() => {
      const b = days.getBoundingClientRect()
      const H = innerHeight
      if (b.top > H || b.bottom < 0) return
      let a = 0
      let t = 1
      tickets.forEach((e, i) => {
        const q = clamp((H * 1.32 - e.getBoundingClientRect().top) / (H * 0.62))
        if (q > 0) {
          a = i + 1
          t = q
        }
      })
      const to = seq[a]
      const from = seq[Math.max(0, a - 1)]
      const s = t * t * (3 - 2 * t)
      for (const e of lights) {
        const k = e.dataset.l
        e.style.opacity = k === to ? (from === to ? 1 : s) : k === from ? 1 : 0
        e.style.zIndex = k === to ? 2 : k === from ? 1 : 0
      }
      const d = dark[from] * (1 - s) + dark[to] * s
      air.style.cssText = `position:absolute;inset:0;z-index:3;opacity:${d.toFixed(2)}`
      petals.style.cssText = `position:absolute;inset:0;z-index:3;opacity:${(1 - d).toFixed(2)}`
      scene.style.transform = `translateX(-50%) scale(${(1 + 0.07 * clamp(-b.top / (b.height - H))).toFixed(4)})`
      scene.style.transformOrigin = '50% 78%'
    })
  }

  // The little train runs behind the hedge with the scroll, under its own steam.
  const line = $('.jh-line')
  const train = $('.jh-train')
  if (line && train) {
    const puffs = Array.from({ length: 5 }, () => {
      const p = document.createElement('i')
      p.className = 'jh-puff'
      train.before(p)
      return p
    })
    onView.push(() => {
      const r = line.getBoundingClientRect()
      if (r.top > innerHeight || r.bottom < 0) return
      const p = clamp((innerHeight - r.top) / (innerHeight + r.height))
      const x = (1.02 - p * 2.15) * line.clientWidth
      train.style.transform = `translateX(${x.toFixed(1)}px)`
      for (const f of puffs) f.style.marginLeft = `${x - line.clientWidth * 0.04}px`
    })
    puffs.forEach((f, i) =>
      f.animate(
        [
          { transform: 'scale(.3)', opacity: 0 },
          { opacity: 0.9, offset: 0.15 },
          { transform: 'translate(70px,-34px) scale(2.600)', opacity: 0 },
        ],
        { duration: 2300, delay: i * 460, iterations: Infinity, fill: 'backwards' },
      ),
    )
  }
  view()

  // The objects on the tickets sway.
  $$('.jh-prop').forEach((e, i) =>
    e.animate([{ transform: 'rotate(-1.6deg)' }, { transform: 'rotate(1.6deg)' }], {
      duration: 1900 * (1 + (i % 3) * 0.11),
      delay: -i * 470,
      iterations: Infinity,
      direction: 'alternate',
      easing: 'ease-in-out',
    }),
  )
}

// ---------------------------------------------------------------- days to go, on the station board
// Days, hours, minutes and seconds to the first function of the day; a number flips when it changes. The board
// leaves the page 12 hours after the start, and its sheet of paper with it when nothing else stands on it.
{
  const board = $('[data-jh-clock]')
  const target = board ? Date.parse(board.dataset.jhClock || '') : NaN
  if (board && Number.isFinite(target)) {
    const cells = $$('b[data-k]', board)
    let every = 0
    const tick = () => {
      if (Date.now() > target + 432e5) {
        clearInterval(every)
        const paper = board.closest('.jh-paper')
        board.closest('.jh-left')?.remove()
        if (paper && !paper.childElementCount) paper.remove()
        return
      }
      const d = (Math.max(0, target - Date.now()) / 1000) | 0
      const v = { days: (d / 86400) | 0, hours: ((d / 3600) % 24) | 0, min: ((d / 60) % 60) | 0, sec: d % 60 }
      for (const b of cells) {
        const x = String(v[b.dataset.k])
        if (b.textContent === x) continue
        b.textContent = x
        if (!RM)
          b.animate(
            [
              { transform: 'perspective(300px) rotateX(-70deg)', filter: 'brightness(.6)' },
              { transform: 'none', filter: 'none' },
            ],
            { duration: 260, easing: 'ease-out' },
          )
      }
    }
    every = setInterval(tick, 1000)
    tick()
  }
}

// ---------------------------------------------------------------- reply saved: the letter is folded into an envelope, and the envelope is posted
async function sent(name) {
  const post = $('.jh-post')
  const letter = $('.jh-letter')
  const box = $('.jh-postbox')
  const envelope = $('.jh-envelope')
  const ask = $('.jh-ask')
  const done = $('.jh-done')
  $('[data-jh-who]', done).textContent = name
  const put = () => {
    ask.hidden = true
    done.hidden = false
  }
  scrollTo({ top: topOf(post) - innerHeight * 0.08, behavior: 'instant' })
  if (RM) {
    put()
    done.focus({ preventScroll: true })
    return
  }
  const w = post.getBoundingClientRect()
  const l = letter.getBoundingClientRect()
  const b = box.getBoundingClientRect()
  const e = envelope.getBoundingClientRect()
  const top = l.top - w.top
  const sx = b.left + b.width * 0.478 - (w.left + w.width / 2)
  const sy = b.top + b.height * 0.272 - w.top
  const folded = `translateY(30px) scale(.52,${e.height / l.height})`
  letter.style.height = l.height + 'px'
  await letter.animate(
    [
      { transform: 'none', opacity: 1 },
      { transform: folded, opacity: 1, offset: 0.85 },
      { transform: folded, opacity: 0 },
    ],
    { duration: 800, easing: 'cubic-bezier(.4,.1,.3,1)', fill: 'forwards' },
  ).finished
  envelope.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, fill: 'forwards' })
  const low = `translate(0,${top + 30}px)`
  const slot = sy - e.height * 0.5
  await envelope.animate(
    [
      { transform: low },
      { transform: `${low} scale(1.04)`, offset: 0.18 },
      { transform: `translate(${sx + 40}px,${sy - 120}px) scale(.6) rotate(8deg)`, offset: 0.62 },
      {
        transform: `translate(${sx}px,${slot - 14}px) scale(.4) rotate(0)`,
        offset: 0.8,
        easing: 'ease-in',
      },
      { transform: `translate(${sx}px,${slot}px) scale(.38,.02)` },
    ],
    { duration: 1700, easing: 'ease-in-out', fill: 'forwards' },
  ).finished
  envelope.remove()
  box.style.transformOrigin = '50% 100%'
  box.animate(
    [
      { transform: 'none' },
      { transform: 'scale(1.03,.96)' },
      { transform: 'scale(.99,1.02)' },
      { transform: 'none' },
    ],
    { duration: 420 },
  )
  put()
  letter.style.height = ''
  letter.getAnimations().forEach((a) => a.cancel())
  letter.animate(
    [
      { opacity: 0, transform: 'translateY(16px)' },
      { opacity: 1, transform: 'none' },
    ],
    { duration: 600 },
  )
  done.focus({ preventScroll: true })
}
{
  const form = $('form[data-rsvp]')
  let posted = false
  if (form && typeof MutationObserver !== 'undefined')
    new MutationObserver(() => {
      if (posted || form.dataset.sent !== 'true') return
      posted = true
      sent(String(form.elements.name?.value ?? '').trim())
    }).observe(form, { attributes: true, attributeFilter: ['data-sent'] })
}

// ---------------------------------------------------------------- words arrive
const WRITE = [
  { opacity: 0, transform: 'translateY(.35em)', letterSpacing: '.16em' },
  { opacity: 1, transform: 'none', letterSpacing: '0' },
]
const RISE = [
  { opacity: 0, transform: 'translateY(18px)' },
  { opacity: 1, transform: 'none' },
]
const arrive = (el, kf, ms, o = {}) => {
  el.animate(kf, { duration: ms, easing: 'cubic-bezier(.3,.6,.2,1)', fill: 'both', ...o }).onfinish = (a) => {
    el.style.opacity = ''
    a.target.cancel()
  }
}
const coverWords = $$('.jh-w0')
if (!RM) {
  const late = $$('.jh-w, .jh-write')
  for (const e of [...coverWords, ...late]) e.style.opacity = '0'
  const seen = new IntersectionObserver(
    (es) => {
      for (const e of es) {
        if (!e.isIntersecting) continue
        seen.unobserve(e.target)
        const script = e.target.classList.contains('jh-write')
        arrive(e.target, script ? WRITE : RISE, script ? 1300 : 1000)
      }
    },
    { rootMargin: '0px 0px -6% 0px' },
  )
  late.forEach((e) => seen.observe(e))
}
let revealed = false
function reveal() {
  if (revealed) return
  revealed = true
  root.classList.remove('jh-locked')
  if (RM) return
  coverWords.forEach((w, i) => {
    const big = w.classList.contains('jh-big')
    arrive(w, big ? WRITE : [{ opacity: 0 }, { opacity: 1 }], big ? 1500 : 1000, { delay: 250 + i * 380 })
  })
}

// A reminder link that ends in #rsvp goes to the reply (after the opening, when there is one). Only this page
// scrolls: scrollIntoView would also move the website around the phone in "Try it live".
function goFromLink() {
  const el = location.hash === '#rsvp' && $('#rsvp')
  if (el) scrollTo({ top: topOf(el), behavior: 'auto' })
}
addEventListener('hashchange', goFromLink)

// ---------------------------------------------------------------- the opening
// One tap plays the film; reveal() then writes the names on its last picture. No film, or a stalled one: the
// carriage fades straight to the page. Reduced motion: no opening at all.
const opening = $('#jh-opening')
if (opening && !RM) {
  // A guest who comes back or reloads starts at the top again: the film ends on the cover, not further down.
  history.scrollRestoration = 'manual'
  scrollTo(0, 0)
  root.classList.add('jh-locked')
  const film = $('video', opening)
  const still = $('.jh-still', opening)
  const tip = $('.jh-tip', opening)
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
    scrollTo(0, 0)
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
      // Paint the page behind the running film (the kit's page is there from the start), so the fade starts on time.
      if (t > IN + 1) opening.classList.add('is-opening')
      if (film.ended || t >= OUT) return end(900)
      // Stalled for 4 s: don't keep the guest waiting.
      if (now - moved > 4000) return end(700)
      requestAnimationFrame(watch)
    }
    requestAnimationFrame(watch)
  }
  $('button', opening)?.addEventListener('click', startOpening)
  tip?.animate([{ opacity: 1 }, { opacity: 0.6 }, { opacity: 1 }], {
    duration: 2600,
    iterations: Infinity,
    easing: 'ease-in-out',
  })
} else {
  opening?.classList.add('is-gone')
  reveal()
  goFromLink()
}
