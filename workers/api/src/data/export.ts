import {
  allAlbumPhotos,
  createDb,
  exportFiles,
  exportData,
  exportOwnerEmail,
  exportPage,
  getExport,
  markExportFailed,
  markExportReady,
  photosOfEvent,
  type ExportData,
  getEventForUser,
} from '@linksmyevent/db'
import { albumAllowed } from '../album/access'
import { albumZipParts, zipSections } from '../album/zips'
import { paymentLine } from '../billing/apply'
import {
  accountLink,
  albumFailedEmail,
  albumReadyEmail,
  exportFailedEmail,
  exportReadyEmail,
  photosFailedEmail,
  photosReadyEmail,
  type SendEmail,
} from '../email'
import type { Env } from '../env'
import { errorLabel } from '../errors'
import { eventUrl } from '../routes/events'
import { partSink, ZipWriter } from './zip'

/**
 * "Download everything" (build roadmap Part 7): a queue job puts one ZIP in R2 with every page the person owns,
 * its guest list, replies and photos, then emails them to come and download it. Nothing of it is logged.
 */
export interface ExportMessage {
  exportId: string
  /** Which ZIP file of an album to make (from 1). */
  part?: number
  /** Who asked, sent with an album's later files: if the download's row is gone, their files can still be removed. */
  userId?: string
}

/** The list an album's ZIP files are cut from, kept beside them while they are made. */
export const albumPlanKey = (base: string) => base.replace(/\.zip$/, '-plan.json')
/** Everything stored for one album download, whatever state it stopped in. */
export async function removeAlbumFiles(env: Env, userId: string, exportId: string) {
  const prefix = exportKey(userId, exportId).replace(/\.zip$/, '-')
  let cursor: string | undefined
  do {
    const page = await env.MEDIA.list({ prefix, cursor })
    if (page.objects.length) await env.MEDIA.delete(page.objects.map((o) => o.key))
    cursor = page.truncated ? page.cursor : undefined
  } while (cursor)
}

/** The first try and two retries (wrangler.toml: max_retries = 2). */
export const EXPORT_ATTEMPTS = 3
export const exportKey = (userId: string, exportId: string) => `exports/${userId}/${exportId}.zip`
const YOUR_DATA = '/more/data'

