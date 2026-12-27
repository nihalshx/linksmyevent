import type { EventContent } from '@linksmyevent/content'
import { formatDate } from './dates'
import { displayFont } from './gate'
import type { TemplateBundle } from './manifest'
import { escapeHtml, renderDesignFile, type RenderRuntime } from './render'

/**
 * The thank-you scene (owner, 27 Dec 2026): every design says thank you with its own art. A design draws it in
 * `thank-you.liquid` and dresses it in `thank-you.css`; Linksmyevent writes the words and gives the motion
 * (`data-ty`). It is used twice: full screen after a guest replies or leaves a wish (THANKS_CARD, opened by
 * page.js), and at the top of the thank-you page after the day (thank-you.ts). A design without the two files
 * gets the plain scene, in its own colours and fonts.
 */
export const THANKS_FILE = 'thank-you'
export const THANKS_CSS = 'thank-you.css'

export type ThanksMode = 'page' | 'reply'

const namesOf = (c: EventContent) => [c.people.primary, c.people.secondary].filter(Boolean).join(' & ')

/** 1 for long names, 2 for very long ones (page.js counts the guest's own name the same way). */
const longNames = (names: string) => (names.length > 44 ? 2 : names.length > 22 ? 1 : 0)

/** The words, ready for the design to place: `thanks.title` and `thanks.more`, or both as `thanks.words`. */
function wordsOf(content: EventContent, mode: ThanksMode) {
  const names = escapeHtml(namesOf(content))
  if (mode === 'page') {
    return {
      title: '<span class="ty-hi" data-ty="write">Thank you</span>',
      more: [
        '<span class="ty-for" data-ty="rise" style="--d:.9s">for celebrating with us</span>',
        `<span class="ty-names" data-ty="rise" style="--d:1.15s">${names}</span>`,
        `<span class="ty-date" data-ty="rise" style="--d:1.35s">${escapeHtml(formatDate(content.mainDate, content.timeZone, 'day'))}</span>`,
      ].join(' '),
    }
  }
  // page.js writes the guest's name and the line for what they did (runtime/thanks-words.ts).
  return {
    title: '<span class="ty-hi" data-ty="write">Thank you</span>',
    more: [
      '<span class="ty-names" data-ty="rise" data-ty-who style="--d:.9s"></span>',
      '<span class="ty-for" data-ty="rise" data-ty-line style="--d:1.15s"></span>',
      `<span class="ty-date" data-ty="rise" style="--d:1.35s">With love, ${names}</span>`,
    ].join(' '),
  }
}

const PLAIN_SCENE =
  '<div class="ty-plain" aria-hidden="true"><i></i><i></i><i></i></div><div class="ty-words">{{ thanks.words }}</div>'

export function thanksSceneHtml(
  bundle: TemplateBundle,
  content: EventContent,
  runtime: RenderRuntime,
  mode: ThanksMode,
): string {
  const { title, more } = wordsOf(content, mode)
  const long = longNames(namesOf(content))
  const drawn = bundle.files[`${THANKS_FILE}.liquid`]
    ? renderDesignFile(bundle, content, runtime, THANKS_FILE, {
        thanks: { mode, title, more, words: `${title} ${more}` },
      })
    : PLAIN_SCENE.replace('{{ thanks.words }}', `${title} ${more}`)
  const kind = bundle.files[`${THANKS_FILE}.liquid`] ? '' : ' data-plain="true"'
  return `<div class="lme-ty" data-mode="${mode}" data-design="${escapeHtml(bundle.manifest.id)}"${long ? ` data-long="${long}"` : ''}${kind}>${drawn}</div>`
}

/** The scene's own styles, then the design's. */
export const thanksCss = (bundle: TemplateBundle) =>
  `${sceneCss(displayFont(bundle))}\n${bundle.files[THANKS_CSS] ?? ''}`

/** After a reply or a wish: nothing in a <template> loads or shows until page.js opens it. */
export function thanksCardHtml(
  bundle: TemplateBundle,
  content: EventContent,
  runtime: RenderRuntime,
): string {
  return [
    '<template id="lme-thanks">',
    `<dialog class="lme-ty-card" aria-label="Thank you"><style>${thanksCss(bundle)}\n${CARD_CSS}</style>`,
    thanksSceneHtml(bundle, content, runtime, 'reply'),
    '<button class="lme-ty-back" type="button">Back to the invitation</button></dialog></template>',
  ].join('')
}

/**
 * Sizes: `--u` is one part of a hundred of the scene's width, and less on a short phone, so art and words keep their
 * places on every screen. Motion only when the phone allows it: `data-ty` names what a part does, `--d` when.
 */
