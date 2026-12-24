// Calla: every motion of the owner's kit page, with its timings: the opening film, Save / THE / Date arriving
// as it fades, the names writing on, the date rising, the monogram and its typed line, the envelope closing
// over the last scene and opening again, the slow drift of every backdrop, the light beam, and Next.
// Under reduced motion there is no opening and everything simply shows.
import { prefersReducedMotion } from '@linksmyevent/motion'

const reduce = prefersReducedMotion()
const root = document.documentElement
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s))
const canAnimate = typeof Element !== 'undefined' && 'animate' in Element.prototype
const still = reduce || !canAnimate
const play = (el, frames, opts) => {
  if (!el || !canAnimate) return null
  try {
    return el.animate(frames, { fill: 'forwards', easing: 'cubic-bezier(.6,0,.2,1)', ...opts })
  } catch {
    return null
  }
}
const wait = (ms) => new Promise((r) => setTimeout(r, still ? 0 : ms))
const T = 'translate(-50%,-50%)'
const appear = (el, dur = 1200, from = 'translateY(10px)') => {
  if (!el) return null
  el.style.opacity = '1'
  return still
    ? null
    : play(
        el,
        [
          { opacity: 0, transform: from, filter: 'blur(6px)' },
          { opacity: 1, transform: 'none', filter: 'blur(0)' },
        ],
        { duration: dur, easing: 'ease-out' },
      )
}
// Writing on: a wipe with room left round the letters, so the script's swashes are never cut.
const write = (el, dur = 1300) => {
  if (!el) return null
  el.style.opacity = '1'
  return still
    ? null
    : play(
        el,
        [
          { opacity: 0.2, clipPath: 'inset(-30% 100% -30% -30%)' },
          { opacity: 1, clipPath: 'inset(-30% -30% -30% -30%)' },
        ],
        { duration: dur, easing: 'cubic-bezier(.4,0,.3,1)' },
      )
}

root.classList.add('ca-js')

