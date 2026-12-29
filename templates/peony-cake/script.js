// Peony Cake: the owner's kit (29 Dec 2026). The first half fits the couple's words into the kit's page (name
// sizes, the countdown, the reply's card). The second half is the kit's own movement, with the kit's numbers: the
// living pictures (one hidden WebGL canvas makes the painted flowers sway and each scene light up from its candles),
// the film behind the flower doors, the cake that is stacked tier by tier as the guest scrolls, the lace, the bow,
// the candelabra, the letter that dissolves into petals when a reply is saved, and the candles of the closing. The
// motion presets cover none of these, so none is used. With less motion there is no opening and nothing moves.
import { prefersReducedMotion } from '@linksmyevent/motion'
import { gsap, ScrollTrigger } from '@linksmyevent/motion/scroll'

const root = document.documentElement
const one = (s, r = document) => r.querySelector(s)
const all = (s, r = document) => Array.from(r.querySelectorAll(s))
const RM = prefersReducedMotion()
const cover = one('.pk-cover')
const topOf = (el) => el.getBoundingClientRect().top + scrollY
const indic = (s) => /[\u0900-\u0DFF]/.test(s)

// ---------------------------------------------------------------- letters
// Hindi and Malayalam words take the kit's own size and line height.
for (const e of all(
  '.pk-hosts, .pk-invite, .pk-date, .pk-tagline, .pk-storyHead, .pk-fn h3, .pk-venue h3, .pk-dressList dt',
))
  if (indic(e.textContent ?? '')) e.classList.add('pk-indic')

// The names: side by side when short, one under the other when long, and shrunk until they fit (the kit's setNames).
function setNames(e, max) {
  const names = all('span:not(.pk-amp)', e).map((s) => s.textContent ?? '')
  if (names.some(indic)) e.classList.add('pk-indic')
  if (names.join('').length < 9) e.classList.add('pk-inline')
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
  ['.pk-openNames', 150],
  ['.pk-cover .pk-names', 170],
  ['.pk-closeNames', 230],
]) {
  const e = one(sel)
  if (e) setNames(e, max)
}

