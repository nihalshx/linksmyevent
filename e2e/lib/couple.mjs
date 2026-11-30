/**
 * Couple steps shared by the e2e scripts: sign in with an email code read from the API log, and make a
 * page through setup. Moved from e2e/page-switcher.mjs (plan 2026-11-30-one-website, Task 6).
 */
import { readFileSync } from 'node:fs'
import { APP } from './urls.mjs'

/** The newest sign-in code the API wrote to its log after `after` characters. */
export async function latestCode(log, after) {
  for (let i = 0; i < 40; i++) {
    const m = [
      ...readFileSync(log, 'utf8')
        .slice(after)
        .matchAll(/sign-in code is (\d{3}) (\d{3})/g),
    ].at(-1)
    if (m) return m[1] + m[2]
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('no sign-in code in the API log')
}

/** Signs in by email from the sign-in screen (opens `start`, which must send a signed-out visitor there). */
export async function signIn(page, email, log, start = APP) {
  await page.goto(start)
  await page.waitForURL(/\/signin/)
  const logStart = readFileSync(log, 'utf8').length
  await page.click('text=Continue with email')
  await page.fill('input[type=email]', email)
  await page.click('text=Send me a code')
  await page.waitForURL(/\/signin\/code/)
  await page.fill('input[autocomplete="one-time-code"]', await latestCode(log, logStart))
}

/** Setup from "What are you celebrating?" to "Your page is ready". */
export async function makePage(page, occasion, [first, second], date, fn) {
  await page.click(`button:has-text("${occasion}")`)
  await page.click('button:has-text("Next")')
  const [a, b] = occasion === 'Wedding' ? ['Bride’s name', 'Groom’s name'] : ['First name', 'Second name']
  await page.fill(`label:has-text("${a}") input`, first)
  await page.fill(`label:has-text("${b}") input`, second)
  await page.fill('label:has-text("The main day") input', date)
  await page.click('button:has-text("Continue")')
  await page.waitForURL(/\/setup\/functions/)
  await page.click(`.chip-add:has-text("${fn}")`)
  await page.fill('label:has-text("Starts") input', '18:00')
  await page.fill('label:has-text("Venue name") input', 'Temple Hall')
  await page.click('button:has-text("Add function")')
  await page.waitForSelector(`.fn-card:has-text("${fn}")`)
  await page.click('button:has-text("Continue")')
  await page.waitForURL(/\/setup\/link/)
  await page.click('text=Use this link')
  await page.waitForURL(/\/setup\/design/)
  await page.getByRole('button', { name: 'Make my page live' }).click()
  await page.waitForURL(/\/setup\/ready/)
}
