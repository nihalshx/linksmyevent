import type { Server } from 'node:http'
import { join } from 'node:path'
import type { Browser, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { launchBrowser } from '../src/check/browser'
import { startPreview } from '../src/preview'

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'thirumanam')
let browser: Browser | null = null
let server: Server | undefined
let base = ''

beforeAll(async () => {
  browser = await launchBrowser()
  if (!browser) return
  const preview = await startPreview(dir, 0, { quiet: true })
  server = preview.server
  base = `http://localhost:${preview.port}/render?sample=wedding-5-functions.json`
}, 60_000)

afterAll(async () => {
  await browser?.close()
  server?.close()
})

async function open(): Promise<Page> {
  const context = await browser!.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  })
  const page = await context.newPage()
  await page.goto(base, { waitUntil: 'load' })
  return page
}
const shown = (page: Page) =>
  page.locator('[data-lme-badge="float"]').evaluate((el) => getComputedStyle(el).visibility === 'visible')

describe('the floating badge on a phone', () => {
  it('never comes in under a finger, only after it', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await open()
    await page.mouse.move(195, 300)
    await page.mouse.down()
    await page.waitForTimeout(2500)
    expect(await shown(page)).toBe(false)
    await page.mouse.up()
    await expect.poll(() => shown(page), { timeout: 5_000 }).toBe(true)
    await page.context().close()
  }, 30_000)

  it('leaves the reply form free, also after the name is written, and comes back past it', async (ctx) => {
    if (!browser) return ctx.skip()
    const page = await open()
    await expect.poll(() => shown(page), { timeout: 5_000 }).toBe(true)
    await page.locator('form[data-rsvp]').evaluate((el) => el.scrollIntoView({ block: 'center' }))
    await expect.poll(() => shown(page), { timeout: 3_000 }).toBe(false)
    await page.locator('#tm-name').fill('Anu Thomas')
    await page.locator('.tm-pick input[value="coming"]').first().check()
    await page.waitForTimeout(1200)
    expect(await shown(page)).toBe(false)
    await page.evaluate(() => window.scrollTo({ top: 0 }))
    await expect.poll(() => shown(page), { timeout: 3_000 }).toBe(true)
    await page.context().close()
  }, 30_000)
})
