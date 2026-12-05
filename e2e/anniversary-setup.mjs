/**
 * Anniversary: "Which year did you marry?" (Forever's big number), on the design-first steps, and the old
 * /setup addresses going on to the new places. Needs the dev servers running, like couple-flow.mjs:
 *   node e2e/with-stack.mjs node e2e/anniversary-setup.mjs
 */
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { signIn } from './lib/couple.mjs'
import { APP } from './lib/urls.mjs'

const API = process.env.API_URL ?? 'http://localhost:8787'
const LOG = process.env.API_LOG
const email = `anniversary-${Date.now()}@example.com`
const YEAR_LABEL = /Which year did you marry\?/
const AFTER = 'The year you married can’t be after the celebration.'
const SHOTS = process.env.SHOTS
if (SHOTS) mkdirSync(SHOTS, { recursive: true })

const started = Date.now()
const step = (msg) => console.log(`${((Date.now() - started) / 1000).toFixed(1).padStart(5)}s  ${msg}`)
const fail = (msg) => {
  console.error(`FAIL: ${msg}`)
  process.exitCode = 1
}

const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
})
const page = await context.newPage()
const api = (path) =>
  page.evaluate(async (url) => (await fetch(url, { credentials: 'include' })).json(), `${API}${path}`)
const getEvent = (id) => api(`/v1/events/${id}`)
const heading = (text) => page.getByRole('heading', { name: text, level: 1 }).waitFor({ timeout: 10_000 })
const nav = (name) => page.locator('.make-nav').getByRole('button', { name, exact: true })
const shows = (text) =>
  page
    .getByText(text, { exact: true })
    .waitFor({ timeout: 5000 })
    .then(
      () => true,
      () => false,
    )
/** Opens an old address and waits until the app has sent it on. */
async function oldAddress(path, where) {
  await page.goto(`${APP}${path}`)
  await page.waitForURL((u) => !u.pathname.includes('/setup'))
  await page.waitForURL(where)
  if (await page.getByText('Something went wrong').count()) fail(`${path} crashed`)
}

