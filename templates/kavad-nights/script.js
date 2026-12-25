// Kavad Nights: every movement of the owner's kit, with the kit's own numbers. The opening film; the names written
// on the box; the procession at its foot; the two string puppets, which dance when tapped; the painted worlds that
// grow by whole repeats, unfold from their top edge and wake up their people; petals; words arriving; the countdown;
// the letter that drops through the painted letter box when a reply is saved. The motion presets cover none of
// these, so none is used. With reduced motion there is no opening and nothing moves; only the countdown's numbers
// change.
import { prefersReducedMotion } from '@linksmyevent/motion'

const root = document.documentElement
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s))
const canAnimate = typeof Element !== 'undefined' && 'animate' in Element.prototype
const hasIO = typeof IntersectionObserver !== 'undefined'
const RM = prefersReducedMotion() || !canAnimate || !hasIO
const page = $('main.page')
const topOf = (el) => el.getBoundingClientRect().top + scrollY

/** Watches parts come onto the screen. The page's own window is named as the frame, so the margins also count when
 * the page is shown boxed in ("Try it live"). */
function watch(fn, rootMargin) {
  try {
    return new IntersectionObserver(fn, { root: document, rootMargin })
  } catch {
    return new IntersectionObserver(fn, { rootMargin })
  }
}

// ---------------------------------------------------------------- letters
// The couple's font choice, by the letters it names: the kit's "elders" are 12.5% larger, and both choices step the
// headings down (--kn-hs).
{
  const body = getComputedStyle(root).getPropertyValue('--font-body')
  if (/Jost/.test(body)) root.dataset.knFonts = 'modern'
  else if (/Mukta/.test(body)) root.dataset.knFonts = 'elders'
}
// Names and headings in an Indian script get the kit's size and line for them.
for (const el of $$('.kn-name'))
  if (/[\u0900-\u0DFF]/.test(el.textContent || '')) el.classList.add('kn-indic')
{
  // "Smt. Usha" stays on one line.
  const hosts = $('.kn-hosts')
  if (hosts)
    hosts.textContent = hosts.textContent.replace(
      /\b(Smt|Shri|Sri|Mrs|Mr|Ms|Dr|Late|Col|Lt)(\.?) /g,
      '$1$2\u00a0',
    )
}

