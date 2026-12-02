/**
 * Built for you (plan 2026-12-03-photo-spots-free-built, Task 4; boards BuiltForYou, AdminBuilds), with the
 * local stack:
 *   pnpm e2e:built-for-you   (node e2e/with-stack.mjs node e2e/built-for-you.mjs)
 * A couple with no page sends their details; a page is made in their account and they add a photo. A team member
 * starts building it, reaches only its words, design and photos, and says it is ready. The couple asks for a
 * change, then it is done and the team member can no longer open the page.
 */
import { join } from 'node:path'
import { chromium } from 'playwright'
import { signIn } from './lib/couple.mjs'
import { ADMIN, API, signInStaff } from './lib/staff.mjs'
import { APP } from './lib/urls.mjs'

const LOG = process.env.API_LOG
const root = new URL('..', import.meta.url).pathname
const PHOTO = join(root, 'packages/template-kit/sample-photos/med_sample0003/1600.webp')
const PHONE = { viewport: { width: 390, height: 844 } }
const DESK = { viewport: { width: 1280, height: 900 } }

const started = Date.now()
const step = (msg) => console.log(`${((Date.now() - started) / 1000).toFixed(1).padStart(5)}s  ${msg}`)
const fail = (msg) => {
  console.error(`FAIL: ${msg}`)
  process.exitCode = 1
}
const shot = (page, name) =>
  process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true }) : null
/** Calls the API with the page's own sign-in. */
const call = (page, method, path, body) =>
  page.evaluate(
    async ([url, m, b]) => {
      const res = await fetch(url, {
        method: m,
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: m === 'GET' ? undefined : JSON.stringify(b ?? {}),
      })
      return { status: res.status, text: await res.text() }
    },
    [`${API}${path}`, method, body],
  )

const browser = await chromium.launch()
const couple = await (await browser.newContext(PHONE)).newPage()
const staff = await (await browser.newContext(DESK)).newPage()
staff.on('dialog', (d) => void d.accept())
const WORDS = 'Haldi, 12 Feb, 10 am, at home in Kochi'
// The local data is kept between runs: a name of its own finds this run's request.
const NAME = `Anu${Math.random()
  .toString(36)
  .replace(/[^a-z]/g, '')
  .slice(0, 5)}`
const COUPLE = `${NAME} & Rahul`

