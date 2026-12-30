// Painted Lotus: the owner's kit (30 Dec 2026). This is the kit's app.js with the kit's numbers. The first half fits
// the couple's words into the kit's page (name sizes, the countdown, the reply's card). The second half is the kit's
// movement: the petals that fall and bob, the lace heart that sways, the opening film, the names that write
// themselves in, and everything that arrives as the guest scrolls. The motion presets cover none of these, so none
// is used. With less motion there is no opening and nothing moves.
import { prefersReducedMotion } from '@linksmyevent/motion'
import { gsap, ScrollTrigger } from '@linksmyevent/motion/scroll'

const root = document.documentElement
const one = (s, r = document) => r.querySelector(s)
const all = (s, r = document) => Array.from(r.querySelectorAll(s))
const still = prefersReducedMotion()
const topOf = (el) => el.getBoundingClientRect().top + scrollY
const stage = one('.lo-stage')
const cover = one('.lo-cover-in')
const names = all('.lo-cover-in .lo-names span:not(.lo-amp)').map((s) => s.textContent ?? '')

// ---------------------------------------------------------------- the couple's words
// The lace heart holds the first letter of each name when there is no photo, whatever its script.
const first = (s) =>
  typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter().segment(s)][0]?.segment : s[0]
all('.lo-heart .lo-i').forEach((e, i) => {
  e.textContent = first(names[i] ?? '') ?? ''
})
root.classList.toggle('lo-tall', /[\u0900-\u0D7F]/.test(names.join('')))

/* The kit's four loops. Designs carry no CSS keyframes, so each runs here with the kit's own stops and times. */
const loops = typeof Element.prototype.animate === 'function' && !still
const secs = (e, name, fallback) =>
  (parseFloat(getComputedStyle(e).getPropertyValue(name)) || fallback) * 1000
/* a few painted petals fall slowly across the cover (the kit's "fall") */
const FALL = [
  { offset: 0, transform: 'none', opacity: 0 },
  { offset: 0.06, opacity: 1 },
  { offset: 0.25, transform: 'translate(18px,28cqh) rotate(80deg)' },
  { offset: 0.5, transform: 'translate(-14px,56cqh) rotate(170deg)' },
  { offset: 0.75, transform: 'translate(20px,84cqh) rotate(250deg)' },
  { offset: 0.92, opacity: 1 },
  { offset: 1, transform: 'translate(0,112cqh) rotate(350deg)', opacity: 0 },
]
/* petals bob on the pond round the lace heart (the kit's "bob"), each from its own point */
const BOB = [{ transform: 'none' }, { transform: 'translate(12px,-9px) rotate(18deg)' }]
/* the lace heart sways gently for ever (the kit's "sway") */
const SWAY = [{ rotate: '-1.6deg' }, { rotate: '1.6deg' }]
if (loops) {
  all('.lo-drift img').forEach((e) =>
    e.animate(FALL, { duration: secs(e, '--d', 20), delay: secs(e, '--y', 0), iterations: Infinity }),
  )
  all('.lo-float img').forEach((e, i) =>
    e.animate(BOB, {
      duration: 6000,
      delay: [0, -2000, -4000, -3000][i] ?? 0,
      easing: 'ease-in-out',
      iterations: Infinity,
      direction: 'alternate',
    }),
  )
  one('.lo-heart')?.animate(SWAY, {
    duration: 7000,
    easing: 'ease-in-out',
    iterations: Infinity,
    direction: 'alternate',
  })
}
/* the soft light behind the cover's words comes up as they are written (the kit's "glow") */
const glow = () => {
  if (loops)
    cover.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 1400,
      fill: 'both',
      pseudoElement: '::before',
    })
}

/* (ours) Where the kit's pictures are, so that words can be kept clear of them.
   The two flowers on the plate: boxes [top, bottom, left, right] as parts of the plate. */
