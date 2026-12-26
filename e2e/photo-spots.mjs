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
const SAMPLES = [1, 2, 3, 4, 5].map((n) =>
  join(root, `packages/template-kit/sample-photos/med_sample000${n}/1600.webp`),
)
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
const headers = { origin: new URL(APP).origin }
const pageId = async () =>
  (await (await couple.request.get(`${API}/v1/events`, { headers })).json()).events[0].id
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
  // Many at once: each goes to a place by itself (owner, 26 Dec 2026).
  await couple.locator('.photos-add input[type=file]').setInputFiles([...SAMPLES, PHOTO, PHOTO])
  await couple.getByText('5 of 6 photos added').waitFor({ timeout: 60_000 })
  await couple.getByText(/^2 photos had no place/).waitFor()
  await shot(couple, 'photo-spots-arranged')
  step('seven photos picked: five placed by themselves, two said to have no place')

  // ---- move and zoom a photo inside its place, and put it somewhere else ----
  const content = async () =>
    (await (await couple.request.get(`${API}/v1/events/${await pageId()}`, { headers })).json()).event.content
  const open = async (key) => {
    await spot(key)
      .getByRole('button', { name: /^Change photo/ })
      .click()
    await couple.locator('dialog[open] [data-crop] img').waitFor()
  }
  await open('gallery-1')
  const frame = couple.locator('[data-crop]')
  const box = await frame.boundingBox()
  if (Math.abs(box.width / box.height - 0.75) > 0.02) fail(`the frame is ${box.width} × ${box.height}`)
  await couple.getByRole('slider', { name: 'Zoom' }).fill('2')
  await couple.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await couple.mouse.down()
  await couple.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 40, { steps: 5 })
  await couple.mouse.up()
  await shot(couple, 'photo-crop')
  await couple.getByRole('button', { name: 'Save photo' }).click()
  await couple.getByText('Photo saved').waitFor({ timeout: 30_000 })
  const cutPhoto = (await content()).album.photos[0]
  if (!cutPhoto.full || !cutPhoto.crop) fail(`the cut photo is ${JSON.stringify(cutPhoto)}`)
  else {
    const shape = cutPhoto.w / cutPhoto.h
    if (Math.abs(shape - 0.75) > 0.01) fail(`the cut photo's shape is ${shape}`)
    if (cutPhoto.crop.x + cutPhoto.crop.w / 2 >= 0.5) fail('dragging right did not show more of the left')
  }
  // Opened again, the frame shows the same piece of the whole photo.
  await open('gallery-1')
  if (Math.abs(Number(await couple.getByRole('slider', { name: 'Zoom' }).inputValue()) - 2) > 0.05)
    fail('the crop does not open where it was left')
  await couple.getByRole('button', { name: /Swap with\s*Cover photo/ }).click()
  await couple.getByText('Photos swapped').waitFor()
  if ((await content()).cover.photo.id !== cutPhoto.id) fail('the photo did not move to the cover')
  step('a photo moved, zoomed, saved, and swapped with the cover')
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
  const eventId = await pageId()
  const bytes = readFileSync(PHOTO)
  const part = { name: 'p.webp', mimeType: 'image/webp', buffer: bytes }
  const seventh = await couple.request.post(`${API}/v1/events/${eventId}/media`, {
    headers,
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
  await spot('gallery-4').getByRole('button', { name: 'Change photo: Gallery 4' }).click()
  await couple.locator('dialog[open]').getByRole('button', { name: 'Remove' }).click()
  await couple.getByText('5 of 6 photos added').waitFor()
  await spot('gallery-4').locator('input[type=file]').waitFor({ state: 'attached' })
  step('removing a photo frees its spot')

  // ---- a slow phone: a photo is changed while another is removed, and the screen is left and opened again ----
  const was = (await content()).album.photos.map((p) => p.id)
  await couple.route(/\/media\?/, async (route) => {
    await new Promise((r) => setTimeout(r, 4000))
    await route.continue()
  })
  await open('gallery-2')
  await couple.locator('dialog[open] input[type=file]').setInputFiles(PHOTO)
  await spot('gallery-2').locator('.spot-busy').waitFor()
  await open('gallery-1')
  await couple.locator('dialog[open]').getByRole('button', { name: 'Remove' }).click()
  await couple.getByText('Photo removed').waitFor()
  await couple.locator('.account-tab', { hasText: 'My page' }).click()
  await couple.getByRole('heading', { name: 'My page', level: 1 }).waitFor()
  await couple.locator('.account-tab', { hasText: 'Photos' }).click()
  await spot('gallery-2').locator('.spot-busy').waitFor({ timeout: 2000 })
  await couple.getByText('Photo changed').waitFor({ timeout: 30_000 })
  await couple.unroute(/\/media\?/)
  const is = (await content()).album.photos.map((p) => p.id)
  if (is.length !== 2 || was.includes(is[0]) || is[1] !== was[2])
    fail(`the gallery was ${was}, one removed and one changed, and is now ${is}`)
  for (const id of is) {
    const got = await couple.request.get(`${API}/v1/events/${await pageId()}/media/${id}/400.webp`, {
      headers,
    })
    if (!got.ok()) fail(`the file of ${id} is gone (${got.status()})`)
  }
  step('on a slow phone the right photo changes, whatever moved meanwhile')

  // ---- a hidden gallery says so, and comes back with one tap ----
  await couple.goto(`${APP}/page/arrange`)
  await couple.getByRole('switch', { name: 'Show Photos on my page' }).click()
  await couple.getByRole('link', { name: 'Done' }).click()
  await couple.locator('.part-row[data-part="album"]', { hasText: 'Gallery hidden from guests' }).waitFor()
  await couple.locator('.account-tab', { hasText: 'Photos' }).click()
  await couple.getByRole('button', { name: 'Show the gallery' }).click()
  await couple.getByText('The gallery is on your page').waitFor()
  await couple.getByRole('button', { name: 'Show the gallery' }).waitFor({ state: 'detached' })
  step('a hidden gallery is brought back from Photos')
} catch (e) {
  fail(e.stack ?? String(e))
  await couple
    .screenshot({ path: join(root, '.wrangler', 'photo-spots-fail.png'), fullPage: true })
    .catch(() => {})
} finally {
  await browser.close()
}
if (!process.exitCode) console.log('Photo spots flow passed')