// ---------------------------------------------------------------- sizes
// How much wider than its box a line's longest word is.
const wide = (e) => {
  e.style.overflowWrap = 'normal'
  const r = e.scrollWidth / e.clientWidth
  e.style.overflowWrap = ''
  return r
}
// Where each world repeats, in its picture's own pixels (1536 × 2736).
const REPEAT = {
  green: [962, 1510],
  yellow: [950, 1142],
  indigo: [1322, 1794],
  rose: [1354, 1802],
  plum: [1102, 1682],
  blue: [1074, 1778],
}
const worlds = $$('.kn-world')
// Each world grows by whole repeats, so its border never breaks.
function grow() {
  for (const w of worlds) {
    const u = w.clientWidth / 1536
    const [y0, y1] = REPEAT[w.dataset.n]
    const cs = getComputedStyle(w)
    const need = $('.kn-in', w).offsetHeight + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom)
    const step = (y1 - y0) * u
    w.style.height =
      (2736 * u + Math.max(0, Math.ceil((need - 2736 * u - 1) / step)) * step).toFixed(2) + 'px'
  }
}
// Very long names: the letters shrink until the cover holds them; headings do the same, down to a size that is
// still easy to read (a longer word than that breaks).
function fit() {
  for (const e of $$('.kn-page h2, .kn-page h3, .kn-names, .kn-tagline')) {
    e.style.fontSize = ''
    const r = wide(e)
    if (r > 1.005) {
      const px = parseFloat(getComputedStyle(e).fontSize)
      e.style.fontSize = Math.max(Math.min(px, 22), Math.floor((px / r) * 9.6) / 10) + 'px'
    }
  }
  const h = $('.kn-words h1')
  const box = $('.kn-words')
  const card = $('.kn-card')
  if (h && box && card) {
    const hs = parseFloat(getComputedStyle(root).getPropertyValue('--kn-hs')) || 1
    let f = 20 * hs
    let z = 1
    const set = () => {
      h.style.fontSize = f + 'cqw'
      box.style.setProperty('--z', z)
    }
    const tall = () => box.offsetHeight > card.clientHeight * 0.5
    set()
    while (f > 4.4 && $$('.kn-n', h).some((e) => wide(e) > 1.005)) {
      f -= 0.5
      set()
    }
    // As in the kit, but never below 12 px: smaller letters cannot be read.
    const least = Math.max(f * 0.72, 1200 / card.clientWidth + 0.5)
    while (f > least && tall()) {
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
    // The longest words with the bigger text: the small lines go down to 12 px before they reach the procession.
    const small = 12 / (1.125 * parseFloat(getComputedStyle(root).fontSize))
    while (z - 0.04 > small && tall()) {
      z -= 0.04
      set()
    }
  }
  grow()
}
fit()
addEventListener('resize', fit)
addEventListener('load', fit)
document.fonts?.ready.then(fit)
if (typeof MutationObserver !== 'undefined')
  new MutationObserver(fit).observe(root, { attributes: true, attributeFilter: ['data-easy'] })
if (typeof ResizeObserver !== 'undefined') {
  const words = new ResizeObserver(grow)
  for (const e of $$('.kn-world > .kn-in')) words.observe(e)
}

// A world's pictures are fetched as the guest gets near it.
if (hasIO) {
  const near = watch((es) => {
    for (const e of es)
      if (e.isIntersecting) {
        near.unobserve(e.target)
        e.target.classList.remove('kn-far')
      }
  }, '160% 0px')
  for (const w of worlds) near.observe(w)
} else for (const w of worlds) w.classList.remove('kn-far')

// ---------------------------------------------------------------- the small people
// How each one moves: the two ends of the movement, how long it takes each way, and the point it moves around.
const MOVE = {
  step: [[{ transform: 'rotate(-1.3deg)' }, { transform: 'rotate(1.3deg) translateY(-1.2%)' }], 620],
  bob: [[{ transform: 'none' }, { transform: 'translateY(-2.4%) rotate(1.2deg)' }], 480],
  swing: [[{ transform: 'rotate(-2.2deg)' }, { transform: 'rotate(2.2deg)' }], 1500, '46% -6%'],
  hop: [[{ transform: 'none' }, { transform: 'translateY(-3%) rotate(-3deg)' }], 900],
  wag: [[{ transform: 'rotate(-1.5deg)' }, { transform: 'rotate(2deg)' }], 260],
  dance: [[{ transform: 'skewX(-3.5deg)' }, { transform: 'skewX(3.5deg) scaleY(1.015)' }], 720],
  nod: [[{ transform: 'none' }, { transform: 'rotate(1.1deg)' }], 1400],
  cheer: [[{ transform: 'none' }, { transform: 'translateY(-4%)' }], 540, '50% 100%'],
  fly: [
    [{ transform: 'translate(-5%,4%) rotate(-5deg)' }, { transform: 'translate(6%,-6%) rotate(6deg)' }],
    1700,
    '50% 100%',
  ],
}
function lively(r) {
  if (RM) return
  $$('.kn-pup', r).forEach((e, i) => {
    const [k, ms, o] = MOVE[e.dataset.m]
    e.style.transformOrigin = o || '50% 100%'
    e.animate(k, {
      duration: ms * (1 + (i % 4) * 0.09),
      delay: i * 130,
      iterations: Infinity,
      direction: 'alternate',
      easing: 'ease-in-out',
    })
  })
}
// Whatever moves for ever rests while it is off the screen.
const endless = (el) =>
  el.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations === Infinity)
const rest = (el) => endless(el).forEach((a) => a.pause())
const wake = (el) => endless(el).forEach((a) => a.playState === 'paused' && a.play())

function petals(w, tones) {
  for (let i = 0; i < 12; i++) {
    const p = document.createElement('i')
    const x = 18 + Math.random() * 62
    p.className = 'kn-petal'
    p.style.cssText = `left:${x}cqw;top:30cqw;background:${tones[i % 3]}`
    w.append(p)
    const h = w.clientHeight * 0.72
    p.animate(
      [
        { transform: 'translate(0,0) rotate(0)', opacity: 0 },
        { opacity: 0.9, offset: 0.12 },
        {
          transform: `translate(${12 - Math.random() * 40}px,${h * 0.55}px) rotate(260deg)`,
          opacity: 0.9,
          offset: 0.6,
        },
        { transform: `translate(${20 - Math.random() * 30}px,${h}px) rotate(520deg)`, opacity: 0 },
      ],
      {
        duration: 6500 + Math.random() * 4500,
        delay: Math.random() * 7000,
        iterations: Infinity,
        easing: 'linear',
        fill: 'backwards',
      },
    )
  }
}

