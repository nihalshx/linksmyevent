import { useTemplates } from '../../lib/queries'

/**
 * Website → Designs and top line (owner, 6 Dec 2026): the design that plays in the phone at the top of the
 * home page. It starts on the design's opening, then shows the page.
 */
export function HeroDesign({
  value,
  onChange,
}: {
  value: string | null
  onChange: (next: string | null) => void
}) {
  const designs = useTemplates()
  const published = (designs.data?.templates ?? []).filter((t) => t.status === 'published')
  // A design chosen earlier and no longer published still shows, so the choice is never silently changed.
  const gone = value !== null && !designs.isPending && !published.some((t) => t.slug === value)

  return (
    <section className="panel stack" aria-labelledby="hero-design-h">
      <h2 id="hero-design-h">Design in the home page phone</h2>
      <p className="muted small">
        The phone at the top of the home page plays one design by itself: first its opening, then the cover,
        the functions, the reply and the photos.
      </p>
      <label className="field">
        <span>Design</span>
        <select value={value ?? ''} onChange={(e) => onChange(e.target.value || null)}>
          <option value="">The usual one (Céleste)</option>
          {gone && <option value={value}>{value} (not published any more)</option>}
          {published.map((t) => (
            // The website knows a design by its slug.
            <option key={t.slug} value={t.slug}>
              {t.name}
            </option>
          ))}
        </select>
        <span className="hint">
          The phone plays pictures of the design’s sample page. A new design shows here once its pictures are
          on the website; until then the phone keeps Céleste.
        </span>
      </label>
    </section>
  )
}