const FLOWERS = [
  [0.72, 0.76, 0.144, 0.271],
  [0.76, 0.8, 0.103, 0.344],
  [0.2, 0.24, 0.72, 0.802],
  [0.24, 0.28, 0.744, 0.777],
]
const lines = (e) => {
  const range = document.createRange()
  range.selectNodeContents(e)
  return [...range.getClientRects()].filter((c) => c.width > 0)
}
const onFlowers = (e, dish) => {
  const d = dish.getBoundingClientRect()
  return lines(e).some((c) =>
    FLOWERS.some(
      ([t, b, l, r]) =>
        c.bottom - c.height * 0.2 > d.top + t * d.height &&
        c.top + c.height * 0.2 < d.top + b * d.height &&
        c.right > d.left + l * d.width &&
        c.left < d.left + r * d.width,
    ),
  )
}
/* The dove that brings the letter: how far down it reaches, in twelve columns from left to right, as parts of its
   height. A wide heading starts under it. */
const DOVE = [0.993, 0.95, 0.802, 0.758, 0.798, 0.84, 0.881, 0.896, 0.928, 0.978, 0.998, 0.997]
const clearDove = () => {
  const dove = one('.lo-story .lo-dove')
  const h = dove && one('h2', dove.parentNode)
  if (!h?.offsetParent) return
  h.style.paddingTop = ''
  for (let pass = 0; pass < 3; pass++) {
    const hr = h.getBoundingClientRect()
    let need = 0
    for (const c of lines(h)) {
      const left = h.offsetLeft + c.left - hr.left
      const top = h.offsetTop + c.top - hr.top + c.height * 0.2
      DOVE.forEach((reach, i) => {
        const l = dove.offsetLeft + (i / 12) * dove.offsetWidth
        if (left + c.width > l && left < l + dove.offsetWidth / 12)
          need = Math.max(need, dove.offsetTop + reach * dove.offsetHeight - top)
      })
    }
    if (need <= 0) break
    h.style.paddingTop = parseFloat(getComputedStyle(h).paddingTop) + Math.ceil(need) + 'px'
  }
}
/* The flower laid on the corner of each place's card: how high it reaches above the card's lower edge (in rem),
   in steps of half a rem in from the card's side. A wide last button gets room above it. */
const SPRIGS = {
  peony: [
    [2.6, 2.8, 3, 3, 2.9, 2.8, 2.8, 2.5, 2, 1],
    [2.6, 2.9, 2.9, 3, 2.9, 2.9, 2.6, 2.3, 0.5, 0.3, 0.1],
  ],
  lily: [
    [3.6, 3.4, 3, 3.4, 2.9, 3.1, 2.9, 2.7, 2.7, 2.3, 0.2],
    [2.5, 3.2, 3, 3.9, 4, 2.8, 2.8, 2, 1.8, 1.2, 0.7],
  ],
  sweetpea: [
    [4.2, 4, 5.2, 5, 4.6, 3.7, 3.6, 3.8, 3.7, 1.9, 1.6],
    [4.8, 5, 4.2, 4.4, 5, 5.1, 5, 4.1, 3, 2.9],
  ],
}
const clearSprigs = () => {
  const rem = parseFloat(getComputedStyle(root).fontSize)
  all('.lo-card').forEach((card) => {
    card.style.paddingBottom = ''
    const sprig = one('.lo-sprig', card)
    const kind = sprig && Object.keys(SPRIGS).find((k) => sprig.src.includes(`/${k}.`))
    if (!kind || !card.offsetParent) return
    const onLeft = sprig.offsetLeft < card.clientWidth / 2
    const reach = SPRIGS[kind][onLeft ? 1 : 0]
    const box = card.getBoundingClientRect()
    let need = 0
    all('.lo-acts .lo-btn', card).forEach((btn) => {
      const r = btn.getBoundingClientRect()
      const inside = Math.max(0, Math.floor((onLeft ? r.left - box.left : box.right - r.right) / rem / 0.5))
      const high = Math.max(0, ...reach.slice(inside)) * rem
      need = Math.max(need, high - (box.bottom - r.bottom))
    })
    if (need > 0)
      card.style.paddingBottom = parseFloat(getComputedStyle(card).paddingBottom) + Math.ceil(need) + 'px'
  })
}