try {
  await signIn(page, email, LOG)
  await page.waitForURL(/\/make/)
  step('signed in')

  // ---- old /setup addresses, before there is a page: the new steps ----
  for (const path of ['/setup', '/setup/names?o=anniversary', '/setup/design?e=evt_notours'])
    await oldAddress(path, (u) => u.pathname === '/account/make')
  await heading('Pick a design')
  step('old /setup addresses open the new steps when there is no page yet')

  // ---- only anniversaries are asked the year ----
  await nav('Next').click()
  await heading('Whose wedding is it?')
  if (await page.getByLabel(YEAR_LABEL).count()) fail('a wedding was asked which year they married')
  await nav('Back').click()
  await page.getByRole('button', { name: 'Anniversary', exact: true }).click()
  await nav('Next').click()
  await heading('Whose anniversary is it?')
  await page.getByLabel('First name', { exact: true }).fill('Joseph')
  await page.getByLabel('Second name', { exact: true }).fill('Mary')
  const year = page.getByLabel(YEAR_LABEL)
  await year.fill('19')
  await nav('Next').click()
  if (!(await shows('Please check the year you married.'))) fail('no message for a year that is not a year')
  if (!page.url().includes('/make/names')) fail('the steps moved on with a year that is not a year')

  // A year after the celebration is explained once the date is known.
  await year.fill('2030')
  await nav('Next').click()
  await heading('When and where is the anniversary?')
  await page.getByLabel('Date', { exact: true }).fill('2027-05-01')
  await page.getByLabel('Time', { exact: true }).fill('18:00')
  await page.getByLabel('Place', { exact: true }).fill('St Mary’s Hall')
  await nav('Make my page live').click()
  if (!(await shows(AFTER))) fail('no message for a year after the celebration')
  if (!page.url().includes('/make/names'))
    fail('"Make my page live" went on with a year after the celebration')
  if ((await api('/v1/events')).events?.length) fail('a page was made with a year after the celebration')
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'anniversary-names.png'), fullPage: true })
  await nav('Next').click()
  if (!(await shows(AFTER))) fail('Next went on with a year after the celebration')
  step('a year after the celebration is explained, on the names')

  await year.fill('2002')
  await nav('Next').click()
  await heading('When and where is the anniversary?')
  await nav('Make my page live').click()
  await page.waitForURL(/\/make\/link/)
  await page.getByRole('button', { name: 'Use this link' }).click()
  await page.waitForURL(/\/make\/go-live/)
  await page.getByRole('button', { name: 'Make my page live' }).click()
  await page.waitForURL(/\/make\/ready\?e=/)
  await heading('Your page is ready')
  const id = new URL(page.url()).searchParams.get('e')
  const created = await getEvent(id)
  if (created.event?.content.people.marriedYear !== 2002)
    fail(`page saved without the year: ${JSON.stringify(created.event?.content.people)}`)
  step('page made live with the year 2002')

  // ---- the cover editor shows the year and keeps it when the names change ----
  await page.goto(`${APP}/page/cover`)
  const editorYear = page.getByLabel(YEAR_LABEL)
  await editorYear.waitFor()
  if ((await editorYear.inputValue()) !== '2002')
    fail(`cover editor shows "${await editorYear.inputValue()}"`)
  await page.getByLabel('Name', { exact: true }).fill('Joseph K')
  await page.click('button:has-text("Save")')
  await page.waitForURL(/\/page$/)
  const edited = await getEvent(id)
  const people = edited.event?.content.people
  if (people?.primary !== 'Joseph K' || people?.marriedYear !== 2002)
    fail(`after editing the cover: ${JSON.stringify(people)}`)
  step('cover editor keeps the year')

  // ---- old /setup addresses, with a page: Home, the ready screen, the link screen ----
  for (const path of ['/setup', `/setup/names?e=${id}`, `/setup/functions?e=${id}`, `/setup/design?e=${id}`])
    await oldAddress(path, (u) => /^\/account\/?$/.test(u.pathname))
  await page.getByRole('navigation', { name: 'Your account' }).waitFor()
  await oldAddress(`/setup/ready?e=${id}`, (u) => u.pathname === '/account/make/ready')
  await heading('Your page is ready')
  await oldAddress(`/setup/link?e=${id}`, (u) => u.pathname === '/account/more/link')
  await heading('Change my link name')
  step('old /setup addresses open Home, the ready screen and the link screen')

  // ---- More → Change my link name: a live page is told the old link keeps working ----
  await page.goto(`${APP}/more`)
  await page.getByRole('link', { name: /Change my link name/ }).click()
  await page.waitForURL(/\/more\/link$/)
  await heading('Change my link name')
  if (!(await page.getByText(/Your old link will still bring guests to your page/).count()))
    fail('no word that the old link keeps working')
  const slug = `joseph-mary-${Date.now().toString(36)}`
  await page.getByLabel('Your link').fill(slug)
  await page.getByText('That link is yours.').waitFor({ timeout: 10_000 })
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'change-link.png'), fullPage: true })
  await page.getByRole('button', { name: 'Use this link' }).click()
  await page.waitForURL(/\/more$/)
  if (!(await shows('Your link is changed.'))) fail('no word that the link changed')
  const moved = await getEvent(id)
  if (moved.event?.slug !== slug) fail(`the link is ${moved.event?.slug}, not ${slug}`)
  if (!(await page.getByRole('link', { name: new RegExp(`Change my link name.*${slug}`) }).count()))
    fail('More does not show the new link')
  step('More → Change my link name moved the live page to its new link')

  // ---- the old link still brings guests to the page (easy link change) ----
  const PAGES = process.env.RENDER_URL ?? 'http://localhost:8788'
  const oldSlug = created.event.slug
  const forwarded = await fetch(`${PAGES}/${oldSlug}`, { redirect: 'manual' })
  if (forwarded.status !== 301 || !forwarded.headers.get('location')?.includes(slug))
    fail(`the old link answered ${forwarded.status} → ${forwarded.headers.get('location')}`)
  step(`the old link /${oldSlug} forwards to the new one`)

  // ---- Home: the link card offers Change design and Change link ----
  await page.goto(`${APP}/`)
  const linkCard = page.locator('.home-link')
  await linkCard.getByRole('link', { name: 'Change link' }).click()
  await page.waitForURL(/\/more\/link$/)
  await heading('Change my link name')
  await page.goto(`${APP}/`)
  await linkCard.getByRole('link', { name: 'Change design' }).click()
  await page.waitForURL(/\/page\?design=1$/)
  step('Home: Change link and Change design open the right places')

  // ---- Change design: preview first, then "Use this design" puts it on the live page ----
  const other = page.locator('.design-card[aria-pressed="false"]').first()
  const otherName = (await other.locator('strong').textContent()).trim()
  await other.click()
  await page.locator('.tryon iframe').waitFor({ timeout: 10_000 })
  // Trying it on changes nothing yet.
  if ((await getEvent(id)).event?.content.look.templateId !== created.event.content.look.templateId)
    fail('tapping a design changed the page before "Use this design"')
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'try-design.png') })
  await page.getByRole('button', { name: 'Use this design' }).click()
  if (!(await shows(`${otherName} is on your page now. Guests see it within a minute.`)))
    fail('no word that the design is on the page')
  const used = (await getEvent(id)).event
  if (used?.content.look.templateId === created.event.content.look.templateId || used?.hasUnpublishedChanges)
    fail(
      `after "Use this design": ${used?.content.look.templateId}, unpublished ${used?.hasUnpublishedChanges}`,
    )
  step(`Change design: previewed ${otherName}, then "Use this design" put it on the live page`)
} catch (e) {
  fail(e.message)
} finally {
  await browser.close()
  console.log(process.exitCode ? 'Anniversary setup FAILED' : 'Anniversary setup passed')
}
