// Nacre: the motion taken from the owner's kit page, with its own timings: the opening film, the cover lines
// arriving after it, the booklet pages that pin while the next slides over, the blocks that fade and rise in,
// the scratch oval, the double-line frame around the dress code and the reply envelope.
// Nothing moves when the guest prefers reduced motion.
import { prefersReducedMotion } from '@linksmyevent/motion'

const reduce = prefersReducedMotion()
const root = document.documentElement
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s))
const EASE = 'cubic-bezier(.6,0,.2,1)'
const canAnimate = typeof Element !== 'undefined' && 'animate' in Element.prototype
const play = (el, frames, opts) =>
  el && canAnimate ? el.animate(frames, { fill: 'forwards', easing: EASE, ...opts }) : null
const wait = (ms) => new Promise((done) => setTimeout(done, ms))
// Scroll this page only. (scrollIntoView would also scroll the website around the phone in "Try it live".)
const scrollToEl = (el) => el && scrollTo({ top: el.getBoundingClientRect().top + scrollY, behavior: 'auto' })

root.classList.add('nc-js')

// ---------------------------------------------------------------- stacked pages
// Each page pins once its end is on screen, and the next one slides up over it.
const pages = $$('.page > section, .page > header, .page > footer')
const stack = () =>
  pages.forEach((el, i) => {
    el.style.zIndex = String(i + 1)
    el.style.top = `${Math.min(0, innerHeight - el.offsetHeight)}px`
  })
stack()
addEventListener('resize', stack)
if (typeof ResizeObserver !== 'undefined') {
  const watcher = new ResizeObserver(stack)
  pages.forEach((el) => watcher.observe(el))
}

// ---------------------------------------------------------------- blocks fade and rise in
const blocks = $$('.nc-rv')
if (reduce || typeof IntersectionObserver === 'undefined') blocks.forEach((el) => el.classList.add('on'))
else {
  const seen = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (!e.isIntersecting) return
        e.target.classList.add('on')
        seen.unobserve(e.target)
      }),
    { threshold: 0.12 },
  )
  blocks.forEach((el) => seen.observe(el))
}

// ---------------------------------------------------------------- cover lines arrive
const coverLines = $$('.nc-cover [data-in]')
const hideCover = () => {
  if (!reduce && canAnimate) for (const el of coverLines) el.style.opacity = '0'
}
const riseCover = () => {
  if (reduce || !canAnimate) return
  coverLines.forEach((el, i) =>
    play(
      el,
      [
        { opacity: 0, transform: 'translateY(10px)', filter: 'blur(3px)' },
        { opacity: 1, transform: 'none', filter: 'blur(0)' },
      ],
      { duration: 1100, delay: 200 + i * 180, easing: 'cubic-bezier(.2,.7,.2,1)' },
    ),
  )
}

// ---------------------------------------------------------------- dress code: the double-line notched frame
const arch = $('[data-nc="arch"]')
const archSvg = arch && $('svg', arch)
if (arch && archSvg) {
  const drawArch = () => {
    const W = arch.clientWidth
    const H = arch.clientHeight
    if (!W || !H) return
    const line = (o) => {
      const x0 = o
      const x1 = W - o
      const y0 = o
      const y1 = H - o
      const n = 18
      const cx = (x0 + x1) / 2
      const sh = 46
      return `M${x0} ${y0 + sh + n} l${n} 0 l0 ${-n} C${x0 + n + 30} ${y0 + sh - n} ${cx - 70} ${y0 + 12} ${cx - 22} ${y0 + 10} Q${cx} ${y0 - 2} ${cx} ${y0} Q${cx} ${y0 - 2} ${cx + 22} ${y0 + 10} C${cx + 70} ${y0 + 12} ${x1 - n - 30} ${y0 + sh - n} ${x1 - n} ${y0 + sh - n} l0 ${n} l${n} 0 L${x1} ${y1 - n} l${-n} 0 l0 ${n} L${x0 + n} ${y1} l0 ${-n} l${-n} 0 Z`
    }
    archSvg.setAttribute('viewBox', `0 0 ${W} ${H}`)
    archSvg.innerHTML = `<g fill="none" stroke="#4E5468" stroke-opacity=".55" stroke-width="1"><path d="${line(1)}"/><path d="${line(7)}"/></g>`
  }
  drawArch()
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(drawArch).observe(arch)
}

