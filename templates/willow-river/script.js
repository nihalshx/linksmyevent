// Willow River: the owner's kit (29 Dec 2026). The first half fits the couple's words into the kit's page (name
// sizes, the countdown, the reply's card). The second half is the kit's own movement, with the kit's numbers: the
// living pictures (one hidden WebGL canvas makes each painted scene paint itself in, then sway and ripple), the
// curtain of willow that follows the guest's finger, the film that settles exactly onto the cover, the sprigs that
// grow down, the watercolours painted in from the middle, the ribbon, the linen card that folds down when a reply
// is saved, and the lantern of the closing. The motion presets cover none of these, so none is used. With less
// motion there is no opening and nothing moves.
import { prefersReducedMotion } from '@linksmyevent/motion'
import { gsap, ScrollTrigger } from '@linksmyevent/motion/scroll'

const root = document.documentElement
const one = (s, r = document) => r.querySelector(s)
const all = (s, r = document) => Array.from(r.querySelectorAll(s))
const RM = prefersReducedMotion()
const cover = one('.wr-cover')
const topOf = (el) => el.getBoundingClientRect().top + scrollY
const indic = (s) => /[\u0900-\u0DFF]/.test(s)

// ---------------------------------------------------------------- letters
// Hindi and Malayalam words take the kit's own size and line height.
for (const e of all(
  '.wr-hosts, .wr-invite, .wr-date, .wr-tagline, .wr-storyHead, .wr-fn h3, .wr-venue h3, .wr-dressList dt',
))
  if (indic(e.textContent ?? '')) e.classList.add('wr-indic')

// A long word in a function's or a place's name steps down until it fits on its line, so it never breaks in two.
function fitWords() {
  for (const e of all('.wr-fn h3, .wr-venue h3, .wr-dressList dt')) {
    e.style.fontSize = ''
    e.style.overflowWrap = 'normal'
    let s = parseFloat(getComputedStyle(e).fontSize)
    while (s > 18 && e.scrollWidth > e.clientWidth + 1) {
      s -= 1
      e.style.fontSize = s + 'px'
    }
    e.style.overflowWrap = ''
  }
}
fitWords()
document.fonts?.ready.then(fitWords)

// The names: side by side when short, one under the other when long, and shrunk until they fit (the kit's setNames).
function setNames(e, max) {
  const names = all('span:not(.wr-amp)', e).map((s) => s.textContent ?? '')
  if (names.some(indic)) e.classList.add('wr-indic')
  if (names.join('').length < 9) e.classList.add('wr-inline')
  const fit = () => {
    e.style.overflowWrap = 'normal'
    e.style.fontSize = ''
    let s = parseFloat(getComputedStyle(e).fontSize)
    if (names.some(indic)) s *= 0.72
    e.style.fontSize = s + 'px'
    while (s > 20 && (e.scrollWidth > e.clientWidth + 1 || e.offsetHeight > max)) {
      s -= 1
      e.style.fontSize = s + 'px'
    }
    e.style.overflowWrap = ''
  }
  fit()
  document.fonts?.ready.then(fit)
  addEventListener('resize', fit)
}
for (const [sel, max] of [
  ['.wr-openNames', 150],
  ['.wr-cover .wr-names', 170],
  ['.wr-closeNames', 230],
]) {
  const e = one(sel)
  if (e) setNames(e, max)
}

// ---------------------------------------------------------------- the countdown
let onTick = null
{
  const sec = one('.wr-count')
  const when = sec ? Date.parse(sec.dataset.wrClock ?? '') : NaN
  if (sec && Number.isFinite(when)) {
    one('.wr-hms', sec).hidden = false
    const cell = {
      D: one('.wr-cdD', sec),
      H: one('.wr-cdH', sec),
      M: one('.wr-cdM', sec),
      S: one('.wr-cdS', sec),
    }
    const last = {}
    let ready = false
    const set = (k, v) => {
      if (last[k] === v) return
      last[k] = v
      cell[k].textContent = v
      if (onTick && ready && k !== 'D') onTick(cell[k])
    }
    const p2 = (n) => String(n).padStart(2, '0')
    const tick = () => {
      const s = Math.max(0, Math.floor((when - Date.now()) / 1000))
      set('D', String(Math.floor(s / 86400)))
      set('H', p2(Math.floor(s / 3600) % 24))
      set('M', p2(Math.floor(s / 60) % 60))
      set('S', p2(s % 60))
      ready = true
    }
    tick()
    setInterval(tick, 1000)
  }
}

