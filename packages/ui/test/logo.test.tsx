import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Logo } from '../src/Logo'
import { WORDMARK } from '../src/brand/wordmark'

const part = (html: string, name: string) =>
  html.match(new RegExp(`<path[^>]*data-part="${name}"[^>]*>`))?.[0] ?? ''

describe('the wordmark next to the logo (owner, 30 Nov 2026)', () => {
  it('is drawn paths, not text, so no font loads', () => {
    for (const k of ['links', 'my', 'event'] as const) expect(WORDMARK[k]).toMatch(/^M/)
    expect(WORDMARK.aspect).toBeGreaterThan(3)
  })

  it('draws links·my·event in cocoa with an orange "my", as one named image', () => {
    const html = renderToStaticMarkup(<Logo wordmark />)
    expect(html).toContain('role="img"')
    expect(html).toContain('aria-label="Linksmyevent"')
    expect(html.match(/data-part="(links|my|event)"/g)).toHaveLength(3)
    expect(part(html, 'links')).toContain('fill="#5A2A10"')
    expect(part(html, 'my')).toContain('fill="#E04500"')
    expect(part(html, 'event')).toContain('fill="#5A2A10"')
  })

  it('turns white with a light orange "my" on dark backgrounds', () => {
    const html = renderToStaticMarkup(<Logo wordmark tone="dark" />)
    expect(part(html, 'links')).toContain('fill="#FFFFFF"')
    expect(part(html, 'my')).toContain('fill="#FFC58F"')
  })

  it('leaves the mark alone as before', () => {
    const html = renderToStaticMarkup(<Logo />)
    expect(html).not.toContain('data-part')
    expect(html).toContain('aria-hidden="true"')
  })
})