/* names shrink until they fit their space, whatever their length or script */
const fit = () => {
  const hs = parseFloat(getComputedStyle(root).getPropertyValue('--hs')) || 1
  for (const [sel, max, room] of [
    [
      '.lo-cover-in .lo-names',
      124,
      () =>
        cover.clientHeight -
        [...cover.children].reduce((a, e) => a + (e.matches('.lo-names') ? 10 : e.offsetHeight + 8), 0),
    ],
    ['.lo-opening .lo-names', 124, () => stage.clientHeight * 0.4],
    [
      '.lo-with .lo-names',
      92,
      () => {
        const o = one('.lo-with .lo-on')
        return o.clientHeight - o.firstElementChild.offsetHeight - 6
      },
    ],
    [
      '.lo-closing .lo-names',
      112,
      () => {
        const y = one('.lo-bye')
        return (
          y.clientHeight -
          [...y.children].reduce((a, e) => a + (e.matches('.lo-names') ? 12 : e.offsetHeight), 0)
        )
      },
    ],
  ]) {
    const e = one(sel)
    if (!e?.offsetParent) continue
    e.classList.remove('lo-line')
    e.classList.add('lo-two')
    const probe = document.createElement('span')
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap'
    e.append(probe)
    const list = names.join(' ').split(/\s+/)
    let s = max * hs
    const box = () => e.clientWidth - s * 0.34
    const put = (v) => {
      s = v
      e.style.fontSize = v + 'px'
    }
    put(s)
    while (
      s > 18 &&
      (e.offsetHeight > room() || list.some((t) => ((probe.textContent = t), probe.offsetWidth > box())))
    )
      put(s - 2)
    probe.remove()
  }
  // (ours) No picture lies over words. The kit was drawn with short names, so three small guards follow; none of
  // them does anything on a page like the kit's sample.
  // Long names on the plate step down until they are clear of the two flowers laid on it.
  const dish = one('.lo-dish')
  const plate = dish && one('.lo-names', dish)
  if (plate?.offsetParent) {
    let s = parseFloat(plate.style.fontSize)
    while (s > 18 && onFlowers(plate, dish)) plate.style.fontSize = (s -= 2) + 'px'
  }
  clearDove()
  clearSprigs()
  // The kit was drawn with short function names. A long word steps down until it stays whole.
  all('.lo-fn h3').forEach((h) => {
    h.style.fontSize = ''
    let s = parseFloat(getComputedStyle(h).fontSize)
    const least = s * 0.6
    const words = (h.textContent ?? '').split(/\s+/)
    const probe = document.createElement('span')
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap'
    h.append(probe)
    while (
      s > least &&
      words.some((t) => ((probe.textContent = t), probe.offsetWidth > h.clientWidth - s * 0.3))
    ) {
      s -= 1
      h.style.fontSize = s + 'px'
    }
    probe.remove()
  })
}

/* countdown */
{
  const sec = one('.lo-countdown')
  const when = sec ? Date.parse(sec.dataset.loClock ?? '') : NaN
  if (sec && Number.isFinite(when)) {
    const clock = all('.lo-n', sec)
    all('.lo-hms', sec).forEach((d) => (d.hidden = false))
    let tick = 0
    const count = () => {
      const s = Math.floor((when - Date.now()) / 1000)
      if (s <= 0) {
        clearInterval(tick)
        sec.remove()
        ScrollTrigger.refresh()
        return
      }
      ;[s / 86400, (s / 3600) % 24, (s / 60) % 60, s % 60].forEach((v, i) => {
        const t = String(Math.floor(v)).padStart(i ? 2 : 1, '0')
        if (clock[i].textContent !== t) clock[i].textContent = t
      })
    }
    count()
    tick = setInterval(count, 1000)
  }
}

/* reply. Linksmyevent saves it and marks the form; then the kit's card takes the form's place. */
{
  const form = one('form[data-rsvp]')
  const done = one('.lo-done')
  if (form && done && typeof MutationObserver !== 'undefined') {
    form.addEventListener('change', () => ScrollTrigger.refresh())
    const saved = () => {
      const yes = all('input[type=radio]:checked', form).some(
        (r) => r.value === 'coming' || r.value === 'yes',
      )
      form.hidden = true
      one('.lo-doneText', done).textContent = yes ? 'We can\u2019t wait to see you.' : 'We will miss you.'
      done.hidden = false
      done.focus({ preventScroll: true })
      // The kit brings the card to the middle of the screen. Only this page scrolls.
      scrollTo({ top: topOf(done) - (innerHeight - done.offsetHeight) / 2, behavior: 'instant' })
      ScrollTrigger.refresh()
    }
    // The page's own script marks the form once the reply is saved; a changed reply is saved the same way.
    let was = form.dataset.sent
    new MutationObserver(() => {
      if (form.dataset.sent === 'true' && (was !== 'true' || !form.hidden)) saved()
      was = form.dataset.sent
    }).observe(form, { attributes: true, attributeFilter: ['data-sent'] })
    form.addEventListener('submit', () => delete form.dataset.sent, true)
    one('.lo-again', done).addEventListener('click', () => {
      done.hidden = true
      form.hidden = false
      form.elements.name?.focus()
      ScrollTrigger.refresh()
    })
  }
}