// A cell that starts like a formula would run in Excel; a phone number (+91 98765 43210) is left alone.
const FORMULA = /^[=+\-@\t\r]/
const PHONE_LIKE = /^[+-]?[\d\s()-]+$/
function cell(value: unknown): string {
  let s = value === null || value === undefined ? '' : String(value)
  if (FORMULA.test(s) && !PHONE_LIKE.test(s)) s = `'${s}`
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** RFC 4180 CSV with a UTF-8 mark first, so Excel shows Malayalam and Tamil names correctly. */
export function toCsv(rows: unknown[][]): string {
  return `\uFEFF${rows.map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`
}

type Page = ExportData['pages'][number]

const GUEST_STATUS = { waiting: 'Waiting', coming: 'Coming', not_coming: 'Not coming', maybe: 'Maybe' }
const COMING = { yes: 'Yes', no: 'No', maybe: 'Maybe' }

function guestsCsv(page: Page) {
  return toCsv([
    ['Name', 'Phone', 'Group', 'People invited', 'Notes', 'Reply'],
    ...page.guests.map((g) => [g.name, g.phone, g.group, g.partySize, g.notes, GUEST_STATUS[g.status]]),
  ])
}

/** "2026-12-02 18:45" in the page's time zone. */
function localTime(date: Date, timeZone: string) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map((x) => [x.type, x.value]),
  )
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`
}

function repliesCsv(page: Page) {
  const content = page.event.draftContent
  const names = new Map(content.functions.map((f) => [f.id, f.name]))
  return toCsv([
    ['Name', 'Phone', 'Coming', 'People coming', 'Food', 'Message', 'Answers', 'Date'],
    ...page.replies.map((r) => [
      r.name,
      r.phone,
      COMING[r.attending],
      r.attending === 'no' ? 0 : r.guestCount,
      r.food,
      r.message,
      r.functions
        .map((a) => {
          const name = names.get(a.functionId) ?? 'A function'
          return a.attending ? `${name}: coming (${a.count})` : `${name}: not coming`
        })
        .join('; '),
      localTime(r.updatedAt, content.timeZone ?? 'Asia/Kolkata'),
    ]),
  ])
}

function wishesCsv(page: Page) {
  const zone = page.event.draftContent.timeZone ?? 'Asia/Kolkata'
  return toCsv([
    ['Name', 'Wish', 'Shown', 'Date'],
    ...page.wishes.map((w) => [
      w.name,
      w.message,
      w.status === 'shown' ? 'Yes' : 'No',
      localTime(w.createdAt, zone),
    ]),
  ])
}

function readme(data: ExportData, now: Date) {
  const day = new Intl.DateTimeFormat('en-IN', { dateStyle: 'long', timeZone: 'Asia/Kolkata' }).format(now)
  const lines = ['Your Linksmyevent data', '', `Prepared on ${day} for ${data.user.email}.`, '']
  if (data.pages.length === 0)
    lines.push('You don’t have any pages of your own yet, so there is nothing else in here.')
  else
    lines.push(
      'For each of your pages, in pages/<your link name>/:',
      '- page.json: everything on your page (words, functions, places, settings), as data.',
      '- guests.csv: your guest list. It opens in Excel or Google Sheets.',
      '- replies.csv: every reply from your guests.',
      '- wishes.csv: the wishes guests left on your page.',
      '- photos/: your photos.',
      'A photo album you made after the day is not in here: download it from Photos, then Photo album.',
    )
  if (data.builds.length)
    lines.push('', '- built-for-you.json: what you sent us when you asked our team to build your page.')
  if (data.payments.length)
    lines.push(
      '',
      '- payments.json: what you paid us: the day, what it was for, the amount and the receipt number.',
      '  How you paid (card, UPI or bank) is not in here: we never have it. Razorpay, who takes the payment, keeps that.',
    )
  lines.push(
    '',
    'Pages you help with belong to the couple who made them, so they are not in here.',
    'Guest names and phone numbers are personal details: keep this file safe and share it only with people you trust.',
    '',
    'Questions? Write to hello@linksmyevent.com.',
  )
  return lines.join('\r\n')
}

const text = (s: string) => new TextEncoder().encode(s)

/**
 * Builds the ZIP for one export into R2 and marks it ready. Returns who to tell, or null when there is
 * nothing to do (already done, or the account is gone). Throws when it fails, so the queue tries again.
 */
export async function buildExport(env: Env, exportId: string, now = new Date(), part = 1, userId?: string) {
  const db = createDb(env.DB)
  const row = await getExport(db, exportId)
  // The page or the account went while an album's files were being made: the ones written go too.
  if (!row && userId && part > 1) await removeAlbumFiles(env, userId, exportId)
  if (!row || row.status !== 'preparing') return null
  if (row.kind === 'photos') return buildPhotos(env, row, now)
  if (row.kind === 'album') return buildAlbum(env, row, part, now)
  const data = await exportData(db, row.userId)
  if (!data) {
    await markExportFailed(db, exportId)
    return null
  }
  const key = exportKey(row.userId, row.id)
  const upload = await env.MEDIA.createMultipartUpload(key, {
    httpMetadata: { contentType: 'application/zip' },
  })
  try {
    const sink = partSink(upload)
    const zip = new ZipWriter((chunk) => sink.write(chunk), now)
    await zip.add('README.txt', text(readme(data, now)))
    if (data.builds.length) {
      const builds = data.builds.map((b) => ({
        askedOn: b.createdAt.toISOString(),
        status: b.status,
        page: b.slug,
        whatYouSent: b.details,
        changesYouAskedFor: b.changes,
      }))
      await zip.add('built-for-you.json', text(JSON.stringify(builds, null, 2)))
    }
    if (data.payments.length) {
      const payments = data.payments.map((p) => ({
        date: p.paidAt?.toISOString() ?? null,
        what: paymentLine(p),
        amountRupees: p.amountPaise / 100,
        receiptNumber: p.invoiceNumber,
        status: p.status,
      }))
      await zip.add('payments.json', text(JSON.stringify(payments, null, 2)))
    }
    for (const page of data.pages) {
      const base = `pages/${page.event.slug}`
      const { event } = page
      const json = {
        title: event.title,
        occasion: event.occasion,
        status: event.status,
        link: eventUrl(env, event.slug),
        content: event.draftContent,
      }
      await zip.add(`${base}/page.json`, text(JSON.stringify(json, null, 2)))
      await zip.add(`${base}/guests.csv`, text(guestsCsv(page)))
      await zip.add(`${base}/replies.csv`, text(repliesCsv(page)))
      await zip.add(`${base}/wishes.csv`, text(wishesCsv(page)))
      let n = 0
      for (const m of page.media) {
        const photo = await env.MEDIA.get(`${m.r2Key}/1600.webp`)
        if (!photo) continue
        n++
        await zip.add(`${base}/photos/${String(n).padStart(3, '0')}.webp`, photo.body)
      }
    }
    await zip.finish()
    await upload.complete(await sink.close())
  } catch (error) {
    await upload.abort().catch(() => {})
    throw error
  }
  // The account may have been deleted while the ZIP was written: then nothing of it may stay.
  if (!(await getExport(db, exportId))) {
    await env.MEDIA.delete(key)
    return null
  }
  await markExportReady(db, exportId, key, now)
  return { email: data.user.email, kind: 'everything' as const }
}

/**
 * "Download all photos" (build roadmap Part 8): one page's photos, each in its largest size (1600 px), named
 * `{link name}-001.webp`… A photo whose file is gone is left out.
 */
async function buildPhotos(env: Env, row: NonNullable<Awaited<ReturnType<typeof getExport>>>, now: Date) {
  const db = createDb(env.DB)
  const page = row.eventId ? await exportPage(db, row.eventId) : null
  const email = await exportOwnerEmail(db, row.id)
  // Asked for, then removed as a helper before the job ran: make nothing.
  const allowed = row.eventId ? await getEventForUser(db, row.eventId, row.userId, 'editor') : null
  if (!page || !email || !allowed) {
    await markExportFailed(db, row.id)
    return null
  }
  const key = exportKey(row.userId, row.id)
  const upload = await env.MEDIA.createMultipartUpload(key, {
    httpMetadata: { contentType: 'application/zip' },
  })
  try {
    const sink = partSink(upload)
    const zip = new ZipWriter((chunk) => sink.write(chunk), now)
    let n = 0
    for (const m of await photosOfEvent(db, row.eventId!)) {
      const photo = await env.MEDIA.get(`${m.r2Key}/1600.webp`)
      if (!photo) continue
      n++
      await zip.add(`${page.slug}-${String(n).padStart(3, '0')}.webp`, photo.body)
    }
    await zip.finish()
    await upload.complete(await sink.close())
  } catch (error) {
    await upload.abort().catch(() => {})
    throw error
  }
  if (!(await getExport(db, row.id))) {
    await env.MEDIA.delete(key)
    return null
  }
  await markExportReady(db, row.id, key, now)
  return { email, kind: 'photos' as const }
}

/**
 * "Download the whole album" (build roadmap Part 8d): every photo in full size, a folder per function, cut
 * into ZIP files of at most 300 photos and 1 GB. One run writes one file and asks for the next, so no run
 * has more to do than a Worker allows; the email goes after the last.
 */
async function buildAlbum(
  env: Env,
  row: NonNullable<Awaited<ReturnType<typeof getExport>>>,
  part: number,
  now: Date,
) {
  const db = createDb(env.DB)
  // Asked for, then removed as a helper (or the plan ended) before the job ran: make nothing.
  const event = row.eventId ? (await getEventForUser(db, row.eventId, row.userId, 'editor'))?.event : null
  const email = await exportOwnerEmail(db, row.id)
  const allowed = event && (await albumAllowed(db, event.workspaceId))
  const base = exportKey(row.userId, row.id)
  const stop = async () => {
    await removeAlbumFiles(env, row.userId, row.id)
    await markExportFailed(db, row.id)
    return null
  }
  if (!event || !email || !allowed) return stop()
  // The list is made once, with the first file: photos added or deleted while the files are made move nothing.
  let parts: { path: string; r2Key: string }[][]
  if (part === 1) {
    parts = albumZipParts(zipSections(event.draftContent, await allAlbumPhotos(db, event.id))).map((p) =>
      p.map(({ path, r2Key }) => ({ path, r2Key })),
    )
    if (parts.length > 1) await env.MEDIA.put(albumPlanKey(base), JSON.stringify(parts))
  } else {
    const plan = await env.MEDIA.get(albumPlanKey(base))
    parts = plan ? await plan.json() : []
  }
  if (part > parts.length) return stop()
  const key = exportFiles({ kind: 'album', r2Key: base, parts: part })[part - 1]!
  const upload = await env.MEDIA.createMultipartUpload(key, {
    httpMetadata: { contentType: 'application/zip' },
  })
  try {
    const sink = partSink(upload)
    const zip = new ZipWriter((chunk) => sink.write(chunk), now)
    for (const entry of parts[part - 1]!) {
      const photo = await env.MEDIA.get(`${entry.r2Key}/full`)
      if (photo) await zip.add(entry.path, photo.body)
    }
    await zip.finish()
    await upload.complete(await sink.close())
  } catch (error) {
    await upload.abort().catch(() => {})
    throw error
  }
  if (part < parts.length) return { next: part + 1, userId: row.userId }
  await env.MEDIA.delete(albumPlanKey(base))
  if (!(await getExport(db, row.id))) {
    await removeAlbumFiles(env, row.userId, row.id)
    return null
  }
  await markExportReady(db, row.id, base, now, parts.length)
  return { email, kind: 'album' as const, parts: parts.length }
}

/** The queue consumer. Only export ids are ever logged. */
export async function handleExportBatch(
  batch: MessageBatch<ExportMessage>,
  env: Env,
  deps: { sendEmail: SendEmail },
) {
  const links = {
    everything: accountLink(env, YOUR_DATA),
    photos: accountLink(env, '/photos'),
    album: accountLink(env, '/photos/album'),
  }
  for (const msg of batch.messages) {
    const { exportId, part = 1, userId } = msg.body
    let done: Awaited<ReturnType<typeof buildExport>>
    try {
      done = await buildExport(env, exportId, new Date(), part, userId)
    } catch (error) {
      if (msg.attempts < EXPORT_ATTEMPTS) {
        console.log('export_retry', exportId, msg.attempts)
        msg.retry()
        continue
      }
      console.error('export_failed', exportId, errorLabel(error))
      const db = createDb(env.DB)
      const failed = await getExport(db, exportId)
      const kind = failed?.kind ?? 'everything'
      // An album's earlier ZIP files are of no use without the rest.
      if (failed?.kind === 'album') await removeAlbumFiles(env, failed.userId, failed.id).catch(() => {})
      await markExportFailed(db, exportId)
      const email = await exportOwnerEmail(db, exportId)
      if (email)
        await deps
          .sendEmail(
            env,
            kind === 'photos'
              ? photosFailedEmail(email, links.photos)
              : kind === 'album'
                ? albumFailedEmail(email, links.album)
                : exportFailedEmail(email, links.everything),
          )
          .catch(() => console.log('export_email_failed', exportId))
      msg.ack()
      continue
    }
    if (done && 'next' in done) {
      // The album's next ZIP file, in a run of its own.
      await env.EXPORTS?.send({ exportId, part: done.next, userId: done.userId })
    } else if (done)
      await deps
        .sendEmail(
          env,
          done.kind === 'photos'
            ? photosReadyEmail(done.email, links.photos)
            : done.kind === 'album'
              ? albumReadyEmail(done.email, links.album, done.parts)
              : exportReadyEmail(done.email, links.everything),
        )
        .catch(() => console.log('export_email_failed', exportId))
    msg.ack()
  }
}
