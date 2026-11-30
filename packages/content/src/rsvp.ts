import { z } from 'zod'
import { GUEST_TOKEN } from './ids'

/**
 * Indian numbers are the common case: "98765 43210", "098765-43210", "+91 98765 43210" all become
 * +919876543210. Other countries must be typed with their + code. Returns null if it can't be a phone.
 */
export function normalizePhone(input: string, defaultCountry = '91'): string | null {
  const raw = input.trim()
  if (!raw) return null
  const plus = raw.startsWith('+') || raw.startsWith('00')
  const digits = raw.replace(/\D/g, '').replace(/^00/, '')
  let e164: string
  if (plus) e164 = `+${digits}`
  else if (digits.length === 10 && /^[6-9]/.test(digits)) e164 = `+${defaultCountry}${digits}`
  else if (digits.length === 11 && digits.startsWith('0')) e164 = `+${defaultCountry}${digits.slice(1)}`
  else if (digits.length === 12 && digits.startsWith(defaultCountry)) e164 = `+${digits}`
  else return null
  return /^\+[1-9]\d{7,14}$/.test(e164) ? e164 : null
}

/** What a guest sends from the RSVP form (docs/01-architecture.md, "guest sends an RSVP"). */
export const RsvpSubmissionSchema = z.object({
  name: z
    .string({ error: 'Please add your name.' })
    .trim()
    .min(1, 'Please add your name.')
    .max(80, 'That name is too long.'),
  phone: z
    .string()
    .trim()
    .max(20)
    .optional()
    .transform((v, ctx) => {
      if (!v) return undefined
      const phone = normalizePhone(v)
      if (!phone) {
        ctx.addIssue({
          code: 'custom',
          message: 'Please check the phone number (10 digits, or start with + and the country code).',
        })
        return z.NEVER
      }
      return phone
    }),
  attending: z.enum(['yes', 'no', 'maybe'], { error: 'Please say if you are coming.' }),
  functions: z.array(z.string().max(40)).max(12).default([]),
  guestCount: z.coerce.number().int().min(1, 'At least 1 person.').max(20).default(1),
  food: z.string().trim().max(40).optional(),
  message: z.string().trim().max(500, 'Please keep the note under 500 letters.').optional(),
  turnstileToken: z.string().max(4096).optional(),
  /** From a guest's own link: the reply lands on that guest and updates their reply. */
  guestToken: z.string().regex(GUEST_TOKEN).optional(),
})
export type RsvpSubmission = z.output<typeof RsvpSubmissionSchema>
