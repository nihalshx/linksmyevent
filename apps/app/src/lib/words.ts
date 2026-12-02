import type { EventContent } from '@linksmyevent/content'
import { formatWhen } from './time'
import type { GuestsResponse } from './types'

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

/** The page address in WhatsApp messages: `s=wa` lets page stats count visits that came from WhatsApp. */
export function whatsappPageUrl(url: string) {
  return `${url}${url.includes('?') ? '&' : '?'}s=wa`
}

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
  return `${who} would love you to join ${what}. Everything you need is here, and you can reply on the page:\n${whatsappPageUrl(url)}`
}

export function reminderMessage(c: EventContent, url: string, guestName: string) {
  const first = guestName.trim().split(/\s+/)[0] ?? ''
  return `Hi ${first}, a gentle reminder from ${names(c)}. Could you let us know if you can come? It takes a minute:\n${whatsappPageUrl(url)}`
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

/** A function's food split in the couple's own order of options ("Vegetarian 8, Non-vegetarian 4"). */
export function foodSplit(c: EventContent, food: Record<string, number> | undefined): [string, number][] {
  const entries = Object.entries(food ?? {}).filter(([, n]) => n > 0)
  const order = (k: string) => {
    const i = c.rsvp.foodOptions.indexOf(k)
    return i === -1 ? Number.MAX_SAFE_INTEGER : i
  }
  return entries.sort((a, b) => order(a[0]) - order(b[0]))
}

/** One function's count, as the caterer reads it. */
export function comingLine(c: EventContent, summary: GuestsResponse['summary'], functionId: string): string {
  const counts = summary.perFunction[functionId]
  const coming = counts?.coming ?? 0
  if (!coming) return counts?.notComing ? '0 coming' : 'No replies yet'
  const food = foodSplit(c, summary.foodPerFunction[functionId])
  return `${coming} coming${food.length ? `: ${food.map(([k, n]) => `${k} ${n}`).join(', ')}` : ''}`
}

/**
 * "Headcount for the caterer" as a WhatsApp message: per function, people coming and the food split.
 * Never a guest's name or phone number, so the couple can forward it anywhere.
 */
export function headcountText(c: EventContent, summary: GuestsResponse['summary'], now = new Date()): string {
  const lines = [`${names(c)} — headcount (updated ${formatWhen(now.toISOString(), c.timeZone)})`]
  for (const f of c.functions.filter((fn) => fn.rsvpEnabled)) {
    const place = f.venueName ? ` · ${f.venueName}` : ''
    lines.push('', `${f.name}, ${formatWhen(f.startsAt, c.timeZone)}${place}`, comingLine(c, summary, f.id))
  }
  return lines.join('\n')
}
