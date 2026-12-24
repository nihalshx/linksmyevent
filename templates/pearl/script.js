// Pearl: every motion of the owner's kit page, with its timings. The opening film, the photo and the names
// arriving as the film fades, white petals drifting down, words clearing as they come on screen, the shell
// opening on the date, pearls pouring down and the string appearing bead by bead, the pearls round the closing
// card, and the reply card rising out of its pocket. Nothing moves when the guest prefers reduced motion.
import { prefersReducedMotion } from '@linksmyevent/motion'

const reduce = prefersReducedMotion()
const root = document.documentElement
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s))
const EASE = 'cubic-bezier(.6,0,.2,1)'
const canAnimate = typeof Element !== 'undefined' && 'animate' in Element.prototype
const canWatch = typeof IntersectionObserver !== 'undefined'
const moving = !reduce && canAnimate && canWatch
const play = (el, frames, opts) =>
  el && canAnimate ? el.animate(frames, { fill: 'forwards', easing: EASE, ...opts }) : null
const stop = (el) => el?.getAnimations?.().forEach((a) => a.cancel())
const wait = (ms) => new Promise((r) => setTimeout(r, reduce ? 0 : ms))
const rnd = (a, b) => a + Math.random() * (b - a)
// Scroll this page only. (Scrolling an element into view would also move the website around the phone
// in "Try it live".)
const scrollToEl = (el) => el && scrollTo({ top: el.getBoundingClientRect().top + scrollY, behavior: 'auto' })
// The design's own pictures (petals and pearls made on the fly).
const assets = $('main.page')?.dataset.plAssets ?? ''
const art = (name) => {
  const im = new Image()
  im.src = `${assets}${name}.webp`
  im.alt = ''
  return im
}
// A box over the screen, as wide as the page, that pearls and petals fall through.
const overlay = (name) => {
  const box = document.createElement('div')
  box.className = name
  box.setAttribute('aria-hidden', 'true')
  document.body.appendChild(box)
  return box
}

root.classList.add('pl-js')
if (moving) root.classList.add('pl-move')

// ---------------------------------------------------------------- white pearly petals drift down the page
let drifting = false
function startDrift() {
  if (drifting || !moving) return
  drifting = true
  const box = overlay('pl-drift')
  const one = () => {
    const W = box.offsetWidth
    const H = innerHeight
    const el = art(`fp${1 + Math.floor(Math.random() * 8)}`)
    const s = rnd(0.07, 0.12) * W
    el.style.width = `${s}px`
    box.appendChild(el)
    const x0 = rnd(-0.05, 0.95) * W
    const sway = rnd(0.05, 0.1) * W
    const waves = rnd(1, 1.8)
    const ph = rnd(0, 6.3)
    const r0 = rnd(0, 360)
    const turn = rnd(-120, 120)
    const N = 40
    const frames = []
    for (let k = 0; k <= N; k++) {
      const t = k / N
      const a = ph + t * waves * Math.PI * 2
      const x = (x0 + Math.sin(a) * sway).toFixed(1)
      const y = (-s * 1.3 + (H + s * 2.6) * t).toFixed(1)
      frames.push({
        transform: `translate(${x}px,${y}px) rotate(${(r0 + turn * t).toFixed(1)}deg) rotateX(${(Math.sin(a) * 40).toFixed(1)}deg)`,
        opacity: t < 0.05 ? t / 0.05 : t > 0.9 ? (1 - t) / 0.1 : 1,
        offset: t,
      })
    }
    const gone = () => el.remove()
    el.animate(frames, { duration: rnd(9000, 13000), easing: 'linear', fill: 'both' }).finished.then(
      gone,
      gone,
    )
  }
  for (let i = 0; i < 3; i++) setTimeout(one, i * 900)
  setInterval(() => {
    if (!document.hidden && box.childElementCount < 7) one()
  }, 2100)
}

// ---------------------------------------------------------------- words clear as they come on screen
if (moving) {
  // Three tenths on screen, as in the kit; a block taller than the screen counts by the screen.
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        if (e.intersectionRatio < 0.3 && e.intersectionRect.height < innerHeight * 0.3) continue
        const el = e.target
        io.unobserve(el)
        el.style.opacity = '1'
        play(
          el,
          [
            { opacity: 0, filter: 'blur(6px)', transform: 'translateY(14px)' },
            { opacity: 1, filter: 'blur(0)', transform: 'none' },
          ],
          { duration: 1100, easing: 'ease-out' },
        )
      }
    },
    { threshold: [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3] },
  )
  for (const el of $$('.pl-rv')) io.observe(el)
}

