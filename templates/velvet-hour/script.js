// Velvet Hour: the owner's kit (29 Dec 2026). This is the kit's app.js and scene.js with the kit's numbers. The
// first half fits the couple's words into the kit's page (name sizes, the countdown, the reply's card). The second
// half is the kit's movement: the silk cover (one small WebGL picture that breathes slowly), the opening film, the
// names that write themselves in, the photo machine, the record, and everything that arrives as the guest scrolls.
// The motion presets cover none of these, so none is used. With less motion there is no opening and nothing moves.
import { prefersReducedMotion } from '@linksmyevent/motion'
import { gsap, ScrollTrigger } from '@linksmyevent/motion/scroll'

const root = document.documentElement
const one = (s, r = document) => r.querySelector(s)
const all = (s, r = document) => Array.from(r.querySelectorAll(s))
const still = prefersReducedMotion()
const topOf = (el) => el.getBoundingClientRect().top + scrollY
const stage = one('.vh-stage')
const cover = one('.vh-cover-in')
const names = all('.vh-cover-in .vh-names span:not(.vh-amp)').map((s) => s.textContent ?? '')

// ---------------------------------------------------------------- the couple's words
// Without any photo the machine prints the first letter of each name, whatever its script.
const first = (s) =>
  typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter().segment(s)][0]?.segment : s[0]
all('.vh-mono .vh-i').forEach((e, i) => {
  e.textContent = first(names[i] ?? '') ?? ''
})

/* names shrink until they fit their space, whatever their length or script */
const fit = () => {
  const letter = one('.vh-letter div')
  const note = one('.vh-tray .vh-note')
  for (const [sel, box, max] of [
    ['.vh-cover-in .vh-names', cover, 112],
    ['.vh-opening .vh-names', null, 88],
    ['.vh-invite .vh-names', letter, 60],
    ['.vh-tray .vh-names', note, 46],
  ]) {
    const e = one(sel)
    if (!e || !e.offsetParent) continue
    const hs = parseFloat(getComputedStyle(root).getPropertyValue('--hs')) || 1
    const lim = box
      ? box === cover
        ? box.clientHeight
        : box === letter
          ? 300
          : one('.vh-tray').clientHeight * 0.5
      : innerHeight * 0.45
    let s = max * hs
    e.style.fontSize = s + 'px'
    e.classList.remove('vh-line')
    e.classList.add('vh-two')
    const long = names.join(' ').split(/\s+/)
    const probe = document.createElement('span')
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap'
    e.append(probe)
    const wide = () =>
      long.some(
        (w) => (
          (probe.textContent = w),
          probe.offsetWidth >
            e.parentNode.clientWidth -
              (e.closest('.vh-tray') ? 18 : e.closest('.vh-letter') ? 38 : 0) -
              s * 0.3
        ),
      )
    const tall = () =>
      (box
        ? [...box.children].reduce((a, c) => a + c.offsetHeight, 0) + (box === cover ? 30 : 16)
        : e.offsetHeight) > lim
    while (s > (box && box !== cover ? 16 : 22) && (wide() || tall())) {
      s -= 2
      e.style.fontSize = s + 'px'
    }
    /* one line when the names are short enough to stay large */
    if (sel.startsWith('.vh-opening')) {
      probe.textContent = ''
      all(':scope > span', e).forEach((n, i) => {
        if (n === probe) return
        if (i) probe.append(' ')
        probe.append(n.cloneNode(true))
      })
      probe.classList.add('vh-line')
      let z = max * hs * 0.92
      e.style.fontSize = z + 'px'
      e.classList.remove('vh-two')
      while (z > 40 && probe.offsetWidth > e.parentNode.clientWidth - z * 0.25) {
        z -= 2
        e.style.fontSize = z + 'px'
      }
      const ok = z >= 50 * hs && probe.offsetWidth <= e.parentNode.clientWidth - z * 0.25
      e.classList.toggle('vh-line', ok)
      e.classList.toggle('vh-two', !ok)
      e.style.fontSize = (ok ? z : s) + 'px'
    }
    probe.remove()
  }
}

