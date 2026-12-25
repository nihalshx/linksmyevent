import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import type { Browser } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { launchBrowser } from '../src/check/browser'
import { startPreview } from '../src/preview'

/** Every design's guests get the same photo viewer: a tapped photo stands whole on the screen, above the buttons. */

const templates = join(import.meta.dirname, '..', '..', '..', 'templates')
const ids = readdirSync(templates, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)

let browser: Browser | null = null
beforeAll(async () => {
  browser = await launchBrowser()
}, 60_000)
afterAll(async () => {
  await browser?.close()
})

describe('the photo viewer in every design', () => {
  it.each(ids)(
    '%s: a tapped photo stands whole above the buttons, in its own shape',
    async (id) => {
      if (!browser) return
      const { server, port } = await startPreview(join(templates, id), 0, { quiet: true })
      const base = `http://localhost:${port}/render?sample=wedding-5-functions.json`
      const context = await browser.newContext({
        viewport: { width: 360, height: 740 },
        reducedMotion: 'reduce',
      })
      try {
        const page = await context.newPage()
        await page.goto(base, { waitUntil: 'load' })
        const photos = page.locator('#album img[srcset]')
        // A design that shows no album photos has nothing to tap; its ornaments are pictures without sizes.
        if (!(await photos.count())) return
        await photos
          .first()
          .evaluate((el) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })))
        const photo = page.locator('.lme-viewer figure img')
        const next = page.locator('.lme-viewer button', { hasText: 'Next' })
        for (let i = 0; i < 4; i++) {
          await expect
            .poll(
              async () => {
                const bar = (await page.locator('.lme-viewer .lme-bar').boundingBox())!
                const box = await photo.boundingBox()
                const shape = await photo.evaluate(
                  (el: HTMLImageElement) => el.naturalWidth / el.naturalHeight,
                )
                if (!box) return 'no photo'
                if (box.y < 0 || box.y + box.height > bar.y) return 'over the buttons'
                return Math.abs(box.width / box.height - shape) < 0.05 ? 'whole' : 'out of shape'
              },
              { timeout: 5000 },
            )
            .toBe('whole')
          await next.click({ timeout: 2000 })
        }
      } finally {
        await context.close()
        server.close()
      }
    },
    40_000,
  )
})
