// Shikara Lake: every movement of the owner's kit, with the kit's own numbers. The curtains in the film; the names
// written on its last picture; chinar leaves; the journey, where scrolling rows the boat from landing to landing;
// lotus leaves and lamps that rock; the letter that goes into the painted box once a reply is saved. The motion
// presets cover none of these, so none is used. With reduced motion there is no opening, nothing moves, and the
// journey stays the plain list the page starts as.
import { prefersReducedMotion } from '@linksmyevent/motion'

const root = document.documentElement
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s))
const canAnimate = typeof Element !== 'undefined' && 'animate' in Element.prototype
const RM = prefersReducedMotion() || !canAnimate || typeof IntersectionObserver === 'undefined'
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const page = $('.sl-page')
const topOf = (el) => el.getBoundingClientRect().top + scrollY

// ---------------------------------------------------------------- letters
// Hindi, Malayalam and Tamil words take the kit's own size and line height.
for (const el of $$('.sl-n, .sl-tagline, .sl-fn h3, .sl-story h2, .sl-names span')) {
  const text = el.textContent ?? ''
  if (!/[\u0900-\u0DFF]/.test(text)) continue
  const span = document.createElement('span')
  span.className = 'sl-indic'
  span.textContent = text
  el.replaceChildren(span)
}
// "Mr", "Smt" and the like never stand alone at the end of a line.
for (const el of $$('.sl-hosts'))
  el.textContent = (el.textContent ?? '').replace(
    /\b(Smt|Shri|Sri|Mrs|Mr|Ms|Dr|Late|Col|Lt)(\.?) /g,
    '$1$2\u00a0',
  )

// "Play our song" floats over the page. The column is a size container (the kit's cqw sizes), and some browsers
// pin a floating button to a size container instead of the screen, so the button always stands outside it.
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

// ---------------------------------------------------------------- the journey takes the place of the plain list
const days = $('.sl-days')
if (days && !RM) root.classList.add('sl-sail')

// ---------------------------------------------------------------- very long names and headings
// The letters shrink until the cover holds the names; headings keep every word whole the same way. A word too long
// even at half size breaks instead, so nothing turns too small to read.
const wide = (e) => {
  e.style.overflowWrap = 'normal'
  return e.scrollWidth / e.clientWidth
}
function fit() {
  for (const e of $$('.sl-page h2, .sl-page h3, .sl-names, .sl-tagline')) {
    if (!e.clientWidth) continue
    e.style.fontSize = ''
    const r = wide(e)
    if (r > 1.005) {
      const size = parseFloat(getComputedStyle(e).fontSize)
      const fits = (size / r) * 0.96
      e.style.fontSize = Math.floor(Math.max(size / 2, fits) * 10) / 10 + 'px'
      if (fits < size / 2) e.style.overflowWrap = 'anywhere'
    }
  }
  const h = $('.sl-words h1')
  const box = $('.sl-words')
  const card = $('.sl-card')
  if (h && box && card) {
    let f = 19 * (parseFloat(getComputedStyle(root).getPropertyValue('--sl-hs')) || 1)
    let z = 1
    const set = () => {
      h.style.fontSize = f + 'cqw'
      box.style.setProperty('--z', z)
    }
    const tall = () => box.offsetHeight > card.clientHeight * 0.46
    set()
    while (f > 4.4 && $$('.sl-n', h).some((e) => wide(e) > 1.005)) {
      f -= 0.5
      set()
    }
    // never under 6cqw for height alone, so very long names stay larger than the families' line
    const best = f
    const least = Math.max(best * 0.72, 6)
    while (f > least && tall()) {
      f -= 0.5
      set()
    }
    while (z > 0.78 && tall()) {
      z -= 0.04
      set()
    }
    while (f > 6 && tall()) {
      f -= 0.5
      set()
    }
    for (const e of $$('.sl-n', h)) if (wide(e) > 1.005) e.style.overflowWrap = 'anywhere'
  }
  view()
}