/* countdown */
{
  const sec = one('.vh-countdown')
  const when = sec ? Date.parse(sec.dataset.vhClock ?? '') : NaN
  if (sec && Number.isFinite(when)) {
    const clock = all('.vh-n', sec)
    one('.vh-hms', sec).hidden = false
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
  const done = one('.vh-done')
  if (form && done && typeof MutationObserver !== 'undefined') {
    form.addEventListener('change', () => ScrollTrigger.refresh())
    const saved = () => {
      const yes = all('input[type=radio]:checked', form).some(
        (r) => r.value === 'coming' || r.value === 'yes',
      )
      form.hidden = true
      one('.vh-doneText', done).textContent = yes ? 'We can\u2019t wait to see you.' : 'We will miss you.'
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
    one('.vh-again', done).addEventListener('click', () => {
      done.hidden = true
      form.hidden = false
      form.elements.name?.focus()
      ScrollTrigger.refresh()
    })
  }
}

/* photos: the arrow keys move the film strip; a tap opens Linksmyevent's viewer */
one('.vh-reel')?.addEventListener('keydown', (e) => {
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

/* The velvet stage (the kit's scene.js): a curtain that gathers like heavy cloth, then the same wine silk as the
   page, moving slowly in soft light. state: spot, part, lit (0 to 1) and zoom. With the film the curtain is the
   film's, so the scene is given the silk alone and only keeps it breathing. */
function makeScene(canvas, srcs) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false })
  if (!gl) return Promise.reject(new Error('no webgl'))
  const vs =
    'attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}'
  const fs = `precision highp float;varying vec2 v;uniform sampler2D B,C;uniform float A,T,sp,pt,li,zm,noir;
  void main(){
    float ia=.5625;vec2 u=v;if(A<ia){u.x=.5+(v.x-.5)*A/ia;}else{u.y=1.-(1.-v.y)*ia/A;}
    vec2 p=(u-vec2(.5,.66))/zm+vec2(.5,.66);
    /* silk breathing slowly under soft window light from the upper left */
    vec2 q=p+vec2(sin(p.y*5.+T*.32)+.5*sin(p.y*9.-T*.23+p.x*4.),sin(p.x*4.+T*.27))*vec2(.007,.004);
    vec3 c=texture2D(B,q).rgb;
    float sheen=.5+.5*sin(p.x*3.2+p.y*4.6-T*.28);
    float win=exp(-dot((p-vec2(.28,.24))*vec2(1.1,.9),(p-vec2(.28,.24))*vec2(1.1,.9))*1.7);
    c*=mix(.35,1.,li)*(.86+.2*sheen*win+.2*win);
    if(noir>.5){float l=dot(c,vec3(.36,.5,.14))*1.12;c=vec3(l);}
    if(pt<.999){
      float L=step(u.x,.5),x=mix(1.-u.x,u.x,L),lag=clamp(pt*1.25-.25*smoothstep(0.,1.,u.y),0.,1.);
      float r=sin(u.y*5.-T*1.3+x*7.)*(.0016+.05*lag*(1.-lag));
      float xs=(x+lag*.17)/(1.-lag*.68)+r*smoothstep(0.,.1,x);
      if(xs<.5){vec3 d=texture2D(C,vec2(mix(1.-xs,xs,L),u.y)).rgb;
        d*=1.+.34*sin(xs*120.+sin(u.y*4.)*.6)*lag;d*=mix(1.,.62+.5*smoothstep(.2,.5,xs),lag);
        vec2 s=(u-vec2(.5,.3))*vec2(1.5,1.);d*=1.+sp*(1.-lag)*1.1*exp(-dot(s,s)*7.);
        if(noir>.5)d=vec3(dot(d,vec3(.5,.35,.15)))*vec3(1.,1.,1.02);
        c=mix(d,c,smoothstep(.493,.5,xs));
      }else c*=1.-.6*exp(-(xs-.5)*14.)*(1.-smoothstep(.8,1.,pt));
    }
    float al=mix(1.,1.-smoothstep(.84,1.,v.y),smoothstep(.5,1.,pt));gl_FragColor=vec4(c*al,al);}`
  const sh = (t, s) => {
    const o = gl.createShader(t)
    gl.shaderSource(o, s)
    gl.compileShader(o)
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o))
    return o
  }
  const load = (s) =>
    new Promise((ok, no) => {
      const i = new Image()
      // The picture comes from the design's own folder; asked for this way it may be drawn into WebGL from any host.
      i.crossOrigin = 'anonymous'
      i.onload = () => ok(i)
      i.onerror = no
      i.src = s
    })
  return Promise.all(srcs.map(load)).then((im) => {
    const P = gl.createProgram()
    gl.attachShader(P, sh(gl.VERTEX_SHADER, vs))
    gl.attachShader(P, sh(gl.FRAGMENT_SHADER, fs))
    gl.linkProgram(P)
    gl.useProgram(P)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const a = gl.getAttribLocation(P, 'a')
    gl.enableVertexAttribArray(a)
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0)
    im.forEach((i, k) => {
      gl.activeTexture(gl.TEXTURE0 + k)
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, i)
      for (const [p, q] of [
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      ])
        gl.texParameteri(gl.TEXTURE_2D, p, q)
      gl.uniform1i(gl.getUniformLocation(P, 'BC'[k]), k)
    })
    const U = {}
    for (const k of ['A', 'T', 'sp', 'pt', 'li', 'zm', 'noir']) U[k] = gl.getUniformLocation(P, k)
    const state = { spot: 0, part: 0, lit: 0, zoom: 1.28 }
    const draw = (t) => {
      const r = Math.min(devicePixelRatio || 1, 2)
      const w = Math.min(1080, Math.round(canvas.clientWidth * r))
      const h = Math.round((w * canvas.clientHeight) / canvas.clientWidth)
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
        gl.viewport(0, 0, w, h)
      }
      gl.uniform1f(U.A, w / h)
      gl.uniform1f(U.T, t)
      gl.uniform1f(U.sp, state.spot)
      gl.uniform1f(U.pt, state.part)
      gl.uniform1f(U.li, state.lit)
      gl.uniform1f(U.zm, state.zoom)
      gl.uniform1f(U.noir, root.dataset.vhColours === 'noir' ? 1 : 0)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    return { state, draw }
  })
}