// ---------------------------------------------------------------- the shell opens to show the date
const shell = $('[data-pl="shell"]')
if (shell) {
  const lid = $('[data-pl="lid"]', shell)
  const inside = $('[data-pl="inside"]', shell)
  const tapo = $('[data-pl="tapo"]')
  let shellOpen = false
  const openShell = () => {
    if (shellOpen) return
    shellOpen = true
    shell.setAttribute('aria-expanded', 'true')
    if (tapo) tapo.style.opacity = '0'
    const up = ($('.pl-low', shell)?.offsetHeight ?? 0) * 0.82
    const lifted = `translateY(${-up}px) rotateX(-14deg) scaleY(.96)`
    const lift = play(
      lid,
      [
        { transform: 'translateY(0) rotateX(0deg)' },
        { transform: `translateY(${-up * 0.35}px) rotateX(-8deg)`, offset: 0.35 },
        { transform: lifted },
      ],
      { duration: reduce ? 1 : 1500, easing: 'cubic-bezier(.45,0,.25,1)' },
    )
    if (!lift && lid) lid.style.transform = lifted
    if (inside) inside.style.opacity = '1'
    if (!reduce)
      play(
        inside,
        [
          { opacity: 0, filter: 'blur(6px)', transform: 'translateY(8px)' },
          { opacity: 1, filter: 'blur(0)', transform: 'none' },
        ],
        { duration: 1000, delay: 700, easing: 'ease-out', fill: 'both' },
      )
  }
  shell.addEventListener('click', openShell)
  // The lid bobs three times to invite a tap.
  if (!reduce)
    play(
      lid,
      [{ transform: 'translateY(0)' }, { transform: 'translateY(-1.2%)' }, { transform: 'translateY(0)' }],
      {
        duration: 2400,
        iterations: 3,
        delay: 1200,
        easing: 'ease-in-out',
        fill: 'none',
      },
    )
}

// ---------------------------------------------------------------- pearls pour down, then the string appears
const string = $('[data-pl="string"]')
const loveTitle = $('[data-pl="love"]')
function shower() {
  if (moving) {
    const box = overlay('pl-shower')
    const W = box.offsetWidth
    const H = innerHeight
    let left = 110
    for (let i = 0; i < 110; i++) {
      const el = art(`pearl${2 + Math.floor(Math.random() * 10)}`)
      const s = rnd(0.06, 0.15) * W
      el.style.width = `${s}px`
      box.appendChild(el)
      const x = rnd(-0.05, 0.98) * W
      const y0 = -s - rnd(0, H * 0.6)
      const y1 = H + s
      const dx = rnd(-0.04, 0.04) * W
      const gone = () => {
        el.remove()
        if (--left === 0) box.remove()
      }
      el.animate(
        [{ transform: `translate(${x}px,${y0}px)` }, { transform: `translate(${x + dx}px,${y1}px)` }],
        {
          duration: rnd(1500, 2400),
          delay: rnd(0, 900),
          easing: 'cubic-bezier(.45,0,.8,.6)',
          fill: 'both',
        },
      ).finished.then(gone, gone)
    }
  }
  $$('img', string).forEach((bead, i) => {
    bead.style.opacity = '1'
    if (!reduce)
      play(
        bead,
        [
          { opacity: 0, transform: 'scale(.2)' },
          { opacity: 1, transform: 'scale(1)' },
        ],
        { duration: 400, delay: 1600 + i * 90, easing: 'cubic-bezier(.3,1.6,.5,1)', fill: 'both' },
      )
  })
}
if (string && loveTitle && canWatch) {
  let showered = false
  const lo = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting || showered) continue
        showered = true
        lo.disconnect()
        shower()
      }
    },
    { threshold: 1, rootMargin: '0px 0px -30% 0px' },
  )
  lo.observe(loveTitle)
} else if (string) {
  for (const bead of $$('img', string)) bead.style.opacity = '1'
}