// ---------------------------------------------------------------- reply saved: the kit's card takes the form's place
let sendReply = null
{
  const form = one('form[data-rsvp]')
  const thanks = one('.wr-thanks')
  if (form && thanks && typeof MutationObserver !== 'undefined') {
    const show = () => {
      form.hidden = true
      thanks.hidden = false
      thanks.focus({ preventScroll: true })
      scrollTo({ top: topOf(one('.wr-reply')), behavior: 'instant' })
    }
    const saved = () => {
      const name = String(form.elements.name?.value ?? '').trim()
      const coming = all('input[type=radio]:checked', form).some(
        (r) => r.value === 'coming' || r.value === 'yes',
      )
      one('.wr-thanksHead', thanks).textContent = coming ? 'See you there' : 'We’ll miss you'
      one('.wr-thanksText', thanks).textContent = coming
        ? `Thank you, ${name}. Your reply is in.`
        : `Thank you for telling us, ${name}.`
      if (sendReply) sendReply(form, show)
      else show()
    }
    // The page's own script marks the form once the reply is saved; a changed reply is saved the same way.
    let was = form.dataset.sent
    new MutationObserver(() => {
      if (form.dataset.sent === 'true' && (was !== 'true' || !form.hidden)) saved()
      was = form.dataset.sent
    }).observe(form, { attributes: true, attributeFilter: ['data-sent'] })
    form.addEventListener('submit', () => delete form.dataset.sent, true)
    one('.wr-again', thanks).addEventListener('click', () => {
      thanks.hidden = true
      form.hidden = false
      form.elements.name?.focus()
    })
  }
}

// A link that ends in #rsvp (a reminder) goes to the reply, after the opening when there is one. Only this page
// scrolls: scrollIntoView would also move the website around the phone in "Try it live".
function goFromLink() {
  const id = location.hash.slice(1)
  const el = id && document.getElementById(id)
  if (el) scrollTo({ top: topOf(el), behavior: 'auto' })
}
addEventListener('hashchange', goFromLink)

