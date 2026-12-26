import { FEATURED_DESIGNS_MAX, HOME_DESIGNS_DEFAULT, HOME_DESIGNS_MAX } from '@linksmyevent/content'
import { useTemplates } from '../../lib/queries'

/**
 * Designs on the home page (Website → Designs and top line): tick the designs to show and put them in order
 * with the arrows (buttons, so it works by keyboard and on a phone). None ticked means the first three designs in the
 * usual order. The home page draws the first nine as cards; its moving row and the designs page always show them all.
 */
export function FeaturedDesigns({
  value,
  onChange,
}: {
  value: string[]
  onChange: (next: string[]) => void
}) {
  const designs = useTemplates()
  const published = (designs.data?.templates ?? []).filter((t) => t.status === 'published')
  // The website knows a design by its slug (`starter`), not by the row's id (`tpl_starter`): save the slug.
  const byId = new Map(published.map((t) => [t.slug, t]))
  const rest = published.filter((t) => !value.includes(t.slug))
  const full = value.length >= FEATURED_DESIGNS_MAX

  const move = (from: number, to: number) => {
    if (to < 0 || to >= value.length) return
    const next = [...value]
    next.splice(to, 0, next.splice(from, 1)[0]!)
    onChange(next)
  }
  const tier = (id: string) => (byId.get(id)?.tier === 'premium' ? 'Premium' : 'Free')

  return (
    <section className="panel stack" aria-labelledby="featured-h">
      <h2 id="featured-h">Designs on the home page</h2>
      <p className="muted small">
        Tick the designs to show and put them in order with the arrows. Tick none and the home page shows the
        first {HOME_DESIGNS_DEFAULT} designs. It shows at most {HOME_DESIGNS_MAX} cards. The moving row at the
        top and the designs page always show every design; the moving row starts with the ticked ones.
      </p>
      {designs.isPending && <p className="muted">Loading the designs…</p>}
      {designs.error && (
        <p className="error" role="alert">
          The designs couldn’t be loaded. Reload the page to try again.
        </p>
      )}
      <ul className="featured-list" aria-label="Designs on the home page, in order">
        {value.map((id, i) => {
          const t = byId.get(id)
          const name = t?.name ?? id
          return (
            <li key={id} className="featured-row" data-id={id}>
              <label className="featured-tick">
                <input type="checkbox" checked onChange={() => onChange(value.filter((x) => x !== id))} />
                <span>
                  <strong>
                    {i + 1}. {name}
                  </strong>
                  <span className="muted small">
                    {' '}
                    {!t && !designs.isPending
                      ? 'Not published any more: the website skips it'
                      : i >= HOME_DESIGNS_MAX
                        ? `${tier(id)} · after the first ${HOME_DESIGNS_MAX}, so not on the home page`
                        : tier(id)}
                  </span>
                </span>
              </label>
              <span className="featured-moves">
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Move ${name} up`}
                  disabled={i === 0}
                  onClick={() => move(i, i - 1)}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Move ${name} down`}
                  disabled={i === value.length - 1}
                  onClick={() => move(i, i + 1)}
                >
                  ↓
                </button>
              </span>
            </li>
          )
        })}
        {rest.map((t) => (
          <li key={t.slug} className="featured-row" data-id={t.slug}>
            <label className="featured-tick">
              <input
                type="checkbox"
                checked={false}
                disabled={full}
                onChange={() => onChange([...value, t.slug])}
              />
              <span>
                <strong>{t.name}</strong>
                <span className="muted small"> {t.tier === 'premium' ? 'Premium' : 'Free'}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      {value.length > 0 && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange([])}>
          Show the first {HOME_DESIGNS_DEFAULT}
        </button>
      )}
    </section>
  )
}
