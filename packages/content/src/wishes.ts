import { z } from 'zod'

/**
 * A wish a guest leaves on the page (build roadmap Part 8, board GuestThanks). Kept as plain text: the page
 * escapes it when it shows it. Names and wishes are personal data; they are never logged.
 */
export const WISH_NAME_MAX = 60
export const WISH_MESSAGE_MAX = 300

export const WishInputSchema = z.object({
  name: z
    .string({ error: 'Please add your name.' })
    .trim()
    .min(1, 'Please add your name.')
    .max(WISH_NAME_MAX, 'Please keep your name under 60 letters.'),
  message: z
    .string({ error: 'Please write your wish.' })
    .trim()
    .min(1, 'Please write your wish.')
    .max(WISH_MESSAGE_MAX, 'Please keep your wish under 300 letters.'),
  turnstileToken: z.string().max(4096).optional(),
})
export type WishInput = z.infer<typeof WishInputSchema>