/* photos: the arrow keys move the reel; a tap opens Linksmyevent's viewer */
one('.lo-reel')?.addEventListener('keydown', (e) => {
  const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
  if (k) {
    e.preventDefault()
    e.currentTarget.scrollBy({
      left: k * e.currentTarget.clientWidth * 0.74,
      behavior: still ? 'auto' : 'smooth',
    })
  }
})
// (ours) The viewer opens from the photo itself. A frame opened from the keyboard, or tapped on its carving, passes
// the tap on to its photo.
all('.lo-reel button').forEach((b) =>
  b.addEventListener('click', (e) => {
    if (e.target === b) one('.lo-ph', b)?.click()
  }),
)

// A link that ends in #rsvp (a reminder) goes to the reply, after the opening when there is one. Only this page
// scrolls: scrollIntoView would also move the website around the phone in "Try it live". The reply card sits low in
// its painted scene, so the page stops just above its bow.
function goFromLink() {
  const id = location.hash.slice(1)
  const el = id && document.getElementById(id)
  if (!el) return
  const sheet = id === 'rsvp' && one('.lo-sheet', el)
  scrollTo({ top: sheet ? topOf(sheet) - 170 : topOf(el), behavior: 'auto' })
}
addEventListener('hashchange', goFromLink)

/* start */
const opening = one('.lo-opening')
const shut = one('.lo-shut')
let film = one('.lo-film')
// The film opening. It is left out with less motion, in the couple's preview, and on a page reloaded part-way down.
const willOpen = Boolean(stage && cover && opening && shut && film && !still && scrollY <= 200)
if (!willOpen) {
  film?.remove()
  film = null
  opening?.remove()
  shut?.remove()
  stage?.classList.add('lo-opened')
} else {
  cover.style.visibility = 'hidden'
  root.classList.add('lo-locked')
  if (history.scrollRestoration) history.scrollRestoration = 'manual'
  scrollTo(0, 0)
}
fit()
document.fonts?.ready.then(fit)
document.fonts?.addEventListener?.('loadingdone', fit)
addEventListener('load', fit)
let lw = innerWidth
addEventListener('resize', () => {
  if (innerWidth !== lw) {
    lw = innerWidth
    fit()
  }
})

