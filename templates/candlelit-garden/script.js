// Candlelit Garden: every movement of the owner's kit, with the kit's own numbers. The opening film; the garden
// painting itself in and its breeze (one WebGL picture maker bends a fine net over each painting); the filmed
// candle flames; the moth, the petals, the small paintings; words arriving and script being written; the
// countdown; the sealed letter after a reply. The motion presets cover none of these, so none is used.
// With reduced motion there is no opening and nothing moves; only the countdown's numbers change.
import { prefersReducedMotion } from '@linksmyevent/motion'

const root = document.documentElement
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s))
const canAnimate = typeof Element !== 'undefined' && 'animate' in Element.prototype
const RM = prefersReducedMotion() || !canAnimate
const page = $('main.page')
// Scroll this page only. (scrollIntoView would also scroll the website around the phone in "Try it live".)
const scrollToEl = (el) => el && scrollTo({ top: el.getBoundingClientRect().top + scrollY, behavior: 'auto' })

root.classList.add('cg-js')

// ---------------------------------------------------------------- the couple's font choice
// Plain letters are wider than the script, so headings step down in both choices; "easy for elders" (the one
// whose text starts with Mukta) is also 12.5% larger. Both as the kit has them.
{
  const cs = getComputedStyle(root)
  const display = cs.getPropertyValue('--font-display')
  if (display.trim() && !/Imperial Script/i.test(display)) root.classList.add('cg-plain')
  if (/^\s*['"]?Mukta/i.test(cs.getPropertyValue('--font-body'))) root.classList.add('cg-easy')
}

// "Play our song" floats over the page. The column is a size container (the kit's cqw sizes), and some
// browsers pin a floating button to a size container instead of the screen, so the button moves out of it.
{
  const song = $('[data-lme-song]')
  const audio = $('[data-lme-song-audio]')
  if (song && page?.contains(song)) document.body.append(song, ...(audio ? [audio] : []))
}
const startSong = () => {
  const button = $('[data-lme-song]')
  const audio = $('[data-lme-song-audio]')
  if (button && audio && audio.paused) button.click()
}

// Hindi and Malayalam names and headings sit lower and smaller than the script, as in the kit.
for (const el of $$('.cg-cover .cg-n, .cg-sec h2, .cg-sec h3, .cg-names span')) {
  if (!/[\u0900-\u0DFF]/.test(el.textContent || '')) continue
  const span = document.createElement('span')
  span.className = 'cg-indic'
  span.append(...el.childNodes)
  el.append(span)
}

/* the four paintings: what the breeze may move.
   SWAY lines, in fractions of the painting: [held at x,y,  middle x,y,  reach x,y,  swing in degrees,  seconds per swing]
   RIBBON lines ripple: [middle x,y, reach x,y].  STILL boxes never move: [left, top, right, bottom].
   WICK is where each candle's wax begins (the buttons are placed from it in sections/_art.liquid). */
const WIND = 1.35 // 1 is a light air, 2 is a windy day, 0 is still
// prettier-ignore
const GARDEN = {
  1:{wick:[[.8171,.5570,.0208],[.8991,.6298,.0221]], still:[[.800,.535,.842,.80],[.880,.61,.922,.86],[.775,.77,.862,.94],[.850,.84,.955,.97]], ribbon:[[.28,.55,.13,.16],[.43,.79,.13,.09],[.64,.965,.20,.05]],
    sway:[[.30,-.02,.31,.12,.40,.24,1.9,7.4],[.45,0,.57,.05,.17,.12,3.6,4.6],[.25,.17,.34,.27,.24,.16,4.2,5.2],[.05,.26,.03,.12,.14,.15,2.6,5.8],[-.02,.31,.13,.30,.22,.13,2.6,6.2],[0,.49,.08,.42,.17,.10,2.4,6.8],[.12,.51,.32,.42,.25,.15,4,4.9],[.12,.69,.16,.56,.19,.14,3.2,5.6],[.10,.82,.13,.71,.23,.11,1.3,7.8],[.20,.78,.35,.71,.19,.13,3.8,5],[.17,1.02,.17,.88,.26,.14,1,8.2],[.44,.95,.59,.90,.17,.09,3,5.4],[.70,-.01,.81,.11,.32,.22,3,6.4],[.83,.09,.85,.24,.24,.21,5.4,4.8],[.82,.81,.73,.73,.14,.11,4.2,5.1],[.87,.83,.96,.78,.11,.10,4.2,4.5],[.81,.93,.70,.89,.17,.10,3.4,5.7]]},
  2:{wick:[[.7855,.5877,.0241],[.8796,.6751,.026]], still:[[.765,.57,.805,.79],[.862,.655,.900,.84],[.745,.77,.825,.95],[.835,.82,.93,.98]], ribbon:[[.06,.34,.09,.14],[.13,.63,.14,.09],[.58,.81,.18,.10]],
    sway:[[.30,-.02,.31,.13,.42,.26,1.9,7.2],[.50,.02,.57,.07,.15,.11,3.6,4.7],[.14,.42,.22,.30,.19,.12,3,5.9],[.20,.36,.38,.40,.23,.17,4.4,5],[.02,.56,.12,.48,.18,.11,2.2,6.8],[.20,.44,.28,.51,.14,.10,2.8,5.7],[.12,.57,.30,.63,.24,.13,4.2,5.2],[.10,.82,.18,.74,.24,.12,1.3,7.8],[.33,1,.38,.87,.28,.15,1,8.2],[.03,1,.05,.93,.13,.12,2.4,6],[.60,.03,.78,.10,.30,.18,3,6.3],[.78,.09,.87,.26,.22,.21,5.4,4.8],[.77,.82,.70,.75,.12,.11,4.2,5.1],[.89,.84,.96,.81,.10,.10,4.2,4.5],[.76,.95,.66,.92,.16,.10,3.4,5.7]]},
  3:{wick:[[.7832,.4985,.0273],[.8776,.5716,.0273]], still:[[.765,.475,.805,.72],[.855,.55,.900,.80],[.745,.70,.825,.92],[.835,.77,.955,.96]], ribbon:[[.58,.81,.17,.10],[.47,.95,.42,.07]],
    sway:[[.28,-.02,.27,.12,.38,.25,1.9,7.3],[.42,.02,.53,.06,.18,.13,3.8,4.6],[.05,.38,.05,.24,.15,.22,2.6,6],[.20,.30,.36,.28,.20,.13,4.2,5.1],[.10,.44,.18,.37,.20,.12,2.8,6.2],[0,.50,.06,.46,.15,.11,2.4,6.6],[.10,.54,.20,.52,.24,.10,2.2,6.9],[.22,.42,.40,.48,.19,.17,4.4,4.9],[.06,.72,.10,.60,.18,.13,3,5.6],[.28,.80,.32,.70,.26,.13,1.3,7.8],[.17,1.02,.17,.84,.28,.16,1,8.2],[.97,0,.83,.10,.26,.18,3,6.3],[.88,.08,.85,.25,.22,.22,5.2,4.8],[.77,.76,.70,.67,.13,.12,4.2,5.1],[.88,.82,.95,.73,.12,.14,4.2,4.5],[.76,.93,.68,.85,.13,.12,3.4,5.7]]},
  4:{wick:[[.7998,.5179,.0267],[.8675,.6144,.028]], still:[[.780,.50,.820,.745],[.848,.595,.888,.84],[.765,.73,.835,.92],[.815,.82,.955,.96]], ribbon:[[.22,.62,.14,.10],[.47,.82,.16,.13],[.55,.965,.20,.05]],
    sway:[[.28,-.02,.27,.13,.40,.27,1.9,7.4],[.45,.02,.52,.06,.18,.13,3.6,4.7],[.10,.28,.10,.32,.14,.14,2.4,6],[.16,.32,.34,.33,.26,.16,4.2,5.1],[.10,.52,.10,.42,.19,.12,2.6,6.3],[.20,.60,.27,.51,.18,.12,2.6,6.6],[.02,.64,.06,.58,.14,.12,2.4,5.8],[.10,.82,.12,.72,.24,.12,1.3,7.8],[.25,.78,.36,.72,.18,.14,3.8,5],[.36,1,.37,.83,.24,.15,1,8.2],[.12,.92,.10,.97,.20,.10,2.8,5.6],[.68,-.01,.80,.10,.28,.20,3,6.4],[.86,.12,.86,.27,.22,.18,5.4,4.8],[.80,.82,.72,.77,.12,.14,4,5.2],[.88,.82,.94,.66,.13,.22,4.2,4.5],[.80,.95,.72,.90,.14,.12,3.4,5.7]]}
}
const R = 2736 / 1536

// ---------------------------------------------------------------- very long names shrink to fit
// The letters shrink until the cover holds them; headings do the same. The names matter most: the tagline steps
// down below the cover, then the small text tightens, before they get small.
function fit() {
  const wide = (e) => {
    e.style.overflowWrap = 'normal'
    const r = e.scrollWidth / e.clientWidth
    e.style.overflowWrap = ''
    return r
  }
  for (const e of $$('.cg-sec h2, .cg-sec h3, .cg-names')) {
    e.style.fontSize = ''
    const r = wide(e)
    if (r > 1.005)
      e.style.fontSize = Math.floor((parseFloat(getComputedStyle(e).fontSize) / r) * 9.8) / 10 + 'px'
  }
  const h = $('.cg-cover h1')
  const box = $('.cg-words')
  const stage = $('.cg-stage')
  const cover = $('.cg-cover')
  const tag = $('.cg-tagline')
  if (!h || !box || !stage || !cover) return
  const plain = parseFloat(getComputedStyle(root).getPropertyValue('--cg-hs')) < 1
  const top = plain ? 12 : 16
  let f
  let z
  const tall = () => box.offsetTop + box.offsetHeight > stage.clientHeight * 0.69
  const set = (v) => {
    f = v
    h.style.fontSize = v + 'cqw'
  }
  const small = (v) => {
    z = v
    box.style.setProperty('--z', v)
  }
  const shrink = (bad, lo) => {
    while (f > lo && bad()) set(f - 0.5)
  }
  if (tag) {
    box.append(tag)
    tag.classList.remove('cg-below')
  }
  small(1)
  set(top)
  shrink(() => $$('.cg-n', h).some((e) => wide(e) > 1.005), 3.6)
  const best = f
  shrink(tall, best * 0.7)
  if (tag && tall()) {
    cover.after(tag)
    tag.classList.add('cg-below')
    set(best)
    shrink(tall, best * 0.75)
  }
  while (z > 0.78 && tall()) small(z - 0.04)
  shrink(tall, 3.6)
}
fit()
addEventListener('resize', fit)
document.fonts?.ready.then(fit)
if (typeof MutationObserver !== 'undefined')
  new MutationObserver(fit).observe(root, { attributes: true, attributeFilter: ['data-easy'] })

// ---------------------------------------------------------------- candles: painted unlit, lit here
// Tap one to blow it out or light it again. assets/flame.webp holds 72 frames of one real flame, 12 across; each
// candle plays them from its own place at its own pace. LUM is how bright each frame is.
// prettier-ignore
const LUM = [0.76,0.74,0.78,0.8,0.79,0.85,0.82,0.85,0.83,0.85,0.87,0.89,0.93,0.95,0.97,0.98,0.98,1.0,0.97,1.0,0.99,0.97,0.98,0.96,0.94,0.92,0.89,0.86,0.82,0.81,0.77,0.75,0.74,0.68,0.67,0.6,0.57,0.55,0.51,0.49,0.43,0.39,0.33,0.29,0.25,0.2,0.16,0.14,0.1,0.08,0.05,0.05,0.05,0.04,0.02,0.0,0.02,0.02,0.03,0.05,0.06,0.09,0.1,0.14,0.14,0.15,0.2,0.25,0.33,0.42,0.52,0.62]
// One frame of the sheet (the kit's 120 × 423, saved at two thirds).
const FW = 80
const FH = 282
const FIRE = []
const flames = $$('.cg-flame')
const burning =
  typeof IntersectionObserver !== 'undefined'
    ? new IntersectionObserver(
        (es) =>
          es.forEach((e) => {
            const q = FIRE.find((x) => x.f === e.target)
            if (q) q.on = e.isIntersecting
          }),
        { rootMargin: '10% 0px' },
      )
    : null
let SHEET = null
function burn(q, dt) {
  q.n = (q.n + dt * q.v) % 72
  const i = q.n | 0
  const w = q.n - i
  const k = (i + 1) % 72
  const x = q.x
  const put = (n, a) => {
    x.globalAlpha = a
    x.drawImage(SHEET, (n % 12) * FW, ((n / 12) | 0) * FH, FW, FH, 0, 0, FW, FH)
  }
  x.clearRect(0, 0, FW, FH)
  x.globalCompositeOperation = 'lighter'
  put(i, 1 - w)
  put(k, w)
  x.globalCompositeOperation = 'source-over'
  q.f.style.setProperty('--b', (0.8 + 0.2 * LUM[i]).toFixed(3))
}
function light(f, on) {
  f.classList.toggle('is-lit', on)
  if (f.tagName === 'BUTTON') f.setAttribute('aria-pressed', String(on))
  const a = f.closest('.cg-art,.cg-em,.cg-candelabra')
  if (!a) return
  const n = $$('.cg-flame', a)
  a.glow = n.filter((x) => x.classList.contains('is-lit')).length / n.length
}
for (const f of flames) {
  const halo = document.createElement('span')
  halo.className = 'cg-halo'
  const wax = document.createElement('span')
  wax.className = 'cg-wax'
  const c = document.createElement('canvas')
  c.width = FW
  c.height = FH
  c.setAttribute('aria-hidden', 'true')
  f.append(halo, wax, c)
  const x = c.getContext('2d')
  if (x) FIRE.push({ f, x, n: Math.random() * 72, v: 21 + Math.random() * 6, on: !burning })
  burning?.observe(f)
  if (f.tagName === 'BUTTON') f.addEventListener('click', () => light(f, !f.classList.contains('is-lit')))
}
if (flames.length && page?.dataset.cgFlame) {
  SHEET = new Image()
  SHEET.src = page.dataset.cgFlame
  SHEET.decode()
    .then(() => {
      if (RM) {
        for (const q of FIRE) {
          q.n = 20
          burn(q, 0)
        }
        return
      }
      let last = 0
      const go = (now) => {
        const dt = Math.min(0.05, (now - (last || now)) / 1000)
        last = now
        for (const q of FIRE) if (q.on) burn(q, dt)
        requestAnimationFrame(go)
      }
      requestAnimationFrame(go)
    })
    .catch(() => {})
}

// ---------------------------------------------------------------- the breeze: the paintings themselves move
// One WebGL picture maker bends a fine net over each painting and copies the result into the windows on screen.
// Without WebGL, or with reduced motion, the painting stands still.
const loadPainting = (src) =>
  new Promise((yes, no) => {
    const i = new Image()
    i.onload = () => yes(i)
    i.onerror = no
    i.src = src
  })
const arts = $$('.cg-art').map((el) => ({
  el,
  n: +el.dataset.p,
  src: el.dataset.src,
  crop: el.dataset.crop.split(' ').map(Number),
  on: false,
  g: 0,
  t: 0,
  grow: 0,
}))
const cover = arts.find((a) => a.el.closest('.cg-cover')) || null
let opened = RM
const still = (a) => {
  a.el.style.backgroundImage = `url("${a.src}")`
}
const breeze = (() => {
  if (RM || !arts.length) return null
  const c = document.createElement('canvas')
  const gl = c.getContext('webgl2', { alpha: false, antialias: false })
  if (!gl) return null
  const n = (v) => Number(v).toFixed(5)
  const GX = 80
  const GY = 142
  const paint = {}
  let alive = true
  // prettier-ignore
  const VS = (G) => `#version 300 es
precision highp float;in vec2 a;out vec2 v,s;uniform float t,amp,grow;uniform vec4 crop;vec2 p,D;
float gust(vec2 q){return .72+.42*sin(t*.55-q.x*2.6+q.y*.7)+.22*sin(t*.23+1.3);}
void sw(vec2 a,vec2 c,vec2 r,float g,float w,float f){vec2 e=(p-c)/r;float k=1.-dot(e,e);if(k<=0.)return;k=k*k*(3.-2.*k);float s=sin(t*w+f)+.35*sin(t*w*2.17+f*1.7)+.3,h=amp*g*k*s*gust(c)-k*(1.-grow)*.22*sign(c.x-a.x+.001);vec2 q=p-a;D+=vec2(-q.y*sin(h)-q.x*(1.-cos(h)),q.x*sin(h)-q.y*(1.-cos(h)))-q*k*(1.-grow)*.28;}
void rb(vec2 c,vec2 r,float f){vec2 e=(p-c)/r;float k=1.-dot(e,e);if(k<=0.)return;k=k*k*(3.-2.*k);D+=amp*k*.0105*gust(c)*vec2(sin(p.y*17.-t*2.1+f),.8*sin(p.x*21.-t*1.8+f));}
float box(vec2 q,vec4 b){float s=.018;vec2 m=smoothstep(b.xy-s,b.xy,q)*(1.-smoothstep(b.zw,b.zw+s,q));return m.x*m.y;}
void main(){v=mix(crop.xy,crop.zw,a);p=vec2(v.x,v.y*${n(R)});D=vec2(0.);
${G.sway.map(([px, py, x, y, rx, ry, d, sec], i) => `sw(vec2(${n(px)},${n(py * R)}),vec2(${n(x)},${n(y * R)}),vec2(${n(rx)},${n(ry * R)}),${n(d * WIND * Math.PI / 180)},${n(6.28318 / sec)},${n(i * 2.4)});`).join('\n')}
${G.ribbon.map(([x, y, rx, ry], i) => `rb(vec2(${n(x)},${n(y * R)}),vec2(${n(rx)},${n(ry * R)}),${n(i * 1.9)});`).join('\n')}
D+=amp*.0011*gust(p)*vec2(sin(p.y*31.+p.x*12.-t*2.7),sin(p.x*37.-p.y*9.+t*2.3));
float k=0.;${G.still.map((b) => `k=max(k,box(v,vec4(${b.map(n)})));`).join('')}
float edge=smoothstep(0.,.045,v.x)*smoothstep(0.,.03,1.-v.x)*smoothstep(0.,.02,v.y)*smoothstep(0.,.03,1.-v.y);
D*=edge*(1.-k);s=v-vec2(D.x,D.y/${n(R)});gl_Position=vec4(a.x*2.-1.,1.-a.y*2.,0.,1.);}`
  // prettier-ignore
  const FS = (G) => `#version 300 es
precision highp float;in vec2 v,s;out vec4 o;uniform sampler2D T;uniform float t,glow,show;
float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5);}
float ns(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){vec3 k=texture(T,s,-.6).rgb;vec2 p=vec2(v.x,v.y*${n(R)});
vec2 l=vec2(${n(G.wick.reduce((a, w) => a + w[0], 0) / 2)},${n(G.wick.reduce((a, w) => a + w[1], 0) / 2 * R)});float fl=.84+.07*sin(t*3.1)+.05*sin(t*7.3)+.03*sin(t*12.9+1.),d=length((p-l)*vec2(1.,.85));vec3 w=vec3(1.03,1.,.955);k=mix(k,k*w,glow*fl*exp(-d*d*9.));
if(show<1.){float q=min(min(length(p-vec2(0.,.05)),length(p-vec2(0.,${n(R)}))),min(length(p-vec2(1.,0.)),length(p-vec2(1.,${n(R)}))))*.8+.30*ns(p*9.)+.12*ns(p*34.);k=mix(vec3(.9882,.9725,.9373),k,smoothstep(q,q+.22,show*1.5));}
o=vec4(min(k,1.),1.);}`
  const grid = []
  for (let y = 0; y < GY; y++)
    for (let x = 0; x < GX; x++) {
      const a = x / GX
      const b = y / GY
      const a2 = (x + 1) / GX
      const b2 = (y + 1) / GY
      grid.push(a, b, a2, b, a, b2, a, b2, a2, b, a2, b2)
    }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(grid), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  const sh = (ty, src) => {
    const x = gl.createShader(ty)
    gl.shaderSource(x, src)
    gl.compileShader(x)
    return x
  }
  const need = (k, src) =>
    (paint[k] ||= (async () => {
      const pic = await loadPainting(src)
      await pic.decode()
      const G = GARDEN[k]
      const pr = gl.createProgram()
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS(G)))
      gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS(G)))
      gl.bindAttribLocation(pr, 0, 'a')
      gl.linkProgram(pr)
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pr) || 'shader')
      const tex = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, pic)
      gl.generateMipmap(gl.TEXTURE_2D)
      for (const [a, b] of [
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      ])
        gl.texParameteri(gl.TEXTURE_2D, a, b)
      return {
        pr,
        tex,
        // how many pixels of the painting there are across
        w: pic.naturalWidth,
        u: Object.fromEntries(
          ['t', 'amp', 'grow', 'crop', 'glow', 'show'].map((name) => [name, gl.getUniformLocation(pr, name)]),
        ),
      }
    })())
  c.addEventListener('webglcontextlost', () => {
    alive = false
    for (const a of arts) {
      still(a)
      a.cv?.remove()
    }
  })
  return {
    prepare: (a) =>
      need(a.n, a.src)
        .then((P) => (a.P = P))
        .catch(() => {
          still(a)
          a.off = true
        }),
    draw(a, dt) {
      if (!alive || a.off || !a.P) return
      if (!a.cv) {
        a.cv = document.createElement('canvas')
        a.cx = a.cv.getContext('2d', { alpha: false })
        a.el.prepend(a.cv)
      }
      const w = Math.max(
        1,
        Math.min(
          Math.round((a.crop[2] - a.crop[0]) * a.P.w),
          Math.round(a.el.clientWidth * devicePixelRatio),
        ),
      )
      const h = Math.max(1, Math.round((w * a.el.clientHeight) / a.el.clientWidth))
      if (a.cv.width !== w || a.cv.height !== h) {
        a.cv.width = w
        a.cv.height = h
      }
      if (c.width < w || c.height < h) {
        c.width = Math.max(c.width, w)
        c.height = Math.max(c.height, h)
      }
      a.t += dt
      a.grow = Math.min(1, a.grow + dt / 3.4)
      a.g += ((a.el.glow || 0) - a.g) * Math.min(1, dt * 1.6)
      const u = a.P.u
      const e = 1 - Math.pow(1 - a.grow, 3)
      gl.viewport(0, c.height - h, w, h)
      gl.useProgram(a.P.pr)
      gl.bindTexture(gl.TEXTURE_2D, a.P.tex)
      gl.uniform1f(u.t, a.t + a.n * 7)
      gl.uniform1f(u.amp, e)
      gl.uniform1f(u.grow, a === cover ? e : 1)
      gl.uniform1f(u.show, a === cover ? a.grow * 1.02 : 1)
      gl.uniform1f(u.glow, a.g)
      gl.uniform4f(u.crop, ...a.crop)
      gl.drawArrays(gl.TRIANGLES, 0, GX * GY * 6)
      a.cx.drawImage(c, 0, 0, w, h, 0, 0, w, h)
    },
  }
})()
const hasIO = typeof IntersectionObserver !== 'undefined'
if (!breeze || !hasIO) {
  // Standing still: each painting is a plain picture, fetched as the guest gets near it.
  for (const a of arts) a.off = true
  if (cover) {
    still(cover)
    if (!RM) cover.el.style.opacity = '0'
  }
  const rest = arts.filter((a) => a !== cover)
  if (hasIO) {
    const near = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (!e.isIntersecting) return
          near.unobserve(e.target)
          const a = arts.find((x) => x.el === e.target)
          if (a) still(a)
        }),
      { rootMargin: '160% 0px' },
    )
    rest.forEach((a) => near.observe(a.el))
  } else rest.forEach(still)
} else {
  if (cover) breeze.prepare(cover)
  const near = new IntersectionObserver(
    (es) =>
      es.forEach((e) => {
        if (!e.isIntersecting) return
        near.unobserve(e.target)
        const a = arts.find((x) => x.el === e.target)
        if (a) breeze.prepare(a)
      }),
    { rootMargin: '160% 0px' },
  )
  arts.filter((a) => a !== cover).forEach((a) => near.observe(a.el))
  const seen = new IntersectionObserver(
    (es) =>
      es.forEach((e) => {
        const a = arts.find((x) => x.el === e.target)
        if (a) a.on = e.isIntersecting
      }),
    { rootMargin: '8% 0px' },
  )
  arts.forEach((a) => seen.observe(a.el))
  let last = 0
  const loop = (now) => {
    const dt = Math.min(0.05, (now - (last || now)) / 1000)
    last = now
    for (const a of arts) if (a.on && (a !== cover || opened)) breeze.draw(a, dt)
    requestAnimationFrame(loop)
  }
  requestAnimationFrame(loop)
}