function sceneCss(display: string) {
  return [
    `.lme-ty{--u:min(1cqw,.52cqh);--ty-ink:var(--ink);--ty-soft:var(--ty-ink);--ty-script:${display};--ty-text:${display};position:relative;box-sizing:border-box;overflow:hidden;container-type:size;width:100%;height:100vh;height:100svh;min-height:560px;max-height:980px;background:var(--bg);color:var(--ty-ink);text-align:center;isolation:isolate}`,
    '.lme-ty *{box-sizing:border-box}',
    '.lme-ty img{display:block;max-width:none;width:100%;height:auto;margin:0;padding:0;border:0;border-radius:0;box-shadow:none;pointer-events:none;user-select:none}',
    '.lme-ty .ty-full{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}',
    '.lme-ty .ty-at{position:absolute;display:block;pointer-events:none}',
    '.lme-ty .ty-mid{left:50%;margin-left:calc(var(--w)/-2);width:var(--w)}',
    '.lme-ty .ty-flip{transform:scaleX(-1)}',
    '.lme-ty .ty-words{position:absolute;z-index:5;left:0;right:0;top:24cqh;width:calc(var(--u)*76);margin:0 auto;display:flex;flex-direction:column;align-items:center;gap:calc(var(--u)*2.4);padding:0;font:400 calc(var(--u)*4.7)/1.35 var(--ty-text);color:var(--ty-ink);letter-spacing:0;text-transform:none;overflow-wrap:anywhere}',
    '.lme-ty .ty-words>span{display:block;margin:0}',
    '.lme-ty .ty-hi{padding:.12em .16em;font:400 calc(var(--u)*18)/1.05 var(--ty-script);white-space:nowrap}',
    '.lme-ty .ty-for{max-width:26ch;text-wrap:balance}',
    '.lme-ty .ty-names{font:500 calc(var(--u)*7.4)/1.15 var(--ty-text)}',
    // Written with more weight than a design's own size for the names, so long names never run into its art.
    '.lme-ty[data-long="1"] .ty-words .ty-names.ty-names{font-size:calc(var(--u)*5.6)}',
    '.lme-ty[data-long="2"] .ty-words .ty-names.ty-names{font-size:calc(var(--u)*4.3);letter-spacing:0;line-height:1.12}',
    '.lme-ty[data-long="2"] .ty-words.ty-words{gap:calc(var(--u)*.8)}',
    '.lme-ty .ty-date{font-size:calc(var(--u)*4.3);color:var(--ty-soft)}',
    '.lme-ty .ty-names:empty,.lme-ty .ty-for:empty{display:none}',
    // The plain scene: three rings of the design's own colour behind the words.
    '.lme-ty .ty-plain i{position:absolute;left:50%;top:42%;width:calc(var(--u)*var(--s));aspect-ratio:1;margin:calc(var(--u)*var(--s)/-2) 0 0 calc(var(--u)*var(--s)/-2);border:1.5px solid var(--accent);border-radius:50%;opacity:.28}',
    '.lme-ty .ty-plain i:nth-child(1){--s:86}.lme-ty .ty-plain i:nth-child(2){--s:104}.lme-ty .ty-plain i:nth-child(3){--s:126;opacity:.16}',
    '.lme-ty[data-plain] .ty-words{top:0;bottom:16cqh;justify-content:center}',
    '.lme-ty[data-plain] .ty-hi{font-size:calc(var(--u)*13);color:var(--accent)}',
    '@media (prefers-reduced-motion:no-preference){',
    '.lme-ty [data-ty]{animation:var(--a) var(--t,1.1s) var(--e,cubic-bezier(.2,.7,.2,1)) var(--d,0s) var(--n,1) both}',
    '.lme-ty [data-ty="rise"]{--a:ty-rise}',
    '.lme-ty [data-ty="fade"]{--a:ty-fade;--t:1.6s}',
    '.lme-ty [data-ty="drop"]{--a:ty-drop;--t:1.5s;--e:cubic-bezier(.25,1.2,.4,1)}',
    '.lme-ty [data-ty="left"]{--a:ty-left;--t:1.6s}',
    '.lme-ty [data-ty="right"]{--a:ty-right;--t:1.6s}',
    '.lme-ty [data-ty="up"]{--a:ty-up;--t:1.6s}',
    '.lme-ty [data-ty="bloom"]{--a:ty-bloom;--t:1.2s;--e:cubic-bezier(.3,1.5,.5,1)}',
    '.lme-ty [data-ty="write"]{--a:ty-write;--t:1.7s;--e:cubic-bezier(.45,0,.3,1)}',
    '.lme-ty [data-ty="sail"]{--a:ty-sail;--t:4.5s}',
    '.lme-ty [data-ty="pass"]{--a:ty-pass;--t:18s;--e:linear;--n:infinite}',
    '.lme-ty [data-ty="hang"]{--a:ty-hang;--t:5s;--e:ease-in-out;--n:infinite;transform-origin:50% 0}',
    '.lme-ty [data-ty="sway"]{--a:ty-hang;--t:6s;--e:ease-in-out;--n:infinite;transform-origin:50% 100%}',
    '.lme-ty [data-ty="float"]{--a:ty-float;--t:5s;--e:ease-in-out;--n:infinite}',
    '.lme-ty [data-ty="glow"]{--a:ty-glow;--t:2.6s;--e:ease-in-out;--n:infinite}',
    '.lme-ty [data-ty="flutter"]{--a:ty-flutter;--t:.5s;--e:ease-in-out;--n:infinite}',
    '.lme-ty [data-ty="fall"]{--a:ty-fall;--t:11s;--e:linear;--n:infinite}',
    '.lme-ty [data-ty="lift"]{--a:ty-lift;--t:16s;--e:linear;--n:infinite}',
    '@keyframes ty-fade{from{opacity:0}}',
    '@keyframes ty-rise{from{opacity:0;translate:0 26px}}',
    '@keyframes ty-drop{from{opacity:0;translate:0 -70%}}',
    '@keyframes ty-left{from{opacity:0;translate:-70% 0}}',
    '@keyframes ty-right{from{opacity:0;translate:70% 0}}',
    '@keyframes ty-up{from{opacity:0;translate:0 45%}}',
    '@keyframes ty-bloom{from{opacity:0;scale:.55;rotate:-14deg}}',
    '@keyframes ty-write{from{opacity:0;clip-path:inset(-20% 100% -30% -10%)}30%{opacity:1}to{opacity:1;clip-path:inset(-20% -10% -30% -10%)}}',
    '@keyframes ty-sail{from{translate:-120cqw 0}}',
    '@keyframes ty-pass{from{translate:-130cqw 0}to{translate:130cqw 0}}',
    '@keyframes ty-hang{0%,100%{rotate:-2.4deg}50%{rotate:2.4deg}}',
    '@keyframes ty-float{0%,100%{translate:0 -5px}50%{translate:0 6px}}',
    '@keyframes ty-glow{0%,100%{filter:brightness(1)}50%{filter:brightness(1.22) drop-shadow(0 0 10px rgba(255,190,90,.65))}}',
    '@keyframes ty-flutter{0%,100%{scale:1 1}50%{scale:.55 1}}',
    '@keyframes ty-fall{0%{translate:0 -12cqh;rotate:0deg;opacity:0}8%{opacity:1}90%{opacity:1}100%{translate:var(--x,9cqw) 108cqh;rotate:var(--r,320deg);opacity:0}}',
    '@keyframes ty-lift{0%{translate:0 30cqh;opacity:0}10%{opacity:1}85%{opacity:1}100%{translate:var(--x,6cqw) -115cqh;opacity:0}}',
    '}',
    // Still parts: what falls or rises rests where the design put it.
    '@media (prefers-reduced-motion:reduce){.lme-ty [data-ty="fall"],.lme-ty [data-ty="pass"]{display:none}}',
  ].join('\n')
}

