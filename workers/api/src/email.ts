import { FREE_OPEN_DAYS } from '@linksmyevent/content'
import type { Env } from './env'

export interface Email {
  to: string
  subject: string
  html: string
  text: string
  /** Where the person's answer goes (support replies: hello@, the team's mailbox). */
  replyTo?: string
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
      ...(email.replyTo ? { reply_to: email.replyTo } : {}),
    }),
  })
  if (!res.ok) throw new Error(`Email could not be sent (${res.status})`)
}

/**
 * The top of every email: our logo and the name (owner, 6 Dec 2026). The picture is the website's own logo
 * file, so it shows once linksmyevent.com is live; the name is real text, so the email reads without it.
 */
const brandHead = (gap: number) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 ${gap}px"><tr>
<td style="padding:0 10px 0 0"><img src="https://linksmyevent.com/logo-512.png" width="40" height="40" alt="" style="display:block;border:0;border-radius:10px"></td>
<td style="font-family:Georgia,serif;font-size:19px;font-weight:bold;color:#5A2A10">links<i style="color:#E04500">my</i>event</td>
</tr></table>`

export function signInCodeEmail(to: string, code: string): Email {
  const spaced = `${code.slice(0, 3)} ${code.slice(3)}`
  return {
    to,
    subject: `${spaced} is your Linksmyevent code`,
    text: `Your sign-in code is ${spaced}.\n\nIt works for 10 minutes. If you didn't ask for it, you can ignore this email.`,
    html: `<!doctype html><html><body style="margin:0;background:#FBF8F5;font-family:Arial,sans-serif;color:#231815">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" style="max-width:440px;background:#fff;border-radius:20px" cellpadding="0" cellspacing="0"><tr><td style="padding:32px">
${brandHead(12)}
<p style="margin:0 0 20px;font-size:17px">Your sign-in code is</p>
<p style="margin:0 0 20px;font-size:40px;font-weight:bold;letter-spacing:6px">${spaced}</p>
<p style="margin:0;font-size:15px;color:#5F534D">It works for 10 minutes. If you didn't ask for it, you can ignore this email.</p>
</td></tr></table></td></tr></table></body></html>`,
  }
}

const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!,
  )

interface EmailButton {
  label: string
  url: string
  /** main (the orange button) or dark */
  tone?: 'main' | 'dark'
}