/* start */
const opening = one('.vh-opening')
const scene = one('.vh-scene')
let film = one('.vh-film')
const layout = () => {
  fit()
}
// The film opening. It is left out with less motion, in the couple's preview, and on a page reloaded part-way down.
const willOpen = Boolean(stage && cover && opening && film && !still && scrollY <= 200)
if (!willOpen) {
  film?.remove()
  film = null
  opening?.remove()
  stage?.classList.add('vh-opened')
} else {
  root.classList.add('vh-locked')
  if (history.scrollRestoration) history.scrollRestoration = 'manual'
  scrollTo(0, 0)
}
layout()
document.fonts?.ready.then(layout)
document.fonts?.addEventListener?.('loadingdone', layout)
let lw = innerWidth
addEventListener('resize', () => {
  if (innerWidth !== lw) {
    lw = innerWidth
    layout()
  }
})

if (still || !stage || !cover) {
  scene?.remove()
  if (location.hash) goFromLink()
} else {
  root.classList.add('vh-move')
  /* with the film the button works at once; the moving silk may arrive later */
  ready()
  makeScene(scene, [one('.vh-still', stage).currentSrc || one('.vh-still', stage).src])
    .then((sc) => {
      Object.assign(sc.state, { part: 1, lit: 1, zoom: 1 })
      let seen = true
      const t0 = performance.now()
      new IntersectionObserver((e) => (seen = e[0].isIntersecting)).observe(stage)
      const loop = (now) => {
        requestAnimationFrame(loop)
        if (!seen || document.hidden) return
        sc.draw((now - t0) / 1000)
      }
      sc.draw(0)
      requestAnimationFrame(loop)
    })
    .catch(() => scene.remove())
}