// ---------------------------------------------------------------- anything that moves with the scroll
const onView = []
let busy = false
function view() {
  busy = false
  for (const f of onView) f()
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
const sway = (q, kf, ms, origin) => {
  if (RM) return
  $$(q).forEach((e, i) => {
    if (origin) e.style.transformOrigin = origin
    e.animate(kf, {
      duration: ms * (1 + (i % 3) * 0.11),
      delay: -i * 470,
      iterations: Infinity,
      direction: 'alternate',
      easing: 'ease-in-out',
    })
  })
}

// ---------------------------------------------------------------- the journey: the boat keeps its place and the lake goes by
if (days && !RM) {
  const pans = $$('.sl-pan', days)
  const stops = $$('.sl-stop', days)
  const arts = $$('.sl-fn', days)
  const glints = $('.sl-glints', days)
  for (let i = 0; i < 16; i++) {
    const g = document.createElement('i')
    g.className = 'sl-glint'
    g.style.left = ((i * 37) % 100) + '%'
    g.style.top = 73 + ((i * 7) % 25) + '%'
    g.style.width = 4 + ((i * 5) % 9) + '%'
    glints?.append(g)
    g.animate(
      [
        { transform: 'translateX(-14px) scaleX(.4)', opacity: 0 },
        { opacity: 0.85, offset: 0.5 },
        { transform: 'translateX(26px) scaleX(1)', opacity: 0 },
      ],
      {
        duration: 2600 + i * 170,
        delay: i * 230,
        iterations: Infinity,
        easing: 'ease-in-out',
        fill: 'backwards',
      },
    )
  }
  // A landing slows down as the boat reaches it.
  const far = (d) => Math.sign(d) * Math.pow(Math.abs(d), 1.25)
  onView.push(() => {
    const b = days.getBoundingClientRect()
    const H = innerHeight
    if (b.top > H || b.bottom < -H) return
    const W = days.clientWidth
    const p = clamp(-b.top / (b.height - H))
    const room = pans[0].offsetWidth - W
    for (const e of pans) e.style.transform = `translateX(${(-room * (1 - p)).toFixed(1)}px)`
    arts.forEach((a, i) => {
      const d = (a.getBoundingClientRect().top - H * 0.12) / (H * 0.8)
      stops[i].style.visibility = Math.abs(d) > 1.3 ? 'hidden' : ''
      stops[i].style.transform = `translateX(${(-far(clamp(d, -1.5, 1.5)) * W * 1.35).toFixed(1)}px)`
    })
  })
  sway(
    '.sl-boat',
    [{ transform: 'translateY(0) rotate(-.9deg)' }, { transform: 'translateY(2.500%) rotate(.9deg)' }],
    2300,
    '50% 80%',
  )
}
fit()
addEventListener('resize', fit)
addEventListener('load', fit)
document.fonts?.ready.then(fit)
if (typeof MutationObserver !== 'undefined')
  new MutationObserver(fit).observe(root, { attributes: true, attributeFilter: ['data-easy'] })

// ---------------------------------------------------------------- the countdown
// Days, hours, minutes and seconds to the first function of the day. It leaves the page 12 hours after the start,
// and closes its sheet of paper when it was the only thing on it.
{
  const clock = $('[data-sl-clock]')
  const target = clock ? Date.parse(clock.dataset.slClock ?? '') : NaN
  if (clock && Number.isFinite(target)) {
    const cells = $$('b[data-k]', clock)
    let every = 0
    const count = () => {
      if (Date.now() > target + 432e5) {
        clearInterval(every)
        const sheet = clock.closest('.sl-paper')
        clock.closest('.sl-left')?.remove()
        if (sheet && !$('section', sheet)) sheet.remove()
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
        if (b.textContent !== n) b.textContent = n
      }
    }
    every = setInterval(count, 1000)
    count()
  }
}

// ---------------------------------------------------------------- leaves come down over the paper, leaves and lamps rock on the water
if (!RM)
  for (const p of $$('.sl-paper[data-leaves]')) {
    const h = p.clientHeight
    for (let i = 0; i < Number(p.dataset.leaves); i++) {
      const x = [4, 82, 30, 88, 60][i % 5]
      const l = new Image()
      l.className = 'sl-fall'
      l.alt = ''
      l.src = page.dataset.slChinar
      l.style.left = x + 'cqw'
      l.style.width = 7 + ((i * 3) % 6) + 'cqw'
      p.prepend(l)
      l.animate(
        [
          { transform: 'translate(0,0) rotate(0)' },
          { transform: `translate(${x > 50 ? -9 : 9}cqw,${h * 0.25}px) rotate(120deg)` },
          { transform: `translate(${x > 50 ? 3 : -3}cqw,${h * 0.5}px) rotate(205deg)` },
          { transform: `translate(${x > 50 ? -7 : 8}cqw,${h * 0.75}px) rotate(330deg)` },
          { transform: `translate(0,${h + 90}px) rotate(430deg)` },
        ],
        {
          duration: Math.max(15000, h * 13) * (1 + i * 0.13),
          delay: -i * 5200,
          iterations: Infinity,
          easing: 'linear',
        },
      )
    }
  }
sway('.sl-count b', [{ transform: 'rotate(-3deg)' }, { transform: 'rotate(3deg) translateY(4%)' }], 2100)
sway(
  '.sl-lampf',
  [{ transform: 'translateY(0) rotate(-2deg)' }, { transform: 'translate(5%,7%) rotate(2deg)' }],
  2700,
)

// ---------------------------------------------------------------- reply saved: the letter goes into the box, and the lid comes down
async function sent(name) {
  const L = $('.sl-letter')
  const B = $('.sl-box')
  const ask = $('.sl-ask', L)
  const done = $('.sl-done', L)
  const [open, shut] = $$('img', B)
  $('span', done).textContent = `${name}, we have your reply.`
  const put = () => {
    ask.hidden = true
    done.hidden = false
  }
  scrollTo({ top: topOf($('.sl-post')) - innerHeight * 0.1, behavior: 'instant' })
  if (RM) {
    put()
    open.style.opacity = '0'
    shut.style.opacity = '1'
    done.focus({ preventScroll: true })
    return
  }
  const l = L.getBoundingClientRect()
  const b = B.getBoundingClientRect()
  const y = b.top + b.height * 0.66 - l.top
  L.style.height = l.height + 'px'
  await L.animate(
    [
      { transform: 'none' },
      {
        transform: `translateY(${-b.height * 0.28}px) scale(.55,${Math.min(0.4, 170 / l.height)})`,
        offset: 0.5,
      },
      {
        transform: `translateY(${y}px) scale(.5,${26 / l.height}) skewX(-8deg)`,
        opacity: 1,
        offset: 0.92,
      },
      { transform: `translateY(${y + 6}px) scale(.48,${10 / l.height}) skewX(-8deg)`, opacity: 0 },
    ],
    { duration: 1700, easing: 'cubic-bezier(.4,.1,.3,1)', fill: 'forwards' },
  ).finished
  open.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, delay: 120, fill: 'forwards' })
  shut.animate(
    [
      { opacity: 0, transform: 'translateY(-9%)' },
      { opacity: 1, transform: 'translateY(1%)', offset: 0.7 },
      { opacity: 1, transform: 'none' },
    ],
    { duration: 420, fill: 'forwards', easing: 'ease-in' },
  )
  put()
  L.style.height = ''
  for (const a of L.getAnimations()) a.cancel()
  L.animate(
    [
      { opacity: 0, transform: 'translateY(16px)' },
      { opacity: 1, transform: 'none' },
    ],
    { duration: 700, delay: 300, fill: 'backwards' },
  )
  done.focus({ preventScroll: true })
}
{
  const form = $('form[data-rsvp]')
  if (form && typeof MutationObserver !== 'undefined') {
    // Once: the form is put away with the letter.
    const saved = new MutationObserver(() => {
      if (form.dataset.sent !== 'true') return
      saved.disconnect()
      const button = $('.sl-send', form)
      if (button) button.textContent = 'Sending…'
      void sent(String(form.elements.name?.value ?? '').trim())
    })
    saved.observe(form, { attributes: true, attributeFilter: ['data-sent'] })
  }
}

