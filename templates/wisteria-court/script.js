// Wisteria Court: the owner's kit (29 Dec 2026). This is the kit's app.js and scene.js with the kit's numbers. The
// first half fits the couple's words into the kit's page (name sizes, the vine that joins the functions, the
// countdown, the reply's card). The second half is the kit's movement: the painted stage (one small WebGL picture
// that keeps the water, the fountain and the wisteria moving), the falling petals, the opening film, the names that
// write themselves in, and everything that arrives as the guest scrolls. The motion presets cover none of these, so
// none is used. With less motion there is no opening and nothing moves.
import { prefersReducedMotion } from '@linksmyevent/motion'
import { gsap, ScrollTrigger } from '@linksmyevent/motion/scroll'

const root = document.documentElement
const one = (s, r = document) => r.querySelector(s)
const all = (s, r = document) => Array.from(r.querySelectorAll(s))
const still = prefersReducedMotion()
const topOf = (el) => el.getBoundingClientRect().top + scrollY
const stage = one('.wc-stage')
const cover = one('.wc-cover-in')
const names = all('.wc-cover-in .wc-names span:not(.wc-amp)').map((s) => s.textContent ?? '')

// ---------------------------------------------------------------- the couple's words
// Without a cover photo the wreath holds the first letter of each name, whatever its script.
const first = (s) =>
  typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter().segment(s)][0]?.segment : s[0]
all('.wc-mono .wc-i').forEach((e, i) => {
  e.textContent = first(names[i] ?? '') ?? ''
})

/* names shrink until they fit their space, whatever their length or script */
const fit = () => {
  for (const [sel, box, max] of [
    ['.wc-cover-in .wc-names', cover, 84],
    ['.wc-opening .wc-names', null, 76],
  ]) {
    const e = one(sel)
    if (!e || !e.offsetParent) continue
    const hs = parseFloat(getComputedStyle(root).getPropertyValue('--hs')) || 1
    const lim = box ? box.clientHeight : innerHeight * 0.4
    let s = max * hs
    e.style.fontSize = s + 'px'
    const long = names.join(' ').split(/\s+/)
    const probe = document.createElement('span')
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap'
    e.append(probe)
    const wide = () =>
      long.some((w) => ((probe.textContent = w), probe.offsetWidth > e.parentNode.clientWidth - s * 0.34))
    const tall = () =>
      (box ? [...box.children].reduce((a, c) => a + c.offsetHeight, 0) + 24 : e.offsetHeight) > lim
    while (s > 24 && (wide() || tall())) {
      s -= 2
      e.style.fontSize = s + 'px'
    }
    probe.remove()
  }
}

/* vine joining the functions */
const way = one('.wc-way')
const vine = () => {
  if (!way) return
  const b = way.getBoundingClientRect()
  const pts = all('.wc-fn .wc-m', way).map((m) => {
    const r = m.getBoundingClientRect()
    return [r.left - b.left + r.width / 2, r.top - b.top + r.height / 2]
  })
  one('path', way).setAttribute(
    'd',
    pts
      .map(([x, y], i) => {
        if (!i) return `M${x} ${y}`
        const [a, c] = pts[i - 1]
        const my = (c + y) / 2
        const mx = (a + x) / 2
        const k = x > a ? 1 : -1
        return `C${a} ${my + 6} ${mx - 34 * k} ${my + 22} ${mx} ${my}S${mx - 26 * k} ${my - 30} ${mx + 6 * k} ${my - 4}S${x} ${my} ${x} ${y}`
      })
      .join(''),
  )
}