if (still || !stage || !cover) {
  if (location.hash) goFromLink()
} else {
  gsap.registerPlugin(ScrollTrigger)
  const write = gsap
    .timeline({ paused: true, onComplete: scrollMotion })
    .add(() => {
      cover.style.visibility = ''
      stage.classList.add('lo-opened')
      cover.classList.add('lo-lit')
      glow()
      root.classList.remove('lo-locked')
    }, 0)
    .from(
      '.lo-cover-in .lo-names',
      { clipPath: 'inset(-20% 100% -20% -8%)', duration: 1.6, ease: 'power1.inOut' },
      0,
    )
    .from(
      '.lo-cover-in .lo-hosts,.lo-cover-in .lo-tagline,.lo-cover-in .lo-date',
      { autoAlpha: 0, y: 10, filter: 'blur(6px)', stagger: 0.18, duration: 0.8 },
      0.5,
    )
    .from('.lo-drift', { opacity: 0, duration: 1.5 }, 0.6)
  if (!willOpen) {
    write.progress(1)
    if (location.hash) goFromLink()
  } else {
    const open = one('.lo-open', opening)
    opening.classList.add('lo-on')
    gsap
      .timeline({ delay: 0.3 })
      .from(
        '.lo-opening .lo-names',
        { clipPath: 'inset(-20% 100% -20% -8%)', duration: 1.6, ease: 'power1.inOut' },
        0,
      )
      .from(open, { opacity: 0, y: 12, duration: 0.9, ease: 'power2.out' }, 0.9)
    open.addEventListener(
      'click',
      () => {
        gsap.to(opening, { autoAlpha: 0, duration: 0.5, onComplete: () => opening.remove() })
        playFilm()
      },
      { once: true },
    )

    /* the film: the petals are gone at 6s and the names write in; its last frame is the cover underneath, so it simply fades away */
    function playFilm() {
      let named = false
      let over = false
      const name = () => {
        if (!named) {
          named = true
          write.play()
        }
      }
      const end = () => {
        if (over) return
        over = true
        shut.remove()
        name()
        gsap.to(film, {
          autoAlpha: 0,
          duration: 0.6,
          onComplete: () => {
            film.remove()
            if (location.hash) goFromLink()
          },
        })
      }
      const fail = () => {
        if (over) return
        over = true
        film.remove()
        coded()
      }
      film.muted = true
      film.addEventListener('timeupdate', () => {
        if (film.currentTime > 6) name()
        if (film.currentTime > 7.25) end()
      })
      film.addEventListener('ended', end, { once: true })
      film.addEventListener('error', fail, { once: true })
      const guard = setTimeout(() => film.currentTime < 0.1 && fail(), 5000)
      film.addEventListener('playing', () => clearTimeout(guard), { once: true })
      film.play().catch(fail)
      setTimeout(end, 13000) /* never leave a guest waiting on a stalled film */
      // a second tap plays it 2.5 times faster
      setTimeout(() => stage.addEventListener('click', () => (film.playbackRate = 2.5)), 300)
    }
    /* without the film: the sun rises over the painting while petals drift up */
    function coded() {
      const petals = all('.lo-drift img')
        .slice(0, 4)
        .map((e) => e.src)
      const up = document.createElement('div')
      up.className = 'lo-up'
      up.style.cssText = 'position:absolute;inset:0;z-index:5;pointer-events:none'
      up.append(
        ...Array.from({ length: 14 }, (_, i) => {
          const e = document.createElement('img')
          e.src = petals[i % 4] ?? ''
          e.alt = ''
          e.style.cssText = `position:absolute;top:70%;left:${36 + ((i * 7) % 28)}%;width:${4 + ((i * 5) % 7)}%;opacity:0`
          return e
        }),
      )
      one('.lo-plate').append(up)
      const t = gsap.timeline({
        onComplete: () => {
          shut.remove()
          up.remove()
        },
      })
      t.fromTo(
        '.lo-plate .lo-still',
        { scale: 1.08, transformOrigin: '50% 76%' },
        { scale: 1, duration: 4, ease: 'sine.out' },
        0,
      )
        .to(shut, { scale: 1.08, transformOrigin: '50% 76%', duration: 2.6, ease: 'sine.in' }, 0)
        .to(shut, { autoAlpha: 0, duration: 2, ease: 'sine.inOut' }, 0.8)
      ;[...up.children].forEach((e, i) =>
        t.fromTo(e, { opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1, duration: 0.6 }, 0.9 + i * 0.1).to(
          e,
          {
            y: () => -stage.clientHeight * 0.85,
            x: (i % 2 ? 1 : -1) * (20 + ((i * 37) % 130)),
            rotation: (i % 2 ? 1 : -1) * (90 + ((i * 31) % 160)),
            duration: 3 + (i % 3) * 0.4,
            ease: 'sine.in',
          },
          1 + i * 0.1,
        ),
      )
      t.add(() => {
        write.play()
        if (location.hash) goFromLink()
      }, 3)
      setTimeout(() => stage.addEventListener('click', () => t.timeScale(3)), 300)
    }
  }
}

