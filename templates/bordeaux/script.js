// Bordeaux: the motion taken from the owner's kit page, with its own timings: the opening film, the names
// arriving after it, every line coming in from a blur as it reaches the screen (headings with a doubled ghost
// that settles into one), the schedule drawing down its centre line, the dress-code colours popping in, and the
// backgrounds drifting slower than the page. Nothing moves when the guest prefers reduced motion.
import { prefersReducedMotion } from '@linksmyevent/motion'

const root = document.documentElement
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s))
const canAnimate = typeof Element !== 'undefined' && 'animate' in Element.prototype
const canWatch = typeof IntersectionObserver !== 'undefined'
// Without these the page is simply shown, complete and still.
const reduce = prefersReducedMotion() || !canAnimate || !canWatch
const play = (el, frames, opts) =>
  el ? el.animate(frames, { fill: 'forwards', easing: 'cubic-bezier(.6,0,.2,1)', ...opts }) : null
// Scroll this page only. (scrollIntoView would also scroll the website around the phone in "Try it live".)
const scrollToEl = (el) => el && scrollTo({ top: el.getBoundingClientRect().top + scrollY, behavior: 'auto' })
const RISE = 'cubic-bezier(.2,.7,.2,1)'
const SPRING = 'cubic-bezier(.3,1.6,.5,1)'
// Steps of an observer that tells us how much of a block is on screen.
const STEPS = Array.from({ length: 21 }, (_, i) => i / 20)
// A block counts as "on screen" at the kit's share of it, or, when it is taller than the screen, once it
// fills that share of the screen (the kit's blocks are all short; a long reply form is not).
const onScreen = (e, share) =>
  e.isIntersecting && (e.intersectionRatio >= share || e.intersectionRect.height >= innerHeight * share)

if (!reduce) root.classList.add('bx-js')

// ---------------------------------------------------------------- the first screen
const hero = $('.bx-hero')
function heroIn() {
  if (reduce || !hero) return
  $$('.bx-rv', hero).forEach((el, i) => {
    el.style.opacity = '1'
    play(
      el,
      [
        { opacity: 0, filter: 'blur(10px)', transform: 'translateY(10px)' },
        { opacity: 1, filter: 'blur(0)', transform: 'none' },
      ],
      { duration: 1300, delay: 250 + i * 260, easing: RISE, fill: 'both' },
    )
  })
  // The peony zooms very slowly, back and forth; the scroll arrow bobs.
  play($('[data-bx="hero-bg"]', hero), [{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }], {
    duration: 22000,
    iterations: Infinity,
    direction: 'alternate',
    easing: 'ease-in-out',
    fill: 'none',
  })
  play(
    $('.bx-scroll svg', hero),
    [{ transform: 'translateY(0)' }, { transform: 'translateY(5px)' }, { transform: 'translateY(0)' }],
    { duration: 1800, iterations: Infinity, easing: 'ease-in-out', fill: 'none' },
  )
}