// ---------------------------------------------------------------- the countdown
let onTick = null
{
  const sec = one('.pk-count')
  const when = sec ? Date.parse(sec.dataset.pkClock ?? '') : NaN
  if (sec && Number.isFinite(when)) {
    one('.pk-hms', sec).hidden = false
    const cell = {
      D: one('.pk-cdD', sec),
      H: one('.pk-cdH', sec),
      M: one('.pk-cdM', sec),
      S: one('.pk-cdS', sec),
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
  const thanks = one('.pk-thanks')
  if (form && thanks && typeof MutationObserver !== 'undefined') {
    const show = () => {
      form.hidden = true
      thanks.hidden = false
      thanks.focus({ preventScroll: true })
      scrollTo({ top: topOf(one('.pk-reply')), behavior: 'instant' })
    }
    const saved = () => {
      const name = String(form.elements.name?.value ?? '').trim()
      const coming = all('input[type=radio]:checked', form).some(
        (r) => r.value === 'coming' || r.value === 'yes',
      )
      one('.pk-thanksHead', thanks).textContent = coming ? 'See you there' : 'We’ll miss you'
      one('.pk-thanksText', thanks).textContent = coming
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
    one('.pk-again', thanks).addEventListener('click', () => {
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
const op = one('.pk-opening')
if (RM || !cover) {
  op?.remove()
} else {
  ScrollTrigger.config({ ignoreMobileResize: true })
  root.classList.add('pk-move')
  const R = gsap.utils.random
  all('.pk-page h2:not(.pk-names)').forEach((e) => (e.dataset.write = ''))
  all(
    '.pk-storyText p,.pk-dress dt,.pk-dress dd,.pk-live p,.pk-hosts,.pk-invite,.pk-date,.pk-tagline,.pk-hms,.pk-dial span',
  ).forEach((e) => (e.dataset.ink = ''))

  /* ---- living pictures: petals and leaves sway, candlelight breathes, and each scene lights up from its candles.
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
      s.box.classList.remove('pk-lit')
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
          '#version 300 es\nprecision highp float;in vec2 u;out vec4 o;uniform sampler2D T;uniform float t,lit,sway;' +
            'void main(){vec3 b=textureLod(T,u,4.).rgb;float mx=max(b.r,max(b.g,b.b)),mn=min(b.r,min(b.g,b.b)),w=smoothstep(.08,.3,mx-mn)*smoothstep(.12,.34,mx);' +
            'vec2 d=vec2(sin(t*.85+u.y*8.+u.x*5.)+.5*sin(t*1.6+u.x*14.-u.y*4.),.55*cos(t*.95+u.x*9.+u.y*3.));vec3 k=texture(T,u+d*sway*w).rgb;' +
            'vec3 h=textureLod(T,u,6.).rgb;float gl=dot(h,vec3(.5,.35,.15)),f=.5*sin(t*5.1+u.x*3.)+.3*sin(t*8.3+1.7)+.2*sin(t*13.+u.x*9.);k*=1.+f*.16*smoothstep(.08,.5,gl);k+=vec3(1.,.55,.25)*gl*gl*.12*(1.+f);' +
            'float th=(1.-clamp(gl*2.4,0.,1.))*.72,v=smoothstep(th,th+.36,lit*1.1);o=vec4(k*v*mix(vec3(1.25,.8,.55),vec3(1.),v),1.);}',
        ),
      )
      g.bindAttribLocation(P, 0, 'p')
      g.linkProgram(P)
      if (!g.getProgramParameter(P, g.LINK_STATUS)) dead = true
      else {
        g.useProgram(P)
        for (const n of ['t', 'lit', 'sway']) U[n] = g.getUniformLocation(P, n)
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
      box.classList.add('pk-lit')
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
        g.drawArrays(g.TRIANGLES, 0, 3)
        s.cx.drawImage(c, 0, 0)
      }
    })
    return {
      add,
      light: (s, d, wait) =>
        s.flat
          ? gsap.to(s.box, { opacity: 1, duration: d, delay: wait || 0 })
          : gsap.to(s, { lit: 1, duration: d, delay: wait || 0, ease: 'sine.inOut' }),
    }
  })()

  /* ---- building blocks ---- */
  const ink = (e, d) => {
    const c = getComputedStyle(e).color
    return gsap.fromTo(
      e,
      { opacity: 0, filter: 'blur(9px)', color: '#d77f90' },
      {
        opacity: 1,
        filter: 'blur(0px)',
        color: c,
        duration: 0.75,
        delay: d || 0,
        ease: 'power2.out',
        clearProps: 'filter,color',
      },
    )
  }
  const write = (e, d) =>
    gsap.fromTo(
      e,
      { '--pk-wipe': '0%' },
      {
        '--pk-wipe': '118%',
        duration: Math.min(1.7, 0.7 + (e.textContent ?? '').length * 0.035),
        delay: d || 0,
        ease: 'power1.inOut',
        onComplete: () => e.classList.add('pk-done'),
      },
    )
  const develop = (e, d, t) =>
    gsap.fromTo(
      e,
      { opacity: 0, filter: 'blur(18px) brightness(.4)', scale: 1.08 },
      {
        opacity: 1,
        filter: 'blur(0px) brightness(1)',
        scale: 1,
        duration: t || 2,
        delay: d || 0,
        ease: 'power2.out',
        clearProps: 'filter,transform',
      },
    )
  const seen = (e, fn, start) => {
    if (e) ScrollTrigger.create({ trigger: e, start: start || 'top 86%', once: true, onEnter: () => fn(e) })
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
    p.className = 'pk-petal'
    p.style.backgroundPositionX = -24 * Math.floor(Math.random() * 7) + 'px'
    host.append(p)
    return p
  }
  function burst(host, x, y, n, sp, fall) {
    for (let i = 0; i < n; i++) {
      const p = petal(host)
      const a = R(0, 6.28)
      const v = R(0.3, 1) * sp
      const t = R(1.5, 2.8)
      gsap.set(p, { x: x - 12, y: y - 12, scale: R(0.5, 1.3), rotation: R(0, 360) })
      gsap.to(p, { x: '+=' + Math.cos(a) * v, duration: t, ease: 'expo.out' })
      gsap
        .timeline({ onComplete: () => p.remove() })
        .to(p, { y: '+=' + (Math.sin(a) * v * 0.7 - 40), duration: t * 0.3, ease: 'power2.out' })
        .to(p, { y: '+=' + fall * R(0.6, 1.2), duration: t * 0.7, ease: 'sine.in' })
        .to(p, { opacity: 0, duration: 0.4 }, t - 0.4)
      gsap.to(p, { rotation: '+=' + R(-400, 400), rotationX: R(-300, 300), duration: t })
    }
  }
  function drift(host, n) {
    const tw = []
    for (let i = 0; i < n; i++) {
      const p = petal(host)
      const W = host.clientWidth
      const H = host.clientHeight
      const t = R(9, 17)
      const s = R(0.45, 1.05)
      tw.push(
        gsap.fromTo(
          p,
          { y: -40, x: R(0, W), scale: s },
          { y: Math.min(H, 1500), duration: t, repeat: -1, delay: -R(0, t), ease: 'none' },
        ),
        gsap.to(p, { x: '+=' + R(30, 80), duration: R(1.8, 3), repeat: -1, yoyo: true, ease: 'sine.inOut' }),
        gsap.to(p, {
          rotation: 360 * (i % 2 ? 1 : -1),
          rotationX: 360,
          duration: R(5, 9),
          repeat: -1,
          ease: 'none',
        }),
      )
    }
    return tw
  }

  /* ---- cover ---- */
  const paint = Living.add(one('.pk-paint'), 0.007)
  gsap.set('.pk-cover .pk-corner', { opacity: 0 })
  gsap.set('.pk-cover .pk-portrait', { opacity: 0 })
  const playCover = (fast) => {
    const t = fast ? 0.15 : 0.1
    Living.light(paint, 2.6, t)
    all('.pk-cover .pk-corner').forEach((c, i) => {
      gsap.fromTo(
        c,
        { opacity: 0, scale: 0.25, rotation: i ? 28 : -28, filter: 'blur(8px)', transformOrigin: '50% 100%' },
        {
          opacity: 1,
          scale: 1,
          rotation: 0,
          filter: 'blur(0px)',
          duration: 1.7,
          delay: t + 1.4 + i * 0.2,
          ease: 'power3.out',
          clearProps: 'filter',
        },
      )
    })
    const pt = one('.pk-cover .pk-portrait')
    if (pt) develop(pt, t + 0.5, 2)
    const lead = one('.pk-hosts') || pt
    if (lead) ink(lead, t + 0.8)
    write(one('.pk-cover .pk-names'), t + 1.5)
    ;['.pk-invite', '.pk-cover .pk-date', '.pk-tagline'].forEach((s, i) => {
      if (one(s)) ink(one(s), t + 2.3 + i * 0.2)
    })
    whileOn(cover, drift(cover, 11))
    whileOn(
      cover,
      all('.pk-cover .pk-corner').map((c, i) =>
        gsap.to(c, {
          rotation: i ? 1.6 : -1.6,
          duration: 3.1 + i * 0.4,
          delay: t + 4,
          transformOrigin: '50% 100%',
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        }),
      ),
    )
  }
  // the cake stacks as you scroll: each tier drops, settles, and then the flowers open down its side
  const cake = one('.pk-cake')
  const tl = gsap.timeline({
    scrollTrigger: { trigger: '.pk-cakebox', start: 'top 82%', end: 'bottom 96%', scrub: 0.5 },
  })
  gsap.set('.pk-cake .pk-t', { opacity: 0 })
  ;['pk-t4', 'pk-t3', 'pk-t2', 'pk-t1'].forEach((k, i) => {
    const e = one('.' + k, cake)
    const at = i * 0.8
    tl.fromTo(
      e,
      { y: i === 3 ? -110 : -210, rotation: i % 2 ? 4 : -4, opacity: 0 },
      { y: 0, rotation: 0, opacity: 1, duration: 1, ease: 'power2.in' },
      at,
    )
      .to(e, { scaleY: 0.93, scaleX: 1.02, transformOrigin: '50% 100%', duration: 0.14 }, at + 1)
      .to(e, { scaleY: 1, scaleX: 1, duration: 0.3, ease: 'back.out(3)' }, at + 1.14)
  })
  all('.pk-bl', cake).forEach((b, i) => {
    tl.fromTo(
      b,
      { scale: 0, rotation: -140 },
      { scale: 1, rotation: +b.dataset.r || 0, duration: 0.75, ease: 'back.out(1.7)' },
      3.5 + i * 0.085,
    )
  })
  tl.add(() => {}, '+=.3')
  // flowers never stand still: each bloom breathes and turns on its own rhythm
  const sway = (list, sec, amt) =>
    whileOn(
      sec,
      list.map((e) =>
        gsap.fromTo(
          e,
          { rotation: -amt * R(0.6, 1), y: 0 },
          {
            rotation: amt * R(0.6, 1),
            y: -R(1, 3),
            duration: R(1.9, 3.4),
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
            transformOrigin: '50% 60%',
          },
        ),
      ),
    )
  sway(all('.pk-bl img', cake), cover, 5)

  /* ---- opening: a tap pushes the camera through the doors into the light ---- */
  if (!op || scrollY > 200) {
    op?.remove()
    playCover()
    if (location.hash) goFromLink()
  } else {
    root.classList.add('pk-locked')
    if (history.scrollRestoration) history.scrollRestoration = 'manual'
    scrollTo(0, 0)
    dispatchEvent(new Event('resize'))
    const gate = one('.pk-gate')
    const gs = Living.add(gate, 0.005)
    let gone = false
    Living.light(gs, 2.8, 0.2)
    gsap.fromTo(gate, { scale: 1.08 }, { scale: 1, duration: 5, ease: 'power2.out' })
    gsap.from('.pk-openNames', {
      opacity: 0,
      filter: 'blur(14px)',
      y: 20,
      duration: 1.8,
      delay: 1.3,
      ease: 'power2.out',
      clearProps: 'filter',
    })
    gsap.from('.pk-tap', { opacity: 0, duration: 1.4, delay: 2.2 })
    const fall = drift(op, 9)
    const end = () => {
      if (gone) return
      gone = true
      root.classList.remove('pk-locked')
      playCover(0.05)
    }
    const film = one('.pk-film')
    const card = one('.pk-openCard')
    const skip = one('.pk-skip')
    const finish = () => {
      fall.forEach((t) => t.kill())
      film.pause()
      film.removeAttribute('src')
      film.load()
      op.remove()
      ScrollTrigger.refresh()
      if (location.hash) goFromLink()
    }
    // if the film cannot start (slow network, low-power mode), the camera still pushes through the picture of the doors
    const push = () => {
      gsap
        .timeline({ onComplete: finish })
        .to(gate, { scale: 3.4, duration: 3, ease: 'power2.in' }, 0)
        .fromTo(
          '.pk-glow',
          { opacity: 0, scale: 0.15 },
          { opacity: 1, scale: 1, duration: 2.2, ease: 'power2.in' },
          0.7,
        )
        .add(end, 2.7)
        .to(op, { opacity: 0, duration: 1.6, ease: 'sine.inOut' }, 2.9)
    }
    film.muted = true
    card.addEventListener('click', () => {
      if (card.disabled) return
      card.disabled = true
      skip.hidden = false
      let state = 0
      gsap.killTweensOf(gate)
      gsap.to(gate, { scale: 1, duration: 0.5, ease: 'power2.out' })
      gsap.to(card, { opacity: 0, duration: 0.9, ease: 'power2.out' })
      gsap.to(gs, { lit: 1, duration: 0.4, overwrite: true })
      const watch = () => {
        if (film.currentTime < 0.04 || gone) return
        if (!state) {
          state = 1
          gsap.to(film, { opacity: 1, duration: 0.45, ease: 'none' })
        }
        if (film.currentTime > 4.35) {
          gsap.ticker.remove(watch)
          end()
          gsap.to(op, { opacity: 0, duration: 1.7, ease: 'sine.inOut', onComplete: finish })
        }
      }
      const fail = () => {
        if (state || gone) return
        state = 2
        gsap.ticker.remove(watch)
        film.pause()
        push()
      }
      gsap.ticker.add(watch)
      const p = film.play()
      if (p) p.catch(fail)
      setTimeout(fail, 3000)
    })
    skip.addEventListener('click', () => {
      end()
      gsap.to(op, { opacity: 0, duration: 0.6, onComplete: finish })
    })
  }

  /* ---- headings, text, photos ---- */
  all('[data-write]').forEach((e) => seen(e, write))
  all('[data-ink]').forEach((e) => {
    if (!e.closest('.pk-cover') && !e.closest('.pk-closing')) seen(e, ink, 'top 90%')
  })
  gsap.set('.pk-album figure', { opacity: 0 })
  ScrollTrigger.batch('.pk-album figure', {
    start: 'top 92%',
    once: true,
    onEnter: (b) =>
      b.forEach((e, i) => {
        develop(e, i * 0.16)
        gsap.from(e, {
          scale: 0.9,
          rotation: i % 2 ? 3 : -3,
          duration: 1.1,
          delay: i * 0.16,
          ease: 'power3.out',
        })
      }),
  })
  // icing is piped from left to right, then the drops swing
  all('.pk-icing').forEach((e) => {
    gsap.set(e, { clipPath: 'inset(-10% 100% -20% 0)' })
    seen(
      e,
      () => {
        gsap.to(e, { clipPath: 'inset(-10% 0% -20% 0)', duration: 1.8, ease: 'power1.inOut' })
        gsap.fromTo(
          e,
          { skewX: 3, transformOrigin: '50% 0' },
          { skewX: 0, duration: 2.6, delay: 1.2, ease: 'elastic.out(1,.25)' },
        )
      },
      'top 92%',
    )
  })

  /* ---- countdown and bow ---- */
  if (one('.pk-count')) {
    seen(one('.pk-dial'), () => {
      const d = one('.pk-cdD')
      const to = +d.textContent
      const o = { v: 0 }
      gsap.fromTo(
        d,
        { opacity: 0, filter: 'blur(10px)', scale: 0.7 },
        {
          opacity: 1,
          filter: 'blur(0px)',
          scale: 1,
          duration: 1,
          ease: 'back.out(1.6)',
          clearProps: 'filter',
        },
      )
      gsap.to(o, {
        v: to,
        duration: 1.6,
        ease: 'power3.out',
        onUpdate: () => (d.textContent = Math.round(o.v)),
      })
    })
    onTick = (e) =>
      gsap.fromTo(
        e,
        { yPercent: -28, opacity: 0.15 },
        { yPercent: 0, opacity: 1, duration: 0.32, ease: 'power2.out' },
      )
  }
  const bow = one('.pk-bow')
  if (bow) {
    gsap.set(bow, { clipPath: 'inset(0 50% 78% 50%)' })
    seen(
      bow,
      () => {
        gsap
          .timeline()
          .to(bow, { clipPath: 'inset(-5% -5% 62% -5%)', duration: 0.6, ease: 'power2.out' })
          .to(bow, { clipPath: 'inset(-5% -5% -5% -5%)', duration: 1, ease: 'power1.inOut' })
        gsap.fromTo(
          bow,
          { scaleX: 0.6, scaleY: 1.2, transformOrigin: '50% 20%' },
          { scaleX: 1, scaleY: 1, duration: 1.5, ease: 'elastic.out(1,.45)' },
        )
        gsap.fromTo(
          bow,
          { rotation: -2.5 },
          { rotation: 2.5, duration: 2.6, delay: 1.6, repeat: -1, yoyo: true, ease: 'sine.inOut' },
        )
      },
      'top 82%',
    )
  }
  const fg = one('.pk-storyFig')
  if (fg) {
    gsap.set(fg, { opacity: 0 })
    seen(fg, () => develop(fg, 0, 2), 'top 80%')
  }

  /* ---- functions: every cake comes into focus on its doily, then its card ---- */
  all('.pk-fn').forEach((f) => {
    const pr = one('.pk-prop', f)
    const tx = one('.pk-txt', f)
    gsap.set([pr, tx], { opacity: 0 })
    seen(
      f,
      () => {
        gsap.fromTo(
          pr,
          { opacity: 0, y: 46, scale: 0.94, filter: 'blur(12px)' },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            filter: 'blur(0px)',
            duration: 1.8,
            ease: 'power2.out',
            clearProps: 'filter,transform',
          },
        )
        gsap.fromTo(
          tx,
          { opacity: 0, y: 28, filter: 'blur(8px)' },
          {
            opacity: 1,
            y: 0,
            filter: 'blur(0px)',
            duration: 1.5,
            delay: 0.6,
            ease: 'power2.out',
            clearProps: 'filter,transform',
          },
        )
        if (f.classList.contains('pk-k-reception')) {
          let k = 0
          const mk = () => {
            if (k++ > 60) return
            const b = document.createElement('i')
            b.className = 'pk-bub'
            f.append(b)
            gsap.fromTo(
              b,
              {
                x: pr.offsetLeft + pr.offsetWidth * R(0.25, 0.75),
                y: pr.offsetHeight * R(0.35, 0.8),
                scale: R(0.4, 1.1),
                opacity: 1,
              },
              {
                y: '-=' + R(60, 150),
                x: '+=' + R(-12, 12),
                opacity: 0,
                duration: R(1.2, 2.2),
                onComplete: () => {
                  b.remove()
                  mk()
                },
              },
            )
          }
          for (let q = 0; q < 9; q++) gsap.delayedCall(1.1 + q * 0.16, mk)
        }
      },
      'top 74%',
    )
  })

  const dim = one('.pk-dress .pk-scene')
  if (dim) {
    const ds = Living.add(dim, 0.006)
    seen(dim, () => Living.light(ds, 2.6), 'top 80%')
  }
  /* ---- the letters of the places come into focus ---- */
  all('.pk-venue').forEach((v) => {
    gsap.set(v, { opacity: 0 })
    seen(v, () => develop(v, 0, 1.6), 'top 80%')
  })
  if (one('.pk-dots')) {
    gsap.set('.pk-dots i', { opacity: 0 })
    seen(one('.pk-dots'), () => {
      gsap.fromTo(
        '.pk-dots i',
        { opacity: 1, x: -260, rotation: -560 },
        {
          opacity: 1,
          x: 0,
          rotation: (i) => (i % 2 ? 12 : -14),
          duration: 1.5,
          stagger: { each: 0.1, from: 'end' },
          ease: 'back.out(1.1)',
        },
      )
    })
  }
  const form = one('.pk-form')
  if (form) {
    gsap.set(form, { opacity: 0 })
    seen(
      form,
      () =>
        gsap.fromTo(
          form,
          { opacity: 0, y: 80, scale: 0.95 },
          { opacity: 1, y: 0, scale: 1, duration: 1.2, ease: 'power3.out', clearProps: 'transform' },
        ),
      'top 86%',
    )
  }

  // candelabra
  const fns = one('.pk-functions')
  if (fns) {
    all('.pk-cand').forEach((c, i) => {
      gsap.from(c, {
        y: 120,
        opacity: 0,
        duration: 1.3,
        delay: i * 0.15,
        ease: 'power3.out',
        scrollTrigger: { trigger: fns, start: 'top 78%', once: true },
      })
    })
    whileOn(
      fns,
      all('.pk-cand').map((c) =>
        gsap.to(c, { '--pk-g': 'random(.6,1)', duration: 0.2, repeat: -1, repeatRefresh: true }),
      ),
    )
  }

  /* ---- reply: the letter dissolves into petals ---- */
  sendReply = (fm, done) => {
    const host = one('.pk-reply')
    const r = fm.getBoundingClientRect()
    const h = host.getBoundingClientRect()
    const y = innerHeight * 0.5 - h.top
    burst(host, host.clientWidth / 2, y, 34, host.clientWidth * 0.62, 190)
    gsap
      .timeline()
      .to(fm, {
        opacity: 0,
        filter: 'blur(16px)',
        scale: 0.94,
        transformOrigin: '50% ' + (innerHeight * 0.5 - r.top) + 'px',
        duration: 1.3,
        ease: 'power2.inOut',
      })
      .add(() => {
        done()
        gsap.set(fm, { clearProps: 'filter,transform' })
        gsap.set(fm, { opacity: 1 })
        ScrollTrigger.refresh()
        ink(one('.pk-thanks'))
      }, 1.7)
  }
  for (const n of ['change', 'toggle', 'click'])
    document.addEventListener(
      n,
      (e) => {
        if (e.target.closest?.('details,form,.pk-again')) setTimeout(() => ScrollTrigger.refresh(), 60)
      },
      true,
    )

  /* ---- closing ---- */
  const cl = one('.pk-closing')
  if (cl) {
    seen(one('.pk-closeNames'), (e) => {
      write(e, 0.3)
      all('.pk-closeDate').forEach((x, i) => ink(x, 0.2 + i * 1.1))
    })
    gsap.set('.pk-flames i', { opacity: 0, scale: 0.2 })
    seen(
      one('.pk-flames'),
      () => {
        gsap.to('.pk-flames i', {
          opacity: 1,
          scale: 1,
          duration: 0.5,
          stagger: 0.28,
          delay: 0.3,
          ease: 'back.out(2)',
          onComplete: () =>
            whileOn(cl, [
              gsap.to('.pk-flames i', {
                opacity: 'random(.55,1)',
                scale: 'random(.85,1.15)',
                duration: 0.22,
                repeat: -1,
                repeatRefresh: true,
                stagger: 0.07,
                ease: 'sine.inOut',
              }),
            ]),
        })
      },
      'top 60%',
    )
    gsap.fromTo(
      '.pk-closing .pk-bg',
      { scale: 1.18 },
      {
        scale: 1,
        ease: 'none',
        transformOrigin: '50% 100%',
        scrollTrigger: { trigger: cl, start: 'top bottom', end: 'bottom bottom', scrub: true },
      },
    )
    whileOn(cl, drift(cl, 9))
  }
  addEventListener('load', () => ScrollTrigger.refresh())
  document.fonts?.ready.then(() => ScrollTrigger.refresh())
}