function ready() {
  gsap.registerPlugin(ScrollTrigger)
  /* the record turns once in 7 s, always (the kit's own loop) */
  if (one('.vh-disc img')) gsap.to('.vh-disc img', { rotation: 360, duration: 7, ease: 'none', repeat: -1 })
  const write = gsap
    .timeline({ paused: true, onComplete: scrollMotion })
    .add(() => {
      stage.classList.add('vh-opened')
      root.classList.remove('vh-locked')
    }, 0)
    .from(
      '.vh-cover-in .vh-names',
      { clipPath: 'inset(-20% 100% -20% -5%)', duration: 1.5, ease: 'power1.inOut' },
      0,
    )
    .from(
      '.vh-cover-in .vh-hosts,.vh-cover-in .vh-tagline,.vh-cover-in .vh-date',
      { autoAlpha: 0, y: 10, filter: 'blur(6px)', stagger: 0.18, duration: 0.8 },
      0.5,
    )
  if (!willOpen) {
    write.progress(1)
    if (location.hash) goFromLink()
    return
  }
  /* before the tap: only the names, writing themselves on the curtain */
  const open = one('.vh-open', opening)
  gsap
    .timeline({ delay: 0.4 })
    .from(
      '.vh-opening .vh-names',
      { clipPath: 'inset(-20% 100% -20% -5%)', duration: 1.7, ease: 'power1.inOut' },
      0,
    )
    .from(open, { opacity: 0, y: 12, duration: 0.9, ease: 'power2.out' }, 1.2)
  open.addEventListener(
    'click',
    () => {
      gsap.to('.vh-opening .vh-names,.vh-open', {
        autoAlpha: 0,
        duration: 0.5,
        onComplete: () => opening.remove(),
      })
      playFilm()
    },
    { once: true },
  )

  /* the film: the names write in at 4.9s; its last frame is the cover underneath, so it simply fades away at 5.4s */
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
    film.muted = true
    film.addEventListener('timeupdate', () => {
      if (film.currentTime > 4.9) name()
      if (film.currentTime > 5.4) end()
    })
    film.addEventListener('ended', end, { once: true })
    film.addEventListener('error', end, { once: true })
    const guard = setTimeout(() => film.currentTime < 0.1 && end(), 6000)
    film.addEventListener('playing', () => clearTimeout(guard), { once: true })
    film.play().catch(end)
    setTimeout(end, 12000) /* never leave a guest waiting on a stalled film */
    // a second tap plays it 2.5 times faster
    setTimeout(() => stage.addEventListener('click', () => (film.playbackRate = 2.5)), 300)
  }
}