// ---------------------------------------------------------------- scratch to reveal
// Rub the oval to wipe off the pearl coating; past 45% cleared, the rest fades away. Enter or Space clears it.
const coat = $('[data-nc="scratch"]')
const pen = coat?.getContext?.('2d')
if (coat && pen) {
  coat.hidden = false
  coat.tabIndex = 0
  coat.setAttribute('role', 'button')
  coat.setAttribute('aria-label', 'Scratch to reveal the photo')
  let scratched = false
  const paintCoat = () => {
    const r = coat.getBoundingClientRect()
    if (!r.width || !r.height) return
    const dpr = Math.min(2, devicePixelRatio || 1)
    coat.width = Math.round(r.width * dpr)
    coat.height = Math.round(r.height * dpr)
    const g = pen.createLinearGradient(0, 0, coat.width, coat.height)
    g.addColorStop(0, '#f6efe6')
    g.addColorStop(0.5, '#ece0d3')
    g.addColorStop(1, '#f4ebe1')
    pen.globalCompositeOperation = 'source-over'
    pen.fillStyle = g
    pen.fillRect(0, 0, coat.width, coat.height)
    pen.fillStyle = '#7d6f62'
    pen.textAlign = 'center'
    pen.textBaseline = 'middle'
    pen.font = `${Math.round(coat.width * 0.13)}px ${getComputedStyle(coat).fontFamily}`
    pen.fillText('Scratch', coat.width / 2, coat.height * 0.45)
    pen.fillText('to reveal', coat.width / 2, coat.height * 0.58)
  }
  document.fonts?.ready.then(() => {
    if (!scratched) paintCoat()
  })
  paintCoat()
  // The oval takes its size once the page is laid out; paint again if it was not ready or has changed.
  if (typeof ResizeObserver !== 'undefined')
    new ResizeObserver(() => {
      if (!scratched) paintCoat()
    }).observe(coat)
  let down = false
  let last = null
  let moves = 0
  const checkDone = () => {
    if (!coat.width || !coat.height) return
    const d = pen.getImageData(0, 0, coat.width, coat.height).data
    let clear = 0
    let n = 0
    for (let i = 3; i < d.length; i += 64) {
      n++
      if (d[i] < 40) clear++
    }
    if (clear / n > 0.45) coat.classList.add('done')
  }
  const scratchAt = (e) => {
    const r = coat.getBoundingClientRect()
    const k = coat.width / r.width
    const x = (e.clientX - r.left) * k
    const y = (e.clientY - r.top) * k
    pen.globalCompositeOperation = 'destination-out'
    pen.lineCap = 'round'
    pen.lineJoin = 'round'
    pen.lineWidth = coat.width * 0.16
    pen.beginPath()
    if (last) pen.moveTo(last[0], last[1])
    else pen.moveTo(x, y)
    pen.lineTo(x + 0.1, y + 0.1)
    pen.stroke()
    last = [x, y]
    scratched = true
    if (++moves % 12 === 0) checkDone()
  }
  coat.addEventListener('pointerdown', (e) => {
    down = true
    last = null
    coat.setPointerCapture?.(e.pointerId)
    scratchAt(e)
  })
  coat.addEventListener('pointermove', (e) => {
    if (down) scratchAt(e)
  })
  const lift = () => {
    if (!down) return
    down = false
    last = null
    checkDone()
  }
  coat.addEventListener('pointerup', lift)
  coat.addEventListener('pointercancel', lift)
  coat.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    scratched = true
    coat.classList.add('done')
  })
}

// ---------------------------------------------------------------- the reply envelope and its form
// Tap the envelope: the lace flap turns up on its hinge, the envelope settles lower and smaller, the form
// opens below.
const env = $('[data-nc="env"]')
const formWrap = $('[data-nc="form"]')
let envOpen = false
const openEnvelope = async (byTap) => {
  if (!env || !formWrap || envOpen) return
  envOpen = true
  env.setAttribute('aria-expanded', 'true')
  if (byTap && !reduce) {
    play($('[data-nc="flap"]', env), [{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(-180deg)' }], {
      duration: 900,
    })
    await wait(700)
    play(env, [{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(70px) scale(.8)' }], {
      duration: 800,
    })
  }
  formWrap.classList.add('open')
  const hint = $('.nc-taphint', env)
  if (hint) hint.style.opacity = '0'
  setTimeout(() => $('input[name="name"]', formWrap)?.focus({ preventScroll: true }), reduce ? 0 : 900)
}
env?.addEventListener('click', () => openEnvelope(true))
// A reminder link that ends in #rsvp opens the form (after the opening, when there is one).
function openFromLink() {
  if (location.hash !== '#rsvp' || !formWrap) return
  scrollToEl($('#rsvp'))
  openEnvelope(false)
}
addEventListener('hashchange', openFromLink)

// ---------------------------------------------------------------- the couple's song starts on the tap
const startSong = () => {
  const button = $('[data-lme-song]')
  const audio = $('[data-lme-song-audio]')
  if (button && audio && audio.paused) button.click()
}

// ---------------------------------------------------------------- the opening film
// One tap plays the film; the live names then arrive over its last picture. No film, or a stalled one:
// the still fades straight to the page. Reduced motion: no opening at all. Timings are the kit's.
const opening = $('#nc-opening')
if (opening && !reduce) {
  root.classList.add('nc-locked')
  hideCover()
  const film = $('video', opening)
  const still = $('.nc-still', opening)
  const mono = $('.nc-mono', opening)
  const tip = $('.nc-tip', opening)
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
    root.classList.remove('nc-locked')
    scrollTo(0, 0)
    stack()
    riseCover()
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
    reveal()
    const gone = () => {
      removeEventListener('resize', placeMono)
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
      // The network stalled: don't keep the guest waiting.
      if (now - moved > 4000) return end(700)
      requestAnimationFrame(watch)
    }
    requestAnimationFrame(watch)
  }
  placeMono()
  addEventListener('resize', placeMono)
  $('button', opening)?.addEventListener('click', startOpening)
  play(tip, [{ opacity: 1 }, { opacity: 0.5 }, { opacity: 1 }], {
    duration: 2600,
    iterations: Infinity,
    easing: 'ease-in-out',
    fill: 'none',
  })
} else {
  opening?.classList.add('is-gone')
  if (!opening) {
    hideCover()
    riseCover()
  }
  openFromLink()
}