/* countdown */
{
  const sec = one('.wc-countdown')
  const when = sec ? Date.parse(sec.dataset.wcClock ?? '') : NaN
  if (sec && Number.isFinite(when)) {
    const clock = all('.wc-clock b', sec)
    all('.wc-clock > div', sec).forEach((d) => (d.hidden = false))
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
  const done = one('.wc-done')
  if (form && done && typeof MutationObserver !== 'undefined') {
    form.addEventListener('change', () => ScrollTrigger.refresh())
    const saved = () => {
      const yes = all('input[type=radio]:checked', form).some(
        (r) => r.value === 'coming' || r.value === 'yes',
      )
      form.hidden = true
      one('.wc-doneText', done).textContent = yes ? 'We can\u2019t wait to see you.' : 'We will miss you.'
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
    one('.wc-again', done).addEventListener('click', () => {
      done.hidden = true
      form.hidden = false
      form.elements.name?.focus()
      ScrollTrigger.refresh()
    })
  }
}

/* photos: the arrow keys move the reel; a tap opens Linksmyevent's viewer */
one('.wc-reel')?.addEventListener('keydown', (e) => {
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

/* The painted stage (the kit's scene.js): drapes that gather like cloth, a garden that bleeds in like wet paint,
   gliding swans, moving water and swaying wisteria. One small WebGL picture. state.* are drape, paint, swan (0 to 1)
   and zoom. With one picture (the film's last frame) it only keeps the water and wisteria moving. */
function makeScene(canvas, srcs) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false })
  if (!gl) return Promise.reject(new Error('no webgl'))
  const vs =
    'attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}'
  const fs = `precision highp float;varying vec2 v;uniform sampler2D G,S,D;uniform float A,T,dr,pa,sw,zm,hue,flat_;
  float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float fb(vec2 p){return n(p)*.5+n(p*2.1+3.)*.27+n(p*4.3+7.)*.15+n(p*9.1)*.08;}
  vec4 swan(vec2 p,float side){float e=1.-sw;vec2 q=p;q.x+=(side<0.?e:-e)*.62;q.y+=sin(T*1.3+side)*.0012+e*sin(sw*22.+side)*.002;
    if((side<0.&&q.x>.4055)||(side>0.&&q.x<.4055)||q.x<0.||q.x>1.)return vec4(0);
    float y=(q.y*1920.-1480.)/380.;if(y<0.||y>1.)return vec4(0);vec4 o=texture2D(S,vec2(q.x,y));o.a*=mix(1.,smoothstep(0.,.07,abs(q.x-.4055)),min(1.,e*9.)*smoothstep(.4,.5,y));return o;}
  void main(){
    float ia=.5625;vec2 u=v;if(A<ia){u.x=.5+(v.x-.5)*A/ia;}else{u.y=1.-(1.-v.y)*ia/A;}
    vec2 p=(u-vec2(.45,.7))/zm+vec2(.45,.7);
    float hang=smoothstep(.0,.3,p.y)*(1.-smoothstep(.3,.46,p.y))*smoothstep(.14,.24,abs(p.x-.5));
    vec2 q=p;q.x+=sin(T*1.05+p.y*7.+p.x*3.)*.0065*hang;
    float w=smoothstep(mix(.765,.865,flat_),mix(.83,.91,flat_),p.y);q.x+=(sin(p.y*150.-T*1.7)+sin(p.y*83.+T*1.1+p.x*9.))*.0011*w*(1.+3.*(1.-sw));
    float ft=smoothstep(.75,.78,p.x)*smoothstep(.6,.63,p.y)*(1.-smoothstep(.72,.74,p.y));q.y+=sin(p.y*210.-T*9.)*.0009*ft;
    vec3 c=texture2D(G,q).rgb;c+=.05*w*smoothstep(.72,.95,n(vec2(p.x*46.,p.y*170.-T*.7)));
    vec2 tl=abs(mod(p*vec2(1.,1.)/vec2(.26,.13),2.)-1.);vec3 paper=texture2D(G,vec2(.37,.29)+tl*vec2(.26,.13)).rgb;
    float f=fb(p*vec2(5.,8.));
    float low=length((p-vec2(.4,.74))*vec2(1.05,1.25))*1.05,hi=.38+p.y*1.15;
    float t0=mix(hi,low,smoothstep(.36,.52,p.y))+(f-.5)*.62;
    float pr=pa*1.75-.32,m=smoothstep(0.,.16,pr-t0),ed=smoothstep(-.05,.02,pr-t0)*(1.-smoothstep(.02,.11,pr-t0));
    vec3 soft=mix(paper,c,.5+.5*smoothstep(.0,.5,pr-t0));
    c=mix(paper,soft,m);c*=1.-vec3(.05,.07,.055)*ed*(1.-smoothstep(.93,1.,pa));
    if(flat_<.5){vec4 s=swan(p,-1.);c=mix(c,s.rgb,s.a);s=swan(p,1.);c=mix(c,s.rgb,s.a);}
    if(dr<.999){
      float L=step(u.x,.5),x=mix(1.-u.x,u.x,L),lag=clamp(dr*1.35-.35*smoothstep(.0,1.,abs(u.y-.55)*1.6),0.,1.);
      float r=sin(u.y*8.-T*1.6+x*9.)*(.0028+.03*lag*(1.-lag)*4.*.5);
      float xs=(x+lag*.17)/(1.-lag*.68)+r*smoothstep(0.,.12,x);float g2=lag*lag;
      float y=u.y+lag*.03*sin(x*30.);
      vec4 d=vec4(0);if(xs<.5){float yy=y<.105?.21-y:y;yy=mix(yy,y,step(y,.105)*step(dr,.0001));d=texture2D(D,vec2(mix(1.-xs,xs,L),yy));
        d.rgb*=1.+.16*sin(xs*95.+u.y*3.)*g2+.05*sin(xs*41.-T)*lag;}
      float vy=u.y+dr*.32+.004*sin(T*1.4+u.x*9.)*dr;vec4 V=vy<.125&&vy>=0.?texture2D(D,vec2(u.x,vy)):vec4(0);
      V.a*=1.-smoothstep(.098,.106,vy)*smoothstep(0.,.02,dr);if(vy<.105&&abs(u.x-.5)<.5)d=mix(d,vec4(V.rgb,1.),V.a);
      if(hue>.5){float pk=smoothstep(.03,.16,d.r-d.g)*smoothstep(-.02,.06,d.b-d.g+.1);vec3 sg=vec3(d.g*.93+.02,d.r*.82+.03,d.g*.72);d.rgb=mix(d.rgb,sg,pk);}
      c=mix(c,d.rgb,d.a*(1.-smoothstep(.93,.999,dr)));
    }
    gl_FragColor=vec4(c,1.);}`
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
    gl.enableVertexAttribArray(0)
    gl.bindAttribLocation(P, 0, 'a')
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
      gl.uniform1i(gl.getUniformLocation(P, 'GSD'[k]), k)
    })
    const U = {}
    for (const k of ['A', 'T', 'dr', 'pa', 'sw', 'zm', 'hue', 'flat_']) U[k] = gl.getUniformLocation(P, k)
    const state = { drape: 0, paint: 0, swan: 0, zoom: 1.16 }
    const draw = (t) => {
      const r = Math.min(devicePixelRatio || 1, 2)
      const w = Math.min(1080, Math.round(canvas.clientWidth * r))
      const hh = Math.round((w * canvas.clientHeight) / canvas.clientWidth)
      if (canvas.width !== w || canvas.height !== hh) {
        canvas.width = w
        canvas.height = hh
        gl.viewport(0, 0, w, hh)
      }
      gl.uniform1f(U.A, w / hh)
      gl.uniform1f(U.T, t)
      gl.uniform1f(U.dr, state.drape)
      gl.uniform1f(U.pa, state.paint)
      gl.uniform1f(U.sw, state.swan)
      gl.uniform1f(U.zm, state.zoom)
      gl.uniform1f(U.flat_, srcs.length === 1 ? 1 : 0)
      gl.uniform1f(U.hue, root.dataset.wcColours === 'sage' ? 1 : 0)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    return { state, draw }
  })
}