/* scroll motion */
function scrollMotion() {
  gsap.set('.vh-cover-in .vh-names', { clearProps: 'clipPath' })
  const at = (el, trigger = el, start = 'top 86%') => ({
    scrollTrigger: { trigger, start: `clamp(${start})`, once: true },
  })
  all('.vh-page h2, .vh-card h3, .vh-tray .vh-names, .vh-invite .vh-names').forEach((e) =>
    gsap.from(e, {
      clipPath: 'inset(-20% 100% -20% -5%)',
      duration: 1.2,
      ease: 'power1.inOut',
      clearProps: 'clipPath',
      ...at(e),
    }),
  )
  all(
    '.vh-kicker,.vh-text,.vh-hms,.vh-list dt,.vh-list dd,.vh-stack,.vh-form>*,.vh-card>p,.vh-acts,.vh-wishbox .lme-wishes-intro',
  ).forEach((e) =>
    gsap.from(e, {
      opacity: 0,
      y: 14,
      filter: 'blur(5px)',
      duration: 0.8,
      clearProps: 'filter,transform',
      ...at(e, e, 'top 90%'),
    }),
  )
  /* photo machine: lamp blinks, one soft flash, motor hums, the photo rolls out in jerks and settles */
  gsap.set('.vh-print', { yPercent: -101 })
  gsap
    .timeline(at('.vh-booth', '.vh-booth', 'top 58%'))
    .to('.vh-lamp', { opacity: 1, duration: 0.2, repeat: 5, yoyo: true, ease: 'steps(1)' }, 0)
    .to('.vh-flash', { opacity: 0.5, duration: 0.08 }, 1.1)
    .to('.vh-flash', { opacity: 0, duration: 0.9, ease: 'power2.out' }, 1.18)
    .to('.vh-lamp', { opacity: 1, duration: 0.1 }, 1.4)
    .fromTo(
      '.vh-booth',
      { x: -0.8, y: 0 },
      { x: 0.8, y: 0.5, duration: 0.045, repeat: 65, yoyo: true, clearProps: 'transform' },
      1.4,
    )
    .to('.vh-print', { yPercent: -1.5, duration: 2.9, ease: 'steps(22)' }, 1.5)
    .to('.vh-print', { yPercent: 0, duration: 0.5, ease: 'back.out(4)' }, 4.4)
    .to('.vh-lamp', { opacity: 0.3, duration: 1.1, repeat: -1, yoyo: true, ease: 'sine.inOut' }, 4.6)
    .fromTo(
      '.vh-print',
      { rotation: 0 },
      { rotation: 0.7, transformOrigin: '50% 0', duration: 1.8, ease: 'sine.inOut', yoyo: true, repeat: -1 },
      4.9,
    )
  if (one('.vh-snap'))
    gsap.from('.vh-snap', {
      x: -260,
      rotation: -24,
      duration: 1.3,
      ease: 'power3.out',
      ...at('.vh-snap', '.vh-invite', 'top 75%'),
    })
  gsap.from('.vh-letter', {
    x: 260,
    rotation: 22,
    duration: 1.3,
    delay: 0.35,
    ease: 'power3.out',
    ...at('.vh-letter', '.vh-invite', 'top 75%'),
  })
  gsap.from('.vh-seal', {
    scale: 2.6,
    opacity: 0,
    duration: 0.5,
    delay: 1.5,
    ease: 'power4.in',
    ...at('.vh-seal', '.vh-invite', 'top 75%'),
  })
  if (one('.vh-disc'))
    gsap.from('.vh-disc', {
      xPercent: 90,
      rotation: 200,
      opacity: 0,
      duration: 1.7,
      ease: 'power3.out',
      ...at('.vh-disc'),
    })
  if (one('.vh-heart')) {
    gsap.from('.vh-velvet', {
      scale: 1.5,
      duration: 2,
      ease: 'power3.out',
      ...at('.vh-heart', '.vh-heart', 'top 70%'),
    })
    if (one('.vh-pic'))
      gsap.fromTo(
        '.vh-pic',
        { yPercent: -5, scale: 1.12 },
        {
          yPercent: 5,
          scale: 1.12,
          ease: 'none',
          scrollTrigger: { trigger: '.vh-heart', start: 'top bottom', end: 'bottom top', scrub: true },
        },
      )
  }
  all('.vh-tick').forEach((e, i) =>
    gsap.from(e, {
      x: i % 2 ? 320 : -320,
      rotation: i % 2 ? 9 : -9,
      duration: 1.1,
      ease: 'power3.out',
      ...at(e, e, 'top 94%'),
    }),
  )
  all('.vh-card').forEach((e) =>
    gsap.from(e, {
      y: 70,
      rotationX: -28,
      transformPerspective: 900,
      transformOrigin: '50% 100%',
      opacity: 0,
      duration: 1.1,
      ease: 'power3.out',
      clearProps: 'transform',
      ...at(e, e, 'top 90%'),
    }),
  )
  if (one('.vh-bow'))
    gsap.from('.vh-bow', {
      scale: 0,
      rotation: -14,
      duration: 1.3,
      ease: 'elastic.out(1,.55)',
      delay: 0.5,
      ...at('.vh-bow', '.vh-bow', 'top 80%'),
    })
  all('.vh-dots i').forEach((e, i) =>
    gsap.from(e, { x: (2 - i) * 47, opacity: 0, duration: 0.9, ease: 'power3.out', ...at(e, '.vh-dots') }),
  )
  if (one('.vh-reply'))
    gsap.from('.vh-reply', {
      y: 60,
      duration: 1.1,
      ease: 'power3.out',
      ...at('.vh-reply', '.vh-reply', 'top 92%'),
    })
  if (one('.vh-reel'))
    gsap.from('.vh-reel button', { x: 260, duration: 1.5, ease: 'power3.out', ...at('.vh-reel') })
  if (one('.vh-tray')) {
    gsap.from('.vh-tray', {
      y: 90,
      scale: 0.85,
      rotation: -10,
      opacity: 0,
      duration: 1.5,
      ease: 'power3.out',
      ...at('.vh-tray'),
    })
    gsap.from('.vh-note', {
      y: -70,
      rotation: 14,
      opacity: 0,
      duration: 1,
      delay: 0.8,
      ease: 'bounce.out',
      ...at('.vh-note', '.vh-tray'),
    })
  }
  root.classList.add('vh-set')
  ScrollTrigger.refresh()
  addEventListener('load', () => ScrollTrigger.refresh())
}