if (!reduce) {
  // ---------------------------------------------------------------- reveals as you scroll
  // A heading comes in from a blur with a faint doubled ghost above and below that settles into one.
  const ghost = (el) => {
    const style = getComputedStyle(el)
    const c = style.color.replace('rgb(', 'rgba(').replace(')', ',.35)')
    return play(
      el,
      [
        {
          opacity: 0,
          filter: 'blur(8px)',
          textShadow: `0 -.42em 0 ${c}, 0 .42em 0 ${c}`,
          letterSpacing: '.12em',
        },
        {
          opacity: 1,
          filter: 'blur(0)',
          textShadow: '0 0 0 rgba(0,0,0,0), 0 0 0 rgba(0,0,0,0)',
          letterSpacing: style.letterSpacing,
        },
      ],
      { duration: 1500, easing: RISE },
    )
  }
  const seen = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (!onScreen(e, 0.35)) return
        const el = e.target
        seen.unobserve(el)
        el.style.opacity = '1'
        if (el.classList.contains('bx-ghost')) ghost(el)
        else
          play(
            el,
            [
              { opacity: 0, filter: 'blur(6px)', transform: 'translateY(14px)' },
              { opacity: 1, filter: 'blur(0)', transform: 'none' },
            ],
            { duration: 1100, easing: 'ease-out' },
          )
      }),
    { threshold: STEPS },
  )
  $$('.page .bx-rv').forEach((el) => {
    if (!el.closest('.bx-hero')) seen.observe(el)
  })

  // ---------------------------------------------------------------- the schedule draws down
  // The line, then each dot and its event in turn, as the line reaches it. Three events take 2.4 s, as in the
  // kit; more events keep that pace.
  const tl = $('[data-bx="tl"]')
  if (tl) {
    const drawn = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!onScreen(e, 0.25)) return
          drawn.disconnect()
          const events = $$('.bx-ev', tl)
          const total = 800 * Math.max(1, events.length)
          const height = tl.clientHeight || 1
          play($('.bx-line', tl), [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], {
            duration: total,
            easing: 'cubic-bezier(.4,0,.2,1)',
          })
          events.forEach((ev) => {
            const dot = $('.bx-dot', ev)
            const card = $('.bx-card', ev)
            const at = (dot ? dot.offsetTop / height : 0) * total
            play(dot, [{ transform: 'scale(0)' }, { transform: 'scale(1)' }], {
              duration: 500,
              delay: at,
              easing: SPRING,
            })
            const side = ev.classList.contains('bx-l') ? -1 : 1
            play(
              card,
              [
                { opacity: 0, transform: `translateX(${side * 18}px)`, filter: 'blur(5px)' },
                { opacity: 1, transform: 'none', filter: 'blur(0)' },
              ],
              { duration: 1000, delay: at + 120, easing: 'ease-out' },
            )
          })
        }),
      { threshold: STEPS },
    )
    drawn.observe(tl)
  }

  // ---------------------------------------------------------------- the dress-code colours pop in one by one
  const sw = $('[data-bx="sw"]')
  if (sw) {
    const popped = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return
          popped.disconnect()
          $$('span', sw).forEach((s, i) =>
            play(s, [{ transform: 'scale(0)' }, { transform: 'scale(1)' }], {
              duration: 700,
              delay: i * 160,
              easing: SPRING,
            }),
          )
        }),
      { threshold: 0.6 },
    )
    popped.observe(sw)
  }

  // ---------------------------------------------------------------- parallax
  // The petals and satin drift a little slower than the page; the peony of the first screen moves at 35% of
  // the scroll.
  const bgs = $$('.bx-sec .bx-bg').filter((b) => b.dataset.bx !== 'hero-bg')
  const par = $('[data-bx="par"]')
  let ticking = false
  const parallax = () => {
    ticking = false
    const vh = innerHeight
    bgs.forEach((b) => {
      const r = b.parentNode.getBoundingClientRect()
      if (r.bottom < -50 || r.top > vh + 50) return
      const k = (r.top + r.height / 2 - vh / 2) / vh
      b.style.transform = `translateY(${(-k * 7).toFixed(2)}%)`
    })
    if (hero && par) {
      const hr = hero.getBoundingClientRect()
      if (hr.bottom > 0) par.style.transform = `translateY(${(-hr.top * 0.35).toFixed(1)}px)`
    }
  }
  addEventListener(
    'scroll',
    () => {
      if (ticking) return
      ticking = true
      requestAnimationFrame(parallax)
    },
    { passive: true },
  )
  parallax()

  // ---------------------------------------------------------------- reply sent: the thank-you fades in from a blur
  const form = $('form[data-rsvp]')
  const thanks = form && $('[data-rsvp-status]', form)
  if (form && thanks && typeof MutationObserver !== 'undefined') {
    new MutationObserver(() => {
      if (form.dataset.sent !== 'true') return
      play(
        thanks,
        [
          { opacity: 0, filter: 'blur(8px)', transform: 'translateY(12px)' },
          { opacity: 1, filter: 'blur(0)', transform: 'none' },
        ],
        { duration: 900, easing: 'ease-out', fill: 'none' },
      )
    }).observe(form, { attributes: true, attributeFilter: ['data-sent'] })
  }
}

// A reminder link that ends in #rsvp goes to the guest form (after the opening, when there is one).
function goFromLink() {
  if (location.hash === '#rsvp') scrollToEl($('#rsvp'))
}
addEventListener('hashchange', goFromLink)

// ---------------------------------------------------------------- the couple's song starts on the tap
const startSong = () => {
  const button = $('[data-lme-song]')
  const audio = $('[data-lme-song-audio]')
  if (button && audio && audio.paused) button.click()
}

// ---------------------------------------------------------------- the opening film
// One tap plays the film; the live names then arrive over its last picture. No film, or a stalled one:
// the still fades straight to the page. Reduced motion: no opening at all. Timings are the kit's.
const opening = $('#bx-opening')
if (opening && !reduce) {
  root.classList.add('bx-locked')
  const film = $('video', opening)
  const still = $('.bx-still', opening)
  const tip = $('.bx-tip', opening)
  // The seconds of the film to play; the file itself is untouched.
  const [IN, OUT] = (film?.dataset.cut ?? '0 0').split(' ').map(Number)
  let started = false
  let revealed = false
  if (film && IN) {
    if (film.readyState) film.currentTime = IN
    else film.addEventListener('loadedmetadata', () => (film.currentTime = IN), { once: true })
  }
  const reveal = () => {
    if (revealed) return
    revealed = true
    root.classList.remove('bx-locked')
    scrollTo(0, 0)
    heroIn()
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
      goFromLink()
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
      tip.getAnimations?.().forEach((a) => a.cancel())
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
  heroIn()
  goFromLink()
}
