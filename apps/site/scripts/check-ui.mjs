/**
 * Browser checks for the marketing site (plan 2026-11-27-site-rebuild, Review Focus).
 * Runs against `astro preview` on BASE_URL (default http://localhost:4321); starts it if nothing answers.
 *
 *   pnpm --filter @linksmyevent/site build && pnpm --filter @linksmyevent/site check:ui
 *   ONLY=home-tabs,billing node scripts/check-ui.mjs   # run some checks
 */
import { spawn } from 'node:child_process'
import { chromium } from 'playwright'

const BASE = process.env.BASE_URL ?? 'http://localhost:4321'
const ONLY = process.env.ONLY?.split(',')
const failures = []
const fail = (name, msg) => failures.push(`${name}: ${msg}`)

async function serverUp() {
  try {
    return (await fetch(BASE)).ok
  } catch {
    return false
  }
}
let preview
if (!(await serverUp())) {
  preview = spawn('pnpm', ['exec', 'astro', 'preview', '--port', '4321'], {
    cwd: new URL('..', import.meta.url).pathname,
    stdio: 'ignore',
  })
  for (let i = 0; i < 60 && !(await serverUp()); i++) await new Promise((r) => setTimeout(r, 250))
}

const browser = await chromium.launch()
const checks = []
const check = (name, fn) => checks.push({ name, fn })

/** Every readable piece of text in <main> must be fully opaque (Review Focus 1). */
async function faded(page) {
  return page.evaluate(() => {
    const out = []
    for (const el of document.querySelectorAll('main *')) {
      if (el.closest('[aria-hidden="true"], [hidden], [role="img"]')) continue
      if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))
        continue
      const r = el.getBoundingClientRect()
      if (!r.width || !r.height) continue
      let o = 1
      for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
        const cs = getComputedStyle(n)
        if (cs.visibility === 'hidden' || cs.display === 'none') o = -1
        o *= Number(cs.opacity)
      }
      if (o >= 0 && o < 0.99)
        out.push(
          `${el.tagName.toLowerCase()} "${el.textContent.trim().slice(0, 40)}" opacity ${o.toFixed(2)}`,
        )
    }
    return out.slice(0, 8)
  })
}

for (const mode of ['reduced-motion', 'gsap-blocked', 'no-js']) {
  check(`visible-${mode}`, async () => {
    const ctx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion: mode === 'reduced-motion' ? 'reduce' : 'no-preference',
      javaScriptEnabled: mode !== 'no-js',
    })
    const page = await ctx.newPage()
    if (mode === 'gsap-blocked') await page.route(/home-motion|gsap|ScrollTrigger/, (r) => r.abort())
    await page.goto(BASE + '/', { waitUntil: 'load' })
    // Scroll through so scroll-triggered pieces have had their chance, then wait.
    const h = await page.evaluate(() => document.documentElement.scrollHeight)
    for (let y = 0; y < h; y += 700) await page.evaluate((y) => scrollTo(0, y), y)
    await page.waitForTimeout(3000)
    const bad = await faded(page)
    if (bad.length) fail(`visible-${mode}`, bad.join('; '))
    await ctx.close()
  })
}

check('no-sideways-scroll', async () => {
  const page = await browser.newPage({ viewport: { width: 320, height: 700 } })
  for (const path of (process.env.PATHS ?? '/,/templates,/pricing,/404').split(',')) {
    await page.goto(BASE + path, { waitUntil: 'load' })
    const sw = await page.evaluate(() => document.documentElement.scrollWidth)
    if (sw > 320) fail('no-sideways-scroll', `${path} is ${sw}px wide at 320px`)
  }
  await page.close()
})

check('home-tabs', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(BASE + '/', { waitUntil: 'load' })
  const showcase = page.locator('#designs')
  await showcase.getByText('Every celebration', { exact: true }).click()
  if (!(await showcase.locator('[data-design="kasavu"]').isVisible()))
    fail('home-tabs', 'Kasavu not shown after picking Every celebration')
  if (await showcase.locator('[data-design="ivory"]').isVisible())
    fail('home-tabs', 'Ivory still shown after picking Every celebration')
  await page.close()
})

check('billing', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(BASE + '/', { waitUntil: 'load' })
  const plus = page.locator('[data-plan="plus"]')
  await page.locator('[data-billing] label[for="bill-m"]').click()
  if (!(await plus.getByText('₹299', { exact: true }).isVisible()))
    fail('billing', 'Plus does not show ₹299 on Monthly')
  await page.locator('[data-billing] label[for="bill-y"]').click()
  if (!(await plus.getByText('₹2,990', { exact: true }).isVisible()))
    fail('billing', 'Plus does not show ₹2,990 on Yearly')
  await page.close()
})

check('envelope', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(BASE + '/', { waitUntil: 'load' })
  await page.getByRole('button', { name: 'Open the invitation' }).click()
  try {
    await page.getByText('Reply to the invitation').waitFor({ state: 'visible', timeout: 2000 })
  } catch {
    fail('envelope', 'invitation did not open within 2 s')
  }
  await page.close()
})

check('keyboard', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(BASE + '/', { waitUntil: 'load' })
  const seen = new Set()
  let noRing = 0
  for (let i = 0; i < 160; i++) {
    await page.keyboard.press('Tab')
    const info = await page.evaluate(() => {
      const el = document.activeElement
      if (!el || el === document.body) return null
      // Visually hidden radio inputs show their focus ring on their label.
      const shown = el.matches('input.sr-only') && el.labels?.[0] ? el.labels[0] : el
      const cs = getComputedStyle(shown)
      const ring = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0
      const tag =
        el.matches('input[name="billing"]') || el.closest('[data-billing]')
          ? 'billing'
          : el.matches('input[name="showcase"]')
            ? 'showcase-tab'
            : el.tagName === 'SUMMARY'
              ? 'faq'
              : el.matches('[data-envelope] button, [data-envelope-open]')
                ? 'envelope'
                : el.closest('.design-card')
                  ? 'design-card'
                  : el.tagName.toLowerCase()
      return { tag, ring }
    })
    if (!info) continue
    seen.add(info.tag)
    if (!info.ring) noRing++
  }
  for (const want of ['showcase-tab', 'design-card', 'envelope', 'billing', 'faq'])
    if (!seen.has(want)) fail('keyboard', `never reached ${want} with Tab`)
  if (noRing) fail('keyboard', `${noRing} focused elements had no visible focus ring`)
  await page.close()
})

for (const c of checks) {
  if (ONLY && !ONLY.includes(c.name)) continue
  try {
    await c.fn()
    console.log(`${failures.some((f) => f.startsWith(c.name + ':')) ? '✗' : '✓'} ${c.name}`)
  } catch (e) {
    fail(c.name, process.env.DEBUG ? e.message : e.message.split('\n')[0])
    console.log(`✗ ${c.name}`)
  }
}
await browser.close()
preview?.kill()
if (failures.length) {
  console.error(`\n${failures.length} problem(s):\n  ` + failures.join('\n  '))
  process.exit(1)
}
console.log('\n✓ UI checks passed')