if (!RM) {
  // A world unfolds like a panel of the story box, then its people wake up; far-away worlds rest.
  const seen = new WeakSet()
  const io = watch((es) => {
    for (const e of es) {
      const w = e.target
      if (!e.isIntersecting) {
        rest(w)
        continue
      }
      if (seen.has(w)) {
        wake(w)
        continue
      }
      seen.add(w)
      w.animate(
        [
          { transform: 'perspective(1500px) rotateX(-62deg)', filter: 'brightness(.62)' },
          { transform: 'perspective(1500px) rotateX(5deg)', filter: 'brightness(1)', offset: 0.72 },
          { transform: 'none', filter: 'none' },
        ],
        { duration: 1250, easing: 'cubic-bezier(.3,.7,.3,1)' },
      )
      lively(w)
      if (w.dataset.n === 'yellow') petals(w, ['#F08A1D', '#F7C331', '#E4572E'])
      if (w.dataset.n === 'rose') petals(w, ['#E8788E', '#F6B7C1', '#F2A03D'])
    }
  }, '0px 0px -6% 0px')
  for (const w of worlds) io.observe(w)

  // The string puppets: they sway, and dance when tapped.
  $$('.kn-puppet').forEach((b, i) => {
    b.animate([{ transform: 'rotate(-2.4deg)' }, { transform: 'rotate(2.4deg)' }], {
      duration: 1700 * (1 + (i % 3) * 0.11),
      delay: -i * 470,
      iterations: Infinity,
      direction: 'alternate',
      easing: 'ease-in-out',
    })
    b.addEventListener('click', () =>
      $('img', b).animate(
        [
          { transform: 'none' },
          { transform: 'translateY(-7%) rotate(-7deg)' },
          { transform: 'translateY(0) rotate(6deg) scaleX(-1)' },
          { transform: 'translateY(-8%) rotate(5deg) scaleX(-1)' },
          { transform: 'translateY(0) rotate(-4deg)' },
          { transform: 'translateY(-4%)' },
          { transform: 'none' },
        ],
        { duration: 1500, easing: 'ease-in-out' },
      ),
    )
  })
  const quiet = watch((es) => es.forEach((e) => (e.isIntersecting ? wake : rest)(e.target)), '0px')
  for (const e of $$('.kn-cover, .kn-stage')) quiet.observe(e)
}

// ---------------------------------------------------------------- words arrive
const WRITE = [
  { opacity: 0, transform: 'scale(.7) rotate(-3deg)' },
  { opacity: 1, transform: 'scale(1.06) rotate(1deg)', offset: 0.6 },
  { opacity: 1, transform: 'none' },
]
const RISE = [
  { opacity: 0, transform: 'translateY(18px)' },
  { opacity: 1, transform: 'none' },
]
const play = (el, frames, ms, delay = 0) => {
  el.animate(frames, {
    duration: ms,
    delay,
    easing: 'cubic-bezier(.3,.6,.2,1)',
    fill: 'both',
  }).onfinish = (a) => {
    el.style.opacity = ''
    a.target.cancel()
  }
}
const cover = $$('.kn-w0')
if (!RM) {
  const late = $$('.kn-w, .kn-write')
  for (const e of [...cover, ...late]) e.style.opacity = '0'
  const io = watch((es) => {
    for (const e of es) {
      if (!e.isIntersecting) continue
      io.unobserve(e.target)
      const s = e.target.classList.contains('kn-write')
      play(e.target, s ? WRITE : RISE, s ? 1300 : 1000)
    }
  }, '0px 0px -12% 0px')
  for (const e of late) io.observe(e)
}