// ---------------------------------------------------------------- words arrive: headings are written, the rest rises
const WRITE = [
  { opacity: 0, clipPath: 'inset(-30% 100% -30% -10%)' },
  { opacity: 1, offset: 0.2 },
  { opacity: 1, clipPath: 'inset(-30% -10% -30% -10%)' },
]
const play = (el, kf, ms, o = {}) =>
  (el.animate(kf, { duration: ms, easing: 'cubic-bezier(.3,.6,.2,1)', fill: 'both', ...o }).onfinish = (
    a,
  ) => {
    el.style.opacity = ''
    a.target.cancel()
  })
const cover = $$('.sl-w0')
if (!RM) {
  const late = $$('.sl-w, .sl-write')
  for (const e of [...cover, ...late]) e.style.opacity = '0'
  const seen = new IntersectionObserver(
    (es) => {
      for (const e of es) {
        if (!e.isIntersecting) continue
        seen.unobserve(e.target)
        const s = e.target.classList.contains('sl-write')
        play(
          e.target,
          s
            ? WRITE
            : [
                { opacity: 0, transform: 'translateY(18px)' },
                { opacity: 1, transform: 'none' },
              ],
          s ? 1300 : 1000,
        )
      }
    },
    { rootMargin: '0px 0px -6% 0px' },
  )
  for (const e of late) seen.observe(e)
}
let revealed = false
function reveal() {
  if (revealed) return
  revealed = true
  root.classList.remove('sl-locked')
  if (RM) return
  cover.forEach((w, i) => {
    const b = w.classList.contains('sl-big')
    play(w, b ? WRITE : [{ opacity: 0 }, { opacity: 1 }], b ? 1500 : 1000, { delay: 250 + i * 380 })
  })
}

