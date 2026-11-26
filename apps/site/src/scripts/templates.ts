/** Designs gallery: try your names, filter by occasion, search (?q=), preview (?design=). */

const STORE_KEY = 'lme:names'

function readStored(): string {
  try {
    return localStorage.getItem(STORE_KEY) ?? ''
  } catch {
    return ''
  }
}
function store(value: string) {
  try {
    if (value) localStorage.setItem(STORE_KEY, value)
    else localStorage.removeItem(STORE_KEY)
  } catch {
    /* private mode: fine, it just won't be remembered */
  }
}

export function initGallery() {
  const input = document.querySelector<HTMLInputElement>('[data-names-input]')
  const nameEls = () => document.querySelectorAll<HTMLElement>('[data-names]')
  const cards = Array.from(document.querySelectorAll<HTMLElement>('[data-card]'))
  const chips = Array.from(document.querySelectorAll<HTMLButtonElement>('.filters [data-filter]'))
  const count = document.querySelector<HTMLElement>('[data-count]')
  const empty = document.querySelector<HTMLElement>('[data-empty]')
  const params = new URL(location.href).searchParams

  // ---- your names on every design ----
  const applyNames = (value: string) => {
    const v = value.trim()
    nameEls().forEach((el) => {
      el.textContent = v || el.dataset.default || ''
    })
  }
  if (input) {
    const initial = readStored()
    if (initial) {
      input.value = initial
      applyNames(initial)
    }
    input.addEventListener('input', () => {
      applyNames(input.value)
      store(input.value.trim())
    })
  }

  // ---- filter + search ----
  let occasion = params.get('occasion') ?? 'all'
  const query = (params.get('q') ?? '').trim().toLowerCase()

  const apply = () => {
    let shown = 0
    for (const card of cards) {
      const okOccasion = occasion === 'all' || (card.dataset.occasions ?? '').split(' ').includes(occasion)
      const okQuery = !query || (card.dataset.search ?? '').includes(query)
      card.hidden = !(okOccasion && okQuery)
      if (!card.hidden) shown++
    }
    chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.filter === occasion)))
    if (count)
      count.textContent = `${shown} ${shown === 1 ? 'design' : 'designs'}${query ? ` for “${query}”` : ''}`
    if (empty) empty.hidden = shown > 0
    const url = new URL(location.href)
    if (occasion === 'all') url.searchParams.delete('occasion')
    else url.searchParams.set('occasion', occasion)
    history.replaceState(null, '', url)
  }
  document.querySelectorAll<HTMLButtonElement>('[data-filter]').forEach((btn) =>
    btn.addEventListener('click', () => {
      occasion = btn.dataset.filter ?? 'all'
      apply()
    }),
  )
  if (!chips.some((c) => c.dataset.filter === occasion)) occasion = 'all'
  apply()

  // ---- preview dialog ----
  const dialog = document.querySelector<HTMLDialogElement>('[data-dialog]')
  const slot = dialog?.querySelector<HTMLElement>('[data-dlg-preview]')
  const title = dialog?.querySelector<HTMLElement>('[data-dlg-title]')
  const use = dialog?.querySelector<HTMLAnchorElement>('[data-dlg-use]')
  let opener: HTMLElement | null = null

  const open = (id: string, from?: HTMLElement) => {
    const card = document.getElementById(id)
    const preview = card?.querySelector<HTMLElement>('.tp')
    if (!dialog || !slot || !card || !preview || typeof dialog.showModal !== 'function') return
    const clone = preview.cloneNode(true) as HTMLElement
    clone.classList.add('lg')
    slot.replaceChildren(clone)
    if (title) title.textContent = card.querySelector('h2')?.textContent ?? 'Preview'
    if (use) use.href = use.href.replace(/design=[^&]*/, `design=${encodeURIComponent(id)}`)
    opener = from ?? null
    dialog.showModal()
  }
  document
    .querySelectorAll<HTMLElement>('[data-preview]')
    .forEach((btn) => btn.addEventListener('click', () => open(btn.dataset.preview ?? '', btn)))
  dialog?.querySelector('[data-close]')?.addEventListener('click', () => dialog.close())
  dialog?.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close()
  })
  dialog?.addEventListener('close', () => opener?.focus())

  const requested = params.get('design')
  if (requested && document.getElementById(requested)) open(requested)
}
