/**
 * The guests' photo album (build roadmap Part 8d, boards GuestAlbumPage and GuestAlbumDesk). The page arrives
 * with the first photos of each function; this script fetches the full list when a guest asks for more, and
 * runs the photo viewer, favourites (kept on this phone), Select, "Find yourself and others" and the sheets.
 * Without it the page still shows its photos, and each one opens.
 */

interface Photo {
  id: string
  w: number
  h: number
}
interface Config {
  eventId: string
  base: string
  pageUrl: string
  names: string
  download: boolean
  total: number
  first: number
  sections: { id: string; name: string; count: number }[]
  faces: { id: string; n: number }[]
}
interface Data {
  sections: { id: string | null; name: string; photos: Photo[] }[]
  faces: { id: string; n: number; photos: string[] }[]
  zips?: { section: string; name: string; part: number; of: number; photos: number; bytes: number }[]
}

const cfg: Config = JSON.parse(document.getElementById('lme-album')?.textContent ?? '{}')
const $ = <T extends HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel)
const $$ = <T extends HTMLElement>(sel: string, root: ParentNode = document) =>
  Array.from(root.querySelectorAll<T>(sel))

const sectionsBox = $('[data-al-sections]')!
const results = $('[data-al-results]')!
const picked = $('[data-al-picked]')!
const statusBox = $('[data-al-status]')

// ---- the full list, fetched once when it is first needed ----
let loading: Promise<Data> | null = null
function load(): Promise<Data> {
  loading ??= fetch(`${cfg.base}/data.json`, { credentials: 'same-origin' })
    .then((r) => {
      if (!r.ok) throw new Error('album')
      return r.json() as Promise<Data>
    })
    .catch((e: unknown) => {
      loading = null
      throw e
    })
  return loading
}
const photosWord = (n: number) => (n === 1 ? '1 photo' : `${n.toLocaleString('en-IN')} photos`)

// ---- favourites: kept on this phone only ----
const FAV_KEY = `lme-fav:${cfg.eventId}`
const favs = new Set<string>()
try {
  for (const id of JSON.parse(localStorage.getItem(FAV_KEY) ?? '[]') as unknown[])
    if (typeof id === 'string') favs.add(id)
} catch {
  // a phone that keeps nothing: favourites last for this visit
}
function saveFavs() {
  try {
    localStorage.setItem(FAV_KEY, JSON.stringify([...favs]))
  } catch {
    // see above
  }
}
function paintHearts(root: ParentNode = document) {
  for (const tile of $$('.al-tile', root)) {
    const on = favs.has(tile.dataset.id ?? '')
    const heart = $('.al-heart', tile)
    heart?.setAttribute('aria-pressed', String(on))
    heart?.setAttribute('aria-label', on ? 'Remove from your favourites' : 'Add to your favourites')
  }
  for (const el of $$('[data-al-favs]')) el.textContent = String(favs.size)
}
function flipFav(id: string) {
  if (favs.has(id)) favs.delete(id)
  else favs.add(id)
  saveFavs()
  paintHearts()
}

// ---- photos ----
let selecting = false
const chosen = new Set<string>()
const HEART =
  '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z"/></svg>'

function pickButton(tile: HTMLElement) {
  if ($('.al-pick', tile)) return
  const b = document.createElement('button')
  b.type = 'button'
  b.className = 'al-pick'
  b.setAttribute('aria-pressed', String(chosen.has(tile.dataset.id ?? '')))
  b.setAttribute('aria-label', 'Choose this photo')
  tile.append(b)
}
function tile(p: Photo, alt: string) {
  const fig = document.createElement('figure')
  fig.className = 'al-tile'
  fig.dataset.id = p.id
  const a = document.createElement('a')
  a.href = `${cfg.base}/p/${p.id}/1600.webp`
  const img = document.createElement('img')
  img.src = `${cfg.base}/p/${p.id}/600.webp`
  img.alt = alt
  img.width = p.w
  img.height = p.h
  img.loading = 'lazy'
  img.decoding = 'async'
  a.append(img)
  const heart = document.createElement('button')
  heart.type = 'button'
  heart.className = 'al-heart'
  heart.innerHTML = HEART
  fig.append(a, heart)
  if (selecting) pickButton(fig)
  return fig
}
function fill(grid: HTMLElement, photos: Photo[], name: string) {
  grid.replaceChildren(...photos.map((p, i) => tile(p, `${name}, photo ${i + 1}`)))
  paintHearts(grid)
}