// A link that ends in #rsvp (a reminder) goes to the reply, after the opening when there is one. Only this page
// scrolls: scrollIntoView would also move the website around the phone in "Try it live".
function goFromLink() {
  const id = location.hash.slice(1)
  const el = id && document.getElementById(id)
  if (el) scrollTo({ top: topOf(el), behavior: 'auto' })
}
addEventListener('hashchange', goFromLink)

// ---------------------------------------------------------------- the opening
// One tap plays the film; reveal() then writes the names on its last picture. No film, or a stalled one: the still
// fades straight to the page. Reduced motion: no opening at all.
const opening = $('#sl-opening')
if (opening && !RM) {
  // A guest who reloads or comes back starts at the top again: the film ends on the cover.
  history.scrollRestoration = 'manual'
  scrollTo(0, 0)
  root.classList.add('sl-locked')
  const film = $('video', opening)
  const still = $('.sl-still', opening)
  const tip = $('.sl-tip', opening)
  // The seconds of the film to play; the file itself is untouched.
  const [IN, OUT] = (film?.dataset.cut ?? '0 0').split(' ').map(Number)
  let started = false
  if (film && IN) {
    if (film.readyState) film.currentTime = IN
    else film.addEventListener('loadedmetadata', () => (film.currentTime = IN), { once: true })
  }
  // The page is hidden behind the curtains until it is needed; it is painted while the film still runs, so the
  // hand-over and the first words never wait for a picture.
  const show = () => {
    if (opening.classList.contains('is-opening')) return
    scrollTo(0, 0)
    opening.classList.add('is-opening')
  }
  const endOpening = (ms) => {
    opening.style.pointerEvents = 'none'
    show()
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
      for (const a of tip.getAnimations()) a.cancel()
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
      if (t > IN + 1) show()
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
