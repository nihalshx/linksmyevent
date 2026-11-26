import type { Env } from './env'

export interface Email {
  to: string
  subject: string
  html: string
  text: string
}
export type SendEmail = (env: Env, email: Email) => Promise<void>

const FROM = 'Linksmyevent <hello@linksmyevent.com>'

/** Resend's REST API through fetch (no SDK in the Worker). In dev without a key, print to the console. */
export const sendWithResend: SendEmail = async (env, email) => {
  if (!env.RESEND_API_KEY) {
    if (env.ENVIRONMENT === 'dev') {
      // Dev only, and only the body (the code), never the address.
      console.log(`[dev email] ${email.subject}\n${email.text}`)
      return
    }
    throw new Error('RESEND_API_KEY is not set')
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: FROM,
      to: [email.to],
      subject: email.subject,
      html: email.html,
      text: email.text,
    }),
  })
  if (!res.ok) throw new Error(`Email could not be sent (${res.status})`)
}

export function signInCodeEmail(to: string, code: string): Email {
  const spaced = `${code.slice(0, 3)} ${code.slice(3)}`
  return {
    to,
    subject: `${spaced} is your Linksmyevent code`,
    text: `Your sign-in code is ${spaced}.\n\nIt works for 10 minutes. If you didn't ask for it, you can ignore this email.`,
    html: `<!doctype html><html><body style="margin:0;background:#F3F5F4;font-family:Arial,sans-serif;color:#0B0F0D">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" style="max-width:440px;background:#fff;border-radius:20px" cellpadding="0" cellspacing="0"><tr><td style="padding:32px">
<p style="margin:0 0 8px;font-size:15px;font-weight:bold;color:#0E7A55">linksmyevent</p>
<p style="margin:0 0 20px;font-size:17px">Your sign-in code is</p>
<p style="margin:0 0 20px;font-size:40px;font-weight:bold;letter-spacing:6px">${spaced}</p>
<p style="margin:0;font-size:15px;color:#56605B">It works for 10 minutes. If you didn't ask for it, you can ignore this email.</p>
</td></tr></table></td></tr></table></body></html>`,
  }
}
