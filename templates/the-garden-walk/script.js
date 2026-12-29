// The Garden Walk: the owner's kit (29 Dec 2026). The first half fits the couple's words into the kit's page (name
// sizes, the countdown, the reply's card). The second half is the kit's own movement, with the kit's numbers: the
// walk through three painted arches (one WebGL canvas where leaves sway and water ripples, plain layers without it),
// the petals that follow the wind of the scroll, the flower bud and the film with its music that ends exactly on the
// cover, the swans, the birch arch, the celebrations that open one into the next, the iron gates, the flower frame,
// the reply that leaves as a paper lantern and the lanterns of the night. The motion presets cover none of these, so
// none is used. With less motion there is no opening and nothing moves.
import { prefersReducedMotion } from '@linksmyevent/motion'
import { gsap, ScrollTrigger } from '@linksmyevent/motion/scroll'

const root = document.documentElement
const one = (s, r = document) => r.querySelector(s)
const all = (s, r = document) => Array.from(r.querySelectorAll(s))
const RM = prefersReducedMotion()
const cover = one('.gw-cover')
const MOVE = !RM && Boolean(cover)
const topOf = (el) => el.getBoundingClientRect().top + scrollY
const indic = (s) => /[\u0900-\u0DFF]/.test(s)
const mk = (t, c, h) => {
  const e = document.createElement(t)
  e.className = c || ''
  if (h) h.append(e)
  return e
}

// ---------------------------------------------------------------- letters
// Hindi and Malayalam words take the kit's own size and line height.
for (const e of all(
  '.gw-hosts, .gw-invite, .gw-coverDate, .gw-tagline, .gw-storyHead, .gw-fn h3, .gw-venue h3, .gw-dressList dt',
))
  if (indic(e.textContent ?? '')) e.classList.add('gw-indic')

// The walk (the kit's own): with movement the cover becomes one long stroll, and its words stand in three acts, one
// under each arch. This is done before the names are sized, so they are sized where they will stand.
let stage = null
let walk = null
let acts = []
if (MOVE) {
  root.classList.add('gw-move')
  stage = one('.gw-stage')
  const inn = one('.gw-cover-in')
  walk = mk('div', 'gw-walk')
  cover.prepend(walk)
  walk.append(stage, inn)
  const act = (c, sels) => {
    const k = sels.map((s) => one(s, inn)).filter(Boolean)
    if (!k.length) return null
    const a = mk('div', 'gw-act ' + c, inn)
    a.append(...k)
    return a
  }
  acts = [
    act('gw-a1', ['.gw-names', '.gw-invite', '.gw-coverDate']),
    act('gw-a2', ['.gw-hosts']),
    act('gw-a3', ['.gw-portrait', '.gw-tagline']),
  ]
  for (const e of all('.gw-cover .gw-names, .gw-closeNames')) {
    e.dataset.write = ''
    e.style.setProperty('--gw-wipe', '0%')
  }
}

// The kit hangs the birch arch a fixed way down the story, for a heading of one line. A longer heading pushes the
// photo down, so the arch goes down with it and the photo still stands inside.
function seatBirch() {
  const bi = one('.gw-birch')
  const h = one('.gw-storyHead')
  if (!bi || !h) return
  const cs = getComputedStyle(h)
  const more =
    h.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - parseFloat(cs.lineHeight)
  bi.style.top = more > 2 ? 92 + more + 'px' : ''
}
seatBirch()
document.fonts?.ready.then(seatBirch)
addEventListener('resize', seatBirch)

// A long word in a function's or a place's name, or in the line above the names, steps down until it fits on its
// line, so it never breaks in two. In the walk, words also step down until they fit the room the kit gives them: a
// function's name, day and time under its painting, and a long line above the names under the birch arch.
function fitWords() {
  for (const e of all('.gw-fn h3, .gw-venue h3, .gw-dressList dt, .gw-act .gw-hosts')) {
    e.style.fontSize = ''
    e.style.overflowWrap = 'normal'
    const box = e.parentElement
    const cs = getComputedStyle(box)
    const room = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
    const txt = e.closest('.gw-move .gw-fn .gw-txt')
    const tall = () =>
      (txt && txt.clientHeight > 0 && txt.scrollHeight > txt.clientHeight + 1) ||
      (e.matches('.gw-hosts') && e.offsetHeight > innerHeight * 0.36)
    let s = parseFloat(getComputedStyle(e).fontSize)
    while (s > 17 && (e.scrollWidth > Math.min(e.clientWidth, room) + 1 || tall())) {
      s -= 1
      e.style.fontSize = s + 'px'
    }
    e.style.overflowWrap = ''
  }
}
fitWords()
document.fonts?.ready.then(fitWords)
addEventListener('resize', fitWords)

