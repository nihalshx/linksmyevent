/**
 * Hearts on design cards (build roadmap Part 3): a tap saves the design in this browser only, and a second tap
 * unsaves it. Nothing is sent anywhere. If the browser keeps nothing (private mode), the heart still toggles.
 */
const KEY = 'lme-saved-designs'

function read(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

function write(ids: string[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(ids))
  } catch {
    // Storage blocked: the heart still shows for this visit.
  }
}

export function initHearts(root: ParentNode = document): void {
  const saved = new Set(read())
  root.querySelectorAll<HTMLButtonElement>('[data-heart]').forEach((btn) => {
    const id = btn.dataset.heart!
    btn.setAttribute('aria-pressed', String(saved.has(id)))
    btn.addEventListener('click', () => {
      const now = new Set(read())
      const on = !(btn.getAttribute('aria-pressed') === 'true')
      if (on) now.add(id)
      else now.delete(id)
      write([...now])
      btn.setAttribute('aria-pressed', String(on))
    })
  })
}
