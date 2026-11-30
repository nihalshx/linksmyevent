/**
 * Personal guest links (spec 2026-11-30-personal-guest-links): the page script greets the guest and fills
 * in their reply, in Simple and Céleste, through the kit's preview (its sample guests stand in for the API).
 */
import { join } from 'node:path'
import type { Server } from 'node:http'
import type { Browser, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { launchBrowser } from '../src/check/browser'
import { startPreview } from '../src/preview'

const root = join(import.meta.dirname, '..', '..', '..')
const DESIGNS = {
  Simple: join(root, 'packages/template-kit/template'),
  Céleste: join(root, 'templates/celeste'),
}
const FIRST = 'fn_haldi0001'

let browser: Browser | null = null
const servers: Server[] = []
const bases: Record<string, string> = {}

beforeAll(async () => {
  browser = await launchBrowser()
  if (!browser) return
  for (const [name, dir] of Object.entries(DESIGNS)) {
    const preview = await startPreview(dir, 0, { quiet: true })
    servers.push(preview.server)
    bases[name] = `http://localhost:${preview.port}/render?sample=wedding-5-functions.json`
  }
}, 60_000)

afterAll(async () => {
  await browser?.close()
  for (const s of servers) s.close()
})

/** Open the page as a guest; past Céleste's envelope; after the guest lookup has answered. */
async function open(design: string, g: string | null, width = 390) {
  const context = await browser!.newContext({ viewport: { width, height: 844 } })
  const page = await context.newPage()
  const posted: Record<string, unknown>[] = []
  await page.route('**/_rsvp', async (route) => {
    posted.push(JSON.parse(route.request().postData() ?? '{}'))
    await route.fulfill({ json: { ok: true, message: 'Thank you!' } })
  })
  const lookup = g ? page.waitForResponse((r) => r.url().endsWith('/_guest')) : null
  await page.goto(bases[design] + (g ? `&g=${g}` : ''), { waitUntil: 'load' })
  await lookup
  const seal = page.getByRole('button', { name: 'Open the invitation' })
  if (await seal.isVisible()) {
    await seal.click()
    await page.evaluate(() =>
      document.getAnimations().forEach((a) => a.effect?.getTiming().iterations !== Infinity && a.finish()),
    )
    await page.waitForSelector('#cel-intro.is-gone', { state: 'attached', timeout: 10_000 })
  }
  await page.waitForTimeout(50)
  return { page, posted }
}

const greeting = (page: Page) => page.locator('[data-lme-guest]').first()

/** Céleste keeps the reply card in its mailbox until the guest taps it. */
async function openCard(page: Page) {
  const card = page.getByRole('button', { name: 'Open the reply card' })
  if ((await card.count()) && (await card.isVisible())) await card.click()
}

async function send(page: Page) {
  await openCard(page)
  await page.locator('form[data-rsvp] button[type="submit"]').first().click()
  await expect.poll(() => page.locator('[data-rsvp-status]').first().textContent()).not.toBe('')
}

function readForm(page: Page) {
  return page.evaluate(() => {
    const form = document.querySelector<HTMLFormElement>('form[data-rsvp]')!
    const checked = (sel: string) =>
      Array.from(form.querySelectorAll<HTMLInputElement>(sel)).filter((i) => i.checked)
    return {
      name: form.querySelector<HTMLInputElement>('input[name="name"]')!.value,
      attending: checked('input[name="attending"]').map((i) => i.value)[0] ?? null,
      functions: checked('input[name="functions"]').map((i) => i.value),
      perFunction: Object.fromEntries(checked('input[data-fn]').map((i) => [i.dataset.fn, i.value])),
      count: (form.querySelector('[name="guestCount"]') as unknown as { value: string }).value,
      food: (form.querySelector('select[name="food"]') as unknown as { value: string }).value,
      button: form.querySelector('button[type="submit"]')!.textContent!.trim(),
    }
  })
}

for (const design of Object.keys(DESIGNS)) {
  describe(`${design}: a guest’s own link`, () => {
    it('greets the guest by name on their own link', async (ctx) => {
      if (!browser) return ctx.skip()
      const { page } = await open(design, 'sampleguest')
      expect(await greeting(page).isVisible()).toBe(true)
      expect(await greeting(page).textContent()).toContain('Anjali Nair')
      await page.context().close()
      const plain = await open(design, null)
      expect(await greeting(plain.page).isVisible()).toBe(false)
      await plain.page.context().close()
    }, 60_000)

    it('fills in an earlier reply and sends the token', async (ctx) => {
      if (!browser) return ctx.skip()
      const { page, posted } = await open(design, 'repliedguest')
      const form = await readForm(page)
      expect(form).toMatchObject({ name: 'Anjali Nair', count: '2', food: 'Vegetarian', button: 'Update my reply' })
      if (design === 'Simple') {
        expect(form.attending).toBe('yes')
        expect(form.functions).toEqual([FIRST])
      } else {
        expect(form.perFunction).toEqual({
          [FIRST]: 'coming',
          fn_mehendi001: 'no',
          fn_sangeet001: 'no',
          fn_wedding001: 'no',
          fn_reception1: 'no',
        })
      }
      await send(page)
      expect(posted.at(-1)).toMatchObject({ guestToken: 'repliedguest', name: 'Anjali Nair', guestCount: 2 })
      await page.context().close()
    }, 60_000)

    it('shows a name with markup as plain text', async (ctx) => {
      if (!browser) return ctx.skip()
      const { page } = await open(design, 'htmlguest')
      const name = page.locator('[data-lme-guest-name]').first()
      expect(await name.textContent()).toBe("<b>Ravi</b> O'Brien")
      expect(await name.innerHTML()).not.toContain('<b>')
      expect((await readForm(page)).name).toBe("<b>Ravi</b> O'Brien")
      await page.context().close()
    }, 60_000)

    it('stays the plain page when the link has changed', async (ctx) => {
      if (!browser) return ctx.skip()
      const { page, posted } = await open(design, 'gone1234')
      expect(await greeting(page).isVisible()).toBe(false)
      expect(await page.locator('[data-rsvp-status]').first().textContent()).toBe('')
      await openCard(page)
      await page.locator('input[name="name"]').first().fill('Someone')
      for (const pill of await page.locator('input[data-fn][value="coming"]').all())
        await pill.check({ force: true })
      await send(page)
      expect(posted.at(-1)).not.toHaveProperty('guestToken')
      await page.context().close()
    }, 60_000)

    it('keeps a long name inside the phone', async (ctx) => {
      if (!browser) return ctx.skip()
      const { page } = await open(design, 'longguest', 360)
      expect(await greeting(page).isVisible()).toBe(true)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
      await page.context().close()
    }, 60_000)
  })
}