// The names: side by side when short, one under the other when long, and shrunk until they fit (the kit's setNames).
function setNames(e, max) {
  const names = all('span:not(.gw-amp)', e).map((s) => s.textContent ?? '')
  if (names.some(indic)) e.classList.add('gw-indic')
  if (names.join('').length < 9) e.classList.add('gw-inline')
  const wide = () =>
    e.scrollWidth > e.clientWidth + 1 ||
    Array.from(e.children).some((c) => c.clientWidth && c.scrollWidth > c.clientWidth + 1)
  const fit = () => {
    e.style.overflowWrap = 'normal'
    e.style.fontSize = ''
    let s = parseFloat(getComputedStyle(e).fontSize)
    if (names.some(indic)) s *= 0.72
    e.style.fontSize = s + 'px'
    while (s > 17 && (wide() || e.offsetHeight > max)) {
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
  ['.gw-cover .gw-names', 210],
  ['.gw-closeNames', 230],
]) {
  const e = one(sel)
  if (e) setNames(e, max)
}

// ---------------------------------------------------------------- the countdown
{
  const sec = one('.gw-count')
  const when = sec ? Date.parse(sec.dataset.gwClock ?? '') : NaN
  if (sec && Number.isFinite(when)) {
    one('.gw-hms', sec).hidden = false
    const cell = {
      D: one('.gw-cdD', sec),
      H: one('.gw-cdH', sec),
      M: one('.gw-cdM', sec),
      S: one('.gw-cdS', sec),
    }
    const last = {}
    const set = (k, v) => {
      if (last[k] === v) return
      last[k] = v
      cell[k].textContent = v
    }
    const p2 = (n) => String(n).padStart(2, '0')
    const tick = () => {
      const s = Math.max(0, Math.floor((when - Date.now()) / 1000))
      set('D', String(Math.floor(s / 86400)))
      set('H', p2(Math.floor(s / 3600) % 24))
      set('M', p2(Math.floor(s / 60) % 60))
      set('S', p2(s % 60))
    }
    tick()
    setInterval(tick, 1000)
  }
}

// ---------------------------------------------------------------- reply saved: the kit's card takes the form's place
let sendReply = null
{
  const form = one('form[data-rsvp]')
  const thanks = one('.gw-thanks')
  if (form && thanks && typeof MutationObserver !== 'undefined') {
    const show = () => {
      form.hidden = true
      thanks.hidden = false
      thanks.focus({ preventScroll: true })
      scrollTo({ top: topOf(one('.gw-reply')), behavior: 'instant' })
    }
    const saved = () => {
      const name = String(form.elements.name?.value ?? '').trim()
      const coming = all('input[type=radio]:checked', form).some(
        (r) => r.value === 'coming' || r.value === 'yes',
      )
      one('.gw-thanksHead', thanks).textContent = coming ? 'See you there' : 'We’ll miss you'
      one('.gw-thanksText', thanks).textContent = coming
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
    one('.gw-again', thanks).addEventListener('click', () => {
      thanks.hidden = true
      form.hidden = false
      form.elements.name?.focus()
    })
  }
}

// "Bigger text" makes every letter larger: the names, the long words and the birch arch are fitted again.
if (typeof MutationObserver !== 'undefined')
  new MutationObserver(() => {
    dispatchEvent(new Event('resize'))
    if (MOVE) ScrollTrigger.refresh()
  }).observe(root, { attributes: true, attributeFilter: ['data-easy'] })

// A link that ends in #rsvp (a reminder) goes to the reply, after the opening when there is one. Only this page
// scrolls: scrollIntoView would also move the website around the phone in "Try it live".
function goFromLink() {
  const id = location.hash.slice(1)
  const el = id && document.getElementById(id)
  if (el) scrollTo({ top: topOf(el), behavior: 'auto' })
}
addEventListener('hashchange', goFromLink)

// ================================================================ movement (the kit's motion.js)
const op = one('.gw-opening')
if (!MOVE) {
  op?.remove()
} else {
  ScrollTrigger.config({ ignoreMobileResize: true })
  const R = gsap.utils.random
  const clamp = (a, b, v) => Math.min(b, Math.max(a, v))
  const ss = (a, b, v) => {
    v = clamp(0, 1, (v - a) / (b - a))
    return v * v * (3 - 2 * v)
  }
  const art = stage.dataset.gwArt ?? ''

  /* ---- lettering and photos settle in, nothing pops ---- */
  const ink = (e, d) =>
    gsap.fromTo(
      e,
      { opacity: 0, filter: 'blur(8px)', y: 16 },
      {
        opacity: 1,
        filter: 'blur(0px)',
        y: 0,
        duration: 1.2,
        delay: d || 0,
        ease: 'power2.out',
        clearProps: 'filter,transform',
      },
    )
  const write = (e, d) =>
    gsap.fromTo(
      e,
      { '--gw-wipe': '0%' },
      {
        '--gw-wipe': '140%',
        duration: Math.min(2.2, 1.2 + (e.textContent ?? '').length * 0.035),
        delay: d || 0,
        ease: 'sine.inOut',
        onComplete: () => e.classList.add('gw-done'),
      },
    )
  const seen = (e, fn, start) => {
    if (e) ScrollTrigger.create({ trigger: e, start: start || 'top 88%', once: true, onEnter: () => fn(e) })
  }

  /* ---- the walk: cover becomes one long stroll through three painted arches ---- */
  const [a1, a2, a3] = acts
  const V = { p: 0, open: 1, mist: 1 }
  gsap.to(V, {
    p: 1,
    ease: 'none',
    scrollTrigger: { trigger: cover, start: 'top top', end: 'bottom bottom', scrub: 0.9 },
  })

  const GL = (() => {
    const c = document.createElement('canvas')
    const g = c.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' })
    if (!g) return null
    const FS =
      '#version 300 es\nprecision highp float;out vec4 o;uniform sampler2D D,A,B,C,G;uniform vec2 S,Z,O;uniform vec4 sc,al;uniform float t,open,mist;' +
      'float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}' +
      'vec2 at(vec2 P,vec2 v,float s){return((P-v)/s+v-O)/Z;}' +
      'vec4 lay(sampler2D T,vec2 u,float s,float sw,float z){if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)return vec4(0);vec3 m=textureLod(T,u,4.).rgb;float w=smoothstep(.04,.2,max(m.r,max(m.g,m.b))-min(m.r,min(m.g,m.b)));' +
      'vec2 d=vec2(sin(t*.9+u.y*7.+u.x*4.+z)+.5*sin(t*1.7+u.x*13.-u.y*5.),.4*cos(t*1.1+u.x*9.));vec4 k=texture(T,clamp(u+d*sw*(.25+w),.001,.999),max(0.,(s-1.7)*1.1));return k;}' +
      'void main(){vec2 P=vec2(gl_FragCoord.x,S.y-gl_FragCoord.y);vec2 V=vec2(.5,.7)*S;' +
      'vec2 u=at(P,O+vec2(.503,.80)*Z,sc.x);float wa=smoothstep(.862,.9,u.y);u.x+=wa*.0032*sin(u.y*260.-t*1.6)*(.4+u.y);u.y+=wa*.0014*sin(u.x*42.+t*1.1);vec3 k=texture(D,clamp(u,.001,.999)).rgb;' +
      'k+=wa*.05*pow(n(vec2(u.x*46.,u.y*230.-t*.8)),5.)*vec3(1.,.95,.86);float f=n(vec2(P.x/S.x*2.2+t*.05,P.y/S.y*5.))*smoothstep(.55,.78,P.y/S.y)*(1.-smoothstep(.8,1.,P.y/S.y));k=mix(k,vec3(.95,.94,.97),f*.38);' +
      'vec4 q;if(al.w>.003){q=lay(C,at(P,V,sc.w),sc.w,.0022,2.);k=mix(k,q.rgb,q.a*al.w);}if(al.z>.003){q=lay(B,at(P,V,sc.z),sc.z,.0026,4.);k=mix(k,q.rgb,q.a*al.z);}' +
      'if(al.y>.003){vec2 a=at(P,V,sc.y);vec2 w=(a-vec2(.238,.20))/vec2(.552,.762);if(w.x>0.&&w.x<1.){float s=sin(open),e=cos(open),m=step(.512,w.x),x=m>.5?(1.-w.x)/.488:w.x/.512,j=x/max(.001,e-x*.62*s);if(j<1.){float v=(w.y-.62)*(1.+.62*j*s)+.62;if(v>0.&&v<1.){q=textureLod(G,vec2(m>.5?1.-j*.488:j*.512,v),max(0.,1.+(sc.y-1.)*.0+s*.6)-.6);k=mix(k,q.rgb*(1.-.28*s),q.a*al.y*(1.-smoothstep(1.28,1.45,open)));}}}' +
      'q=lay(A,a,sc.y,.0030,0.);k=mix(k,q.rgb,q.a*al.y);}' +
      'k=mix(k,vec3(.965,.958,.955),mist*(.55+.45*n(P/S.x*3.+t*.1)));o=vec4(k,1);}'
    const sh = (t, s) => {
      const x = g.createShader(t)
      g.shaderSource(x, s)
      g.compileShader(x)
      return x
    }
    const P = g.createProgram()
    g.attachShader(P, sh(g.VERTEX_SHADER, '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0,1);}'))
    g.attachShader(P, sh(g.FRAGMENT_SHADER, FS))
    g.bindAttribLocation(P, 0, 'p')
    g.linkProgram(P)
    if (!g.getProgramParameter(P, g.LINK_STATUS)) return null
    g.useProgram(P)
    const U = {}
    for (const n of ['S', 'Z', 'O', 'sc', 'al', 't', 'open', 'mist']) U[n] = g.getUniformLocation(P, n)
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer())
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW)
    g.enableVertexAttribArray(0)
    g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0)
    const names = ['day', 'arch1', 'arch2', 'arch3', 'gate']
    const keys = ['D', 'A', 'B', 'C', 'G']
    // A picture the canvas may not read (another site's file) fails here, and the plain layers show instead.
    const ready = Promise.all(
      names.map((n, i) => {
        const im = i < 2 ? one(i ? '.gw-tArch' : '.gw-tDay') : new Image()
        if (i > 1) im.src = art + n + '.webp'
        return im.decode().then(() => {
          const x = g.createTexture()
          g.activeTexture(g.TEXTURE0 + i)
          g.bindTexture(g.TEXTURE_2D, x)
          g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im)
          g.generateMipmap(g.TEXTURE_2D)
          g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR)
          g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE)
          g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE)
          g.uniform1i(g.getUniformLocation(P, keys[i]), i)
        })
      }),
    )
    let dead = false
    let q = 1
    let slow = 0
    let lt = 0
    c.addEventListener('webglcontextlost', () => {
      dead = true
      stage.classList.remove('gw-gl')
      c.remove()
    })
    return {
      ready,
      el: c,
      ok: undefined,
      draw(tm, L) {
        if (dead) return
        const gap = tm - lt
        lt = tm
        if (gap > 0.027 && gap < 0.2) slow++
        else if (slow > 0) slow -= 0.5
        // softer picture on slower phones, never a jerky one
        if (slow > 45 && q > 0.55) {
          q -= 0.15
          slow = 0
        }
        const w = stage.clientWidth
        const h = stage.clientHeight
        const d = Math.min(devicePixelRatio || 1, 2) * q
        const W = Math.round(w * d)
        const H = Math.round(h * d)
        if (c.width !== W || c.height !== H) {
          c.width = W
          c.height = H
          g.viewport(0, 0, W, H)
        }
        const zh = Math.max(H, (W * 16) / 9)
        const zw = (zh * 9) / 16
        g.uniform2f(U.S, W, H)
        g.uniform2f(U.Z, zw, zh)
        g.uniform2f(U.O, (W - zw) / 2, H - zh)
        g.uniform4f(U.sc, L.day, L.s1, L.s2, L.s3)
        g.uniform4f(U.al, 1, L.a1, L.a2, L.a3)
        g.uniform1f(U.t, tm % 1000)
        g.uniform1f(U.open, V.open * 1.5)
        g.uniform1f(U.mist, V.mist)
        g.drawArrays(g.TRIANGLES, 0, 3)
      },
    }
  })()
  const layers = () => {
    const p = V.p
    return {
      day: 1 + 0.8 * ss(0, 1, p),
      s1: Math.exp(4.4 * p),
      a1: 1 - ss(0.2, 0.32, p),
      s3: Math.exp(3.6 * (p - 0.44)),
      a3: ss(0.2, 0.4, p) * (1 - ss(0.6, 0.7, p)),
      s2: 1.06 + 0.16 * ss(0.7, 1, p),
      a2: ss(0.55, 0.72, p),
    }
  }
  let onStage = true
  new IntersectionObserver((e) => (onStage = e[e.length - 1].isIntersecting)).observe(walk)
  const place = (a, o, s, y) => {
    if (!a) return
    a.style.opacity = o
    a.style.visibility = o < 0.01 ? 'hidden' : 'visible'
    a.style.transform = 'translateY(' + y + 'px) scale(' + s + ')'
  }
  // plain layers for phones without WebGL
  const flat = () => {
    if (one('.gw-tArch3')) return
    const last = one('.gw-tArch')
    for (const [cls, name] of [
      ['gw-tArch3', 'arch3'],
      ['gw-tArch2', 'arch2'],
    ]) {
      const e = mk('img', 'gw-fb ' + cls)
      e.alt = ''
      e.src = art + name + '.webp'
      last.before(e)
    }
    for (const e of all('.gw-stage .gw-fb'))
      e.style.transformOrigin = e.matches('.gw-tDay') ? '50% 80%' : '50% 70%'
  }
  const frame = (tm) => {
    if (!onStage) return
    const L = layers()
    const p = V.p
    if (a1) a1.style.pointerEvents = 'none'
    place(a1, 1 - ss(0.1, 0.22, p), 1 + 2.2 * p, -260 * p)
    place(a2, ss(0.38, 0.47, p) * (1 - ss(0.56, 0.64, p)), 0.9 + 0.5 * ss(0.36, 0.66, p), 0)
    place(a3, ss(0.68, 0.82, p), 0.88 + 0.12 * ss(0.66, 0.92, p), 26 * (1 - ss(0.66, 0.92, p)))
    if (GL && GL.ok) GL.draw(tm, L)
    else if (!GL || GL.ok === false) {
      flat()
      for (const [sel, s, o] of [
        ['.gw-tDay', L.day, 1],
        ['.gw-tArch3', L.s3, L.a3],
        ['.gw-tArch2', L.s2, L.a2],
        ['.gw-tArch', L.s1, L.a1],
      ]) {
        const t = one(sel)
        t.style.transform = 'scale(' + s + ')'
        t.style.opacity = o
        t.style.visibility = o < 0.01 ? 'hidden' : 'visible'
      }
    }
  }
  gsap.ticker.add(frame)
  if (GL)
    GL.ready
      .then(() => {
        stage.append(GL.el)
        GL.ok = true
        GL.draw(0, layers())
        stage.classList.add('gw-gl')
        gsap.to(V, { mist: 0, duration: 1.6, ease: 'sine.inOut' })
      })
      .catch(() => {
        GL.ok = false
        stage.classList.remove('gw-gl')
        V.mist = 0
      })

  /* ---- petals in the air: they follow the wind of the scroll ---- */
  const air = mk('canvas', 'gw-air', document.body)
  air.setAttribute('aria-hidden', 'true')
  const ax = air.getContext('2d')
  const sheet = new Image()
  const bits = []
  let wind = 0
  let ly = scrollY
  let dim = 1
  let walkOn = 1
  let calm = 1
  let airD = 1
  sheet.src = art + 'petal.webp'
  let quiet = false
  const closing = one('.gw-closing')
  if (one('.gw-functions') && closing)
    ScrollTrigger.create({
      trigger: '.gw-functions',
      endTrigger: closing,
      start: 'top 40%',
      end: 'top 60%',
      onToggle: (s) => (quiet = s.isActive),
    })
  const fitAir = () => {
    airD = Math.min(devicePixelRatio || 1, 2)
    air.width = innerWidth * airD
    air.height = innerHeight * airD
  }
  fitAir()
  addEventListener('resize', fitAir)
  const petal = (o) =>
    Object.assign(
      {
        x: R(0, innerWidth),
        y: R(-40, innerHeight),
        z: R(0.35, 1),
        r: R(0, 6),
        vr: R(-1, 1),
        f: R(0, 6),
        k: Math.floor(R(0, 7)),
        vx: 0,
        vy: 0,
        life: 1e9,
      },
      o,
    )
  for (let i = 0; i < 13; i++) bits.push(petal({}))
  gsap.ticker.add((tm, dt) => {
    if (!sheet.complete || !sheet.naturalWidth || document.hidden) return
    dt = Math.min(dt, 50) / 1000
    walkOn += ((onStage ? 1 : 0) - walkOn) * 0.04
    calm += ((quiet ? 0 : 1) - calm) * 0.06
    const sy = scrollY
    wind += (((sy - ly) / Math.max(dt, 0.008)) * 0.16 - wind) * 0.08
    ly = sy
    ax.setTransform(airD, 0, 0, airD, 0, 0)
    ax.clearRect(0, 0, innerWidth, innerHeight)
    for (let i = bits.length; i--;) {
      const b = bits[i]
      b.life -= dt
      if (b.life <= 0) {
        bits.splice(i, 1)
        continue
      }
      b.vx *= 0.985
      b.vy *= 0.985
      b.x += (Math.sin(tm * 0.8 + b.f) * 16 + 7 + b.vx) * b.z * dt
      b.y += ((24 + 14 * Math.sin(tm * 1.3 + b.f)) * b.z + b.vy - wind * b.z) * dt
      b.r += b.vr * dt
      if (b.life > 1e6) {
        if (b.y > innerHeight + 30) {
          b.y = -28
          b.x = R(0, innerWidth)
        }
        if (b.y < -40) {
          b.y = innerHeight + 20
          b.x = R(0, innerWidth)
        }
        if (b.x > innerWidth + 30) b.x = -25
      }
      const s = 21 * b.z
      const al = Math.min(1, b.life) * 0.85 * dim * (b.life > 1e6 && i > 4 ? walkOn : 1) * calm
      if (al < 0.01) continue
      ax.save()
      ax.globalAlpha = al
      ax.translate(b.x, b.y)
      ax.rotate(b.r)
      ax.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(tm * 1.1 + b.f)))
      ax.drawImage(sheet, b.k * 90, 0, 90, 90, -s / 2, -s / 2, s, s)
      ax.restore()
    }
  })
  const gustOf = (n, x, y) => {
    for (let i = 0; i < n; i++) {
      const a = R(-2.9, -0.2)
      const v = R(80, 420)
      bits.push(
        petal({
          x: x + R(-40, 40),
          y: y + R(-60, 60),
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v * 0.7,
          vr: R(-4, 4),
          life: R(3, 6),
        }),
      )
    }
  }

  /* ---- opening: a flower bud waits; a tap starts the film (with its music), which ends exactly on the cover
     painting. If the film cannot play, the bud simply grows towards the guest and melts into the page ---- */
  const lead = one('.gw-cover .gw-names')
  const soft = [one('.gw-invite'), one('.gw-coverDate')].filter(Boolean)
  gsap.set(soft, { opacity: 0 })
  const arrive = (t) => {
    write(lead, t)
    soft.forEach((e, i) => ink(e, t + 0.9 + i * 0.25))
  }
  if (!op || scrollY > 200) {
    op?.remove()
    arrive(0.6)
    if (location.hash) goFromLink()
  } else {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
    scrollTo(0, 0)
    root.classList.add('gw-locked')
    const pg = one('.gw-page')
    const tag = one('.gw-openCard')
    const film = one('.gw-film')
    const show = one('.gw-show')
    const skip = one('.gw-skip')
    const snd = one('.gw-sound')
    let state = 0
    let gone = false
    pg.inert = true
    // A link that ends in #rsvp would take the page down to the reply behind the opening: it stays on the cover,
    // where the film ends, until the page is handed over.
    const hold = () => {
      if (scrollY) scrollTo(0, 0)
    }
    addEventListener('scroll', hold)
    // the picture sits exactly where the cover painting sits, so the join cannot be seen
    const seat = () => {
      const W = op.clientWidth
      const H = op.clientHeight
      const h = Math.max(H, (W * 16) / 9)
      const w = (h * 9) / 16
      show.style.cssText =
        'translate:none;bottom:auto;aspect-ratio:auto;left:' +
        (W - w) / 2 +
        'px;top:' +
        (H - h) +
        'px;width:' +
        w +
        'px;height:' +
        h +
        'px'
    }
    seat()
    addEventListener('resize', seat)
    const idle = [
      gsap.fromTo(
        '.gw-bud',
        { scale: 1.0 },
        {
          scale: 1.035,
          duration: 5,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
          transformOrigin: '50% 100%',
        },
      ),
      gsap.fromTo(
        '.gw-glow',
        { opacity: 0.15 },
        { opacity: 1, duration: 2.6, repeat: -1, yoyo: true, ease: 'sine.inOut' },
      ),
    ]
    gsap.fromTo(
      '.gw-mono',
      { opacity: 0, y: 14 },
      { opacity: 1, y: 0, duration: 1.3, delay: 0.4, ease: 'power2.out' },
    )
    gsap.fromTo(
      '.gw-openCard .gw-tap',
      { opacity: 0, y: 14 },
      { opacity: 1, y: 0, duration: 1.2, delay: 1, ease: 'power2.out' },
    )
    const finish = () => {
      if (gone) return
      gone = true
      film.pause()
      film.removeAttribute('src')
      film.load()
      op.remove()
      removeEventListener('resize', seat)
      ScrollTrigger.refresh()
    }
    const paint = () => {
      snd.textContent = film.muted ? 'Sound off' : 'Sound on'
      snd.setAttribute('aria-pressed', String(!film.muted))
    }
    const watch = () => {
      const t = film.currentTime
      const D = film.duration || 8
      if (t < 0.04) return
      if (state === 1) {
        state = 2
        gsap.to(film, { opacity: 1, duration: 0.45, ease: 'none' })
      }
      if (t > D * 0.81 || film.ended) leave(1)
    }
    // the picture melts into the page; after a full viewing the music plays on to its last note
    const leave = (d, cut) => {
      if (state === 3) return
      state = 3
      gsap.ticker.remove(watch)
      removeEventListener('scroll', hold)
      pg.inert = false
      root.classList.remove('gw-locked')
      op.style.pointerEvents = 'none'
      op.style.background = 'none'
      gsap.to(skip, { opacity: 0, duration: 0.4, onComplete: () => (skip.hidden = true) })
      gsap.to(show, {
        opacity: 0,
        duration: d,
        ease: 'sine.inOut',
        onComplete: () => {
          ScrollTrigger.refresh()
          // a link that ends in #rsvp goes to the reply once the page is there
          if (location.hash) goFromLink()
        },
      })
      arrive(d * 0.4)
      const over = () => {
        if (!snd.isConnected) return
        gsap.to(snd, { opacity: 0, duration: 0.5 })
        gsap.delayedCall(0.6, finish)
      }
      if (cut || film.paused) {
        gsap.to(film, { volume: 0, duration: d, ease: 'none' })
        gsap.delayedCall(d, over)
      } else {
        snd.style.pointerEvents = 'auto'
        film.addEventListener('ended', over)
        gsap.delayedCall(4, over)
      }
    }
    const fail = () => {
      if (state !== 1) return
      film.pause()
      snd.hidden = true
      gsap.to('.gw-bud', { scale: 5.5, transformOrigin: '50% 50%', duration: 2.4, ease: 'power2.in' })
      gustOf(26, innerWidth / 2, innerHeight / 2)
      gsap.delayedCall(1.3, () => leave(1.3, true))
    }
    tag.addEventListener('click', () => {
      if (state) return
      state = 1
      tag.style.pointerEvents = 'none'
      idle.forEach((t) => t.kill())
      gsap.to('.gw-bud', { scale: 1, duration: 0.4, ease: 'sine.out' })
      gsap.to('.gw-glow', { opacity: 0, duration: 0.5 })
      gsap.to(tag, { opacity: 0, duration: 0.6, ease: 'sine.inOut' })
      skip.hidden = false
      snd.hidden = false
      gsap.from([skip, snd], { opacity: 0, duration: 0.6, delay: 0.5 })
      gsap.ticker.add(watch)
      // The music plays after the tap, as the kit has it. A phone that will not play sound gets the silent film.
      film.muted = false
      paint()
      const p = film.play()
      if (p)
        p.catch(() => {
          film.muted = true
          paint()
          const q = film.play()
          if (q) q.catch(fail)
        })
      setTimeout(fail, 4500)
    })
    snd.addEventListener('click', () => {
      film.muted = !film.muted
      paint()
    })
    skip.addEventListener('click', () => leave(0.7, true))
  }

  /* ---- the rest of the page ---- */
  all('.gw-page h2:not(.gw-names),.gw-venue h3').forEach((e) => {
    e.dataset.write = ''
    e.style.setProperty('--gw-wipe', '0%')
    seen(e, write)
  })
  seen(one('.gw-closeNames'), write, 'top 78%')
  all(
    '.gw-storyText p,.gw-dress dt,.gw-dress dd,.gw-live p,.gw-closing .gw-date,.gw-closing .gw-tagline,.gw-hms,.gw-dial span,.gw-know details,.gw-links a,.gw-live a',
  ).forEach((e) => {
    e.dataset.ink = ''
    seen(e, (x) => ink(x), 'top 92%')
  })
  const num = one('.gw-cdD')
  if (num) {
    const real = +(num.textContent ?? 0)
    seen(num, () => {
      const o = { v: real + 40 }
      gsap.to(o, {
        v: real,
        duration: 2.2,
        ease: 'power3.out',
        onUpdate: () => (num.textContent = String(Math.round(o.v))),
      })
    })
  }
  all('.gw-swans img').forEach((s, i) => {
    const d = i ? 1 : -1
    gsap.fromTo(
      s,
      { xPercent: 26 * d, opacity: 0 },
      {
        xPercent: 2.4 * d,
        opacity: 1,
        ease: 'none',
        scrollTrigger: { trigger: '.gw-count', start: 'top 45%', end: 'bottom 82%', scrub: 1.4 },
      },
    )
    gsap.to(s, {
      y: 3,
      rotation: 0.7 * d,
      duration: 2.6 + i * 0.4,
      repeat: -1,
      yoyo: true,
      ease: 'sine.inOut',
    })
  })

  const bi = one('.gw-birch')
  const sf = one('.gw-storyFig')
  if (bi && sf) {
    gsap.fromTo(
      bi,
      { scale: 0.9, opacity: 0 },
      {
        scale: 1,
        opacity: 1,
        ease: 'none',
        scrollTrigger: { trigger: '.gw-story', start: 'top 85%', end: 'top 15%', scrub: 1 },
      },
    )
    gsap.fromTo(
      '.gw-storyFig img',
      { clipPath: 'inset(100% 0% 0% 0% round 999px 999px 4px 4px)', scale: 1.12 },
      {
        clipPath: 'inset(0% 0% 0% 0% round 999px 999px 4px 4px)',
        scale: 1,
        duration: 2.1,
        ease: 'power2.inOut',
        scrollTrigger: { trigger: sf, start: 'top 78%' },
      },
    )
  }
  const bk = one('.gw-bank')
  if (bk)
    gsap.fromTo(
      bk,
      { yPercent: 46, clipPath: 'inset(0% 0% 60% 0%)' },
      {
        yPercent: 0,
        clipPath: 'inset(0% 0% 0% 0%)',
        ease: 'none',
        scrollTrigger: { trigger: bk, start: 'top 98%', end: 'top 45%', scrub: 1 },
      },
    )

  /* ---- the celebrations: each painting fills the screen, then an arch opens in it and you walk through to the
     next ---- */
  {
    const list = one('.gw-fnList')
    if (list) {
      const f = all('.gw-fn', list)
      const n = f.length
      const view = mk('div', 'gw-rooms', list)
      f.forEach((e, i) => {
        e.style.zIndex = i + 1
        view.append(e)
      })
      list.style.height = 100 + (n - 1) * 105 + 'svh'
      fitWords()
      const P = { v: 0 }
      const im = f.map((e) => one('img', e))
      const tx = f.map((e) => one('.gw-txt', e))
      let seenOn = false
      let last = -1
      gsap.to(P, {
        v: n - 1 || 1,
        ease: 'none',
        scrollTrigger: { trigger: list, start: 'top top', end: 'bottom bottom', scrub: 0.8 },
      })
      gsap.fromTo(
        view,
        { '--gw-veil': 1 },
        {
          '--gw-veil': 0,
          ease: 'none',
          scrollTrigger: { trigger: list, start: 'top 30%', end: 'top top', scrub: true },
        },
      )
      const rim = mk('i', 'gw-rim', view)
      const cv = mk('canvas', '', view)
      const cx = cv.getContext('2d')
      let sparks = []
      let kind = ''
      const glow = document.createElement('canvas')
      glow.width = glow.height = 64
      {
        const g = glow.getContext('2d')
        const r = g.createRadialGradient(32, 32, 0, 32, 32, 32)
        r.addColorStop(0, 'rgba(255,240,205,1)')
        r.addColorStop(0.25, 'rgba(255,205,125,.75)')
        r.addColorStop(1, 'rgba(255,180,90,0)')
        g.fillStyle = r
        g.fillRect(0, 0, 64, 64)
      }
      const TINT = { haldi: '#f2b61e', mehendi: '#e58fa0' }
      const fill = (k) => {
        kind = k
        sparks = []
        const lights = !TINT[k]
        for (let i = 0; i < (lights ? 26 : 18); i++)
          sparks.push({
            x: Math.random(),
            y: Math.random(),
            z: R(0.4, 1),
            r: R(0, 6),
            f: R(0, 6),
            s: R(0.5, 1.4),
          })
      }
      new IntersectionObserver((e) => (seenOn = e[e.length - 1].isIntersecting)).observe(view)
      gsap.ticker.add((tm, dt) => {
        if (!seenOn) return
        const v = n > 1 ? P.v : 0
        const cur = Math.min(n - 1, Math.floor(v))
        const q = v - cur
        const o = ss(0.42, 1, q)
        const H = view.clientHeight
        const W = view.clientWidth
        f.forEach((e, i) => {
          e.style.visibility = i === cur || (i === cur + 1 && o > 0) ? 'visible' : 'hidden'
        })
        const nx = f[cur + 1]
        if (Math.abs(v - last) > 1e-5) {
          last = v
          f[cur].style.clipPath = 'none'
          im[cur].style.transform = 'scale(' + (1.06 + 0.05 * ss(0, 0.42, q) + 0.62 * o) + ')'
          im[cur].style.transformOrigin = '50% 58%'
          tx[cur].style.opacity = 1 - ss(0.36, 0.6, q)
          tx[cur].style.transform = 'translateY(' + -18 * ss(0.36, 0.62, q) + 'px)'
          rim.style.opacity = 0
          if (nx && o > 0) {
            const top = 0.3 * H * (1 - o)
            const bot = 0.4 * H * (1 - o)
            const grow = 0.06 + 0.94 * o
            const sx = W * 0.5 * (1 - grow)
            const r = Math.max(0, (W - 2 * sx) / 2) * (1 - ss(0.72, 1, o))
            nx.style.clipPath =
              'inset(' +
              (top + (1 - grow) * 40) +
              'px ' +
              sx +
              'px ' +
              bot +
              'px ' +
              sx +
              'px round ' +
              r +
              'px ' +
              r +
              'px 0 0)'
            rim.style.cssText =
              'left:' +
              (sx - 5) +
              'px;right:' +
              (sx - 5) +
              'px;top:' +
              (top + (1 - grow) * 40 - 5) +
              'px;bottom:' +
              bot +
              'px;border-radius:' +
              (r + 5) +
              'px ' +
              (r + 5) +
              'px 0 0;opacity:' +
              ss(0, 0.12, o) * (1 - ss(0.86, 1, o))
            im[cur + 1].style.transformOrigin = '50% 58%'
            im[cur + 1].style.transform = 'scale(' + (1.06 + 0.34 * (1 - o)) + ')'
            tx[cur + 1].style.opacity = ss(0.8, 1, o)
            tx[cur + 1].style.transform = 'translateY(' + 20 * (1 - ss(0.75, 1, o)) + 'px)'
          }
        }
        // a little life in every scene: petals by day, lights by evening
        const k = (f[q > 0.7 && nx ? cur + 1 : cur].className.match(/gw-k-(\w+)/) || [])[1]
        if (k !== kind) fill(k)
        const d = Math.min(devicePixelRatio || 1, 2)
        const h = H * 0.84
        const fade = 1 - ss(0.3, 0.55, q) + ss(0.8, 1, q)
        if (cv.width !== Math.round(W * d)) {
          cv.width = Math.round(W * d)
          cv.height = Math.round(h * d)
        }
        cx.setTransform(d, 0, 0, d, 0, 0)
        cx.clearRect(0, 0, W, h)
        dt = Math.min(dt, 50) / 1000
        for (const b of sparks) {
          let edge = Math.min(1, (1 - b.y) * 4, b.y * 8)
          if (edge < 0) edge = 0
          if (TINT[k]) {
            b.y += 0.055 * b.z * dt
            if (b.y > 1) {
              b.y = 0
              b.x = Math.random()
            }
            const x = (b.x + 0.05 * Math.sin(tm * 0.7 + b.f)) * W
            const s = 11 * b.z
            cx.save()
            cx.globalAlpha = 0.9 * edge * fade
            cx.fillStyle = TINT[k]
            cx.translate(x, b.y * h)
            cx.rotate(b.r + tm * 0.6 * b.s)
            cx.scale(1, 0.3 + 0.7 * Math.abs(Math.sin(tm * b.s + b.f)))
            cx.beginPath()
            cx.ellipse(0, 0, s * 0.5, s * 0.32, 0, 0, 7)
            cx.fill()
            cx.restore()
          } else {
            b.y -= 0.018 * b.z * dt
            if (b.y < 0) {
              b.y = 1
              b.x = Math.random()
            }
            cx.globalAlpha = Math.max(0, 0.45 + 0.55 * Math.sin(tm * 1.4 * b.s + b.f)) * edge * fade
            const g = 26 * b.z
            cx.globalCompositeOperation = 'lighter'
            cx.drawImage(glow, (b.x + 0.03 * Math.sin(tm * 0.5 + b.f)) * W - g / 2, b.y * h - g / 2, g, g)
            cx.globalCompositeOperation = 'source-over'
          }
        }
      })
    }
  }

  /* ---- venues, dress, photos ---- */
  all('.gw-venue').forEach((v) => {
    const l = mk('i', 'gw-leaf gw-l', v)
    const r = mk('i', 'gw-leaf gw-r', v)
    gsap
      .timeline({
        scrollTrigger: { trigger: v, start: 'top 62%' },
        onComplete: () => {
          l.remove()
          r.remove()
        },
      })
      .to(l, { rotationY: -104, duration: 2.4, ease: 'power2.inOut' }, 0)
      .to(r, { rotationY: 104, duration: 2.4, ease: 'power2.inOut' }, 0.08)
      .to([l, r], { opacity: 0, duration: 0.7 }, 1.75)
  })
  const bw = one('.gw-bower')
  if (bw)
    gsap.fromTo(
      bw,
      { scale: 1.22, opacity: 0 },
      {
        scale: 1,
        opacity: 1,
        ease: 'none',
        scrollTrigger: { trigger: '.gw-dress', start: 'top 95%', end: 'top 25%', scrub: 1 },
      },
    )
  if (one('.gw-dots'))
    gsap.from('.gw-dots i', {
      scale: 0,
      rotation: -80,
      duration: 1.1,
      stagger: 0.14,
      ease: 'power2.out',
      scrollTrigger: { trigger: '.gw-dots', start: 'top 88%' },
    })
  all('.gw-album figure').forEach((b, i) => {
    gsap.fromTo(
      b,
      { opacity: 0, y: 46 + 20 * (i % 2) },
      {
        opacity: 1,
        y: 0,
        duration: 1.5,
        ease: 'power2.out',
        scrollTrigger: { trigger: b, start: 'top 92%' },
      },
    )
    gsap.fromTo(
      one('img', b),
      { scale: 1.16 },
      {
        scale: 1,
        ease: 'none',
        scrollTrigger: { trigger: b, start: 'top bottom', end: 'bottom top', scrub: 1 },
      },
    )
  })

  /* ---- dusk: paper lanterns rise from the lake ---- */
  if (closing) {
    const du = one('.gw-dusk img')
    gsap.fromTo(
      du,
      { scale: 1.18, transformOrigin: '50% 74%' },
      {
        scale: 1,
        ease: 'none',
        scrollTrigger: { trigger: closing, start: 'top bottom', end: 'bottom bottom', scrub: 1 },
      },
    )
    gsap.to(
      {},
      {
        scrollTrigger: {
          trigger: closing,
          start: 'top 70%',
          end: 'top 20%',
          scrub: true,
          onUpdate: (s) => (dim = 1 - s.progress),
        },
      },
    )
    const lans = []
    for (let q = 0; q < 9; q++) {
      const e = mk('img', 'gw-lan', closing)
      const z = R(0.28, 0.95)
      const t = 26 - 13 * z + R(0, 5)
      e.src = closing.dataset.gwLantern ?? ''
      e.alt = ''
      e.style.zIndex = -1
      const W = () => closing.clientWidth
      const H = closing.clientHeight
      lans.push(
        gsap
          .timeline({ repeat: -1, delay: -R(0, t), paused: true })
          .fromTo(
            e,
            {
              y: H * 0.86,
              x: W() * (q % 2 ? 0.73 + ((q * 0.037) % 0.13) : 0.01 + ((q * 0.041) % 0.15)),
              scale: z * 0.55,
              opacity: 0,
            },
            { y: H * 0.06, scale: z, duration: t, ease: 'none' },
            0,
          )
          .to(e, { opacity: 0.95, duration: 2 }, 0)
          .to(e, { opacity: 0, duration: 3 }, t - 3),
      )
      gsap.to(e, { rotation: 5, xPercent: 26, duration: R(3, 5), repeat: -1, yoyo: true, ease: 'sine.inOut' })
    }
    ScrollTrigger.create({
      trigger: closing,
      start: 'top bottom',
      end: 'bottom top',
      onToggle: (s) => lans.forEach((l) => l.paused(!s.isActive)),
    })
  }

  /* ---- reply: the card folds away and leaves as a lantern ---- */
  let folding = false
  sendReply = (fm, done) => {
    if (folding) return
    folding = true
    const host = one('.gw-reply')
    const th = one('.gw-thanks')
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
    const fly = mk('img', 'gw-fly', document.body)
    fly.src = host.dataset.gwLantern ?? ''
    fly.alt = ''
    gsap.set(fly, { opacity: 0, top: 0 })
    gsap
      .timeline()
      .to(kids, { opacity: 0, duration: 0.55, ease: 'sine.inOut' }, 0)
      .set(fm, { height: h0, overflow: 'hidden', paddingBottom: 0 }, 0.55)
      .to(
        o,
        {
          p: 1,
          duration: 1.3,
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
        const y = fm.getBoundingClientRect()
        gsap.fromTo(
          fly,
          { y: y.top + y.height / 2 - 80, scale: 0.5, opacity: 0 },
          { opacity: 1, scale: 1, duration: 1.1, ease: 'sine.out' },
        )
      }, 1.7)
      .add(() => {
        done()
        folding = false
        gsap.set(kids, { clearProps: 'opacity' })
        gsap.set(fm, { clearProps: 'height,overflow,paddingBottom' })
        root.style.overflowAnchor = ''
        gsap.delayedCall(1.4, ScrollTrigger.refresh)
        const h = one('.gw-thanksHead')
        h.dataset.write = ''
        h.classList.remove('gw-done')
        h.style.setProperty('--gw-wipe', '0%')
        gsap.set(['.gw-thanksText', '.gw-again'], { opacity: 0 })
        write(h, 2.3)
        ink(one('.gw-thanksText'), 2.9)
        ink(one('.gw-again'), 3.2)
        gsap.to(fly, { x: 34, rotation: 5, duration: 2.2, yoyo: true, repeat: 2, ease: 'sine.inOut' })
        gsap.to(fly, { y: -230, scale: 0.62, duration: 4.6, ease: 'sine.in', onComplete: () => fly.remove() })
      }, 2.8)
  }
  // Opening a question or changing the reply moves everything below it: the scroll-led parts are measured again.
  for (const n of ['change', 'toggle', 'click'])
    document.addEventListener(
      n,
      (e) => {
        if (e.target.closest?.('details,form,.gw-again')) setTimeout(() => ScrollTrigger.refresh(), 60)
      },
      true,
    )
  addEventListener('load', () => ScrollTrigger.refresh())
  document.fonts?.ready.then(() => ScrollTrigger.refresh())
}
