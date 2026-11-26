import type { EventContent } from '@linksmyevent/content'

export const names = (c: Pick<EventContent, 'people'>) =>
  c.people.secondary ? `${c.people.primary} & ${c.people.secondary}` : c.people.primary

/** The message couples send on WhatsApp with their link. They can edit it before sending. */
export function inviteMessage(c: EventContent, url: string) {
  const who = names(c)
  const what =
    c.occasion === 'wedding'
      ? 'our wedding'
      : c.occasion === 'engagement'
        ? 'our engagement'
        : c.occasion === 'birthday'
          ? `${c.people.primary}’s birthday`
          : c.occasion === 'baby_shower'
            ? 'the baby shower'
            : c.occasion === 'anniversary'
              ? 'our anniversary'
              : 'our celebration'
  return `${who} would love you to join ${what}. Everything you need is here, and you can reply on the page:\n${url}`
}

export function reminderMessage(c: EventContent, url: string, guestName: string) {
  const first = guestName.trim().split(/\s+/)[0] ?? ''
  return `Hi ${first}, a gentle reminder from ${names(c)}. Could you let us know if you can come? It takes a minute:\n${url}`
}

/** wa.me link for one person (phone in E.164) or for the share picker (no phone). */
export function whatsappUrl(text: string, phone?: string | null) {
  const to = phone ? phone.replace(/\D/g, '') : ''
  return `https://wa.me/${to}?text=${encodeURIComponent(text)}`
}

export function initials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || '?'
  )
}