/* scroll motion */
function scrollMotion() {
  gsap.set('.lo-cover-in .lo-names', { clearProps: 'clipPath' })
  const at = (el, trigger = el, start = 'top 86%') => ({
    scrollTrigger: { trigger, start: `clamp(${start})`, once: true },
  })
  all('.lo-page h2,.lo-page h3,.lo-page .lo-names').forEach((e) => {
    if (!e.closest('.lo-bye') && !e.closest('.lo-stage'))
      gsap.from(e, {
        clipPath: 'inset(-20% 100% -20% -8%)',
        duration: 1.2,
        ease: 'power1.inOut',
        clearProps: 'clipPath',
        ...at(e),
      })
  })
  all(
    '.lo-on>p:first-child,.lo-text,.lo-hms,.lo-big,.lo-big+p,.lo-list dt,.lo-list dd,.lo-stack,.lo-form>*,.lo-card>p,.lo-acts,.lo-wishbox .lme-wishes-intro',
  ).forEach((e) =>
    gsap.from(e, {
      opacity: 0,
      y: 14,
      filter: 'blur(5px)',
      duration: 0.8,
      clearProps: 'filter,transform,opacity',
      ...at(e, e, 'top 90%'),
    }),
  )
  const drop = (e, o, t, start) => {
    const el = typeof e === 'string' ? one(e) : e
    const trigger = typeof t === 'string' ? one(t) : t
    return el && gsap.from(el, { ...o, ...at(el, trigger || el, start || 'top 88%') })
  }
  /* the paintings breathe slowly as you pass */
  all('.lo-scene>.lo-bg>img').forEach((e) =>
    gsap.fromTo(
      e,
      { scale: 1 },
      {
        scale: 1.1,
        ease: 'none',
        scrollTrigger: {
          trigger: e.closest('.lo-scene'),
          start: 'top bottom',
          end: 'bottom top',
          scrub: true,
        },
      },
    ),
  )
  /* lace heart: lands on the water, then sways for ever; the photo opens from its middle */
  drop(
    '.lo-heart',
    { scale: 0.55, rotation: -14, opacity: 0, duration: 1.9, ease: 'elastic.out(1,.6)' },
    '.lo-invite',
    'top 45%',
  )
  if (one('.lo-heart .lo-in>*'))
    gsap.fromTo(
      '.lo-heart .lo-in>*',
      { scale: 1.45, opacity: 0 },
      {
        scale: 1,
        opacity: 1,
        duration: 2.4,
        ease: 'power2.out',
        ...at('.lo-heart', '.lo-invite', 'top 40%'),
      },
    )
  /* plate: turns once and settles, then the flowers are laid on it */
  drop(
    '.lo-dish>.lo-rim',
    { rotation: -150, scale: 0.7, opacity: 0, duration: 2, ease: 'power3.out' },
    '.lo-dish',
    'top 78%',
  )
  all('.lo-dish .lo-deco').forEach((e, i) =>
    drop(
      e,
      {
        scale: 0.2,
        opacity: 0,
        rotation: i ? 60 : -60,
        delay: 0.9 + i * 0.25,
        duration: 1.2,
        ease: 'back.out(1.6)',
      },
      '.lo-dish',
      'top 78%',
    ),
  )
  /* the wedding date is circled with a heart */
  if (one('.lo-cal')) {
    drop(
      '.lo-cal',
      { y: 80, rotation: 5, opacity: 0, duration: 1.3, ease: 'power3.out' },
      '.lo-cal',
      'top 92%',
    )
    if (one('.lo-day path'))
      gsap.fromTo(
        '.lo-day path',
        { strokeDasharray: '100 200', strokeDashoffset: 101 },
        {
          strokeDashoffset: 0,
          duration: 1.5,
          delay: 0.9,
          ease: 'power1.inOut',
          ...at('.lo-cal', '.lo-cal', 'top 75%'),
        },
      )
  }
  /* the framed photo is hung, then painted in with one brush stroke */
  all('.lo-paint path').forEach((e) => {
    const v = e.closest('svg')
    gsap.fromTo(
      e,
      { strokeDasharray: '100 200', strokeDashoffset: 101 },
      {
        strokeDashoffset: 0,
        duration: 3.4,
        ease: 'power1.inOut',
        /* no mask is needed once it is painted */
        onComplete: () => one('g[mask]', v)?.removeAttribute('mask'),
        ...at(v, v, 'top 78%'),
      },
    )
  })
  drop(
    '.lo-gold',
    { y: -50, rotation: -6, transformOrigin: '50% 0', opacity: 0, duration: 1.8, ease: 'back.out(1.8)' },
    '.lo-gold',
    'top 85%',
  )
  all('.lo-letter').forEach((e) =>
    drop(e, { y: 90, rotation: -4, opacity: 0, duration: 1.4, ease: 'power3.out' }, e, 'top 95%'),
  )
  /* the dove flies in with the letter */
  if (one('.lo-dove'))
    gsap
      .timeline(at('.lo-dove', '.lo-dove', 'top 82%'))
      .from('.lo-dove', { x: 330, y: -150, rotation: 14, scale: 0.55, duration: 2.6, ease: 'power2.out' })
      .fromTo(
        '.lo-dove',
        { scaleY: 1 },
        { scaleY: 0.93, duration: 0.2, repeat: 11, yoyo: true, ease: 'sine.inOut' },
        0,
      )
  drop(
    '.lo-letter .lo-lily',
    { scale: 0.3, rotation: -50, opacity: 0, duration: 1.4, ease: 'back.out(1.5)' },
    '.lo-letter .lo-lily',
    'top 95%',
  )
  /* function cards come from the sides, their small paintings swing straight */
  all('.lo-fn').forEach((e, i) => {
    drop(e, { x: i % 2 ? -130 : 130, opacity: 0, duration: 1.2, ease: 'power3.out' }, e, 'top 88%')
    gsap.fromTo(
      one('.lo-medal', e),
      { rotation: i % 2 ? -14 : 14 },
      {
        rotation: 0,
        transformOrigin: '50% -20%',
        duration: 2.8,
        delay: 0.3,
        ease: 'elastic.out(1,.3)',
        ...at(e, e, 'top 84%'),
      },
    )
  })
  all('.lo-am1,.lo-am2').forEach((e, i) =>
    drop(
      e,
      { scaleY: 0, scaleX: 0.6, opacity: 0, duration: 2, delay: i * 0.15, ease: 'elastic.out(1,.75)' },
      '.lo-venue',
      'top 60%',
    ),
  )
  all('.lo-card').forEach((e) => {
    drop(e, { y: 90, opacity: 0, duration: 1.2, ease: 'power3.out' }, e, 'top 92%')
    drop(
      one('.lo-sprig', e),
      { scale: 0.2, rotation: 70, opacity: 0, duration: 1.2, delay: 0.4, ease: 'back.out(1.6)' },
      e,
      'top 70%',
    )
  })
  all('.lo-hues svg').forEach((e, i) =>
    drop(
      e,
      { scale: 0.2, opacity: 0, rotation: -30, duration: 0.8, delay: i * 0.12, ease: 'back.out(1.7)' },
      '.lo-hues',
    ),
  )
  /* the bow drops onto the reply card */
  drop('.lo-sheet', { y: 80, duration: 1.2, ease: 'power3.out' }, '.lo-sheet', 'top 94%')
  drop(
    '.lo-bow',
    { y: -160, rotation: 12, opacity: 0, duration: 1.7, delay: 0.3, ease: 'bounce.out' },
    '.lo-sheet',
    'top 75%',
  )
  if (one('.lo-reel')) {
    gsap.from('.lo-reel button', {
      x: 260,
      rotation: 8,
      duration: 1.5,
      stagger: 0.12,
      ease: 'power3.out',
      ...at('.lo-reel', '.lo-reel', 'top 88%'),
    })
    all('.lo-p1,.lo-p2').forEach((e, i) =>
      drop(
        e,
        { y: 120, opacity: 0, duration: 1.3, delay: 0.4 + i * 0.2, ease: 'back.out(1.4)' },
        '.lo-reel',
        'top 55%',
      ),
    )
  }
  if (one('.lo-last')) {
    /* two swans swim in and their necks make a heart */
    all('.lo-swans img').forEach((e, i) =>
      gsap.fromTo(
        e,
        { xPercent: i ? 75 : -75 },
        {
          xPercent: 0,
          ease: 'sine.out',
          scrollTrigger: {
            trigger: '.lo-last',
            start: 'clamp(top 55%)',
            end: 'clamp(bottom 108%)',
            scrub: 1.2,
          },
        },
      ),
    )
    /* evening: the lotus closes as you reach the end */
    gsap.fromTo(
      '.lo-dusk',
      { opacity: 0 },
      {
        opacity: 1,
        ease: 'none',
        scrollTrigger: { trigger: '.lo-last', start: 'clamp(top 45%)', end: 'clamp(bottom 104%)', scrub: 1 },
      },
    )
    gsap.from('.lo-bye', { autoAlpha: 0, y: 14, duration: 1.4, ...at('.lo-bye', '.lo-last', 'top 40%') })
  }
  root.classList.add('lo-set')
  ScrollTrigger.refresh()
  addEventListener('load', () => ScrollTrigger.refresh())
}