// ---------------------------------------------------------------- pearls round the closing card, bead by bead
const card = $('[data-pl="card-outline"]')
const border = $('[data-pl="border"]')
function bead() {
  border.textContent = ''
  const W = card.offsetWidth
  const H = card.offsetHeight
  const rt = Math.min((W * 0.3 * 100) / 92, W / 2)
  const rb = (W * 0.09 * 100) / 92
  // Walk the rounded outline: top arc, right side, bottom right, bottom, bottom left, left side.
  const pts = []
  const step = 10
  const arc = (cx, cy, r, a0, a1) => {
    const n = Math.max(2, Math.round((Math.abs(a1 - a0) * r) / step))
    for (let i = 0; i < n; i++) {
      const a = a0 + ((a1 - a0) * i) / n
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)])
    }
  }
  const line = (x0, y0, x1, y1) => {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / step))
    for (let i = 0; i < n; i++) pts.push([x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n])
  }
  arc(rt, rt, rt, Math.PI, Math.PI * 1.5)
  line(rt, 0, W - rt, 0)
  arc(W - rt, rt, rt, -Math.PI / 2, 0)
  line(W, rt, W, H - rb)
  arc(W - rb, H - rb, rb, 0, Math.PI / 2)
  line(W - rb, H, rb, H)
  arc(rb, H - rb, rb, Math.PI / 2, Math.PI)
  line(0, H - rb, 0, rt)
  for (const [x, y] of pts) {
    const im = art('pearl11')
    im.style.left = `${x}px`
    im.style.top = `${y}px`
    border.appendChild(im)
  }
  return $$('img', border)
}
if (card && border) {
  let beadsShown = false
  const showBeads = () => {
    if (beadsShown) return
    beadsShown = true
    bead().forEach((im, i) => {
      im.style.opacity = '1'
      if (!reduce)
        play(
          im,
          [
            { opacity: 0, transform: 'translate(-50%,-50%) scale(.2)' },
            { opacity: 1, transform: 'translate(-50%,-50%) scale(1)' },
          ],
          { duration: 350, delay: i * 9, easing: 'cubic-bezier(.3,1.6,.5,1)', fill: 'both' },
        )
    })
  }
  if (canWatch) {
    const co = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        co.disconnect()
        showBeads()
      },
      { threshold: 0.15 },
    )
    co.observe(card)
  } else showBeads()
  addEventListener('resize', () => {
    if (beadsShown) for (const im of bead()) im.style.opacity = '1'
  })
}

