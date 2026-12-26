/**
 * Photos follow the design (plan 2026-12-03-photo-spots-free-built, Task 2; board AppPhotos), with the local stack:
 *   pnpm e2e:photo-spots   (node e2e/with-stack.mjs node e2e/photo-spots.mjs)
 * The Photos tab shows one tile per spot the design has; the server refuses a photo past the last spot; a design
 * with less room keeps the extra photos, and they come back with the first design.
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { makePage, signIn } from './lib/couple.mjs'
import { APP } from './lib/urls.mjs'

const LOG = process.env.API_LOG
const API = process.env.API_URL ?? 'http://localhost:8787'
const root = new URL('..', import.meta.url).pathname
const PHOTO = join(root, 'packages/template-kit/sample-photos/med_sample0003/1600.webp')
const PHONE = { viewport: { width: 390, height: 844 } }

const started = Date.now()
const step = (msg) => console.log(`${((Date.now() - started) / 1000).toFixed(1).padStart(5)}s  ${msg}`)
const fail = (msg) => {
  console.error(`FAIL: ${msg}`)
  process.exitCode = 1
}
const shot = (page, name) =>
  process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true }) : null

// ---- a test design with little room: the starter kit's files, a cover and one gallery photo ----
const wrangler = (args) =>
  execFileSync(
    'pnpm',
    ['exec', 'wrangler', ...args, '--local', '--persist-to', join(root, '.wrangler/state')],
    { cwd: join(root, 'workers/api'), stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 },
  ).toString()
const version = JSON.parse(
  readFileSync(join(root, 'packages/template-kit/template/template.json'), 'utf8'),
).version
const simple = JSON.parse(wrangler(['kv', 'key', 'get', `tpl:starter@${version}`, '--binding', 'KV']))
const tiny = {
  ...simple,
  manifest: {
    ...simple.manifest,
    id: 'tiny',
    name: 'Tiny',
    photoSpots: { cover: true, story: false, gallery: 1 },
  },
}
const file = join(mkdtempSync(join(tmpdir(), 'lme-tiny-')), 'tiny.json')
writeFileSync(file, JSON.stringify(tiny))
wrangler(['kv', 'key', 'put', `tpl:tiny@${version}`, '--path', file, '--binding', 'KV'])
wrangler([
  'd1',
  'execute',
  'DB',
  '--command',
  `INSERT INTO templates (id, slug, name, occasions, tags, tier, status, current_version, created_at) VALUES ('tpl_tiny', 'tiny', 'Tiny', '["wedding"]', '[]', 'free', 'published', '${version}', '${new Date().toISOString()}') ON CONFLICT(slug) DO UPDATE SET status = 'published', current_version = excluded.current_version`,
])
step('a test design, Tiny, with room for 2 photos')

const browser = await chromium.launch()
const couple = await browser.newPage(PHONE)
couple.on('dialog', (d) => void d.accept())
const photosTab = () => couple.goto(`${APP}/photos`)
const spot = (key) => couple.locator(`.spot[data-spot="${key}"]`)
const addTo = async (key) => {
  await spot(key).locator('input[type=file]').setInputFiles(PHOTO)
  await spot(key).locator('img').waitFor({ timeout: 30_000 })
}
const changeDesign = async (name) => {
  await couple.goto(`${APP}/page?design=1`)
  const card = couple.locator('.design-card', { hasText: name })
  await card.click()
  // Preview first: the page in that design, then "Use this design" (a live page goes live in the same tap).
  await couple.getByRole('button', { name: 'Use this design' }).click()
  await couple
    .getByText(new RegExp(`Design changed to ${name}|${name} is on your page now`))
    .first()
    .waitFor({ timeout: 10_000 })
}

try {
  await signIn(couple, `spots-${Date.now()}@example.com`, LOG)
  await couple.waitForURL(/\/make/)
  await makePage(couple, 'Wedding', ['Anu', 'Rahul'], '2027-02-14', 'Wedding')
  await couple.goto(`${APP}/page?design=1`)
  const first = (await couple.locator('.design-card[aria-pressed="true"] strong').textContent()).trim()
  if (!(await couple.locator('.design-card', { hasText: 'Tiny' }).innerText()).includes('2 photos'))
    fail('the Tiny design card does not say "2 photos"')
  if (!(await couple.locator('.design-card', { hasText: first }).innerText()).includes('6 photos'))
    fail(`the ${first} design card does not say "6 photos"`)
  step(`a live wedding page in ${first}; design cards say how many photos`)

  // ---- the spots ----
  await photosTab()
  await couple.getByText(`Your design, ${first}, has room for 6 photos.`).waitFor()
  if ((await couple.locator('.spot').count()) !== 6) fail('the Photos tab does not show six spots')
  if (!(await spot('story').innerText()).includes('Write your story first'))
    fail('the story spot does not ask for the story first')
  for (const key of ['cover', 'gallery-1', 'gallery-2', 'gallery-3', 'gallery-4']) await addTo(key)
  await couple.getByText('5 of 6 photos added').waitFor()
  await spot('story').getByRole('link', { name: 'Write your story first' }).click()
  await couple.getByLabel('A few lines about you').fill('We met in Kochi, over filter coffee.')
  await couple.getByRole('button', { name: /^Save/ }).first().click()
  await photosTab()
  await addTo('story')
  await couple.getByText('6 of 6 photos added').waitFor()
  if (await couple.locator('.spot input[type=file]').count()) fail('a full design still offers "Add photo"')
  await shot(couple, 'photo-spots-full')
  step('six spots filled, one photo each')

  // ---- the server refuses the seventh ----
  const events = await (
    await couple.request.get(`${API}/v1/events`, { headers: { origin: new URL(APP).origin } })
  ).json()
  const eventId = events.events[0].id
  const bytes = readFileSync(PHOTO)
  const part = { name: 'p.webp', mimeType: 'image/webp', buffer: bytes }
  const seventh = await couple.request.post(`${API}/v1/events/${eventId}/media`, {
    headers: { origin: new URL(APP).origin },
    multipart: { width: '1600', height: '1067', w400: part, w800: part, w1600: part },
  })
  const refusal = await seventh.json()
  if (
    seventh.status() !== 403 ||
    refusal.error?.message !== `Your design, ${first}, has room for 6 photos. Remove one to add another.`
  )
    fail(`a seventh photo got ${seventh.status()} ${JSON.stringify(refusal)}`)
  step('a seventh photo is refused in plain words')

  // ---- a design with less room keeps the rest ----
  await changeDesign('Tiny')
  await photosTab()
  await couple.getByText('Your design, Tiny, has room for 2 photos.').waitFor()
  await couple.getByText('2 of 2 photos added').waitFor()
  await couple.getByText('4 photos are kept, not shown').waitFor()
  await couple.getByText('They come back if you pick a design with more room.').waitFor()
  await shot(couple, 'photo-spots-kept')
  step('Tiny shows two photos and keeps four')

  await changeDesign(first)
  await photosTab()
  await couple.getByText('6 of 6 photos added').waitFor()
  if (await couple.locator('[data-kept]').count()) fail('the kept note is still there after switching back')
  step(`back in ${first}: all six photos returned`)

  // ---- removing one frees its spot ----
  await spot('gallery-4').getByRole('button', { name: 'Remove photo: Gallery 4' }).click()
  await couple.getByText('5 of 6 photos added').waitFor()
  await spot('gallery-4').locator('input[type=file]').waitFor({ state: 'attached' })
  step('removing a photo frees its spot')
} catch (e) {
  fail(e.stack ?? String(e))
  await couple
    .screenshot({ path: join(root, '.wrangler', 'photo-spots-fail.png'), fullPage: true })
    .catch(() => {})
} finally {
  await browser.close()
}
if (!process.exitCode) console.log('Photo spots flow passed')
