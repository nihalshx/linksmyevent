/**
 * The guest page extras (plan 2026-12-02-guest-extras, Task 7), with the local stack:
 *   pnpm e2e:guest-extras   (node e2e/with-stack.mjs node e2e/guest-extras.mjs)
 * A couple whose day has passed uploads their song; a guest finds "Play our song" (no audio loads before the
 * tap) and leaves a wish; the couple shows it; then the page becomes a thank-you page.
 */
import { chromium } from 'playwright'
import { makePage, signIn } from './lib/couple.mjs'
import { APP } from './lib/urls.mjs'

const LOG = process.env.API_LOG
const SONG = new URL('./fixtures/song.mp3', import.meta.url).pathname
const PHONE = { viewport: { width: 390, height: 844 } }

const started = Date.now()
const step = (msg) => console.log(`${((Date.now() - started) / 1000).toFixed(1).padStart(5)}s  ${msg}`)
const fail = (msg) => {
  console.error(`FAIL: ${msg}`)
  process.exitCode = 1
}
const shot = (page, name) =>
  process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true }) : null

const browser = await chromium.launch()
const couple = await browser.newPage(PHONE)
try {
  // ---- a page whose day has passed (two weeks ago) ----
  const day = new Date(Date.now() - 14 * 86_400_000).toISOString().slice(0, 10)
  await signIn(couple, `extras-${Date.now()}@example.com`, LOG)
  await couple.waitForURL(/\/make/)
  await makePage(couple, 'Wedding', ['Anu', 'Rahul'], day, 'Wedding')
  const pageUrl = await couple.locator('.link-url').getAttribute('href')
  step(`a live page whose day was ${day}`)

  // ---- the couple uploads their song ----
  await couple.goto(`${APP}/page`)
  await couple.getByRole('link', { name: /^Music/ }).click()
  await couple.getByRole('heading', { name: 'Music', level: 1 }).waitFor()
  await couple.getByLabel('Upload your own song').setInputFiles(SONG)
  await couple.getByText('song is your song.').waitFor({ timeout: 15_000 })
  await couple.getByRole('switch', { name: 'Play button on my page' }).check()
  await shot(couple, 'music')
  await couple.getByRole('button', { name: 'Save' }).click()
  await couple.getByText('Saved. Guests can play your song.').waitFor({ timeout: 10_000 })
  step('the song is uploaded and the play button is on')

  // ---- a guest: the song waits for a tap; a wish ----
  const guest = await browser.newPage(PHONE)
  const songRequests = []
  guest.on('request', (r) => r.url().includes('/song.mp3') && songRequests.push(r.url()))
  await guest.goto(pageUrl)
  const play = guest.getByRole('button', { name: 'Play our song' })
  await play.waitFor()
  await guest.waitForLoadState('networkidle')
  if (songRequests.length) fail(`the song loaded before the tap: ${songRequests.join(', ')}`)
  await play.click()
  for (let i = 0; i < 40 && !songRequests.length; i++) await guest.waitForTimeout(250)
  if (!songRequests.length) throw new Error('tapping "Play our song" loaded no song')
  step('"Play our song" loads the song only after the tap')

  const form = guest.locator('form[data-wish]')
  await form.getByLabel('Your name').fill('Lakshmi Aunty')
  await form.getByLabel('Your wish').fill('Wishing you a lifetime of laughter!')
  await form.getByRole('button', { name: 'Send my wish' }).click()
  await guest.getByText('Thank you! Anu and Rahul will see your wish first.').waitFor({ timeout: 10_000 })
  // The design's own thank-you comes up with the guest's name, and goes with one tap.
  const thanks = guest.locator('.lme-ty-card[open]')
  await thanks.getByText('Your wish is on its way to us.').waitFor({ timeout: 10_000 })
  await shot(guest, 'guest-wish-thanks')
  await thanks.getByRole('button', { name: 'Back to the invitation' }).click()
  await thanks.waitFor({ state: 'detached' })
  if (await guest.locator('.lme-wish-list').count()) fail('the wish shows before the couple chose it')
  await shot(guest, 'guest-wish')
  step('a guest left a wish; it waits for the couple')

  // ---- the couple shows it ----
  await couple.goto(`${APP}/guests`)
  await couple.getByRole('link', { name: /Wishes/ }).click()
  await couple.getByRole('heading', { name: 'Wishes', level: 1 }).waitFor()
  await couple.getByText('Wishing you a lifetime of laughter!').waitFor()
  await shot(couple, 'wishes')
  await couple.getByRole('button', { name: 'Show it' }).click()
  await couple.getByText('It’s on your page now.').waitFor({ timeout: 10_000 })
  // A new visitor (the page is cached in a browser for a minute, as for every change).
  const later = await browser.newPage(PHONE)
  await later.goto(pageUrl)
  await later
    .locator('.lme-wish-list')
    .getByText('Wishing you a lifetime of laughter!')
    .waitFor({ timeout: 10_000 })
  step('the couple showed the wish; the page lists it')

  // ---- after the day: the thank-you page ----
  await couple.goto(APP)
  await couple.getByRole('heading', { name: 'Congratulations!' }).waitFor({ timeout: 15_000 })
  await shot(couple, 'afterday')
  // The offer shows the thank-you page itself in a small phone, before anything is switched.
  const offer = couple.locator('.afterday-preview iframe[data-drawn]')
  await offer
    .waitFor({ timeout: 15000 })
    .catch(() => fail('after the day: no thank-you page in the small phone'))
  const offered = await couple.frameLocator('.afterday-preview iframe').locator('body').innerText()
  if (!/thank you/i.test(offered)) fail('after the day: the small phone does not show the thank-you page')
  await couple.getByRole('button', { name: 'Switch to thank-you page' }).click()
  await couple
    .getByRole('heading', { name: 'Your page is now a thank-you page.' })
    .waitFor({ timeout: 10_000 })
  const after = await browser.newPage(PHONE)
  await after.goto(pageUrl)
  await after.getByRole('heading', { name: 'Thank you for celebrating with us' }).waitFor({ timeout: 10_000 })
  await after.getByText('1 wish from family and friends').waitFor()
  if (await after.locator('form[data-rsvp]').count()) fail('the thank-you page still has the reply form')
  await shot(after, 'thank-you')
  step('the page is a thank-you page with the wish')

  // ---- the guest asks for their wish to go: the couple deletes it ----
  await couple.goto(`${APP}/guests`)
  await couple.getByRole('link', { name: /Wishes/ }).click()
  await couple.getByRole('heading', { name: 'Wishes', level: 1 }).waitFor()
  await couple.getByRole('button', { name: /Shown/ }).click()
  couple.once('dialog', (d) => d.accept())
  await couple.getByRole('button', { name: 'Delete' }).click()
  await couple.getByText('Deleted for good.').waitFor({ timeout: 10_000 })
  const gone = await browser.newPage(PHONE)
  await gone.goto(pageUrl)
  await gone.getByRole('heading', { name: 'Thank you for celebrating with us' }).waitFor({ timeout: 10_000 })
  if (await gone.getByText('Wishing you a lifetime of laughter!').count())
    fail('the deleted wish is still on the page')
  step('the couple deleted the wish; the page no longer shows it')
} catch (e) {
  fail(e instanceof Error ? e.message : String(e))
  await shot(couple, 'extras-failure').catch(() => {})
} finally {
  await browser.close()
}

if (!process.exitCode) console.log('Guest extras passed')