/** The same card as the sign-in email, for short notes from the team. Paragraphs are plain text. */
function noteEmail(to: string, subject: string, paragraphs: string[], buttons: EmailButton[] = []): Email {
  const body = paragraphs
    .map((p) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.55">${escapeHtml(p)}</p>`)
    .join('')
  const actions = buttons
    .map(
      (b) =>
        `<p style="margin:0 0 12px"><a href="${escapeHtml(b.url)}" style="display:inline-block;padding:14px 22px;border-radius:999px;background:${b.tone === 'dark' ? '#231815' : '#C2410C'};color:#ffffff;font-size:16px;font-weight:bold;text-decoration:none">${escapeHtml(b.label)}</a></p>`,
    )
    .join('')
  const buttonText = buttons.map((b) => `${b.label}: ${b.url}`).join('\n')
  return {
    to,
    subject,
    text: `Hello,\n\n${paragraphs.join('\n\n')}${buttonText ? `\n\n${buttonText}` : ''}\n\nThe Linksmyevent team`,
    html: `<!doctype html><html><body style="margin:0;background:#FBF8F5;font-family:Arial,sans-serif;color:#231815">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" style="max-width:480px;background:#fff;border-radius:20px" cellpadding="0" cellspacing="0"><tr><td style="padding:32px">
${brandHead(20)}
<p style="margin:0 0 16px;font-size:16px">Hello,</p>${body}${actions ? `<div style="margin:4px 0 16px">${actions}</div>` : ''}
<p style="margin:0;font-size:16px;color:#5F534D">The Linksmyevent team</p>
</td></tr></table></td></tr></table></body></html>`,
  }
}

/** Our terms promise to say why a page was taken down (task 1.23). The team's own note is never sent. */
export function pageRemovedEmail(to: string, title: string, rule: string): Email {
  return noteEmail(to, 'Your Linksmyevent page was taken down', [
    `We took down your page “${title}” because it ${rule}. This is against our rules for event pages: https://linksmyevent.com/terms`,
    'People who open your link now see “This page has been removed”, and the page can’t be published again for now.',
    'If you think this is a mistake, reply to this email and our team will look again.',
  ])
}

export function pageRestoredEmail(to: string, title: string, live: boolean): Email {
  return noteEmail(to, 'Your Linksmyevent page is back', [
    `We looked again at your page “${title}”, and it’s back.`,
    live
      ? 'People who open your link see it again, just as before. Sorry for the trouble.'
      : 'You can change it and publish it again from the app. Sorry for the trouble.',
  ])
}

/** The first time a page goes live (task 1.24): the link, one tap to share it, where replies show up. */
/** A link into the couple's account, which lives on the website at /account (build roadmap Part 1). */
export const accountLink = (env: { APP_ORIGIN: string }, path = '') => `${env.APP_ORIGIN}/account${path}`

export function pageLiveEmail(to: string, title: string, url: string, appUrl: string): Email {
  const share = `https://wa.me/?text=${encodeURIComponent(`${title}\n${url}`)}`
  return noteEmail(
    to,
    `Your page is live: ${title}`,
    [
      `Your page “${title}” is live. Here’s your link: ${url}`,
      'Share it with your family and friends on WhatsApp. Guests reply on the page, and you see every reply in the app.',
      'Want to change something? Change it in the app and tap Publish again. Your link stays the same.',
    ],
    [
      { label: 'Open your page', url },
      { label: 'Share on WhatsApp', url: share, tone: 'dark' },
      { label: 'See replies in the app', url: appUrl, tone: 'dark' },
    ],
  )
}

/** An own address went live (build roadmap Part 6). */
export function domainLiveEmail(to: string, hostname: string, title: string): Email {
  const url = `https://${hostname}/`
  return noteEmail(
    to,
    `Your own address is live: ${hostname}`,
    [
      `${hostname} now opens your page “${title}”, with a secure lock.`,
      'Your linksmyevent.com link keeps working too. Share either one.',
    ],
    [{ label: 'Open your page', url }],
  )
}

/** A helper's invite (build roadmap Part 6). The link works once, for this email, for 14 days. */
export function helperInviteEmail(
  to: string,
  inviterEmail: string,
  role: 'editor' | 'viewer',
  link: string,
): Email {
  const can =
    role === 'editor'
      ? 'You’ll be able to change their pages: words, functions, photos and guests.'
      : 'You’ll be able to see replies and the headcount. You won’t be able to change anything.'
  // Only the sender's sign-in address names them. Nothing they typed (a name, a page title) goes in, so this
  // email can't be made to carry someone's own message to a stranger.
  return noteEmail(
    to,
    'You are asked to help with a page on Linksmyevent',
    [
      `${inviterEmail} would like your help with their page on Linksmyevent.`,
      can,
      'As a helper you see every page in their account.',
      'Tap the button and sign in with this email address. The link works for 14 days.',
      'If you don’t know this person, you can ignore this email.',
    ],
    [{ label: 'Join as a helper', url: link }],
  )
}

/** A reply from the support inbox (build roadmap Part 7): the staff member's words, with reply-to hello@. */
export function supportReplyEmail(to: string, name: string, subject: string, body: string): Email {
  const first = name.trim().split(/\s+/)[0] ?? ''
  const email = noteEmail(to, `Re: ${subject || 'Your message to Linksmyevent'}`, [
    first ? `Thank you for writing to us, ${first}.` : 'Thank you for writing to us.',
    ...body.split(/\n{2,}/),
  ])
  return { ...email, replyTo: 'hello@linksmyevent.com' }
}

/** "Download everything" is ready (build roadmap Part 7). The ZIP stays behind sign-in, never in an email. */
export function exportReadyEmail(to: string, url: string): Email {
  return noteEmail(
    to,
    'Your download is ready',
    [
      'The download you asked for is ready: your pages, guest lists, replies and photos in one ZIP file.',
      'Open Your data in your account to download it. It stays there for 7 days, and only you can open it when you’re signed in.',
    ],
    [{ label: 'Open Your data', url }],
  )
}

export function exportFailedEmail(to: string, url: string): Email {
  return noteEmail(
    to,
    'We couldn’t prepare your download',
    [
      'We tried a few times but couldn’t prepare the download you asked for. Nothing on your pages was changed.',
      'Please try again from Your data in your account. If it keeps happening, reply to this email and we’ll help.',
    ],
    [{ label: 'Open Your data', url }],
  )
}

/**
 * Emails about replies (build roadmap Part 8): counts only, never a guest's name or message. `lines` are the
 * reply, the totals and the per-function line (empty lines are left out).
 */
export function replyEmail(
  to: string,
  subject: string,
  lines: string[],
  links: { guests: string; settings: string },
): Email {
  return noteEmail(
    to,
    subject,
    [
      ...lines.filter(Boolean),
      'Names stay in your account. This email shows counts only.',
      `To change these emails, open More → Emails about replies: ${links.settings}`,
    ],
    [{ label: 'See who replied', url: links.guests }],
  )
}

/** "Download all photos" (build roadmap Part 8): the ZIP is ready on the Photos screen. */
/** Free is open to guests for 30 days (Part 8d): sent 5 days and 1 day before the page pauses. No names. */
export function freeEndingEmail(
  to: string,
  daysLeft: number,
  until: string,
  links: { pricing: string; account: string },
): Email {
  const days = `${daysLeft} more ${daysLeft === 1 ? 'day' : 'days'}`
  return noteEmail(
    to,
    `Your page is open to guests for ${days}`,
    [
      `On the Free plan your page is open to every guest for ${FREE_OPEN_DAYS} days from the day it went live. It stays open for ${days}, until ${until}.`,
      'After that guests see that the invitation is paused, with your names and the date only. Nothing is lost: you and your helpers can still open and change your page.',
      `To keep it open, choose Plus: ${links.pricing}`,
    ],
    [
      { label: 'Keep it open: choose Plus', url: links.pricing },
      { label: 'Open your account', url: links.account, tone: 'dark' },
    ],
  )
}

/** Built for you (Part 8d): our team finished the page; the couple checks it. */
export function buildReadyEmail(to: string, links: { page: string; changes: string }): Email {
  return noteEmail(
    to,
    'Your page is ready to check',
    [
      'Our team has built your page. Please open it and look through every part: the names, each function with its date, time and place, and your photos.',
      'If something should change, tell us and we will fix it. When it looks right, make it live and share your link.',
    ],
    [
      { label: 'Check your page', url: links.page },
      { label: 'Ask for a change', url: links.changes, tone: 'dark' },
    ],
  )
}

/** To the staff member building a page: the couple asked for changes. None of the couple's words. */
export function buildChangesEmail(to: string, adminUrl: string): Email {
  return noteEmail(
    to,
    'A couple asked for changes to a page you are building',
    ['A couple you are building a page for sent a change request. Open Built for you in admin to read it.'],
    [{ label: 'Open Built for you', url: adminUrl }],
  )
}

export function photosReadyEmail(to: string, url: string): Email {
  return noteEmail(
    to,
    'Your photos are ready',
    [
      'The photos you asked for are ready: every photo on your page, in full size, in one ZIP file.',
      'Open Photos in your account to download it. It stays there for 7 days, and only you can open it when you’re signed in.',
    ],
    [{ label: 'Open Photos', url }],
  )
}

export function photosFailedEmail(to: string, url: string): Email {
  return noteEmail(
    to,
    'We couldn’t prepare your photos',
    [
      'We tried a few times but couldn’t put your photos into one file. Nothing on your page was changed.',
      'Please try again from Photos in your account. If it keeps happening, reply to this email and we’ll help.',
    ],
    [{ label: 'Open Photos', url }],
  )
}

/** "Download the whole album" (build roadmap Part 8d, board DownloadAll). */
export function albumReadyEmail(to: string, url: string, parts: number): Email {
  return noteEmail(
    to,
    'Your photo album is ready',
    [
      parts === 1
        ? 'The album you asked for is ready: every photo, in full size, in one ZIP file.'
        : `The album you asked for is ready: every photo, in full size, in ${parts} ZIP files.`,
      'Open your photo album in your account to download it. It stays there for 7 days, and only you can open it when you’re signed in.',
    ],
    [{ label: 'Open your photo album', url }],
  )
}

export function albumFailedEmail(to: string, url: string): Email {
  return noteEmail(
    to,
    'We couldn’t prepare your photo album',
    [
      'We tried a few times but couldn’t put your album into ZIP files. Nothing in your album was changed.',
      'Please try again from your photo album in your account. If it keeps happening, reply to this email and we’ll help.',
    ],
    [{ label: 'Open your photo album', url }],
  )
}

/** The last email, after "Delete my account" (build roadmap Part 7). */
export function accountDeletedEmail(to: string): Email {
  return noteEmail(to, 'Your Linksmyevent account is deleted', [
    'We’ve deleted your Linksmyevent account, as you asked. Your pages, guest lists, replies and photos are gone, and your links no longer open.',
    'Copies in our nightly backups disappear within 30 days.',
    'If you didn’t ask for this, reply to this email straight away.',
    'Thank you for celebrating with us.',
  ])
}

/** An invite to the design team (build roadmap Part 8). The link works once, for this email, for 7 days. */
export function staffInviteEmail(to: string, role: 'designer' | 'lead_reviewer', url: string): Email {
  return noteEmail(
    to,
    'You’re invited to the Linksmyevent design team',
    [
      `You’re invited to join the Linksmyevent design team as ${role === 'lead_reviewer' ? 'a lead reviewer' : 'a designer'}.`,
      'Open the link and sign in with this email address. Then set up two-step login with an authenticator app, as all our staff do.',
      'The link works for 7 days.',
    ],
    [{ label: 'Join the design team', url }],
  )
}

// ---------------------------------------------------------------- plans and payments (build roadmap Part 9)

/**
 * The receipt for a payment (plan 2026-12-03-payments). It carries what was bought, the amount and the receipt
 * number only: no name, no address, nothing about how it was paid.
 */
/** A monthly payment did not go through (plan 2026-12-03-payments, Task 6). Sent once for each miss. */
export function missedPaymentEmail(to: string, plan: { until: string; url: string }): Email {
  return noteEmail(
    to,
    'We could not take this month’s payment',
    [
      'This month’s payment for your Linksmyevent plan did not go through. Razorpay will try again in the next few days.',
      `Your plan stays as it is until ${plan.until}. If the payment still has not gone through by then, your plan ends and your page stays online as a memory. Nothing is deleted.`,
      'If your card or UPI mandate has changed, you can choose your plan again from Plan and billing.',
    ],
    [{ label: 'Open Plan and billing', url: plan.url }],
  )
}

/** A plan that does not renew by itself ends soon: 14 days and 3 days before (Task 7). */
export function planEndingEmail(
  to: string,
  plan: { plan: string; days: number; until: string; url: string },
): Email {
  return noteEmail(
    to,
    `Your ${plan.plan} plan ends in ${plan.days} days`,
    [
      `Your Linksmyevent ${plan.plan} plan is paid until ${plan.until}. It does not renew by itself.`,
      'To keep everything as it is, choose your plan again from Plan and billing. The new time is added after the time you have already paid for.',
      'If you do nothing, your page stays online as a memory after that day. Nothing is deleted.',
    ],
    [{ label: 'Open Plan and billing', url: plan.url }],
  )
}

/** The plan has ended: what stays, what is switched off, what is kept. */
export function planEndedEmail(to: string, plan: { album: boolean; url: string }): Email {
  return noteEmail(
    to,
    'Your plan has ended',
    [
      'Your Linksmyevent plan has ended. Your page stays online as a memory: guests can still open it.',
      plan.album
        ? 'Nothing is deleted now. Your photos, guests and replies are all kept. Extra pages are offline, and your own domain and helpers’ extras are switched off, until you choose a plan again.'
        : 'Nothing is deleted. Your photos, guests and replies are all kept. Extra pages are offline, and your own domain is switched off, until you choose a plan again.',
      ...(plan.album
        ? [
            'Your photo album is kept for 90 days. It is closed to guests now. Download it, or choose Pro again, before then: after 90 days the album’s photos are deleted. We will email you twice before that happens.',
          ]
        : []),
      'Choose a plan again and everything opens up as it was.',
    ],
    [{ label: 'Open Plan and billing', url: plan.url }],
  )
}

/** The album of an ended Pro plan: 14 days and 3 days before its photos are deleted. */
export function albumWarningEmail(to: string, album: { days: number; on: string; url: string }): Email {
  return noteEmail(
    to,
    `Your photo album will be deleted in ${album.days} days`,
    [
      `Your Pro plan has ended, and the photos in your photo album will be deleted on ${album.on}.`,
      'To keep them, choose Pro again before that day. Your page, its own photos, your guests and replies are not affected.',
    ],
    [{ label: 'Open Plan and billing', url: album.url }],
  )
}

export function albumDeletedEmail(to: string, url: string): Email {
  return noteEmail(
    to,
    'Your photo album has been deleted',
    [
      'It is 90 days since your Pro plan ended, so the photos in your photo album have been deleted, as we wrote before.',
      'Your page, its own photos, your guests and replies are all still there.',
    ],
    [{ label: 'Open Plan and billing', url }],
  )
}

export function receiptEmail(
  to: string,
  receipt: { line: string; amount: string; number: string; url: string; nothingPaid?: boolean },
): Email {
  return noteEmail(
    to,
    'Your Linksmyevent receipt',
    [
      receipt.nothingPaid
        ? `Nothing to pay: the days of your old plan you had not used covered it. Your new plan: ${receipt.line}.`
        : `Thank you. We received ${receipt.amount} for ${receipt.line}.`,
      `Your receipt number is ${receipt.number}. You can open it any time from Plan and billing in your account, and print it or save it as PDF.`,
    ],
    [{ label: 'Open your receipt', url: receipt.url }],
  )
}