// ---------------------------------------------------------------- RSVP: the card rises out of the pocket
const envl = $('[data-pl="envl"]')
const ecard = $('[data-pl="ecard"]')
const sheet = $('[data-pl="sheet"]')
const formCard = $('[data-pl="form"]')
const form = sheet ? $('form[data-rsvp]', sheet) : null
const replyButton = $('[data-pl="reply"]')
const doneLine = $('[data-pl="done"]')
const thanks = $('[data-pl="thanks"]')
let cardY = 0
let sheetOpen = false
let opener = null
function moveCard(to, dur, ease) {
  if (!ecard) return
  stop(ecard)
  const from = cardY
  cardY = to
  if (reduce || !canAnimate) {
    ecard.style.transform = `translateY(${to}%)`
    return
  }
  play(ecard, [{ transform: `translateY(${from}%)` }, { transform: `translateY(${to}%)` }], {
    duration: dur,
    easing: ease || 'cubic-bezier(.3,1.5,.5,1)',
  })
}
if (envl && ecard) {
  const rise = () =>
    setTimeout(() => {
      moveCard(-9, 1100)
      // ...then it bobs gently while it waits.
      if (!reduce)
        setInterval(() => {
          if (sheetOpen) return
          play(
            ecard,
            [
              { transform: `translateY(${cardY}%)` },
              { transform: `translateY(${cardY - 1.6}%)` },
              { transform: `translateY(${cardY}%)` },
            ],
            { duration: 1100, easing: 'ease-in-out' },
          )
        }, 3600)
    }, 400)
  if (canWatch) {
    const rio = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        rio.disconnect()
        rise()
      },
      { threshold: 0.55 },
    )
    rio.observe(envl)
  } else rise()
}
async function openRsvp(e) {
  if (!sheet || sheetOpen) return
  sheetOpen = true
  opener = e?.currentTarget ?? null
  moveCard(-20, 650, 'cubic-bezier(.3,1.4,.5,1)')
  await wait(480)
  formCard?.classList.remove('done')
  sheet.classList.add('on')
  sheet.scrollTop = 0
  if (!reduce)
    play(
      formCard,
      [
        { opacity: 0, transform: 'translateY(30px) scale(.97)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 550, easing: 'cubic-bezier(.2,.8,.2,1)' },
    )
  formCard?.focus({ preventScroll: true })
}
function closeRsvp() {
  if (!sheet || !sheetOpen) return
  sheetOpen = false
  sheet.classList.remove('on')
  moveCard(-9, 800, 'cubic-bezier(.5,0,.3,1)')
  opener?.focus?.({ preventScroll: true })
}
if (sheet && formCard) {
  sheet.setAttribute('role', 'dialog')
  sheet.setAttribute('aria-modal', 'true')
  formCard.tabIndex = -1
  envl?.addEventListener('click', openRsvp)
  replyButton?.addEventListener('click', openRsvp)
  $('[data-pl="close"]', sheet)?.addEventListener('click', closeRsvp)
  sheet.addEventListener('click', (e) => {
    if (e.target === sheet) closeRsvp()
  })
  // Keep the keyboard inside the open form.
  sheet.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || !sheetOpen) return
    const stops = $$(
      'a[href],button:not([disabled]),input:not([disabled]),select,textarea,iframe',
      sheet,
    ).filter((el) => el.offsetParent !== null)
    if (!stops.length) return
    const first = stops[0]
    const last = stops[stops.length - 1]
    if (e.shiftKey && (document.activeElement === first || document.activeElement === formCard)) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  })
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeRsvp()
  })
}
// After the reply is saved: thank the guest in the form, close it, and leave a line on the page.
if (form && formCard && typeof MutationObserver !== 'undefined') {
  new MutationObserver(() => {
    if (form.dataset.sent !== 'true') return
    delete form.dataset.sent
    const coming = form.dataset.coming !== 'no'
    const name = String(form.elements.name?.value ?? '').trim()
    const guests = form.elements.guestCount ? Number(form.elements.guestCount.value) : 0
    const count = coming && guests ? ` (${guests} ${guests === 1 ? 'guest' : 'guests'})` : ''
    if (thanks)
      thanks.textContent = coming
        ? 'Thank you! We can’t wait to celebrate with you.'
        : 'Thank you for letting us know. You will be missed.'
    if (doneLine)
      doneLine.textContent = coming
        ? `Thank you, ${name}. We can’t wait to see you${count}.`
        : `Thank you, ${name}. You will be missed.`
    if (replyButton) replyButton.textContent = 'Change reply'
    if (!sheetOpen) return
    formCard.classList.add('done')
    setTimeout(closeRsvp, 2400)
  }).observe(form, { attributes: true, attributeFilter: ['data-sent'] })
}
// A reminder link that ends in #rsvp opens the reply form (after the opening, when there is one).
function openFromLink() {
  if (location.hash !== '#rsvp' || !sheet) return
  scrollToEl($('#rsvp'))
  openRsvp()
}
addEventListener('hashchange', openFromLink)

// ---------------------------------------------------------------- the photo and the names arrive as the film fades
const coverLines = $$('.pl-crv')
const hideCover = () => {
  if (moving) for (const el of coverLines) el.style.opacity = '0'
}
const showCover = () => {
  startDrift()
  if (!moving) return
  for (const el of [$('[data-pl="photo"]'), $('[data-pl="beads"]')])
    play(el, [{ opacity: 0 }, { opacity: 1 }], {
      duration: 900,
      delay: 250,
      easing: 'ease-out',
      fill: 'both',
    })
  coverLines.forEach((el, i) => {
    el.style.opacity = ''
    play(
      el,
      [
        { opacity: 0, filter: 'blur(6px)', transform: 'translateY(6px)' },
        { opacity: 1, filter: 'blur(0)', transform: 'none' },
      ],
      { duration: 1000, delay: 350 + i * 220, easing: 'ease-out', fill: 'both' },
    )
  })
}

// ---------------------------------------------------------------- the couple's song starts on the tap
const startSong = () => {
  const button = $('[data-lme-song]')
  const audio = $('[data-lme-song-audio]')
  if (button && audio && audio.paused) button.click()
}

// ---------------------------------------------------------------- the opening film
// One tap plays the film; the photo and the names then arrive over its last picture (the open pearl frame
// with an empty panel). No film, or a stalled one: the still fades straight to the page. Reduced motion: no
// opening at all. Timings are the kit's.
const opening = $('#pl-opening')
if (opening && !reduce) {
  root.classList.add('pl-locked')
  hideCover()
  const film = $('video', opening)
  const still = $('.pl-still', opening)
  const tip = $('.pl-tip', opening)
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
    root.classList.remove('pl-locked')
    scrollTo(0, 0)
    showCover()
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
      stop(tip)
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
  if (!opening) {
    hideCover()
    showCover()
  }
  openFromLink()
}