/* petals */
const pc = one('.wc-petals')
const px = pc?.getContext('2d')
let petals = []
const petal = (burst) => ({
  x: Math.random() * pc.width,
  y: burst ? pc.height * (0.2 + Math.random() * 0.9) : -30,
  s: (burst ? 9 : 6) + Math.random() * 9,
  vx: burst ? (Math.random() - 0.5) * 7 : 0.3 + Math.random() * 0.5,
  vy: burst ? -1 - Math.random() * 4 : 0.5 + Math.random() * 0.7,
  r: Math.random() * 6,
  vr: (Math.random() - 0.5) * 0.06,
  c: ['#d9718f', '#e8a0b0', '#c25a86', '#f0bfc4'][(Math.random() * 4) | 0],
  burst,
})
const drawPetals = () => {
  px.clearRect(0, 0, pc.width, pc.height)
  petals = petals.filter((p) => p.y < pc.height * 0.93 && p.x > -50 && p.x < pc.width + 50)
  for (const p of petals) {
    p.vy += p.burst ? 0.035 : 0
    p.vx += Math.sin(p.y * 0.012 + p.r) * 0.02
    p.x += p.vx
    p.y += p.vy
    p.r += p.vr
    px.save()
    px.translate(p.x, p.y)
    px.rotate(p.r)
    px.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(p.r * 1.7)))
    px.globalAlpha = 0.82
    px.fillStyle = p.c
    px.beginPath()
    px.moveTo(0, -p.s)
    px.bezierCurveTo(p.s, -p.s * 0.7, p.s * 0.7, p.s * 0.8, 0, p.s)
    px.bezierCurveTo(-p.s * 0.7, p.s * 0.8, -p.s, -p.s * 0.7, 0, -p.s)
    px.fill()
    px.restore()
  }
}