// ---------------------------------------------------------------- days to go
// Days, hours, minutes and seconds to the first function of the day. It leaves the page 12 hours after the start.
{
  const clock = $('[data-kn-clock]')
  const target = clock ? Date.parse(clock.dataset.knClock || '') : NaN
  if (clock && Number.isFinite(target)) {
    const cells = $$('b[data-k]', clock)
    let every = 0
    const count = () => {
      if (Date.now() > target + 432e5) {
        clearInterval(every)
        clock.closest('.kn-left')?.remove()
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

// ---------------------------------------------------------------- reply saved: the letter is posted
// The letter folds small and drops through the slot; the box gives a small jump; "Thank you" comes back.
{
  const form = $('form[data-rsvp]')
  const letter = $('.kn-letter')
  const box = $('.kn-letterbox')
  const thanks = $('.kn-sent')
  const done = $('.kn-done')
  const put = () => {
    $('span', done).textContent = `${String(form.elements.name?.value ?? '').trim()}, we have your reply.`
    for (const e of letter.children) e.hidden = e !== thanks
    done.focus({ preventScroll: true })
  }
  const post = async () => {
    scrollTo({ top: topOf($('.kn-post')) - innerHeight * 0.1, behavior: 'instant' })
    if (RM) return put()
    const l = letter.getBoundingClientRect()
    const b = box.getBoundingClientRect()
    const y = b.top + b.height * 0.372 - l.top
    letter.style.height = l.height + 'px'
    await letter
      .animate(
        [
          { transform: 'none' },
          {
            transform: `translateY(${b.height * 0.1}px) scale(.62,${Math.min(0.4, 210 / l.height)})`,
            offset: 0.45,
            easing: 'ease-in',
          },
          { transform: `translateY(${y - 34}px) scale(.31,${22 / l.height})`, offset: 0.75 },
          { transform: `translateY(${y}px) scale(.3,${3 / l.height})`, opacity: 1, offset: 0.97 },
          { transform: `translateY(${y}px) scale(.3,0)`, opacity: 0 },
        ],
        { duration: 1700, easing: 'cubic-bezier(.4,.1,.3,1)', fill: 'forwards' },
      )
      .finished.catch(() => {})
    box.animate(
      [
        { transform: 'none' },
        { transform: 'scale(1.05,.94)' },
        { transform: 'scale(.98,1.03)' },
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
  }
  let posted = false
  if (form && letter && box && thanks && done && typeof MutationObserver !== 'undefined')
    new MutationObserver(() => {
      if (posted || form.dataset.sent !== 'true') return
      posted = true
      void post()
    }).observe(form, { attributes: true, attributeFilter: ['data-sent'] })
}

// A reminder link that ends in #rsvp goes to the reply (after the opening, when there is one). Only this page
// scrolls: scrollIntoView would also move the website around the phone in "Try it live".
function goFromLink() {
  const el = location.hash === '#rsvp' && $('#rsvp')
  if (el) scrollTo({ top: topOf(el), behavior: 'auto' })
}
addEventListener('hashchange', goFromLink)

const startSong = () => {
  const button = $('[data-lme-song]')
  const audio = $('[data-lme-song-audio]')
  if (button && audio && audio.paused) button.click()
}

// ---------------------------------------------------------------- the names are written once the doors are open
function reveal() {
  root.classList.remove('kn-locked')
  if (page) page.inert = false
  if (RM) return
  cover.forEach((w, i) => {
    const big = w.classList.contains('kn-n')
    play(w, big ? WRITE : [{ opacity: 0 }, { opacity: 1 }], big ? 1500 : 1000, 250 + i * 380)
  })
  setTimeout(() => {
    const box = $('.kn-cover')
    lively(box)
    if (box.getBoundingClientRect().bottom < 0) rest(box)
  }, 900)
}

// ---------------------------------------------------------------- the opening
// One tap plays the film; reveal() then writes the names on its last picture. No film, or a stalled one: the doors
// fade straight to the page. Reduced motion: no opening at all.
const opening = $('#kn-opening')
if (opening) {
  // A guest who comes back or reloads starts at the top again: the film ends on the cover, not on the middle of
  // the page.
  history.scrollRestoration = 'manual'
  scrollTo(0, 0)
}
if (opening && !RM) {
  root.classList.add('kn-locked')
  const film = $('video', opening)
  const still = $('.kn-still', opening)
  const tip = $('.kn-tip', opening)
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
    // The page is painted under the film from now on, but nothing on it can be reached before the film ends.
    if (page) page.inert = true
    opening.classList.add('is-playing')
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
    const follow = (now) => {
      if (over) return
      const t = film.currentTime
      if (t !== last) {
        last = t
        moved = now
      }
      if (t > IN + 0.02 && still) still.style.opacity = '0'
      if (film.ended || t >= OUT) return end(900)
      // Stalled for 4 s: don't keep the guest waiting.
      if (now - moved > 4000) return end(700)
      requestAnimationFrame(follow)
    }
    requestAnimationFrame(follow)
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
