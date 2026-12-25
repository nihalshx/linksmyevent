import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import type { Browser } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { EventContent } from '@linksmyevent/content'
import { buildBundle } from '../src/bundle'
import { launchBrowser } from '../src/check/browser'
import { renderLocal } from '../src/local-render'
import { loadSample } from '../src/samples'

/** The save-the-date is one page for every design: no design's own styles may stretch its photos or cut its names. */

const templates = join(import.meta.dirname, '..', '..', '..', 'templates')
const ids = readdirSync(templates, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)

const sample = loadSample('wedding-5-functions.json')
const content: EventContent = {
  ...sample,
  people: { ...sample.people, primary: 'ശ്രീലക്ഷ്മികുട്ടിയമ്മതമ്പുരാട്ടി', secondary: 'Venkatanarasimharajuvaripeta' },
  saveTheDate: { on: true, scratch: true, photoStrip: true, countdown: true },
}

let browser: Browser | null = null
beforeAll(async () => {
  browser = await launchBrowser()
}, 60_000)
afterAll(async () => {
  await browser?.close()
})

describe('the save-the-date page in every design', () => {
  it.each(ids)(
    '%s: photos keep their shape and long names stay on the screen',
    async (id) => {
      if (!browser) return
      const context = await browser.newContext({ viewport: { width: 360, height: 800 } })
      try {
        const page = await context.newPage()
        await page.route('**/*', (route) =>
          route.request().resourceType() === 'document'
            ? route.fulfill({
                contentType: 'text/html',
                body: renderLocal(buildBundle(join(templates, id)), content, {
                  origin: 'http://preview.test',
                }),
              })
            : route.abort(),
        )
        await page.goto('http://preview.test/', { waitUntil: 'load' })
        // A design that takes no album photos has no strip.
        const strip = page.locator('.lme-strip-photo')
        if (await strip.count()) {
          const photo = (await strip.first().boundingBox())!
          expect(photo.width / photo.height).toBeGreaterThan(1.2)
        }
        const names = (await page.locator('.lme-std-names').boundingBox())!
        expect(names.x).toBeGreaterThanOrEqual(0)
        expect(names.x + names.width).toBeLessThanOrEqual(360)
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
      } finally {
        await context.close()
      }
    },
    30_000,
  )
})