/** "See all N photos": the whole section, from the full list. */
async function seeAll(button: HTMLElement) {
  const index = Number(button.dataset.section)
  const section = $(`.al-sec[data-section="${index}"]`, sectionsBox)
  const want = cfg.sections[index]
  if (!section || !want) return
  button.setAttribute('aria-disabled', 'true')
  button.textContent = 'Getting the photos…'
  try {
    const data = await load()
    const full = data.sections.find((s) => (s.id ?? 'none') === want.id)
    if (!full) throw new Error('section')
    fill($('.al-grid', section)!, full.photos, full.name)
    $('.al-count', section)!.textContent = photosWord(full.photos.length)
    button.parentElement?.remove()
  } catch {
    button.removeAttribute('aria-disabled')
    button.textContent = 'That did not work. Tap to try again.'
  }
}

// ---- a filtered view: favourites, or the photos of the people a guest picked ----
const faceSrc = (id: string) => `${cfg.base}/f/${id}.webp`
let pickedFaces: string[] = []

function showEveryone() {
  pickedFaces = []
  results.hidden = true
  $('.al-grid', results)?.replaceChildren()
  picked.hidden = true
  sectionsBox.hidden = false
  for (const b of $$('.al-face[data-face]')) b.setAttribute('aria-pressed', 'false')
  paintApply()
}
function everyoneButton() {
  const b = document.createElement('button')
  b.type = 'button'
  b.className = 'al-btn'
  b.dataset.al = 'everyone'
  b.textContent = 'Show everyone'
  return b
}
async function showResults(title: string, ids: Set<string>, empty: string) {
  const data = await load()
  const photos: { p: Photo; alt: string }[] = []
  for (const s of data.sections)
    s.photos.forEach((p, i) => {
      if (ids.has(p.id)) photos.push({ p, alt: `${s.name}, photo ${i + 1}` })
    })
  $('h2', results)!.textContent = title
  $('.al-count', results)!.textContent = photosWord(photos.length)
  const grid = $('.al-grid', results)!
  grid.replaceChildren(...photos.map(({ p, alt }) => tile(p, alt)))
  paintHearts(grid)
  const note = $('.al-note', results)!
  note.hidden = photos.length > 0
  note.textContent = empty
  sectionsBox.hidden = true
  results.hidden = false
  picked.hidden = false
  results.scrollIntoView({ block: 'start' })
}
async function showFavourites() {
  picked.replaceChildren(everyoneButton())
  await showResults('Your favourites', favs, 'Tap the heart on a photo to keep it here.')
}
async function showFaces(ids: string[]) {
  if (!ids.length) return showEveryone()
  pickedFaces = ids
  const data = await load()
  const photos = new Set<string>()
  for (const f of data.faces) if (ids.includes(f.id)) for (const id of f.photos) photos.add(id)
  const label = document.createElement('span')
  label.className = 'al-muted'
  label.textContent = 'People you picked:'
  picked.replaceChildren(
    label,
    ...ids.map((id, i) => {
      const b = document.createElement('button')
      b.type = 'button'
      b.className = 'al-face'
      b.dataset.al = 'drop-face'
      b.dataset.face = id
      b.setAttribute('aria-label', `Remove person ${i + 1}`)
      const img = document.createElement('img')
      img.src = faceSrc(id)
      img.alt = ''
      b.append(img)
      return b
    }),
    everyoneButton(),
  )
  await showResults(
    ids.length === 1 ? 'Photos of the person you picked' : `Photos of the ${ids.length} people you picked`,
    photos,
    'No photos to show.',
  )
}
function paintApply() {
  const apply = $('[data-al="apply-faces"]')
  if (!apply) return
  const n = $$('.al-face[data-face][aria-pressed="true"]', $('#al-faces')!).length
  apply.textContent =
    n === 0 ? 'Pick a face' : n === 1 ? 'Show photos of 1 person' : `Show photos of ${n} people`
  apply.setAttribute('aria-disabled', String(n === 0))
}

