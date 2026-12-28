import type { EventContent } from '@linksmyevent/content'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../lib/api'
import { forSmallPhone, PHONE_FRAME as F, PHONE_SCREEN as S } from '../lib/page-phone'
import { asset } from '../lib/site'
import type { TemplateInfo } from '../lib/types'
import { names } from '../lib/words'

const longDate = (date: string) =>
  new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T12:00:00Z`))

/**
 * A small phone showing the page itself (owner, 28 Dec 2026: a plain drawing of names in a box said nothing about
 * the design). The owner's phone photo, as on the website, with the real page drawn by the renderer inside it.
 * Until that page arrives, or when it cannot be drawn, the names and the date show in the design's colours.
 * It is a picture: nothing in it can be tapped, and screen readers skip it.
 */
export function MiniPhone({
  content,
  template,
  html,
  width,
  className,
}: {
  content: EventContent
  template?: TemplateInfo
  /** The page as the renderer drew it. */
  html?: string | undefined
  /** Width in px; a parent can override it with the CSS variable --phone-w (unitless). */
  width: number
  className?: string
}) {
  const palette = template?.palettes.find((p) => p.id === content.look.palette) ?? template?.palettes[0]
  const v = palette?.vars ?? {}
  // Which page has drawn: a new page fades in over the old words, never over a half-drawn one.
  const [drawn, setDrawn] = useState<string>()
  return (
    <span
      className={className ? `mini-phone ${className}` : 'mini-phone'}
      style={{ '--w': `var(--phone-w, ${width})` } as React.CSSProperties}
      aria-hidden="true"
    >
      <span className="mini-frame" style={{ width: F.w, height: F.h }}>
        <span
          className="mini-screen"
          style={{
            left: -F.dx,
            top: -F.dy,
            width: S.w,
            height: S.h,
            transform: `matrix3d(${F.matrix3d})`,
          }}
        >
          <span className="mini-clip" style={{ background: v['--bg'] }}>
            <span className="mini-inner" style={{ width: S.w, height: S.h }}>
              <span className="mini-plain" style={{ background: v['--bg'], color: v['--ink'] }}>
                <span className="mini-kicker">Together with our families</span>
                <span className="mini-names">{names(content)}</span>
                <span className="mini-line" style={{ background: v['--accent'] }} />
                <span className="mini-date">{longDate(content.mainDate)}</span>
              </span>
              {html && (
                <iframe
                  title="Your page"
                  srcDoc={forSmallPhone(html)}
                  sandbox="allow-scripts"
                  tabIndex={-1}
                  loading="lazy"
                  data-drawn={drawn === html || undefined}
                  onLoad={() => setDrawn(html)}
                />
              )}
            </span>
          </span>
        </span>
      </span>
      <img src={asset('phones/phone-front.webp')} alt="" width={F.w} height={F.h} decoding="async" />
    </span>
  )
}

/**
 * The page of an event in the small phone: its saved words, or the ones being edited. The same request as the
 * big preview (Preview.tsx), so the two share one drawing. People who can only look get the plain names.
 */
export function PageMiniPhone({
  eventId,
  canDraw = true,
  ...phone
}: {
  eventId: string
  /** Only people who can change the page may ask for a drawing of it. */
  canDraw?: boolean
} & Omit<Parameters<typeof MiniPhone>[0], 'html'>) {
  const html = useQuery({
    queryKey: ['preview', eventId, JSON.stringify(phone.content), false],
    queryFn: () =>
      api<string>(`/v1/events/${eventId}/preview`, {
        method: 'POST',
        json: { content: phone.content, opening: false },
      }),
    enabled: canDraw,
    staleTime: 60_000,
    retry: false,
    placeholderData: (prev) => prev,
  })
  return <MiniPhone {...phone} html={html.data} />
}
