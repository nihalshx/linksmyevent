/**
 * The marketing site sends every "Start free" / "Use it" button to app/signup (with ?design= or
 * ?plan=). Sign-in and sign-up are the same screen, so /signup must land on it and keep the
 * query, never on the crash screen. Needs only the couple app running (dev or preview):
 *   APP_URL=http://localhost:5173 node e2e/signup-link.mjs
 */
import { chromium } from 'playwright'

const APP = process.env.APP_URL ?? 'http://localhost:5173'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
let failed = false

for (const query of ['', '?design=marigold', '?plan=plus']) {
  await page.goto(`${APP}/signup${query}`)
  await page.waitForURL(/\/signin/, { timeout: 5000 }).catch(() => {})
  const url = new URL(page.url())
  const crashed = await page.getByText('Something went wrong').count()
  const form = await page.getByRole('button', { name: 'Continue with email' }).count()
  const ok = url.pathname === '/signin' && url.search === query && !crashed && form === 1
  console.log(`${ok ? '✓' : '✗'} /signup${query} -> ${url.pathname}${url.search}`)
  if (!ok) failed = true
}

await browser.close()
if (failed) {
  console.error('FAIL: /signup does not open the sign-in screen')
  process.exit(1)
}
console.log('✓ sign-up links open the sign-in screen')