const CARD_CSS = [
  '.lme-ty-card{box-sizing:border-box;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;overflow:hidden;background:var(--bg);color:var(--ink)}',
  '.lme-ty-card::backdrop{background:rgba(10,6,4,.72)}',
  '.lme-ty-card .lme-ty{height:100%;max-height:none;min-height:0}',
  '.lme-ty-back{position:absolute;z-index:9;left:50%;bottom:calc(18px + env(safe-area-inset-bottom));transform:translateX(-50%);min-height:52px;padding:0 28px;border:0;border-radius:999px;background:var(--ty-button,var(--accent));color:var(--ty-button-ink,var(--on-accent,#fff));font:600 16px/1 system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:0;text-transform:none;white-space:nowrap;box-shadow:0 8px 24px rgba(0,0,0,.28);cursor:pointer}',
  '.lme-ty-back:focus-visible{outline:3px solid #fff;outline-offset:3px}',
  '@media (min-width:600px){.lme-ty-card{width:460px;height:min(94vh,880px);margin:auto;border-radius:28px}}',
  '@media (prefers-reduced-motion:no-preference){.lme-ty-card{animation:lme-ty-in .6s cubic-bezier(.2,.8,.2,1)}@keyframes lme-ty-in{from{opacity:0;transform:translateY(5vh) scale(.97)}}}',
].join('\n')