try {
  // ---- the couple, with no page yet, sends their details ----
  await signIn(couple, `built-${Date.now()}@example.com`, LOG, `${APP}/more/built-for-you`)
  await couple.getByRole('heading', { name: 'Built for you: our team makes your page' }).waitFor()
  await shot(couple, 'built-form')
  await couple.getByRole('button', { name: 'Send to our team' }).click()
  await couple.getByText('Please add a name.').first().waitFor()
  await couple.getByLabel('Your name').fill(NAME)
  await couple.getByLabel('Your partner’s name').fill('Rahul')
  await couple.getByLabel('The main date').fill('2027-02-14')
  await couple.getByLabel('Functions, with dates, times and places').fill(WORDS)
  await couple.getByRole('button', { name: 'Send to our team' }).click()
  await couple.getByText('Thank you. We have your details.').waitFor()
  await shot(couple, 'built-sent')
  step('details sent; the couple sees the thank-you')

  const again = await call(couple, 'POST', '/v1/builds', {
    occasion: 'wedding',
    primary: 'Anu',
    date: '2027-02-14',
    functions: 'x',
  })
  if (again.status !== 409) fail(`a second request got ${again.status}`)

  await couple.getByRole('link', { name: 'Add your photos' }).click()
  await couple.locator('.spot[data-spot="cover"] input[type=file]').setInputFiles(PHOTO)
  await couple.locator('.spot[data-spot="cover"] img').waitFor({ timeout: 30_000 })
  step('a page was made in their account and takes their photo')

  // ---- our team ----
  await signInStaff(staff, LOG)
  await staff.goto(`${ADMIN}/builds`)
  await staff.getByRole('button', { name: COUPLE }).click()
  const request = staff.locator('[data-build]')
  await request.getByText(WORDS).waitFor()
  await shot(staff, 'admin-builds')
  if (await request.getByRole('link', { name: 'Open their page' }).count())
    fail('the page can be opened before anyone started building it')
  await request.getByRole('button', { name: 'Start building it' }).click()
  const pageUrl = await request.getByRole('link', { name: 'Open their page' }).getAttribute('href')
  const eventId = new URL(pageUrl).searchParams.get('open')
  step('a team member starts building it')

  await staff.goto(pageUrl.replace(/^https?:\/\/[^/]+\/account/, APP))
  await staff.locator('[data-builder]').waitFor()
  await staff.getByRole('heading', { name: 'My page', level: 1 }).waitFor()
  const tabs = await staff.locator('.account-tab').allInnerTexts()
  if (tabs.join(',') !== 'My page,Photos') fail(`the builder sees the tabs ${tabs.join(', ')}`)
  if (await staff.getByRole('button', { name: /Make it live|Publish changes/ }).count())
    fail('the builder can make the page live')
  await shot(staff, 'builder-page')
  for (const closed of ['/guests', '/page/settings', '/share', '/more']) {
    await staff.goto(`${APP}${closed}`)
    await staff.waitForURL(/\/account\/page$/)
  }
  for (const path of ['guests', 'rsvps', 'settings', 'wishes'])
    if ((await call(staff, 'GET', `/v1/events/${eventId}/${path}`)).status === 200)
      fail(`the builder can read ${path}`)
  if ((await call(staff, 'POST', `/v1/events/${eventId}/publish`)).status === 200)
    fail('the builder published the page')
  await staff.goto(`${APP}/page/story`)
  await staff.getByLabel('A few lines about you').fill('We met in Kochi, over filter coffee.')
  await staff.getByRole('button', { name: /^Save/ }).first().click()
  await staff.goto(`${APP}/photos`)
  await staff.locator('.spot[data-spot="cover"] img').waitFor()
  step('the builder changes words and sees photos; guests, settings and going live stay closed')

  await staff.goto(`${ADMIN}/builds`)
  await staff.getByRole('button', { name: COUPLE }).click()
  await request.getByRole('button', { name: 'Ready: email the couple to check it' }).click()
  await request.getByText('The couple is checking it.').waitFor()

  // ---- the couple checks it and asks for a change ----
  await couple.goto(`${APP}/more/built-for-you`)
  await couple.getByRole('heading', { name: 'Your page is ready to check' }).waitFor()
  await couple.getByRole('button', { name: 'Ask for changes' }).click()
  await couple.getByLabel('What should we change?').fill('Please add the reception on 15 Feb.')
  await couple.getByRole('button', { name: 'Send to our team' }).click()
  await couple.getByText('We have your note.').waitFor()
  await shot(couple, 'built-change')
  await couple.goto(`${APP}/page/story`)
  if (
    (await couple.getByLabel('A few lines about you').inputValue()) !== 'We met in Kochi, over filter coffee.'
  )
    fail('the couple does not see what the builder wrote')
  step('ready: the couple sees the work and asks for a change')

  await staff.reload()
  await staff.getByRole('button', { name: COUPLE }).click()
  await request.getByText('Please add the reception on 15 Feb.').waitFor()
  await request.getByText('Building', { exact: true }).waitFor()
  await request.getByRole('button', { name: 'Ready: email the couple to check it' }).click()
  await request.getByText('The couple is checking it.').waitFor()
  await request.getByRole('button', { name: 'Done', exact: true }).click()
  await request.getByText('Done', { exact: true }).first().waitFor()
  await staff.waitForTimeout(500)
  if ((await call(staff, 'GET', `/v1/events/${eventId}`)).status !== 404)
    fail('the builder still opens the page after it is done')
  step('done: the builder can no longer open the page')

  // ---- the record: who did what, never what the couple wrote ----
  const audit = await call(staff, 'GET', '/v1/admin/audit')
  for (const action of ['build.start', 'build.open', 'build.change', 'build.ready', 'build.done'])
    if (!audit.text.includes(action)) fail(`the audit log has no ${action}`)
  for (const secret of ['Kochi', 'reception', 'Rahul'])
    if (audit.text.includes(secret)) fail(`the audit log holds the couple’s words (${secret})`)
  step('the audit log has every step and none of the couple’s words')
} catch (e) {
  fail(e.stack ?? String(e))
  for (const [name, page] of [
    ['couple', couple],
    ['staff', staff],
  ])
    await page
      .screenshot({ path: join(root, '.wrangler', `built-for-you-fail-${name}.png`), fullPage: true })
      .catch(() => {})
} finally {
  await browser.close()
}
if (!process.exitCode) console.log('Built for you flow passed')