// ================================================================ movement (the kit's motion.js)
const op = one('.wr-opening')
if (RM || !cover) {
  op?.remove()
} else {
  ScrollTrigger.config({ ignoreMobileResize: true })
  root.classList.add('wr-move')
  const R = gsap.utils.random
  all('.wr-page h2:not(.wr-names),.wr-fn h3,.wr-venue h3').forEach((e) => (e.dataset.write = ''))
  all(
    '.wr-storyText p,.wr-fn .wr-txt p,.wr-dress dt,.wr-dress dd,.wr-live p,.wr-hosts,.wr-invite,.wr-date,.wr-tagline,.wr-hms,.wr-dial span',
  ).forEach((e) => (e.dataset.ink = ''))

  /* ---- living pictures: petals and leaves sway, water ripples, and each scene paints itself in.
     One hidden WebGL canvas paints whichever scenes are on screen. Without WebGL the plain picture shows. ---- */
  const Living = (() => {
    const c = document.createElement('canvas')
    const g = c.getContext('webgl2', {
      alpha: false,
      antialias: false,
      preserveDrawingBuffer: true,
      powerPreference: 'low-power',
    })
    const list = []
    const U = {}
    let dead = !g
    // A scene that cannot be painted goes back to its plain picture.
    const plain = (s) => {
      s.ready = false
      s.box.classList.remove('wr-lit')
      s.cv.remove()
    }
    if (g) {
      const sh = (t, s) => {
        const o = g.createShader(t)
        g.shaderSource(o, s)
        g.compileShader(o)
        return o
      }
      const P = g.createProgram()
      g.attachShader(
        P,
        sh(
          g.VERTEX_SHADER,
          '#version 300 es\nin vec2 p;out vec2 u;void main(){u=p*.5+.5;u.y=1.-u.y;gl_Position=vec4(p,0,1);}',
        ),
      )
      g.attachShader(
        P,
        sh(
          g.FRAGMENT_SHADER,
          '#version 300 es\nprecision highp float;in vec2 u;out vec4 o;uniform sampler2D T;uniform float t,lit,sway,glow;' +
            'void main(){vec3 b=textureLod(T,u,4.).rgb;float mx=max(b.r,max(b.g,b.b)),mn=min(b.r,min(b.g,b.b)),w=smoothstep(.03,.2,mx-mn)*smoothstep(.1,.3,mx);' +
            'vec2 d=vec2(sin(t*.85+u.y*8.+u.x*5.)+.5*sin(t*1.6+u.x*14.-u.y*4.),.55*cos(t*.95+u.x*9.+u.y*3.));vec3 k=texture(T,u+d*sway*w).rgb;' +
            'float f=.5*sin(t*4.1+u.x*3.)+.3*sin(t*7.3+1.7)+.2*sin(t*11.+u.x*9.);k+=vec3(1.,.6,.3)*glow*f*.12*smoothstep(.05,.3,k.r-k.b);' +
            'float br=dot(textureLod(T,u,1.).rgb,vec3(.33)),th=.62*(.55*u.y+.45*br),v=smoothstep(th,th+.34,lit*.97);o=vec4(mix(vec3(.992,.976,.933),k,v),1.);}',
        ),
      )
      g.bindAttribLocation(P, 0, 'p')
      g.linkProgram(P)
      if (!g.getProgramParameter(P, g.LINK_STATUS)) dead = true
      else {
        g.useProgram(P)
        for (const n of ['t', 'lit', 'sway', 'glow']) U[n] = g.getUniformLocation(P, n)
        g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer())
        g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW)
        g.enableVertexAttribArray(0)
        g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0)
      }
      c.addEventListener('webglcontextlost', () => {
        dead = true
        list.forEach(plain)
      })
    }
    function texture(s) {
      s.tex = g.createTexture()
      g.bindTexture(g.TEXTURE_2D, s.tex)
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, s.im)
      g.generateMipmap(g.TEXTURE_2D)
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR)
      for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T])
        g.texParameteri(g.TEXTURE_2D, k, g.MIRRORED_REPEAT)
    }
    function add(box, sway) {
      const s = { box, im: one('img', box), sway, lit: 0, on: false, t0: R(0, 40) }
      if (dead) {
        gsap.set(box, { opacity: 0 })
        s.flat = true
        return s
      }
      s.cv = document.createElement('canvas')
      box.append(s.cv)
      s.cx = s.cv.getContext('2d')
      box.classList.add('wr-lit')
      s.im.loading = 'eager'
      list.push(s)
      s.im
        .decode()
        .then(() => (s.ready = true))
        .catch(() => plain(s))
      new IntersectionObserver(
        (e) => {
          s.on = e[e.length - 1].isIntersecting
          if (!s.on && s.tex) {
            g.deleteTexture(s.tex)
            s.tex = null
          }
        },
        { rootMargin: '120px' },
      ).observe(box)
      return s
    }
    let odd = 0
    gsap.ticker.add((tm) => {
      if (dead || (odd ^= 1)) return
      for (const s of list) {
        if (!s.on || !s.ready || s.lit <= 0 || !s.box.isConnected || !s.box.clientWidth) continue
        if (!s.tex) {
          try {
            texture(s)
          } catch {
            // A picture the canvas may not read (another site's file): the plain picture shows.
            s.tex = null
            plain(s)
            continue
          }
        }
        const w = Math.min(
          s.im.naturalWidth,
          Math.round(s.box.clientWidth * Math.min(devicePixelRatio || 1, 2)),
        )
        const h = Math.round((w * s.im.naturalHeight) / s.im.naturalWidth)
        if (s.cv.width !== w || s.cv.height !== h) {
          s.cv.width = w
          s.cv.height = h
        }
        if (c.width !== w || c.height !== h) {
          c.width = w
          c.height = h
        }
        g.viewport(0, 0, w, h)
        g.bindTexture(g.TEXTURE_2D, s.tex)
        g.uniform1f(U.t, tm + s.t0)
        g.uniform1f(U.lit, s.lit)
        g.uniform1f(U.sway, s.sway)
        g.uniform1f(U.glow, s.glow || 0)
        g.drawArrays(g.TRIANGLES, 0, 3)
        s.cx.drawImage(c, 0, 0)
      }
    })
    return {
      add,
      // Painted at once (behind the opening). The kit forgot the plain picture here, so without WebGL its cover
      // stayed empty after the film; ours shows it.
      show: (s) => {
        if (s.flat) gsap.set(s.box, { opacity: 1 })
        else s.lit = 1
      },
      light: (s, d, wait) =>
        s.flat
          ? gsap.to(s.box, { opacity: 1, duration: d, delay: wait || 0 })
          : gsap.to(s, { lit: 1, duration: d, delay: wait || 0, ease: 'sine.inOut' }),
    }
  })()

  /* ---- building blocks: everything fades and settles, nothing pops ---- */
  const ink = (e, d) =>
    gsap.fromTo(
      e,
      { opacity: 0, filter: 'blur(10px)', y: 16 },
      {
        opacity: 1,
        filter: 'blur(0px)',
        y: 0,
        duration: 1.3,
        delay: d || 0,
        ease: 'power2.out',
        clearProps: 'filter,transform',
      },
    )
  const write = (e, d) =>
    gsap.fromTo(
      e,
      { '--wr-wipe': '0%' },
      {
        '--wr-wipe': '140%',
        duration: Math.min(2.4, 1.3 + (e.textContent ?? '').length * 0.04),
        delay: d || 0,
        ease: 'sine.inOut',
        onComplete: () => e.classList.add('wr-done'),
      },
    )
  const develop = (e, d, t) =>
    gsap.fromTo(
      e,
      { opacity: 0, filter: 'blur(18px) saturate(.5)', scale: 1.08 },
      {
        opacity: 1,
        filter: 'blur(0px) saturate(1)',
        scale: 1,
        duration: t || 2,
        delay: d || 0,
        ease: 'power2.out',
        clearProps: 'filter,transform',
      },
    )
  const seen = (e, fn, start) => {
    if (e) ScrollTrigger.create({ trigger: e, start: start || 'top 88%', once: true, onEnter: () => fn(e) })
  }
  const whileOn = (sec, tw) =>
    ScrollTrigger.create({
      trigger: sec,
      start: 'top bottom',
      end: 'bottom top',
      onToggle: (s) => tw.forEach((t) => t.paused(!s.isActive)),
    })
  const petal = (host) => {
    const p = document.createElement('i')
    p.className = 'wr-petal'
    p.style.backgroundPositionX = -24 * Math.floor(Math.random() * 7) + 'px'
    host.append(p)
    return p
  }
  function burst(host, x, y, n, sp, fall) {
    for (let i = 0; i < n; i++) {
      const p = petal(host)
      const a = R(0, 6.28)
      const v = R(0.2, 1) * sp
      const t = R(2.2, 3.8)
      gsap.set(p, { x: x - 12, y: y - 12, scale: R(0.4, 1.1), rotation: R(0, 360), opacity: 0 })
      gsap.to(p, { x: '+=' + Math.cos(a) * v, duration: t, ease: 'power3.out' })
      gsap
        .timeline({ onComplete: () => p.remove() })
        .to(p, { opacity: 1, duration: 0.3 })
        .to(p, { y: '+=' + (Math.sin(a) * v * 0.6 + fall * R(0.5, 1)), duration: t, ease: 'sine.inOut' }, 0)
        .to(p, { opacity: 0, duration: 0.8 }, t - 0.8)
      gsap.to(p, { rotation: '+=' + R(-300, 300), rotationX: R(-240, 240), duration: t })
    }
  }
  function drift(host, n) {
    const tw = []
    for (let i = 0; i < n; i++) {
      const p = petal(host)
      const W = host.clientWidth
      const H = Math.min(host.clientHeight, 1500)
      const t = R(12, 21)
      const s = R(0.35, 0.95)
      tw.push(
        gsap.fromTo(
          p,
          { y: -40, x: R(0, W - 24), scale: s },
          { y: H, duration: t, repeat: -1, delay: -R(0, t), ease: 'none' },
        ),
        gsap.to(p, { x: '+=' + R(20, 60), duration: R(2.6, 4), repeat: -1, yoyo: true, ease: 'sine.inOut' }),
        gsap.to(p, {
          rotation: 360 * (i % 2 ? 1 : -1),
          rotationX: 360,
          duration: R(7, 12),
          repeat: -1,
          ease: 'none',
        }),
      )
    }
    return tw
  }
  // slow camera move over a painted scene, led by the scroll
  const push = (box, trig) =>
    gsap.fromTo(
      all('img,canvas', box),
      { scale: 1.14, yPercent: -3 },
      {
        scale: 1,
        yPercent: 2,
        ease: 'none',
        scrollTrigger: { trigger: trig || box, start: 'top bottom', end: 'bottom top', scrub: 0.8 },
      },
    )
  // cut flowers and ribbon hang and move a little in the breeze
  const sway = (e, a, o) => {
    if (e)
      whileOn(e.closest('section'), [
        gsap.fromTo(
          e,
          { rotation: -a },
          {
            rotation: a,
            duration: R(2.8, 3.8),
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
            transformOrigin: o || '50% 0%',
          },
        ),
      ])
  }
  const grow = (e, t, d) =>
    gsap.fromTo(e, { '--wr-g': '0%' }, { '--wr-g': '135%', duration: t, delay: d || 0, ease: 'sine.inOut' })

  /* ---- cover ---- */
  const dawn = Living.add(one('.wr-dawn'), 0.0065)
  const por = one('.wr-cover .wr-portrait')
  const playCover = (t, painted) => {
    if (painted) Living.show(dawn)
    else Living.light(dawn, 2.8, t)
    if (por) develop(por, t + 0.5, 2)
    if (one('.wr-hosts')) ink(one('.wr-hosts'), t + 0.5)
    write(one('.wr-cover .wr-names'), t + 1.2)
    ;['.wr-invite', '.wr-cover .wr-date', '.wr-tagline'].forEach((s, i) => {
      if (one(s)) ink(one(s), t + 2.1 + i * 0.25)
    })
    whileOn(cover, drift(cover, 11))
  }
  gsap.fromTo(
    all('.wr-dawn canvas,.wr-dawn img'),
    { scale: 1.02, yPercent: 0 },
    {
      scale: 1.1,
      yPercent: 5,
      transformOrigin: '50% 100%',
      ease: 'none',
      scrollTrigger: { trigger: cover, start: 'top top', end: 'bottom top', scrub: 0.8 },
    },
  )
  if (por)
    whileOn(cover, [
      gsap.fromTo(
        por,
        { rotation: -1.1 },
        {
          rotation: 1.1,
          duration: 4.2,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
          transformOrigin: '50% 0%',
        },
      ),
    ])
  all('.wr-page .wr-scene:not(.wr-dawn)').forEach((b) => {
    const s = Living.add(b, +b.dataset.sway)
    if (b.matches('.wr-dusk')) s.glow = 1
    seen(b, () => Living.light(s, 3), 'top 82%')
    push(b)
  })

  /* ---- opening: a curtain of willow. It follows the guest's finger, and a tap starts the film, which
     ends on the cover painting itself. If the film cannot start, the strands part on their own instead ---- */
  if (!op || scrollY > 200) {
    op?.remove()
    playCover(0.1)
    if (location.hash) goFromLink()
  } else {
    root.classList.add('wr-locked')
    if (history.scrollRestoration) history.scrollRestoration = 'manual'
    scrollTo(0, 0)
    dispatchEvent(new Event('resize'))
    const W = op.clientWidth
    const H = op.clientHeight
    const N = Math.max(15, Math.round(W / 42))
    const iw = Math.max(W, H * 0.5625)
    const box = one('.wr-willow')
    const st = []
    const wind = { a: 1 }
    let gone = false
    Living.show(dawn)
    for (let layer = 0; layer < 2; layer++)
      for (let i = 0; i < N; i++) {
        const e = document.createElement('i')
        const cx = ((i + (layer ? 0.5 : 0)) / (N - 1)) * W
        const w = (W / N) * 2.3
        e.style.cssText =
          'left:' +
          (cx - w / 2) +
          'px;width:' +
          w +
          'px;background-size:' +
          iw +
          'px auto;background-position:' +
          -(cx - w / 2 + (iw - W) / 2) +
          'px ' +
          H * 0.92 * 0.03 +
          'px'
        box.append(e)
        st.push({
          e,
          x: cx,
          l: layer,
          s: cx < W / 2 ? -1 : 1,
          p: R(0, 6),
          f: R(0.7, 1.1),
          k: 0,
          v: 0,
          out: 0,
        })
      }
    const fall = drift(op, 10)
    let hx = -999
    let hv = 0
    op.addEventListener(
      'pointermove',
      (ev) => {
        hv = gsap.utils.clamp(-26, 26, ev.movementX || 0)
        hx = ev.clientX - op.getBoundingClientRect().left
      },
      { passive: true },
    )
    const tick = (tm) => {
      for (const s of st) {
        const near = Math.max(0, 1 - Math.abs(s.x - hx) / 90)
        s.v = (s.v + near * hv * 0.028 - s.k * 0.035) * 0.93
        s.k += s.v
        gsap.set(s.e, {
          rotation:
            -s.k * 0.6 - s.out * s.s * (9 + s.l * 4) + wind.a * Math.sin(tm * s.f + s.p + s.x * 0.012) * 0.55,
          x: s.out * s.s * (W * 0.62 + 60),
          skewX: s.out * s.s * 5,
        })
      }
      hv *= 0.8
    }
    gsap.ticker.add(tick)
    const card = one('.wr-openCard')
    const skip = one('.wr-skip')
    const film = one('.wr-film')
    gsap.fromTo(
      card,
      { opacity: 0, y: 46, filter: 'blur(10px)' },
      {
        opacity: 1,
        y: 0,
        filter: 'blur(0px)',
        duration: 1.8,
        delay: 0.6,
        ease: 'power2.out',
        clearProps: 'filter',
      },
    )
    const hang = gsap.fromTo(
      card,
      { rotation: -1.1 },
      {
        rotation: 1.1,
        duration: 3.4,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
        transformOrigin: '50% -20%',
      },
    )
    const finish = () => {
      gsap.ticker.remove(tick)
      fall.forEach((t) => t.kill())
      film.pause()
      film.removeAttribute('src')
      film.load()
      op.remove()
      ScrollTrigger.refresh()
      if (location.hash) goFromLink()
    }
    const end = () => {
      if (gone) return
      gone = true
      root.classList.remove('wr-locked')
      playCover(0.05, true)
    }
    const A = { x: (W - iw) / 2, y: 0, w: iw }
    const place = (r) => {
      film.style.left = r.x + 'px'
      film.style.top = r.y + 'px'
      film.style.width = r.w + 'px'
      film.style.height = (r.w * 16) / 9 + 'px'
    }
    place(A)
    // where the same painting sits on the cover, so the film can settle exactly onto it
    const target = () => {
      const im = one('.wr-dawn canvas') || one('.wr-dawn img')
      const b = im.getBoundingClientRect()
      const o = op.getBoundingClientRect()
      const w = Math.max(b.width, (b.height * 9) / 16)
      const h = (w * 16) / 9
      return { x: b.left - o.left + (b.width - w) * 0.28, y: b.top - o.top + (b.height - h), w }
    }
    const part = () => {
      burst(op, W / 2, H * 0.5, 26, W * 0.7, H * 0.4)
      gsap
        .timeline({ onComplete: finish })
        .to(wind, { a: 2.6, duration: 1.4, ease: 'sine.in' }, 0)
        .to(
          st,
          {
            out: 1,
            duration: 3.1,
            ease: 'power2.inOut',
            stagger: (i) => (Math.abs(st[i].x - W / 2) / W) * 1.1 + st[i].l * 0.12,
          },
          0,
        )
        .to('.wr-bank', { yPercent: 105, duration: 2.6, ease: 'power2.inOut' }, 0.3)
        .to('.wr-haze', { opacity: 0, duration: 1.9, ease: 'sine.inOut' }, 0.1)
        .add(end, 2)
    }
    film.muted = true
    card.addEventListener('click', () => {
      if (card.disabled) return
      card.disabled = true
      skip.hidden = false
      hang.kill()
      let state = 0
      let settle = false
      gsap.to(card, { y: -H * 0.14, opacity: 0, filter: 'blur(8px)', duration: 1, ease: 'power2.in' })
      gsap.to(wind, { a: 0.15, duration: 0.5 })
      hx = -999
      hv = 0
      const watch = () => {
        const t = film.currentTime
        if (gone && !settle) return gsap.ticker.remove(watch)
        if (t < 0.04) return
        if (!state) {
          state = 1
          gsap.to(film, { opacity: 1, duration: 0.5, ease: 'none' })
          gsap.to('.wr-opening > .wr-petal', { opacity: 0, duration: 1 })
        }
        if (!settle && t > 2.9) {
          settle = true
          const B = target()
          const r = { x: A.x, y: A.y, w: A.w }
          gsap.to(r, { x: B.x, y: B.y, w: B.w, duration: 1.7, ease: 'sine.inOut', onUpdate: () => place(r) })
        }
        if (t > 4.65) {
          gsap.ticker.remove(watch)
          end()
          gsap.set('.wr-willow,.wr-haze,.wr-bank', { display: 'none' })
          gsap.to(op, { opacity: 0, duration: 1.1, ease: 'sine.inOut', onComplete: finish })
        }
      }
      const fail = () => {
        if (state || gone) return
        state = 2
        gsap.ticker.remove(watch)
        film.pause()
        part()
      }
      gsap.ticker.add(watch)
      const p = film.play()
      if (p) p.catch(fail)
      setTimeout(fail, 3000)
    })
    // a touch anywhere opens it
    op.addEventListener('click', (ev) => {
      if (!ev.target.closest('.wr-openCard,.wr-skip')) card.click()
    })
    skip.addEventListener('click', () => {
      end()
      gsap.to(op, { opacity: 0, duration: 0.6, onComplete: finish })
    })
  }

  /* ---- headings, text, countdown, story, photos ---- */
  all('[data-write]').forEach((e) => seen(e, write))
  all('[data-ink]').forEach((e) => {
    if (!e.closest('.wr-cover') && !e.closest('.wr-closing'))
      seen(e, () => ink(e, e.matches('.wr-hour') ? 0.55 : e.matches('.wr-day') ? 0.35 : 0), 'top 92%')
  })
  if (one('.wr-count')) {
    seen(one('.wr-dial'), () => {
      const d = one('.wr-cdD')
      const to = +d.textContent
      const o = { v: 0 }
      ink(d)
      gsap.to(o, {
        v: to,
        duration: 2.4,
        ease: 'power3.out',
        onUpdate: () => (d.textContent = Math.round(o.v)),
      })
    })
    onTick = (e) => gsap.fromTo(e, { opacity: 0.3 }, { opacity: 1, duration: 0.6, ease: 'sine.out' })
  }
  // willow sprigs grow down from the top of the section, then hang in the breeze
  all('.wr-sprig').forEach((e) => {
    gsap.set(e, { '--wr-g': '0%' })
    seen(
      e,
      () => {
        grow(e, 3)
        gsap.fromTo(
          e,
          { skewX: -1.1 },
          {
            skewX: 1.1,
            duration: 3.8,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
            transformOrigin: '50% 0%',
          },
        )
      },
      'top 80%',
    )
  })
  seen(one('.wr-storyFig'), (f) => develop(f, 0, 2), 'top 80%')
  seen(one('.wr-storyText'), (f) => develop(f, 0.1, 1.8), 'top 82%')
  all('.wr-irises,.wr-bough').forEach((e) => {
    gsap.set(e, { opacity: 0 })
    seen(
      e,
      () =>
        gsap.fromTo(
          e,
          { opacity: 0, x: e.matches('.wr-bough') ? -60 : 50, filter: 'blur(8px)' },
          { opacity: 1, x: 0, filter: 'blur(0px)', duration: 1.9, ease: 'power2.out', clearProps: 'filter' },
        ),
      'top 94%',
    )
  })
  sway(one('.wr-irises'), 1.6, '70% 100%')
  sway(one('.wr-bough'), 1.3, '0% 40%')
  ScrollTrigger.batch('.wr-album figure', {
    start: 'top 90%',
    once: true,
    onEnter: (b) => b.forEach((e, i) => develop(e, i * 0.22, 1.8)),
  })

  /* ---- functions: each watercolour is painted in from the middle, wet edge first ---- */
  all('.wr-fn .wr-prop img').forEach((e, i) => {
    gsap.set(e, { '--wr-g': '0%' })
    seen(
      e,
      () => {
        grow(e, 2.8)
        gsap.fromTo(
          e,
          { filter: 'blur(5px) saturate(1.8)' },
          { filter: 'blur(0px) saturate(1)', duration: 2.8, ease: 'sine.out', clearProps: 'filter' },
        )
        gsap.fromTo(
          e,
          { y: 5, rotation: i % 2 ? 1.2 : -1.2 },
          {
            y: -5,
            rotation: i % 2 ? -1.2 : 1.2,
            duration: R(3, 4),
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
          },
        )
      },
      'top 82%',
    )
  })

  /* ---- venues, dress, reply ---- */
  all('.wr-venue').forEach((v) => seen(v, () => develop(v, 0, 1.6), 'top 84%'))
  if (one('.wr-dots')) {
    gsap.set('.wr-dots i', { opacity: 0 })
    seen(one('.wr-dots'), () => {
      gsap.fromTo(
        '.wr-dots i',
        { opacity: 0, scale: 0.2, filter: 'blur(10px)' },
        {
          opacity: 1,
          scale: 1,
          filter: 'blur(0px)',
          duration: 1.6,
          stagger: 0.16,
          ease: 'power2.out',
          clearProps: 'filter',
        },
      )
    })
  }
  seen(one('.wr-form'), (e) => develop(e, 0, 1.6), 'top 84%')
  const bow = one('.wr-bow')
  if (bow) {
    gsap.set(bow, { '--wr-g': '0%' })
    seen(bow, () => grow(bow, 2.2, 0.3), 'top 84%')
    sway(bow, 1.4, '50% 8%')
  }
  /* ---- reply: the same linen card folds down into the thank-you, so nothing pops or jumps ---- */
  let folding = false
  sendReply = (fm, done) => {
    if (folding) return
    folding = true
    const host = one('.wr-reply')
    const th = one('.wr-thanks')
    const h0 = fm.offsetHeight
    const top0 = fm.getBoundingClientRect().top
    const docTop = top0 + scrollY
    const base = host.getBoundingClientRect().top + scrollY
    // measure the thank-you card without disturbing the page
    th.style.cssText = 'position:absolute;visibility:hidden;width:' + fm.offsetWidth + 'px'
    th.hidden = false
    const h1 = th.offsetHeight
    th.hidden = true
    th.style.cssText = ''
    root.style.overflowAnchor = 'none'
    const kids = Array.from(fm.children)
    const o = { p: 0 }
    const top1 = docTop - base
    document.activeElement?.blur?.()
    gsap
      .timeline()
      .to(kids, { opacity: 0, duration: 0.55, ease: 'sine.inOut' }, 0)
      .set(fm, { height: h0, overflow: 'hidden', paddingBottom: 0 }, 0.55)
      .to(
        o,
        {
          p: 1,
          duration: 1.35,
          ease: 'power2.inOut',
          onUpdate: () => {
            const p = o.p
            fm.style.height = h0 + (h1 - h0) * p + 'px'
            scrollTo(0, docTop - (top0 + (top1 - top0) * p))
          },
        },
        0.55,
      )
      .add(() => {
        done()
        folding = false
        gsap.set(kids, { clearProps: 'opacity' })
        gsap.set(fm, { clearProps: 'height,overflow,paddingBottom' })
        gsap.set(fm, { opacity: 1 })
        root.style.overflowAnchor = ''
        gsap.delayedCall(1.4, ScrollTrigger.refresh)
        const h = one('.wr-thanksHead')
        h.classList.remove('wr-done')
        gsap.set(th, { opacity: 1 })
        write(h, 0)
        ink(one('.wr-thanksText'), 0.6)
        ink(one('.wr-again'), 0.95)
        for (let i = 0; i < 16; i++) {
          const p = petal(host)
          const W = host.clientWidth
          const t = R(4.5, 7)
          const x = R(0, W - 24)
          gsap.set(p, { x, y: -30, scale: R(0.45, 1), rotation: R(0, 360), opacity: 0 })
          gsap
            .timeline({ delay: R(0, 1.6), onComplete: () => p.remove() })
            .to(p, { opacity: 1, duration: 0.6 }, 0)
            .to(p, { y: Math.min(host.clientHeight, 620), duration: t, ease: 'none' }, 0)
            .to(p, { x: x + R(-60, 60), duration: t, ease: 'sine.inOut' }, 0)
            .to(p, { rotation: '+=' + R(-260, 260), rotationX: R(-200, 200), duration: t, ease: 'none' }, 0)
            .to(p, { opacity: 0, duration: 1 }, t - 1)
        }
      }, 1.92)
  }
  for (const n of ['change', 'toggle', 'click'])
    document.addEventListener(
      n,
      (e) => {
        if (e.target.closest?.('details,form,.wr-again')) setTimeout(() => ScrollTrigger.refresh(), 60)
      },
      true,
    )

  /* ---- closing ---- */
  const cl = one('.wr-closing')
  if (cl) {
    seen(one('.wr-closeNames'), (e) => {
      write(e, 0.5)
      all('.wr-closeDate').forEach((x, i) => ink(x, 0.3 + i * 1.3))
    })
    whileOn(cl, drift(cl, 9))
  }
  addEventListener('load', () => ScrollTrigger.refresh())
  document.fonts?.ready.then(() => ScrollTrigger.refresh())
}
