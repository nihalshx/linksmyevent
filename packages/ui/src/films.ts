/**
 * Plays the designs' opening films (apps/site/public/designs/films, made by the site's scripts/design-films.mjs)
 * wherever a design is shown: the website's phones and cards, and the account's design cards. Whatever stands in the
 * holder (a picture of the design) shows first and stays when a film can't play. A film loads only when the page
 * itself has loaded, its holder is on screen and nobody is scrolling; it stops as soon as the holder leaves. Nothing
 * plays for visitors who ask for less motion or save data.
 */
const FOLDER = '/designs/films/'
/** How many play at once: a phone's battery and data on one side, a wide row of designs on the other. */
const AT_ONCE = { phone: 3, computer: 7 }
/** ms without scrolling before a film starts. */
const STILL = 160

export interface Film {
  /** The design's id. */
  id: string
  /** The version that was filmed, so that a new film is never mixed up with one the browser kept. */
  version?: string | undefined
}

/** The film's address: the small one for cards and 3G, the sharper one where the phone is drawn larger. */
export function filmSrc({ id, version }: Film, dots: number, slow = false): string {
  return `${FOLDER}${id}${dots > 640 && !slow ? '' : '-360'}.mp4${version ? `?v=${version}` : ''}`
}

interface Connection {
  saveData?: boolean
  effectiveType?: string
}

const connection = (win: Window) => (win.navigator as Navigator & { connection?: Connection }).connection

/** Films are for people who welcome motion, on a connection that can carry them. */
export function filmsWelcome(win: Window = window): boolean {
  if (win.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  const net = connection(win)
  return !net?.saveData && !/(^|-)2g$/.test(net?.effectiveType ?? '')
}

const holders = new Map<Element, Film>()
const onScreen = new Set<Element>()
let watcher: IntersectionObserver | null = null
let scrolling = 0

function start(holder: Element, film: Film): void {
  let video = holder.querySelector<HTMLVideoElement>(':scope > video[data-film-player]')
  if (!video) {
    video = document.createElement('video')
    video.dataset.filmPlayer = ''
    video.muted = true
    video.loop = true
    video.playsInline = true
    // Safari reads the attributes, not only the properties.
    video.setAttribute('muted', '')
    video.setAttribute('playsinline', '')
    video.setAttribute('aria-hidden', 'true')
    video.tabIndex = -1
    video.disablePictureInPicture = true
    video.addEventListener('playing', () => holder.classList.add('is-film'))
    // A film that won't load or play leaves the pictures as they were.
    video.addEventListener('error', () => {
      holder.classList.remove('is-film')
      video?.remove()
      unwatchFilm(holder)
    })
    video.src = filmSrc(
      film,
      holder.getBoundingClientRect().width * devicePixelRatio,
      connection(window)?.effectiveType === '3g',
    )
    holder.append(video)
  }
  if (video.paused) video.play().catch(() => holder.classList.remove('is-film'))
}

const stop = (holder: Element) =>
  holder.querySelector<HTMLVideoElement>(':scope > video[data-film-player]')?.pause()

/** Lets the first few on screen play, in the order they came. */
function update(): void {
  if (scrolling || document.hidden) return
  const most = matchMedia('(min-width: 720px)').matches ? AT_ONCE.computer : AT_ONCE.phone
  ;[...onScreen].forEach((holder, i) => {
    const film = holders.get(holder)
    if (film && i < most) start(holder, film)
    else stop(holder)
  })
}

function watch(): IntersectionObserver {
  addEventListener(
    'scroll',
    () => {
      clearTimeout(scrolling)
      scrolling = window.setTimeout(() => {
        scrolling = 0
        update()
      }, STILL)
    },
    { passive: true },
  )
  document.addEventListener('visibilitychange', update)
  return new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) onScreen.add(e.target)
        else {
          onScreen.delete(e.target)
          stop(e.target)
        }
      }
      update()
    },
    { threshold: 0.5 },
  )
}

/** Plays `film` over what stands in `holder` while it is on screen. Give back what it returns to stop. */
export function watchFilm(holder: Element, film: Film): () => void {
  if (!('IntersectionObserver' in window) || !filmsWelcome()) return () => {}
  watcher ??= watch()
  holders.set(holder, film)
  watcher.observe(holder)
  return () => {
    stop(holder)
    unwatchFilm(holder)
  }
}

function unwatchFilm(holder: Element): void {
  watcher?.unobserve(holder)
  holders.delete(holder)
  onScreen.delete(holder)
}

/** The website: every `[data-film="<id>@<version>"]` on the page, once the page has loaded. */
export function playFilms(root: ParentNode = document): void {
  const begin = () =>
    root.querySelectorAll<HTMLElement>('[data-film]').forEach((holder) => {
      const [id, version] = (holder.dataset.film ?? '').split('@')
      if (id && !holders.has(holder)) watchFilm(holder, { id, version })
    })
  if (document.readyState === 'complete') begin()
  else addEventListener('load', begin, { once: true })
}