// ---------------------------------------------------------------- the small paintings have a life of their own
if (!RM) {
  const sw = (q, kf, ms, o) =>
    $$(q).forEach((e) => {
      if (o) e.style.transformOrigin = o
      e.animate(kf, { duration: ms, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' })
    })
  sw('.cg-em.cg-lantern', [{ transform: 'rotate(-2.6deg)' }, { transform: 'rotate(2.6deg)' }], 2900, '40% 2%')
  sw(
    '.cg-em.cg-lemons>img',
    [{ transform: 'rotate(-2.4deg)' }, { transform: 'rotate(2.8deg)' }],
    3300,
    '3% 12%',
  )
  sw(
    '.cg-em.cg-coupes>img',
    [{ transform: 'rotate(-1.4deg)' }, { transform: 'rotate(1.4deg)' }],
    2700,
    '45% 92%',
  )
  sw(
    '.cg-boat>img',
    [{ transform: 'translateY(-1.5%) rotate(-2.2deg)' }, { transform: 'translateY(2.5%) rotate(2.2deg)' }],
    3400,
    '50% 80%',
  )
  $$('.cg-water path').forEach((p, i) =>
    p.animate(
      [
        { transform: 'translateX(-14px)', opacity: 0.35 },
        { transform: 'translateX(14px)', opacity: 1 },
      ],
      { duration: 2400 + i * 500, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' },
    ),
  )
  $$('.cg-steam').forEach((svg) =>
    $$('path', svg).forEach((p, i) => {
      const n = p.getTotalLength()
      p.style.strokeDasharray = `${n * 0.55} ${n}`
      p.animate(
        [
          { strokeDashoffset: -n * 0.1, opacity: 0, transform: 'translateY(6px)' },
          { opacity: 0.9, offset: 0.4 },
          { strokeDashoffset: -n * 0.6, opacity: 0, transform: 'translateY(-10px)' },
        ],
        { duration: 3200, delay: i * 1300, iterations: Infinity, easing: 'ease-out', fill: 'backwards' },
      )
    }),
  )
  // cut flowers around the photo nod too
  $$('.cg-sway').forEach((e, i) => {
    const r = 2.4 + (i % 3)
    e.style.transformOrigin = '50% 80%'
    e.animate([{ transform: `rotate(${-r}deg)` }, { transform: `rotate(${r}deg) translateY(-1.5%)` }], {
      duration: 2600 + i * 370,
      iterations: Infinity,
      direction: 'alternate',
      easing: 'ease-in-out',
    })
  })
}

// ---------------------------------------------------------------- the moth and the falling petals
function moths() {
  $$('.cg-moth').forEach((m) => {
    const [l, r] = m.children
    const o = { duration: 190, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' }
    l.animate([{ transform: 'rotateY(4deg)' }, { transform: 'rotateY(66deg)' }], o)
    r.animate([{ transform: 'rotateY(-4deg)' }, { transform: 'rotateY(-66deg)' }], o)
    m.animate(
      [
        { opacity: 0, transform: 'translate(130%,-160%) rotate(20deg)' },
        { opacity: 1, offset: 0.2 },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 3200, delay: 3600, fill: 'both', easing: 'cubic-bezier(.3,.6,.2,1)' },
    ).onfinish = () =>
      m.animate(
        [
          { transform: 'translate(0,0)' },
          { transform: 'translate(22%,60%) rotate(-12deg)' },
          { transform: 'translate(6%,190%) rotate(16deg)' },
          { transform: 'translate(48%,70%) rotate(4deg)' },
          { transform: 'translate(0,0)' },
        ],
        { duration: 11000, iterations: Infinity, easing: 'ease-in-out' },
      )
  })
}
const PETALS = (page?.dataset.cgPetals || '').split(' ').filter(Boolean)
function petals(box, first) {
  if (!box || !PETALS.length || !hasIO) return
  let n = 0
  let on = first
  new IntersectionObserver((e) => (on = e[0].isIntersecting)).observe(box)
  const drop = () => {
    if (document.hidden || !on) return
    const p = new Image()
    const s = 13 + Math.random() * 15
    const h = box.clientHeight * 1.18
    const x = (Math.random() - 0.5) * 150
    const t = Math.random() * 360
    p.src = PETALS[n++ % PETALS.length]
    p.alt = ''
    p.className = 'cg-petal'
    p.style.cssText = `left:${Math.random() * 90}%;width:${s}px;z-index:1`
    box.append(p)
    p.animate(
      [
        { transform: `rotate(${t}deg)` },
        { transform: `translate(${x}px,${h * 0.34}px) rotate(${t + 120}deg) rotateX(150deg)` },
        { transform: `translate(${x * 0.3}px,${h * 0.68}px) rotate(${t + 200}deg) rotateX(50deg)` },
        { transform: `translate(${x * 1.1}px,${h}px) rotate(${t + 330}deg) rotateX(190deg)` },
      ],
      { duration: 9000 + Math.random() * 4000 },
    ).onfinish = () => p.remove()
  }
  if (first) for (let i = 0; i < 4; i++) setTimeout(drop, 500 + i * 700)
  setInterval(drop, 2600)
}

// ---------------------------------------------------------------- words arrive, script is written, candles light
const WRITE = [
  { opacity: 0, clipPath: 'inset(-30% 100% -30% -20%)' },
  { opacity: 1, offset: 0.15 },
  { opacity: 1, clipPath: 'inset(-30% -20% -30% -20%)' },
]
const play = (el, kf, ms, o = {}) =>
  el.animate(kf, { duration: ms, easing: 'cubic-bezier(.3,.6,.2,1)', fill: 'both', ...o })
const coverWords = $$('.cg-words .cg-w')
const rest = $$('.cg-w,.cg-ink').filter((e) => !coverWords.includes(e))
if (!RM && hasIO) {
  for (const e of [...coverWords, ...rest]) e.style.opacity = '0'
  const io = new IntersectionObserver(
    (es) =>
      es.forEach((e) => {
        if (!e.isIntersecting) return
        io.unobserve(e.target)
        const el = e.target
        const ink = el.classList.contains('cg-ink')
        play(
          el,
          ink
            ? WRITE
            : [
                { opacity: 0, transform: 'translateY(22px)' },
                { opacity: 1, transform: 'none' },
              ],
          ink ? 1700 : 1000,
        ).onfinish = (a) => {
          el.style.opacity = ''
          a.target.cancel()
        }
      }),
    { rootMargin: '0px 0px -12% 0px' },
  )
  rest.forEach((e) => io.observe(e))
  const lit = new IntersectionObserver(
    (es) =>
      es.forEach((e) => {
        if (!e.isIntersecting) return
        lit.unobserve(e.target)
        $$('.cg-flame', e.target).forEach((f, i) =>
          setTimeout(() => light(f, true), 300 + i * (e.target.matches('.cg-candelabra') ? 380 : 650)),
        )
      }),
    { threshold: 0.45 },
  )
  ;[...arts.filter((a) => a !== cover).map((a) => a.el), ...$$('.cg-em,.cg-candelabra')]
    .filter((e) => $('.cg-flame', e))
    .forEach((e) => lit.observe(e))
}
let revealed = false
function reveal() {
  if (revealed) return
  revealed = true
  opened = true
  root.classList.remove('cg-locked')
  if (RM || !hasIO) {
    flames.forEach((f) => light(f, true))
    return
  }
  if (cover && (!breeze || cover.off)) play(cover.el, [{ opacity: 0 }, { opacity: 1 }], 1800)
  coverWords.forEach((w, i) => {
    const n = w.classList.contains('cg-n')
    play(w, n ? WRITE : [{ opacity: 0 }, { opacity: 1 }], n ? 1500 : 1000, {
      delay: 1500 + i * 330,
    }).onfinish = (a) => {
      w.style.opacity = ''
      a.target.cancel()
    }
  })
  if (cover) $$('.cg-flame', cover.el).forEach((f, i) => setTimeout(() => light(f, true), 3000 + i * 800))
  moths()
  setTimeout(() => petals($('.cg-stage'), true), 2200)
  petals($('.cg-closing'), false)
}

// ---------------------------------------------------------------- the countdown
// Days, hours, minutes and seconds to the first celebration of the day. It hides itself 12 hours after the start.
{
  const clock = $('[data-cg-clock]')
  const target = clock ? Date.parse(clock.dataset.cgClock || '') : NaN
  if (clock && Number.isFinite(target)) {
    const cells = $$('b[data-k]', clock)
    const tick = () => {
      if (Date.now() > target + 432e5) {
        const sec = clock.closest('.cg-sec')
        if (sec) sec.hidden = true
        return
      }
      const d = (Math.max(0, target - Date.now()) / 1000) | 0
      const v = {
        days: (d / 86400) | 0,
        hours: ((d / 3600) % 24) | 0,
        min: ((d / 60) % 60) | 0,
        sec: d % 60,
      }
      for (const b of cells) {
        const x = String(v[b.dataset.k])
        if (b.textContent !== x) b.textContent = x
      }
    }
    tick()
    setInterval(tick, 1000)
  }
}

// ---------------------------------------------------------------- reply sent: the sealed letter rises
{
  const form = $('form[data-rsvp]')
  const sealed = $('.cg-sealed')
  const done = $('.cg-done')
  if (form && sealed && done && typeof MutationObserver !== 'undefined') {
    new MutationObserver(() => {
      if (form.dataset.sent !== 'true') return
      const name = String(form.elements.name?.value ?? '').trim()
      done.textContent = `Thank you, ${name}.`
      form.hidden = true
      sealed.hidden = false
      done.hidden = false
      if (!RM) {
        sealed.animate(
          [
            { opacity: 0, transform: 'translateY(60px) scale(.9) rotate(-4deg)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 1100, easing: 'cubic-bezier(.2,.9,.3,1)' },
        )
        done.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 800, delay: 700, fill: 'backwards' })
      }
      done.focus({ preventScroll: true })
      scrollTo({ top: sealed.getBoundingClientRect().top + scrollY - innerHeight * 0.2, behavior: 'instant' })
    }).observe(form, { attributes: true, attributeFilter: ['data-sent'] })
  }
}

// A reminder link that ends in #rsvp goes to the reply (after the opening, when there is one).
function goFromLink() {
  if (location.hash === '#rsvp') scrollToEl($('#rsvp'))
}
addEventListener('hashchange', goFromLink)

// ---------------------------------------------------------------- the opening
// One tap plays the film until the silk has opened onto plain cream; reveal() then paints the garden.
// No film, or a stalled one: the cloth fades straight to the page. Reduced motion: no opening at all.
const opening = $('#cg-opening')
if (opening && !RM) {
  root.classList.add('cg-locked')
  const film = $('video', opening)
  const cloth = $('.cg-cloth', opening)
  const mono = $('.cg-mono', opening)
  const tip = $('.cg-tip', opening)
  // The seconds of the film to play; the file itself is untouched.
  const [IN, OUT] = (film?.dataset.cut ?? '0 0').split(' ').map(Number)
  let started = false
  if (film && IN) {
    if (film.readyState) film.currentTime = IN
    else film.addEventListener('loadedmetadata', () => (film.currentTime = IN), { once: true })
  }
  // Keeps the initials on the silk, whatever the screen's shape (the film is 9:16 and covers the screen).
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
    film?.pause()
    opening.classList.add('is-opening')
    reveal()
    opening.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: ms,
      easing: 'ease-in-out',
      fill: 'forwards',
    }).onfinish = () => {
      removeEventListener('resize', placeMono)
      if (film) {
        film.removeAttribute('src')
        film.load()
      }
      opening.classList.add('is-gone')
      goFromLink()
    }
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
      if (t > IN + 0.02 && cloth) cloth.style.opacity = '0'
      if (film.ended || t >= OUT) return end(800)
      // Stalled for 4 s: don't keep the guest waiting.
      if (now - moved > 4000) return end(700)
      requestAnimationFrame(watch)
    }
    requestAnimationFrame(watch)
  }
  // A guest who reloads starts at the top again: the opening always ends on the cover.
  history.scrollRestoration = 'manual'
  scrollTo(0, 0)
  placeMono()
  addEventListener('resize', placeMono)
  $('button', opening)?.addEventListener('click', startOpening)
  tip?.animate([{ opacity: 1 }, { opacity: 0.55 }, { opacity: 1 }], {
    duration: 2600,
    iterations: Infinity,
    easing: 'ease-in-out',
  })
} else {
  opening?.classList.add('is-gone')
  reveal()
  goFromLink()
}
