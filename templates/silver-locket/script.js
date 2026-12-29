// Silver Locket: the owner's kit (29 Dec 2026). This is the kit's app.js with the kit's numbers. The first half fits
// the couple's words into the kit's page (name sizes, the string of pearls that runs from charm to charm, the
// countdown, the reply's card). The second half is the kit's movement: the lace butterflies that fold their wings,
// the opening film, the names that write themselves in, and everything that arrives as the guest scrolls. The motion
// presets cover none of these, so none is used. With less motion there is no opening and nothing moves.
import { prefersReducedMotion } from '@linksmyevent/motion'
import { gsap, ScrollTrigger } from '@linksmyevent/motion/scroll'

const root = document.documentElement
const one = (s, r = document) => r.querySelector(s)
const all = (s, r = document) => Array.from(r.querySelectorAll(s))
const still = prefersReducedMotion()
const topOf = (el) => el.getBoundingClientRect().top + scrollY
const stage = one('.sv-stage')
const cover = one('.sv-cover-in')
const names = all('.sv-cover-in .sv-names span:not(.sv-amp)').map((s) => s.textContent ?? '')

// ---------------------------------------------------------------- the couple's words
// The hearts hold the first letter of each name when there is no photo, whatever its script.
const first = (s) =>
  typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter().segment(s)][0]?.segment : s[0]
all('.sv-heart .sv-i').forEach((e, i) => {
  e.textContent = first(names[i] ?? '') ?? ''
})

/* a lace butterfly; it folds its wings slowly (the kit's "wingl" and "wingr", with its own times) */
const WING = (k) =>
  [
    [0, 0],
    [0.28, 58],
    [0.55, 0],
    [0.72, 30],
    [1, 0],
  ].map(([offset, deg]) => ({
    offset,
    transform: deg ? `rotateY(${k * deg}deg)` : 'none',
    easing: 'ease-in-out',
  }))
const fold = (fly) => {
  if (still || typeof fly.animate !== 'function') return
  const d = parseFloat(getComputedStyle(fly).getPropertyValue('--d')) || 2.6
  all('i', fly).forEach((wing, i) =>
    wing.animate(WING(i ? -1 : 1), { duration: d * 1000, iterations: Infinity }),
  )
}
const makeFly = (n, css) => {
  const e = document.createElement('span')
  e.className = `sv-fly sv-f${n}`
  e.setAttribute('aria-hidden', 'true')
  e.style.cssText = css
  e.append(document.createElement('i'), document.createElement('i'))
  return e
}
all('.sv-fly').forEach(fold)

/* The pictures have things of their own where words can come with long names or a long line above them: the pearls
   at the top right of the open locket, the butterfly at its top left, and the sweet pea beside the closed locket.
   Each is a list of boxes [top, bottom, left, right] as parts of the 9:16 plate. */
const PEARLS = [
  0.808, 0.794, 0.787, 0.774, 0.765, 0.758, 0.751, 0.745, 0.748, 0.755, 0.769, 0.789, 0.816, 0.897,
].map((x, i) => [i / 48, (i + 1) / 48, x, 1])
const SWEETPEA = [0.732, 0.683, 0.687, 0.67, 0.667, 0.669, 0.686, 0.69].map((x, i) => [
  (12 + i) / 48,
  (13 + i) / 48,
  x,
  1,
])
const plate = one('.sv-plate')
const over = (e, boxes) => {
  if (!plate || !stage) return false
  const pr = plate.getBoundingClientRect()
  const sw = stage.clientWidth
  const zones = boxes.map(([t, b, l, r]) => [
    pr.top + t * pr.height,
    pr.top + b * pr.height,
    pr.left + l * pr.width,
    pr.left + r * pr.width,
  ])
  // the butterfly that rests at the top left of the open locket (12cqw wide, turned a little)
  if (boxes === PEARLS)
    zones.push([
      pr.top + 0.035 * pr.height,
      pr.top + 0.045 * pr.height + sw * 0.13,
      0,
      pr.left + 0.155 * pr.width + sw * 0.13,
    ])
  const range = document.createRange()
  range.selectNodeContents(e)
  const probe = e.lastElementChild?.style.visibility === 'hidden' ? e.lastElementChild : null
  if (probe) range.setEndBefore(probe)
  return [...range.getClientRects()].some((c) =>
    zones.some(
      ([t, b, l, r]) => c.width > 0 && c.bottom > t && c.top < b && c.right > l - 6 && c.left < r + 6,
    ),
  )
}