/* start */
const opening = one('.wc-opening')
const scene = one('.wc-scene')
let film = one('.wc-film')
const layout = () => {
  fit()
  vine()
  if (pc?.isConnected) {
    pc.width = pc.clientWidth
    pc.height = pc.clientHeight
  }
}
// The film opening. It is left out with less motion, in the couple's preview, and on a page reloaded part-way down.
const willOpen = Boolean(stage && cover && opening && film && !still && scrollY <= 200)
if (!willOpen) {
  film?.remove()
  film = null
  opening?.remove()
  stage?.classList.add('wc-opened')
} else {
  root.classList.add('wc-locked')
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
addEventListener('load', vine)
if (way && typeof ResizeObserver !== 'undefined') new ResizeObserver(vine).observe(way)

if (still || !stage || !cover) {
  scene?.remove()
  pc?.remove()
  if (location.hash) goFromLink()
} else {
  root.classList.add('wc-move')
  makeScene(scene, [one('.wc-still', stage).currentSrc || one('.wc-still', stage).src])
    .then((sc) => {
      const S = sc.state
      Object.assign(S, { drape: 1, paint: 1, swan: 1, zoom: 1 })
      let seen = true
      const t0 = performance.now()
      let last = 0
      new IntersectionObserver((e) => (seen = e[0].isIntersecting)).observe(stage)
      const loop = (now) => {
        requestAnimationFrame(loop)
        if (!seen || document.hidden) return
        sc.draw((now - t0) / 1000)
        if (S.paint > 0.98 && now - last > 900 && petals.length < 9) {
          last = now
          petals.push(petal())
        }
        drawPetals()
      }
      sc.draw(0)
      requestAnimationFrame(loop)
      ready()
    })
    .catch(() => {
      scene.remove()
      ready()
    })
}

function ready() {
  gsap.registerPlugin(ScrollTrigger)
  const write = gsap
    .timeline({ paused: true, onComplete: scrollMotion })
    .add(() => {
      stage.classList.add('wc-opened')
      root.classList.remove('wc-locked')
    }, 0)
    .from(
      '.wc-cover-in .wc-names',
      { clipPath: 'inset(-20% 100% -20% -5%)', duration: 1.5, ease: 'power1.inOut' },
      0,
    )
    .from(
      '.wc-cover-in .wc-hosts,.wc-cover-in .wc-tagline,.wc-cover-in .wc-date',
      { autoAlpha: 0, y: 10, filter: 'blur(6px)', stagger: 0.18, duration: 0.8 },
      0.5,
    )
  if (!willOpen) {
    write.progress(1)
    if (location.hash) goFromLink()
    return
  }
  const open = one('.wc-open', opening)
  open.addEventListener(
    'click',
    () => {
      gsap.to(opening, { autoAlpha: 0, duration: 0.5, onComplete: () => opening.remove() })
      playFilm()
    },
    { once: true },
  )

  /* the film: the names write in at 5.6s; its last frame is the cover underneath, so it simply lifts away */
  function playFilm() {
    let named = false
    let gone = false
    const name = () => {
      if (!named) {
        named = true
        write.play()
      }
    }
    const end = () => {
      name()
      if (gone) return
      gone = true
      gsap.to(film, {
        autoAlpha: 0,
        duration: 0.5,
        onComplete: () => {
          film.remove()
          if (location.hash) goFromLink()
        },
      })
    }
    film.muted = true
    film.addEventListener('timeupdate', () => film.currentTime > 5.6 && name())
    film.addEventListener('ended', end, { once: true })
    film.addEventListener('error', end, { once: true })
    const guard = setTimeout(() => film.currentTime < 0.1 && end(), 6000)
    film.addEventListener('playing', () => clearTimeout(guard), { once: true })
    film.play().catch(end)
    // a second tap plays it 2.5 times faster
    setTimeout(() => stage.addEventListener('click', () => (film.playbackRate = 2.5)), 300)
  }
}

/* scroll motion */
function scrollMotion() {
  gsap.set('.wc-cover-in .wc-names', { clearProps: 'clipPath' })
  const once = (el, from, extra = {}) =>
    gsap.from(el, { ...from, scrollTrigger: { trigger: extra.trigger || el, start: 'top 86%', once: true } })
  all('.wc-page h2, .wc-page h3, .wc-closing .wc-names').forEach((e) =>
    once(e, {
      clipPath: 'inset(-20% 100% -20% -5%)',
      duration: 1.15,
      ease: 'power1.inOut',
      clearProps: 'clipPath',
    }),
  )
  all(
    '.wc-text,.wc-fn .wc-t p,.wc-place p,.wc-acts,.wc-dots,.wc-list dt,.wc-list dd,.wc-clock,.wc-stack,.wc-form>*,.wc-wishbox .lme-wishes-intro',
  ).forEach((e) =>
    once(e, { opacity: 0, y: 14, filter: 'blur(5px)', duration: 0.8, clearProps: 'filter,transform' }),
  )
  if (one('.wc-wreath'))
    once('.wc-wreath', { opacity: 0, scale: 0.86, rotation: -7, duration: 1.5, ease: 'power3.out' })
  all('.wc-sway').forEach((e) => {
    gsap.from(e, {
      yPercent: -100,
      duration: 1.5,
      ease: 'power3.out',
      scrollTrigger: { trigger: e.parentNode, start: 'top 80%', once: true },
    })
    gsap.fromTo(e, { skewX: -1.4 }, { skewX: 1.4, duration: 3.4, ease: 'sine.inOut', yoyo: true, repeat: -1 })
  })
  if (one('.wc-valance'))
    gsap.from('.wc-valance', {
      scaleY: 0.15,
      duration: 1.5,
      ease: 'elastic.out(1,.6)',
      scrollTrigger: { trigger: '.wc-functions', start: 'top 75%', once: true },
    })
  const path = one('.wc-way path')
  const len = path ? path.getTotalLength() : 0
  if (len)
    gsap.fromTo(
      path,
      { strokeDasharray: len * 1.2, strokeDashoffset: len * 1.2 },
      {
        strokeDashoffset: 0,
        ease: 'none',
        scrollTrigger: { trigger: '.wc-way', start: 'top 70%', end: 'bottom 75%', scrub: 0.6 },
      },
    )
  all('.wc-fn .wc-m img').forEach((e, i) =>
    once(e, { scale: 0, rotation: i % 2 ? 25 : -25, duration: 1.1, ease: 'back.out(1.7)' }),
  )
  all('.wc-story .wc-photo').forEach((e) =>
    once(e, { opacity: 0, y: 50, rotation: 9, duration: 1.2, ease: 'power3.out' }),
  )
  all('.wc-venue .wc-art,.wc-dress .wc-art').forEach((e) =>
    once(e, {
      clipPath: 'inset(0% 50% 0% 50%)',
      opacity: 0,
      duration: 1.6,
      ease: 'power2.inOut',
      clearProps: 'clipPath',
    }),
  )
  if (one('.wc-dress .wc-art'))
    gsap.to('.wc-dress .wc-art', {
      rotation: 0.8,
      transformOrigin: '50% 0',
      duration: 2.8,
      ease: 'sine.inOut',
      yoyo: true,
      repeat: -1,
    })
  all('.wc-dots i').forEach((e, i) =>
    gsap.from(e, {
      scale: 0,
      duration: 0.7,
      delay: i * 0.09,
      ease: 'back.out(2.2)',
      scrollTrigger: { trigger: '.wc-dots', start: 'top 88%', once: true },
    }),
  )
  all('.wc-reel button').forEach((e, i) =>
    gsap.from(e, {
      x: 90,
      opacity: 0,
      duration: 0.9,
      delay: Math.min(i, 3) * 0.13,
      ease: 'power3.out',
      scrollTrigger: { trigger: '.wc-reel', start: 'top 85%', once: true },
    }),
  )
  all('.wc-closing .wc-corner').forEach((e, i) =>
    gsap.from(e, {
      xPercent: i ? 60 : -60,
      opacity: 0,
      duration: 1.4,
      ease: 'power3.out',
      scrollTrigger: { trigger: '.wc-closing', start: 'top 80%', once: true },
    }),
  )
  if (one('.wc-closing .wc-art'))
    gsap.from('.wc-closing .wc-art', {
      yPercent: 18,
      opacity: 0,
      duration: 1.6,
      ease: 'power2.out',
      scrollTrigger: { trigger: '.wc-closing .wc-names', start: 'top 85%', once: true },
    })
  root.classList.add('wc-set')
  ScrollTrigger.refresh()
  addEventListener('load', () => ScrollTrigger.refresh())
}
