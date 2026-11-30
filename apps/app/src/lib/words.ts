import type { EventContent } from '@linksmyevent/content'

/** One word for the kind of celebration, as people say it: "Wedding", "Baby shower", "Celebration". */
export function occasionWord(occasion: EventContent['occasion']): string {
  const words: Partial<Record<EventContent['occasion'], string>> = {
    wedding: 'Wedding',
    engagement: 'Engagement',
    birthday: 'Birthday',
    baby_shower: 'Baby shower',
    anniversary: 'Anniversary',
  }
  return words[occasion] ?? 'Celebration'
}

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

/** "Send invite on WhatsApp": the guest's own link, which greets them and keeps their reply. */
export function guestInviteMessage(c: EventContent, link: string, guestName: string) {
  const first = guestName.trim().split(/\s+/)[0] ?? ''
  return `Hi ${first}, ${names(c)} would love to have you with us. Here is your invitation, with all the details and a place to reply:\n${link}`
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