// ---- sheets ----
const sheet = (id: string) => document.getElementById(id) as HTMLDialogElement | null
function open(id: string) {
  const d = sheet(id)
  if (d && !d.open) d.showModal()
}
function closeAll() {
  for (const d of $$<HTMLDialogElement>('dialog[open]')) d.close()
}
for (const d of $$<HTMLDialogElement>('dialog.al-sheet'))
  d.addEventListener('click', (e) => {
    if (e.target === d) d.close() // a tap outside the sheet
  })

const gb = (bytes: number) =>
  bytes >= 1024 ** 3
    ? `${(bytes / 1024 ** 3).toFixed(1)} GB`
    : `${Math.max(1, Math.round(bytes / 1024 ** 2))} MB`
async function openZips() {
  const box = $('[data-al-zips]')
  if (!box) return
  open('al-zips')
  box.textContent = 'Getting the list…'
  try {
    const zips = (await load()).zips ?? []
    if (!zips.length) {
      box.textContent = 'There is nothing to download yet.'
      return
    }
    box.replaceChildren(
      ...zips.map((z) => {
        const a = document.createElement('a')
        a.href = `${cfg.base}/zip?section=${encodeURIComponent(z.section)}&part=${z.part}`
        a.download = ''
        a.textContent = z.of > 1 ? `${z.name} (${z.part} of ${z.of})` : z.name
        const small = document.createElement('small')
        small.textContent = `${photosWord(z.photos)} · ${gb(z.bytes)}`
        a.append(small)
        return a
      }),
    )
  } catch {
    box.textContent = 'That did not work. Please try again.'
  }
}

async function share() {
  const say = (words: string) => statusBox && (statusBox.textContent = words)
  try {
    if (navigator.share) await navigator.share({ title: `${cfg.names} · Photo album`, url: cfg.pageUrl })
    else {
      await navigator.clipboard.writeText(cfg.pageUrl)
      say('Link copied.')
    }
  } catch {
    // the guest closed the share sheet, or the phone refused: show the link to copy by hand
    say(cfg.pageUrl)
  }
}

// ---- Select, then Download ----
const MAX_CHOSEN = 20
function paintChosen() {
  for (const el of $$('[data-al-chosen]')) el.textContent = String(chosen.size)
  $('[data-al="download-chosen"]')?.setAttribute('aria-disabled', String(chosen.size === 0))
}
function setSelecting(on: boolean) {
  selecting = on
  chosen.clear()
  for (const b of $$('[data-al="select"][aria-pressed]')) b.setAttribute('aria-pressed', String(on))
  const bar = $('[data-al-selbar]')
  const tools = $('[data-al-tools]')
  if (bar) bar.hidden = !on
  if (tools) tools.hidden = on
  if (on) for (const t of $$('.al-tile')) pickButton(t)
  else for (const b of $$('.al-pick')) b.remove()
  paintChosen()
}
function downloadChosen() {
  const ids = [...chosen]
  ids.forEach((id, i) =>
    setTimeout(() => {
      const a = document.createElement('a')
      a.href = `${cfg.base}/p/${id}/full`
      a.download = ''
      a.hidden = true
      document.body.append(a)
      a.click()
      a.remove()
    }, i * 500),
  )
  setSelecting(false)
}

// ---- the photo viewer ----
const view = sheet('al-view')
let list: HTMLElement[] = []
let at = 0
function showPhoto() {
  const t = list[at]
  if (!t || !view) return
  const id = t.dataset.id ?? ''
  const img = $<HTMLImageElement>('[data-al-photo]', view)!
  img.src = `${cfg.base}/p/${id}/1600.webp`
  img.alt = $<HTMLImageElement>('img', t)?.alt ?? ''
  const full = $<HTMLAnchorElement>('[data-al-full]', view)
  if (full) full.href = `${cfg.base}/p/${id}/full`
  const heart = $('[data-al="view-heart"]', view)!
  heart.setAttribute('aria-pressed', String(favs.has(id)))
  heart.setAttribute('aria-label', favs.has(id) ? 'Remove from your favourites' : 'Add to your favourites')
  $<HTMLElement>('[data-al="prev"]', view)!.hidden = at === 0
  $<HTMLElement>('[data-al="next"]', view)!.hidden = at === list.length - 1
}
function openPhoto(t: HTMLElement) {
  if (!view) return
  list = $$('.al-tile', results.hidden ? sectionsBox : results)
  at = Math.max(0, list.indexOf(t))
  showPhoto()
  if (!view.open) view.showModal()
}
function step(by: number) {
  const next = at + by
  if (next < 0 || next >= list.length) return
  at = next
  showPhoto()
}
view?.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') step(-1)
  if (e.key === 'ArrowRight') step(1)
})
let touchX: number | null = null
view?.addEventListener('touchstart', (e) => (touchX = e.touches[0]?.clientX ?? null), { passive: true })
view?.addEventListener(
  'touchend',
  (e) => {
    const end = e.changedTouches[0]?.clientX
    if (touchX !== null && end !== undefined && Math.abs(end - touchX) > 40) step(end < touchX ? 1 : -1)
    touchX = null
  },
  { passive: true },
)