/* names shrink until they fit their space, whatever their length or script */
const fit = () => {
  const hs = parseFloat(getComputedStyle(root).getPropertyValue('--hs')) || 1
  const hosts = one('.sv-cover-in .sv-hosts')
  if (hosts) hosts.style.maxWidth = ''
  // A long line above the names is held clear of the pearls and the butterfly; the names follow, twice over,
  // because each moves the other.
  const clearHosts = () => {
    if (!hosts?.offsetParent) return
    let w = hosts.offsetWidth
    while (w > 150 && over(hosts, PEARLS)) {
      w -= 8
      hosts.style.maxWidth = w + 'px'
    }
  }
  for (const [sel, max, room, art] of [
    [
      '.sv-cover-in .sv-names',
      92,
      () =>
        cover.clientHeight -
        [...cover.children].reduce((a, e) => a + (e.matches('.sv-names') ? 14 : e.offsetHeight + 9), 0),
      PEARLS,
    ],
    ['.sv-cover-in .sv-names', 92, null, PEARLS],
    ['.sv-opening .sv-names', 86, () => stage.clientHeight * 0.27, SWEETPEA],
    ['.sv-invite .sv-names', 66, () => 300],
    ['.sv-closing .sv-names', 72, () => 260],
  ]) {
    const e = one(sel)
    if (!e?.offsetParent) continue
    if (art === PEARLS) clearHosts()
    if (!room) {
      // second look at the cover: only smaller, and only if something is still in the way
      let s = parseFloat(e.style.fontSize)
      while (s > 18 && over(e, art)) e.style.fontSize = (s -= 2) + 'px'
      continue
    }
    e.classList.remove('sv-line')
    e.classList.add('sv-two')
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
    if (sel.startsWith('.sv-opening') && names.length) {
      /* one line when the names are short enough to stay large */
      const keep = s
      probe.replaceChildren(
        ...all(':scope > span:not(:last-child)', e).flatMap((n, i) => [i ? ' ' : '', n.cloneNode(true)]),
      )
      e.classList.remove('sv-two')
      put(max * hs)
      while (s > 40 * hs && probe.offsetWidth > e.clientWidth - s * 0.2) put(s - 2)
      const ok = s >= 46 * hs && probe.offsetWidth <= e.clientWidth - s * 0.2
      e.classList.toggle('sv-line', ok)
      e.classList.toggle('sv-two', !ok)
      if (!ok) put(keep)
    }
    probe.textContent = ''
    // (ours) no word may lie over something in the picture
    if (art) while (s > 18 && over(e, art)) put(s - 2)
    probe.remove()
  }
  // (ours) A butterfly rests on the first place's card. A long first line there starts just under its wings.
  const perch = one('.sv-venue .sv-paper > .sv-fly')
  const line = perch && one('.sv-for', perch.parentNode)
  if (line) {
    line.style.paddingTop = ''
    const card = perch.parentNode
    const box = card.getBoundingClientRect()
    const left = box.left + card.clientLeft + perch.offsetLeft
    const bottom = box.top + card.clientTop + perch.offsetTop + perch.offsetHeight
    const range = document.createRange()
    range.selectNodeContents(line)
    const first = range.getClientRects()[0]
    if (first && first.right > left + 6 && first.top < bottom - 4)
      line.style.paddingTop = Math.ceil(bottom - first.top) + 'px'
  }
  // (ours) The kit was drawn with short function names. A long word steps down until it stays whole.
  all('.sv-fn h3').forEach((h) => {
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

/* the necklace runs from charm to charm: over the words, down the outer edge, on to the next charm */
const neck = one('.sv-neck')
const string = () => {
  if (!neck) return
  const b = neck.getBoundingClientRect()
  const W = b.width
  const p = all('.sv-charm', neck).map((c) => {
    const r = c.getBoundingClientRect()
    return [r.left - b.left + r.width / 2, r.top - b.top + 14]
  })
  if (!p.length) return
  let d = `M${-14},${p[0][1] - 34}Q${p[0][0] * 0.45},${p[0][1] - 2} ${p[0]}`
  p.forEach(([x, y], i) => {
    const right = x < W / 2
    const e = right ? W - 15 : 15
    const s = right ? 1 : -1
    const q = p[i + 1]
    const h = q ? q[1] - y : 170
    d += `C${x + s * 70},${y + 14} ${e - s * 8},${y - 26} ${e},${y + h * 0.36}`
    d += q
      ? `C${e + s * 3},${y + h * 0.66} ${q[0] + s * 34},${q[1] - 14} ${q}`
      : `C${e + s * 2},${y + h * 0.7} ${e + s * 20},${y + h * 0.8} ${e + s * 30},${y + h}`
  })
  all('path', neck).forEach((e) => e.setAttribute('d', d))
}

// (ours) The kit was drawn with short function names. Where a long one reaches the corner the string turns in, it
// steps down until no pearl lies on it; then the string is laid again.
const clearPearls = () => {
  const path = neck && one('path', neck)
  if (!path?.getTotalLength) return
  const least =
    parseFloat(getComputedStyle(root).fontSize) *
    1.5 *
    (parseFloat(getComputedStyle(root).getPropertyValue('--hs')) || 1)
  for (let pass = 0; pass < 14; pass++) {
    const b = neck.getBoundingClientRect()
    const len = path.getTotalLength()
    const pts = []
    for (let at = 0; at < len; at += 4) {
      const q = path.getPointAtLength(at)
      pts.push([q.x + b.left, q.y + b.top])
    }
    let moved = false
    all('.sv-fn h3', neck).forEach((h) => {
      const s = parseFloat(getComputedStyle(h).fontSize)
      if (s <= least) return
      const range = document.createRange()
      range.selectNodeContents(h)
      const lines = [...range.getClientRects()]
      if (
        pts.some(([x, y]) =>
          lines.some((c) => x > c.left - 6 && x < c.right + 6 && y > c.top + 3 && y < c.bottom - 3),
        )
      ) {
        h.style.fontSize = s - 2 + 'px'
        moved = true
      }
    })
    if (!moved) break
    string()
  }
}

/* countdown */
{
  const sec = one('.sv-countdown')
  const when = sec ? Date.parse(sec.dataset.svClock ?? '') : NaN
  if (sec && Number.isFinite(when)) {
    const clock = all('.sv-n', sec)
    all('.sv-hms', sec).forEach((d) => (d.hidden = false))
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
  const done = one('.sv-done')
  if (form && done && typeof MutationObserver !== 'undefined') {
    form.addEventListener('change', () => ScrollTrigger.refresh())
    const saved = () => {
      const yes = all('input[type=radio]:checked', form).some(
        (r) => r.value === 'coming' || r.value === 'yes',
      )
      form.hidden = true
      one('.sv-doneText', done).textContent = yes ? 'We can\u2019t wait to see you.' : 'We will miss you.'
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
    one('.sv-again', done).addEventListener('click', () => {
      done.hidden = true
      form.hidden = false
      form.elements.name?.focus()
      ScrollTrigger.refresh()
    })
  }
}

/* photos: the arrow keys move the reel; a tap opens Linksmyevent's viewer */
one('.sv-reel')?.addEventListener('keydown', (e) => {
  const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
  if (k) {
    e.preventDefault()
    e.currentTarget.scrollBy({
      left: k * e.currentTarget.clientWidth * 0.74,
      behavior: still ? 'auto' : 'smooth',
    })
  }
})

// A link that ends in #rsvp (a reminder) goes to the reply, after the opening when there is one. Only this page
// scrolls: scrollIntoView would also move the website around the phone in "Try it live".
function goFromLink() {
  const id = location.hash.slice(1)
  const el = id && document.getElementById(id)
  if (el) scrollTo({ top: topOf(el), behavior: 'auto' })
}
addEventListener('hashchange', goFromLink)

/* start */
const opening = one('.sv-opening')
const shut = one('.sv-shut')
const flock = one('.sv-flock')
let film = one('.sv-film')
const layout = () => {
  fit()
  string()
  clearPearls()
}
// The film opening. It is left out with less motion, in the couple's preview, and on a page reloaded part-way down.
const willOpen = Boolean(stage && cover && opening && shut && film && !still && scrollY <= 200)
if (!willOpen) {
  film?.remove()
  film = null
  opening?.remove()
  shut?.remove()
  stage?.classList.add('sv-opened')
} else {
  cover.style.visibility = 'hidden'
  root.classList.add('sv-locked')
  if (history.scrollRestoration) history.scrollRestoration = 'manual'
  scrollTo(0, 0)
}
layout()
document.fonts?.ready.then(layout)
document.fonts?.addEventListener?.('loadingdone', layout)
addEventListener('load', layout)
let lw = innerWidth
addEventListener('resize', () => {
  if (innerWidth !== lw) {
    lw = innerWidth
    layout()
  }
})
if (neck && typeof ResizeObserver !== 'undefined') new ResizeObserver(string).observe(neck)

if (still || !stage || !cover) {
  if (location.hash) goFromLink()
} else {
  gsap.registerPlugin(ScrollTrigger)
  const write = gsap
    .timeline({ paused: true, onComplete: scrollMotion })
    .add(() => {
      cover.style.visibility = ''
      stage.classList.add('sv-opened')
      root.classList.remove('sv-locked')
    }, 0)
    .from(
      '.sv-cover-in .sv-names',
      { clipPath: 'inset(-20% 100% -20% -5%)', duration: 1.5, ease: 'power1.inOut' },
      0,
    )
    .from(
      '.sv-cover-in .sv-hosts,.sv-cover-in .sv-tagline,.sv-cover-in .sv-date',
      { autoAlpha: 0, y: 10, filter: 'blur(6px)', stagger: 0.18, duration: 0.8 },
      0.5,
    )
    .from('.sv-heart>*', { opacity: 0, scale: 1.18, duration: 1.4, stagger: 0.35, ease: 'power2.out' }, 0.8)
    .from(
      '.sv-hearts .sv-fly',
      { y: -140, x: (i) => (i ? -50 : 60), opacity: 0, duration: 1.8, stagger: 0.4, ease: 'power2.out' },
      0.9,
    )
  if (!willOpen) {
    write.progress(1)
    if (location.hash) goFromLink()
  } else {
    const open = one('.sv-open', opening)
    opening.classList.add('sv-on')
    gsap
      .timeline({ delay: 0.3 })
      .from(
        '.sv-opening .sv-names',
        { clipPath: 'inset(-20% 100% -20% -5%)', duration: 1.6, ease: 'power1.inOut' },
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

    /* the film: names write in at 5.5s; its last frame is the cover underneath, so it simply fades away */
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
          duration: 0.5,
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
        if (film.currentTime > 5.5) name()
        if (film.currentTime > 5.9) end()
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
    /* without the film: the closed heart melts into the open one while butterflies fly up */
    function coded() {
      const flies = Array.from({ length: 12 }, (_, i) =>
        makeFly(
          1 + (i % 2),
          `left:${38 + ((i * 7) % 26)}%;top:66%;--w:${9 + ((i * 5) % 13)}cqw;--d:${0.5 + (i % 3) * 0.12}s`,
        ),
      )
      flock.replaceChildren(...flies)
      flies.forEach(fold)
      const t = gsap
        .timeline({ onComplete: () => flock.replaceChildren() })
        .to(shut, { scale: 1.25, transformOrigin: '50% 62%', duration: 1.8, ease: 'power2.in' }, 0)
        .to(shut, { autoAlpha: 0, duration: 0.9, onComplete: () => shut.remove() }, 1.1)
      flies.forEach((e, i) =>
        t.fromTo(e, { opacity: 0, scale: 0.2 }, { opacity: 1, scale: 1, duration: 0.5 }, 1.2 + i * 0.1).to(
          e,
          {
            y: () => -stage.clientHeight * 1.05,
            x: (i % 2 ? 1 : -1) * (30 + ((i * 41) % 130)),
            rotation: (i % 2 ? 1 : -1) * (10 + ((i * 13) % 30)),
            duration: 2.6 + (i % 4) * 0.3,
            ease: 'sine.in',
          },
          1.3 + i * 0.1,
        ),
      )
      t.add(() => {
        write.play()
        if (location.hash) goFromLink()
      }, 3.2)
      setTimeout(() => stage.addEventListener('click', () => t.timeScale(3)), 300)
    }
  }
}

/* scroll motion */
function scrollMotion() {
  gsap.set('.sv-cover-in .sv-names', { clearProps: 'clipPath' })
  const at = (el, trigger = el, start = 'top 86%') => ({
    scrollTrigger: { trigger, start: `clamp(${start})`, once: true },
  })
  all('.sv-sec h2,.sv-sec h3,.sv-sec .sv-names').forEach((e) =>
    gsap.from(e, {
      clipPath: 'inset(-20% 100% -20% -5%)',
      duration: 1.2,
      ease: 'power1.inOut',
      clearProps: 'clipPath',
      ...at(e),
    }),
  )
  all(
    '.sv-lede,.sv-text,.sv-hms,.sv-big,.sv-list dt,.sv-list dd,.sv-stack,.sv-form>*,.sv-paper p:not(.sv-names),.sv-acts,.sv-fn p,.sv-wishbox .lme-wishes-intro',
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
  if (one('.sv-frame')) {
    gsap.from('.sv-frame', {
      rotation: -14,
      scale: 0.8,
      opacity: 0,
      duration: 1.7,
      ease: 'power3.out',
      ...at('.sv-frame', '.sv-frame', 'top 80%'),
    })
    gsap.fromTo(
      '.sv-frame .sv-pic',
      { yPercent: -3, scale: 1.1 },
      {
        yPercent: 3,
        scale: 1.1,
        ease: 'none',
        scrollTrigger: { trigger: '.sv-frame', start: 'top bottom', end: 'bottom top', scrub: true },
      },
    )
  }
  if (one('.sv-peas'))
    gsap.from('.sv-peas', {
      x: 90,
      y: -30,
      rotation: 34,
      opacity: 0,
      duration: 1.4,
      delay: 0.4,
      ease: 'power3.out',
      ...at('.sv-peas'),
    })
  all('.sv-paper').forEach((e) =>
    gsap.from(e, {
      y: 80,
      rotationX: -24,
      transformPerspective: 900,
      transformOrigin: '50% 100%',
      opacity: 0,
      duration: 1.2,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
      ...at(e, e, 'top 90%'),
    }),
  )
  if (one('.sv-shot'))
    gsap.from('.sv-shot', { x: -220, rotation: -16, duration: 1.4, ease: 'power3.out', ...at('.sv-shot') })
  /* butterflies fly in and settle */
  all('.sv-sec .sv-fly').forEach((e, i) =>
    gsap.from(e, {
      x: i % 2 ? -180 : 160,
      y: -190,
      rotation: i % 2 ? -60 : 60,
      scale: 0.5,
      opacity: 0,
      duration: 2.2,
      delay: 0.5,
      ease: 'power2.out',
      ...at(e, e, 'top 84%'),
    }),
  )
  /* the pearls are laid out as you scroll; each charm drops and swings */
  const s = one('.sv-neck svg')
  if (s)
    gsap.fromTo(
      s,
      { clipPath: 'inset(-5% 0 100% 0)' },
      {
        clipPath: 'inset(-5% 0 -5% 0)',
        ease: 'none',
        scrollTrigger: { trigger: '.sv-neck', start: 'top 78%', end: 'bottom 72%', scrub: 0.6 },
      },
    )
  all('.sv-charm img').forEach((e, i) => {
    const o = at(e, e.parentNode, 'top 76%')
    gsap.from(e, { opacity: 0, y: -26, duration: 0.5, ease: 'power2.in', ...o })
    gsap.fromTo(
      e,
      { rotation: i % 2 ? -34 : 34 },
      {
        rotation: 0,
        duration: 2.8,
        delay: 0.35,
        ease: 'elastic.out(1.1,.22)',
        scrollTrigger: { ...o.scrollTrigger },
      },
    )
  })
  all('.sv-hues i').forEach((e, i) =>
    gsap.from(e, {
      x: (2 - i) * 57,
      scale: 0.4,
      opacity: 0,
      duration: 1,
      ease: 'back.out(1.6)',
      ...at(e, '.sv-hues'),
    }),
  )
  if (one('.sv-reply'))
    gsap.from('.sv-reply', {
      y: 60,
      duration: 1.1,
      ease: 'power3.out',
      ...at('.sv-reply', '.sv-reply', 'top 92%'),
    })
  if (one('.sv-reel'))
    gsap.from('.sv-reel button', {
      x: 260,
      rotation: 9,
      duration: 1.4,
      stagger: 0.12,
      ease: 'power3.out',
      ...at('.sv-reel'),
    })
  if (one('.sv-keep'))
    gsap.from('.sv-keep>img', { scale: 1.14, duration: 3, ease: 'power2.out', ...at('.sv-keep') })
  root.classList.add('sv-set')
  ScrollTrigger.refresh()
  addEventListener('load', () => ScrollTrigger.refresh())
}
