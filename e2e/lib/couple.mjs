/**
 * Couple steps shared by the e2e scripts: sign in with an email code read from the API log, and make a
 * page through the design-first steps. Moved from e2e/page-switcher.mjs (plan 2026-11-30-one-website, Task 6).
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

/** The design team's starter kit, offered on the local stack only (with-stack.mjs), never to couples. */
export const TEST_DESIGN = 'Starter kit'

/**
 * Makes a page the way a new person does (design first, owner 4 Dec 2026): pick the celebration on the design
 * step, names, the day, then the link and "go live", ending on "Your page is ready" (/make/ready). Nothing
 * asks for functions at the start any more (they are added in My page), so a test that needs other functions
 * (`fn`: a name or a list of names) puts them in the saved draft, as if they had been picked.
 */
export async function makePage(page, occasion, [first, second], date, fn) {
  await page.waitForURL(/\/make/)
  await page.click(`.make-chips .chip:has-text("${occasion}")`)
  // The plain test design (with-stack.mjs): no opening to tap, six photo spots, the reply form on the page.
  await page.locator('.design-card', { hasText: TEST_DESIGN }).click()
  const fns = [fn ?? []].flat()
  if (fns.length && fns.join() !== occasion) {
    // Once the designs are in, nothing rewrites the saved draft before the reload.
    await page.locator('.design-card').first().waitFor()
    await page.waitForFunction(
      (o) => JSON.parse(localStorage.getItem('lme.make') ?? '{}').occasion === o,
      occasion.toLowerCase().replace(' ', '_'),
    )
    await page.evaluate((names) => {
      const d = JSON.parse(localStorage.getItem('lme.make'))
      localStorage.setItem('lme.make', JSON.stringify({ ...d, functions: names }))
    }, fns)
    await page.reload()
  }
  await page.click('.make-nav button:has-text("Next")')
  await page.fill('label:has-text("First name") input', first)
  await page.fill('label:has-text("Second name") input', second)
  await page.click('.make-nav button:has-text("Next")')
  await page.fill('label:has-text("Date") input', date)
  await page.fill('label:has-text("Time") input', '18:00')
  await page.fill('label:has-text("Place") input', 'Temple Hall')
  await page.click('.make-nav button:has-text("Make my page live")')
  await page.waitForURL(/\/make\/link/)
  await page.click('text=Use this link')
  await page.waitForURL(/\/make\/go-live/)
  await page.getByRole('button', { name: /Make my page live|Go live/ }).click()
  await page.waitForURL(/\/make\/ready/)
}