// ---------------------------------------------------------------- slow drift on every backdrop, like a camera
if (!still) {
  $$('.ca-bg').forEach((b, i) =>
    play(
      b,
      [
        { transform: 'scale(1.04) translate(0,0)' },
        { transform: `scale(1.1) translate(${i % 2 ? -1.2 : 1.2}%,-1%)` },
      ],
      { duration: 16000, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out', fill: 'none' },
    ),
  )
  play($('[data-ca="beam"]'), [{ transform: 'translateX(-12%)' }, { transform: 'translateX(12%)' }], {
    duration: 9000,
    iterations: Infinity,
    direction: 'alternate',
    easing: 'ease-in-out',
    fill: 'none',
  })
}

// ---------------------------------------------------------------- the envelope over the last scene
const env = $('[data-ca="env"]')
const flap = env ? $('.ca-flapw', env) : null
const pocket = env ? $('.ca-pocket', env) : null
const seal = $('[data-ca="seal"]')
const again = $('[data-ca="again"]')
const cancelAll = (el) => el?.getAnimations?.().forEach((a) => a.cancel())
const breathe = (s) =>
  still
    ? null
    : play(
        s,
        [{ transform: T + ' scale(1)' }, { transform: T + ' scale(1.05)' }, { transform: T + ' scale(1)' }],
        {
          duration: 2400,
          iterations: Infinity,
          easing: 'ease-in-out',
          fill: 'none',
        },
      )
async function openEnv() {
  if (!env || !seal || !again) return
  cancelAll(again)
  again.style.opacity = '0'
  cancelAll(seal)
  if (still) {
    env.hidden = true
    seal.hidden = true
    return
  }
  play(
    seal,
    [{ transform: T + ' scale(1)' }, { transform: T + ' scale(.9)' }, { transform: T + ' scale(1)' }],
    {
      duration: 380,
      easing: 'ease-out',
      fill: 'none',
    },
  )
  await wait(330)
  const D = 2100
  const E = 'cubic-bezier(.55,0,.25,1)'
  play(flap, [{ transform: 'translateY(0)' }, { transform: 'translateY(-75%)' }], { duration: D, easing: E })
  play(seal, [{ transform: T }, { transform: 'translate(-50%,calc(-50% - 75cqh))' }], {
    duration: D,
    easing: E,
  })
  play(pocket, [{ transform: 'translateY(0)' }, { transform: 'translateY(70%)' }], {
    duration: D,
    delay: 150,
    easing: E,
  })
  await wait(D + 150)
  env.classList.remove('on')
  env.hidden = true
  seal.hidden = true
}
async function closeEnv() {
  if (!env || !seal || !again) return
  env.hidden = false
  env.classList.add('on')
  seal.hidden = false
  if (still) {
    flap.style.transform = pocket.style.transform = 'none'
    again.style.opacity = '1'
    return
  }
  const D = 2200
  const E = 'cubic-bezier(.45,0,.2,1)'
  play(pocket, [{ transform: 'translateY(70%)' }, { transform: 'translateY(0)' }], { duration: D, easing: E })
  play(flap, [{ transform: 'translateY(-75%)' }, { transform: 'translateY(0)' }], {
    duration: D,
    delay: 250,
    easing: E,
  })
  play(seal, [{ transform: 'translate(-50%,calc(-50% - 75cqh))' }, { transform: T }], {
    duration: D,
    delay: 250,
    easing: E,
  })
  await wait(D + 300)
  breathe(seal)
  play(again, [{ opacity: 0 }, { opacity: 1 }], { duration: 800 })
}
seal?.addEventListener('click', async () => {
  if (seal.dataset.busy) return
  seal.dataset.busy = '1'
  await openEnv()
  delete seal.dataset.busy
})

// ---------------------------------------------------------------- scenes 2 to 4 play when they come into view
const scene = (n) => $(`[data-ca-scene="${n}"]`)
const nextOn = (sc) => {
  const b = sc && $('.ca-next', sc)
  if (b && nextAfter(sc)) b.classList.add('on')
}
// The typed line waits empty until its scene plays.
const typed = $('[data-ca="typed"]')
let typedText = ''
if (typed && !still) {
  typedText = typed.textContent
  typed.textContent = ''
}
const run = {
  async 2(sc) {
    if (!still)
      play($('.ca-bg', sc), [{ opacity: 0.2 }, { opacity: 1 }], {
        duration: 1400,
        easing: 'ease-out',
        fill: 'none',
      })
    const names = $$('.ca-n', sc)
    const amp = $('.ca-amp', sc)
    write(names[0], 1400)
    await wait(900)
    if (amp) {
      appear(amp, 900)
      await wait(500)
      write(names[1], 1500)
      await wait(1300)
    } else await wait(500)
    appear($('.ca-gm', sc), 1000)
    await wait(900)
    nextOn(sc)
  },
  async 3(sc) {
    for (const el of $$('.ca-d', sc)) {
      appear(el, 1300, 'translateY(14px)')
      await wait(900)
    }
    appear($('.ca-pl', sc), 1100)
    await wait(900)
    nextOn(sc)
  },
  async 4(sc) {
    const fr = $('[data-ca="frame"]', sc)
    const tt = $('[data-ca="typed"]', sc)
    if (fr) {
      fr.style.opacity = '1'
      if (!still)
        play(
          fr,
          [
            { opacity: 0, transform: T + ' scale(.94)' },
            { opacity: 1, transform: T },
          ],
          {
            duration: 1500,
            easing: 'ease-out',
          },
        )
    }
    await wait(500)
    write($('[data-ca="mono"]', sc), 1600)
    await wait(1700)
    if (tt && !still) {
      for (const ch of typedText) {
        tt.textContent += ch
        await wait(ch === ' ' ? 90 : 65)
      }
    }
    await wait(2600)
    await closeEnv()
  },
}
const seen = new Set()
const playScene = (sc) => {
  const n = sc.dataset.caScene
  if (seen.has(n)) return
  seen.add(n)
  run[n]?.(sc)
}
const later = $$('.ca-scene').filter((sc) => sc.dataset.caScene !== '1')
if (typeof IntersectionObserver === 'undefined') later.forEach(playScene)
else {
  const io = new IntersectionObserver(
    (es) => es.forEach((e) => e.isIntersecting && e.intersectionRatio >= 0.5 && playScene(e.target)),
    { threshold: [0.5, 0.75] },
  )
  later.forEach((sc) => io.observe(sc))
}

// ---------------------------------------------------------------- Next
// What follows a scene on the page: the next scene, or the couple's next block.
function nextAfter(sc) {
  let el = sc.nextElementSibling
  while (el && !el.matches('section,footer,header')) el = el.nextElementSibling
  return el
}
// Our own smooth scroll (the browser's can be cancelled by snapping); snapping is paused while it runs.
function glide(el) {
  if (!el) return
  const from = scrollY
  const to = el.getBoundingClientRect().top + scrollY
  if (still) return scrollTo(0, to)
  root.style.scrollSnapType = 'none'
  const t0 = performance.now()
  const D = 1100
  const step = (t) => {
    const k = Math.min(1, (t - t0) / D)
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2
    scrollTo(0, from + (to - from) * e)
    if (k < 1) requestAnimationFrame(step)
    else root.style.scrollSnapType = ''
  }
  requestAnimationFrame(step)
}
for (const sc of $$('.ca-scene')) {
  const b = $('.ca-next', sc)
  b?.addEventListener('click', (e) => {
    e.stopPropagation()
    glide(nextAfter(sc))
  })
  // Like a story: once a scene has played, a tap anywhere on it moves to the next one.
  sc.addEventListener('click', (e) => {
    if (b?.classList.contains('on') && !(e.target instanceof Element && e.target.closest('button,input,a')))
      glide(nextAfter(sc))
  })
}

// ---------------------------------------------------------------- Save / THE / Date arrive as the film fades
let revealed = false
async function reveal() {
  if (revealed) return
  revealed = true
  root.classList.remove('ca-locked')
  const first = scene(1)
  if (!first) return
  for (const el of $$('.ca-w', first)) {
    appear(el, 1300)
    await wait(600)
  }
  nextOn(first)
}

// A reminder link that ends in #rsvp goes to the reply form (after the opening, when there is one).
function openFromLink() {
  const el = location.hash === '#rsvp' ? $('#rsvp') : null
  if (el) scrollTo({ top: el.getBoundingClientRect().top + scrollY, behavior: 'auto' })
}
addEventListener('hashchange', openFromLink)

// ---------------------------------------------------------------- the couple's song starts on the tap
const startSong = () => {
  const button = $('[data-lme-song]')
  const audio = $('[data-lme-song-audio]')
  if (button && audio && audio.paused) button.click()
}

// ---------------------------------------------------------------- the opening film
// One tap plays the film; Save / THE / Date then arrive over its last picture (the lilies). No film, or a
// stalled one: the still fades straight to the page. Reduced motion: no opening at all. Timings are the kit's.
const opening = $('#ca-opening')
if (opening && !reduce) {
  root.classList.add('ca-locked')
  scrollTo(0, 0)
  const film = $('video', opening)
  const sealed = $('.ca-still', opening)
  const tip = $('.ca-tip', opening)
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
    const gone = () => {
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
    if (tip) {
      cancelAll(tip)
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
      if (t > IN + 0.02 && sealed) sealed.style.opacity = '0'
      if (film.ended || t >= OUT - 0.35) return end(900)
      // The network stalled: don't keep the guest waiting.
      if (now - moved > 4000) return end(700)
      requestAnimationFrame(watch)
    }
    requestAnimationFrame(watch)
  }
  $('button', opening)?.addEventListener('click', startOpening)
  play(tip, [{ opacity: 1 }, { opacity: 0.5 }, { opacity: 1 }], {
    duration: 2600,
    iterations: Infinity,
    easing: 'ease-in-out',
    fill: 'none',
  })
} else {
  opening?.classList.add('is-gone')
  reveal()
  openFromLink()
}