// ---- every tap ----
document.addEventListener('click', (e) => {
  const target = e.target as HTMLElement
  // "Go to" a function while only some photos are shown (favourites, picked people): show them all first.
  if (target.closest('a[href^="#al-s-"]') && sectionsBox.hidden) showEveryone()
  const pick = target.closest<HTMLElement>('.al-pick')
  if (pick) {
    const id = pick.closest<HTMLElement>('.al-tile')?.dataset.id ?? ''
    if (chosen.has(id)) chosen.delete(id)
    else if (chosen.size < MAX_CHOSEN) chosen.add(id)
    else if (statusBox) statusBox.textContent = `You can choose up to ${MAX_CHOSEN} photos at a time.`
    pick.setAttribute('aria-pressed', String(chosen.has(id)))
    paintChosen()
    return
  }
  const heart = target.closest<HTMLElement>('.al-heart')
  if (heart) return flipFav(heart.closest<HTMLElement>('.al-tile')?.dataset.id ?? '')
  const link = target.closest<HTMLElement>('.al-tile a')
  if (link) {
    e.preventDefault()
    return openPhoto(link.closest<HTMLElement>('.al-tile')!)
  }
  const face = target.closest<HTMLElement>('#al-faces .al-face[data-face]')
  if (face) {
    face.setAttribute('aria-pressed', String(face.getAttribute('aria-pressed') !== 'true'))
    return paintApply()
  }
  const act = target.closest<HTMLElement>('[data-al]')
  if (!act || act.getAttribute('aria-disabled') === 'true') return
  switch (act.dataset.al) {
    case 'close':
      return act.closest('dialog')?.close()
    case 'menu':
      return open('al-menu')
    case 'goto':
      return open('al-goto')
    case 'jump':
      return closeAll()
    case 'faces':
      return open('al-faces')
    case 'apply-faces':
      closeAll()
      return void showFaces($$('#al-faces .al-face[aria-pressed="true"]').map((b) => b.dataset.face ?? ''))
    case 'drop-face':
      $(`#al-faces .al-face[data-face="${act.dataset.face}"]`)?.setAttribute('aria-pressed', 'false')
      paintApply()
      return void showFaces(pickedFaces.filter((id) => id !== act.dataset.face))
    case 'everyone':
      return showEveryone()
    case 'favourites':
      closeAll()
      return void showFavourites()
    case 'share':
      return void share()
    case 'zips':
      closeAll()
      return void openZips()
    case 'all':
      return void seeAll(act)
    case 'select':
      return setSelecting(!selecting)
    case 'download-chosen':
      return downloadChosen()
    case 'view-heart':
      flipFav(list[at]?.dataset.id ?? '')
      return showPhoto()
    case 'prev':
      return step(-1)
    case 'next':
      return step(1)
  }
})

// ---- "Go to: Haldi" follows the section on screen ----
const here = $('[data-al-here]')
const tabs = $$('.al-tab')
if ('IntersectionObserver' in window && (here || tabs.length)) {
  const seen = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        const index = Number((entry.target as HTMLElement).dataset.section)
        if (here) here.textContent = cfg.sections[index]?.name ?? ''
        tabs.forEach((t, i) =>
          i === index ? t.setAttribute('aria-current', 'true') : t.removeAttribute('aria-current'),
        )
      }
    },
    { rootMargin: '-140px 0px -60% 0px' },
  )
  for (const s of $$('.al-sec[data-section]', sectionsBox)) seen.observe(s)
}

paintHearts()
