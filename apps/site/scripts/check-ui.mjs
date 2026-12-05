/**
 * Browser checks for the marketing site (plan 2026-11-27-site-rebuild, Review Focus).
 * Runs against `astro preview` on BASE_URL (default http://localhost:4321); starts it if nothing answers.
 *
 *   pnpm --filter @linksmyevent/site build && pnpm --filter @linksmyevent/site check:ui
 *   ONLY=home-tabs,billing node scripts/check-ui.mjs   # run some checks
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process'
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
  const all =
    '/,/templates,/templates/celeste,/templates/rose-swan,/pricing,/404,/wedding-website,/wedding-website/kochi,/wedding-website/thiruvananthapuram,/engagement-invitation,/vs/printed-cards,/ideas,/reviews,/our-story,/invitation-guide,/contact'
  for (const path of (process.env.PATHS ?? all).split(',')) {
    await page.goto(BASE + path, { waitUntil: 'load' })
    const sw = await page.evaluate(() => document.documentElement.scrollWidth)
    if (sw > 320) fail('no-sideways-scroll', `${path} is ${sw}px wide at 320px`)
  }
  await page.close()
})

check('home-hero', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(BASE + '/', { waitUntil: 'load' })
  const shots = await page
    .locator('[data-hero-phone] [data-auto-screens] > img')
    .evaluateAll((els) => els.map((e) => e.getAttribute('src')))
  if (shots.length !== 5) fail('home-hero', `expected the hero phone to play 5 screens, saw ${shots.length}`)
  if (!shots.every((src) => /^\/designs\/celeste(-[a-z]+)?\.webp$/.test(src ?? '')))
    fail('home-hero', `the hero phone does not show pictures of Céleste: ${shots.join(', ')}`)
  if (await page.locator('[data-sticker]').count()) fail('home-hero', 'stickers show with none chosen')
  await page.close()
})

check('billing', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(BASE + '/', { waitUntil: 'load' })
  const plus = page.locator('[data-plan="plus"]')
  await page.locator('[data-billing] label[for="bill-m"]').click()
  if (!(await plus.getByText('₹399', { exact: true }).isVisible()))
    fail('billing', 'Plus does not show ₹399 on Monthly')
  await page.locator('[data-billing] label[for="bill-y"]').click()
  if (!(await plus.getByText('₹4,000', { exact: true }).isVisible()))
    fail('billing', 'Plus does not show ₹4,000 on Yearly')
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
              : el.matches('[data-demo] input[name="demo"]')
                ? 'demo-pick'
                : el.closest('.design-card')
                  ? 'design-card'
                  : el.tagName.toLowerCase()
      return { tag, ring }
    })
    if (!info) continue
    seen.add(info.tag)
    if (!info.ring) noRing++
  }
  for (const want of ['demo-pick', 'billing', 'faq'])
    if (!seen.has(want)) fail('keyboard', `never reached ${want} with Tab`)
  if (noRing) fail('keyboard', `${noRing} focused elements had no visible focus ring`)
  await page.close()
})

check('gallery', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(BASE + '/templates', { waitUntil: 'load' })
  const tiles = page.locator('[data-gallery] [data-design-card]')
  const visible = async () =>
    tiles.evaluateAll((els) =>
      els.filter((e) => !e.closest('[hidden]') && e.offsetParent).map((e) => e.dataset.designCard),
    )
  if ((await visible()).sort().join(',') !== 'celeste,rose-swan,starter')
    fail('gallery', 'the gallery does not show the three designs')
  const celeste = page.locator('[data-gallery] [data-design-card="celeste"]')
  if (!(await celeste.getByText('Premium', { exact: true }).isVisible()))
    fail('gallery', 'Céleste has no Premium tag')
  if ((await celeste.locator('a').first().getAttribute('href')) !== '/templates/celeste')
    fail('gallery', 'Céleste does not open its page')
  await celeste.scrollIntoViewIfNeeded()
  const drawn = await celeste
    .locator('[data-cover] img')
    .last()
    .evaluate((img) => img.decode().then(() => img.naturalWidth), null)
    .catch(() => 0)
  if (!drawn) fail('gallery', 'the Céleste cover picture did not load')
  // Only occasions that have a design get a filter, so nobody picks one and finds nothing.
  const chips = (await page.locator('[data-occasion-chips] label').allTextContents()).map((c) =>
    c.replace(/\d+/g, '').trim(),
  )
  if (chips.join(',') !== 'All,Weddings,Engagement,Birthdays,Baby showers,Anniversaries')
    fail('gallery', `filters are ${chips.join(', ')}`)
  await page.locator('[data-occasion-chips] label', { hasText: 'Birthdays' }).click()
  if ((await visible()).join(',') !== 'starter')
    fail('gallery', `Birthdays shows ${(await visible()).join(', ')}`)
  if (!/\b1 design\b/.test((await page.locator('[data-count]').textContent()) ?? ''))
    fail('gallery', 'the count does not say 1 design')
  if (new URL(page.url()).searchParams.get('occasion') !== 'birthday')
    fail('gallery', 'the address does not say ?occasion=birthday')
  await page.locator('[data-tier-chips] label', { hasText: 'Premium' }).click()
  if ((await visible()).length) fail('gallery', 'Birthdays + Plus still shows designs')
  if (!(await page.locator('[data-gallery-empty]').isVisible()))
    fail('gallery', 'no words when nothing matches')
  if (new URL(page.url()).searchParams.get('tier') !== 'plus')
    fail('gallery', 'the address does not say ?tier=plus')
  // The address picks the filters when the page opens.
  await page.goto(BASE + '/templates?occasion=wedding&tier=plus', { waitUntil: 'load' })
  if ((await visible()).sort().join(',') !== 'celeste,rose-swan')
    fail('gallery', `?occasion=wedding&tier=plus shows ${(await visible()).join(', ')}`)
  await page.close()
})

check('hearts-shared', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const page = await ctx.newPage()
  await page.goto(BASE + '/', { waitUntil: 'load' })
  await page.locator('#designs').getByRole('button', { name: 'Save Céleste' }).click()
  for (const path of ['/templates', '/templates/celeste']) {
    await page.goto(BASE + path, { waitUntil: 'load' })
    const heart = page.locator('main').getByRole('button', { name: 'Save Céleste' }).first()
    if ((await heart.getAttribute('aria-pressed').catch(() => null)) !== 'true')
      fail('hearts-shared', `${path} does not show Céleste saved`)
  }
  await page.goto(BASE + '/templates', { waitUntil: 'load' })
  await page
    .locator('label:has([data-saved-only])')
    .click()
    .catch(() => fail('hearts-shared', 'no "Saved" filter'))
  const shown = await page
    .locator('[data-gallery] [data-design-card]')
    .evaluateAll((els) => els.filter((e) => e.offsetParent).map((e) => e.dataset.designCard))
  if (shown.join(',') !== 'celeste') fail('hearts-shared', `Saved shows ${shown.join(', ') || 'nothing'}`)
  await ctx.close()
})

check('design-steps', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await page.goto(BASE + '/templates/celeste', { waitUntil: 'load' })
  const thumbs = page.locator('[data-step-thumb]')
  const current = () =>
    thumbs.evaluateAll((els) => els.findIndex((e) => e.getAttribute('aria-pressed') === 'true'))
  const n = await thumbs.count()
  if (n < 3) fail('design-steps', `only ${n} screens to step through`)
  if ((await current()) !== 0) fail('design-steps', 'the first screen is not current')
  await page.getByRole('button', { name: 'Next screen' }).click()
  if ((await current()) !== 1) fail('design-steps', 'Next screen does not step to the second screen')
  const label = await page.locator('[data-steps-screen]').getAttribute('aria-label')
  if (label !== (await thumbs.nth(1).getAttribute('aria-label')))
    fail('design-steps', 'the phone does not show the second screen')
  await page.getByRole('button', { name: 'Previous screen' }).click()
  if ((await current()) !== 0) fail('design-steps', 'Previous screen does not step back')
  // Every step is a picture of the real design (owner, 5 Dec 2026), ready before it is tapped.
  const shots = await page
    .locator('[data-step-screen] img')
    .evaluateAll((els) => els.map((e) => e.getAttribute('src')))
  if (shots.length !== n || !shots.every((src) => /^\/designs\/celeste(-[a-z]+)?\.webp$/.test(src ?? '')))
    fail('design-steps', `the steps are not pictures of Céleste: ${shots.join(', ')}`)
  await page.locator('[data-step-thumb][aria-label="Reply"]').click()
  const ready = await page
    .waitForFunction(
      () => {
        const img = document.querySelector('[data-step-screen="reply"] img')
        return img instanceof HTMLImageElement && img.complete && img.naturalWidth > 0
      },
      undefined,
      { timeout: 3000 },
    )
    .then(() => true)
    .catch(() => false)
  if (!ready) fail('design-steps', 'the Reply picture did not load')
  await page.close()
})

check('design-page', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await page.goto(BASE + '/templates/celeste', { waitUntil: 'load' })
  if ((await page.locator('h1').textContent())?.trim() !== 'Céleste') fail('design-page', 'h1 is not Céleste')
  if (!(await page.locator('main').getByText('Premium', { exact: true }).first().isVisible()))
    fail('design-page', 'no Plus label')
  const crumbs = page.getByRole('navigation', { name: 'Breadcrumb' })
  for (const name of ['Home', 'Designs'])
    if (!(await crumbs.getByRole('link', { name }).count()))
      fail('design-page', `breadcrumb has no ${name} link`)
  const ld = await page.locator('script[type="application/ld+json"]').allTextContents()
  if (!ld.some((j) => j.includes('"BreadcrumbList"')))
    fail('design-page', 'no BreadcrumbList structured data')
  const use = await page.getByRole('link', { name: 'Use it' }).first().getAttribute('href')
  if (!use?.endsWith('/make?design=celeste')) fail('design-page', `"Use it" goes to ${use}`)
  if ((await page.locator('.inside li').count()) < 4)
    fail('design-page', 'fewer than 4 lines in "What’s inside"')
  if (await page.locator('[data-live-phone] iframe').count())
    fail('design-page', 'the live sample loads before the tap')
  await page.getByRole('button', { name: 'Try it live' }).click()
  const frame = page.locator('[data-live-phone] iframe')
  await frame.waitFor({ state: 'attached', timeout: 3000 }).catch(() => {})
  if ((await frame.getAttribute('src').catch(() => null)) !== '/_demo/celeste')
    fail('design-page', 'Try it live did not put /_demo/celeste in the phone')
  const full = await page.getByRole('link', { name: 'Open full screen' }).getAttribute('href')
  if (full !== '/_demo/celeste') fail('design-page', `Open full screen goes to ${full}`)
  if (!(await page.locator('a[href="/templates/simple"]').count()))
    fail('design-page', 'no link to another design')
  await page.goto(BASE + '/templates/simple', { waitUntil: 'load' })
  if (!(await page.locator('main').getByText('Free', { exact: true }).first().isVisible()))
    fail('design-page', 'Simple has no Free label')
  const useSimple = await page.getByRole('link', { name: 'Use it' }).first().getAttribute('href')
  if (!useSimple?.endsWith('/make?design=starter'))
    fail('design-page', `Simple's "Use it" goes to ${useSimple}`)
  await page.close()
})

check('pricing-page', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(BASE + '/pricing', { waitUntil: 'load' })
  if ((await page.locator('h1').count()) !== 1) fail('pricing-page', 'needs exactly one <h1>')
  if ((await page.locator('table').count()) !== 1) fail('pricing-page', 'needs one comparison table')
  const cols = await page.locator('table thead th').count()
  // A label column and the three plans: Free, Plus, Pro (no Business plan, owner 30 Nov 2026).
  if (cols !== 4) fail('pricing-page', `table should have a label column and 3 plans, has ${cols} headers`)
  await page.close()
})

// Website pages and ideas (plan 2026-12-02-website-pages-and-blog, Task 8).
check('guide', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await page.goto(BASE + '/invitation-guide', { waitUntil: 'load' })
  if (!(await page.getByRole('button', { name: 'Save as PDF' }).isVisible()))
    fail('guide', 'no Save as PDF button')
  await page.emulateMedia({ media: 'print' })
  if (await page.locator('.header').isVisible()) fail('guide', 'the header prints')
  if (await page.getByRole('button', { name: 'Save as PDF' }).isVisible()) fail('guide', 'the button prints')
  if (!(await page.getByRole('heading', { name: 'Details checklist' }).isVisible()))
    fail('guide', 'the checklist does not print')
  await page.close()
})

check('ideas-empty', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await page.goto(BASE + '/ideas', { waitUntil: 'load' })
  if (!(await page.getByText('New ideas are on their way.').isVisible()))
    fail('ideas-empty', 'no empty state')
  const robots = await page
    .locator('meta[name="robots"]')
    .getAttribute('content')
    .catch(() => '')
  if (!robots?.includes('noindex')) fail('ideas-empty', 'an empty Ideas page is in Google')
  const res = await page.goto(BASE + '/ideas/not-an-article', { waitUntil: 'load' })
  if (res?.status() !== 404) fail('ideas-empty', `an unknown article answers ${res?.status()}`)
  await page.close()
})

// The contact form (plan 2026-12-02-admin-support-and-data, Task 5). The API is stood in for here.
check('contact', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  let posted = null
  let answer = { status: 201, body: { ok: true, message: 'Thanks.' } }
  await page.route('**/v1/public/support', (route) => {
    const cors = {
      'access-control-allow-origin': BASE,
      'access-control-allow-methods': 'POST',
      'access-control-allow-headers': 'content-type',
    }
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    posted = route.request().postDataJSON()
    return route.fulfill({ status: answer.status, headers: cors, json: answer.body })
  })
  await page.goto(BASE + '/contact?topic=report', { waitUntil: 'load' })
  for (const label of ['Your name', 'Your email', 'What it’s about', 'Your message'])
    if (!(await page.getByLabel(label).isVisible())) fail('contact', `no field labelled "${label}"`)
  if ((await page.getByLabel('What it’s about').inputValue()) !== 'report')
    fail('contact', '?topic=report does not choose Report a page')
  const send = page.getByRole('button', { name: 'Send message' })
  const box = await send.boundingBox()
  if (!box || box.height < 44) fail('contact', `the Send button is ${box?.height}px tall`)

  await page.getByLabel('Your name').fill('Asha')
  await page.getByLabel('Your email').fill('asha@example.com')
  await page.getByLabel('Your message').fill('Our page shows the wrong date.')
  answer = { status: 400, body: { error: { code: 'invalid', message: 'Please check your email address.' } } }
  const shows = (loc) =>
    loc.waitFor({ state: 'visible', timeout: 5000 }).then(
      () => true,
      () => false,
    )
  await send.click()
  if (!(await shows(page.getByText('Please check your email address.'))))
    fail('contact', 'an error from the API is not shown')
  if ((await page.getByLabel('Your message').inputValue()) !== 'Our page shows the wrong date.')
    fail('contact', 'the message is lost after an error')
  answer = { status: 201, body: { ok: true, message: 'Thanks.' } }
  await send.click()
  if (!(await shows(page.getByRole('heading', { name: 'Thanks, we have your message' }))))
    fail('contact', 'no thanks after sending')
  if (posted?.topic !== 'report' || posted?.name !== 'Asha') fail('contact', 'the form sent the wrong fields')

  await page.goto(BASE + '/contact?sent=1', { waitUntil: 'load' })
  if (!(await page.getByRole('heading', { name: 'Thanks, we have your message' }).isVisible()))
    fail('contact', '?sent=1 shows no thanks')
  await page.goto(BASE + '/contact?error=check', { waitUntil: 'load' })
  if (!(await page.getByText('We couldn’t check that you’re a person. Please try again.').isVisible()))
    fail('contact', '?error=check is not explained')
  await page.goto(BASE + '/contact?error=' + encodeURIComponent('Call +91 90000 00000 now'), {
    waitUntil: 'load',
  })
  if (await page.getByText('Call +91').count()) fail('contact', 'the page shows words taken from the link')
  if (!(await page.getByText('That didn’t send. Please try again.').isVisible()))
    fail('contact', 'an unknown error code is not explained')
  await page.close()
})

check('not-found', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(BASE + '/404', { waitUntil: 'load' })
  if ((await page.locator('h1').count()) !== 1) fail('not-found', 'needs exactly one <h1>')
  if (!(await page.getByRole('heading', { name: 'This page isn’t here' }).isVisible()))
    fail('not-found', 'heading text')
  const robots = await page
    .locator('meta[name="robots"]')
    .getAttribute('content')
    .catch(() => '')
  if (!robots?.includes('noindex')) fail('not-found', 'the 404 is not noindex')
  for (const href of ['/', '/templates'])
    if (!(await page.locator(`main a[href="${href}"]`).count())) fail('not-found', `no way back to ${href}`)
  await page.close()
})

/** Review Focus 3: no long task or frame gap over 50 ms while the page animates and scrolls, CPU slowed 4×. */
for (const [label, viewport] of [
  ['phone', { width: 390, height: 844 }],
  ['computer', { width: 1440, height: 900 }],
]) {
  const measure = async () => {
    const ctx = await browser.newContext({ viewport })
    const page = await ctx.newPage()
    const cdp = await ctx.newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    await page.addInitScript(() => {
      const w = window
      w.__long = []
      w.__gaps = []
      w.__from = Infinity
      new PerformanceObserver((list) =>
        list.getEntries().forEach((e) => w.__long.push([e.startTime, e.duration])),
      ).observe({ type: 'longtask', buffered: true })
      let last = 0
      const tick = (t) => {
        if (last && t > w.__from) w.__gaps.push([t, t - last])
        last = t
        requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
    // JANK=1 plants a 120 ms freeze mid-scroll, to prove this check catches stutter.
    if (process.env.JANK)
      await page.addInitScript(() =>
        setTimeout(() => {
          const t = performance.now()
          while (performance.now() - t < 120);
        }, 4500),
      )
    await page.goto(BASE + '/', { waitUntil: 'load' })
    await page.waitForTimeout(1500) // first paint work and the idle-loaded animation script
    await page.evaluate(() => (window.__from = performance.now() + 500))
    // Scroll the whole page over about 6 s, like a visitor reading it.
    await page.evaluate(
      () =>
        new Promise((done) => {
          const end = document.documentElement.scrollHeight - innerHeight
          const start = performance.now()
          const step = (t) => {
            const p = Math.min(1, (t - start) / 6000)
            scrollTo(0, end * p)
            if (p < 1) requestAnimationFrame(step)
            else done()
          }
          requestAnimationFrame(step)
        }),
    )
    const { long, gaps, from } = await page.evaluate(() => ({
      long: window.__long.filter(([t]) => t > window.__from),
      gaps: window.__gaps.filter(([, g]) => g > 50),
      from: window.__from,
      y: scrollY,
    }))
    if (process.env.DEBUG)
      console.log(
        '  gaps (ms after start, length):',
        JSON.stringify(gaps.map(([t, g]) => [Math.round(t - from), Math.round(g)])),
      )
    await ctx.close()
    const worstGap = gaps.reduce((m, [, g]) => Math.max(m, g), 0)
    const worstLong = long.reduce((m, [, d]) => Math.max(m, d), 0)
    console.log(
      `  ${label}: ${long.length} long tasks (worst ${worstLong.toFixed(0)} ms), ${gaps.length} frame gaps over 50 ms (worst ${worstGap.toFixed(0)} ms)`,
    )
    return { long, gaps, worstGap, worstLong }
  }
  check(`smooth-${label}`, async () => {
    let r = await measure()
    // A dropped frame with no long task means the test machine was busy, not the page: measure once
    // more. A long task is the page's own work and always fails.
    if (r.gaps.length && !r.long.length) r = await measure()
    if (r.long.some(([, d]) => d > 50))
      fail(`smooth-${label}`, `${r.long.length} long task(s), worst ${r.worstLong.toFixed(0)} ms`)
    if (r.gaps.length)
      fail(`smooth-${label}`, `${r.gaps.length} frame gap(s) over 50 ms, worst ${r.worstGap.toFixed(0)} ms`)
  })
}

// ---------------------------------------------------------------- hero (build roadmap Part 3, Task 4)
const siteDirHero = new URL('..', import.meta.url).pathname
/** Publish website settings into the preview's local KV (`site:published`), or remove them. */
function seedPublished(settings) {
  const args = settings
    ? [
        'kv',
        'key',
        'put',
        '--local',
        '--binding',
        'SITE_KV',
        'site:published',
        JSON.stringify({ version: 1, settings, publishedAt: new Date().toISOString() }),
      ]
    : ['kv', 'key', 'delete', '--local', '--binding', 'SITE_KV', 'site:published']
  execFileSync('pnpm', ['exec', 'wrangler', ...args], { cwd: siteDirHero, stdio: 'ignore' })
}
const review = (id, stars, verified = true) => ({
  id,
  names: 'A & B',
  stars,
  quote: 'Lovely.',
  pageUrl: null,
  verified,
})
const heroWith = (stickers) => ({
  home: { sections: [{ id: 'hero', shown: true, words: {}, photos: [], video: null, stickers }] },
})
const overlaps = (a, b) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

check('hero-rating', async () => {
  seedPublished(null)
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await page.goto(BASE + '/', { waitUntil: 'load' })
  if (await page.locator('[data-rating]').count()) fail('hero-rating', 'a rating line shows with no reviews')
  seedPublished({ reviews: [review('a', 5), review('b', 4), review('c', 1, false)] })
  try {
    await page.reload({ waitUntil: 'load' })
    const text =
      (await page
        .locator('[data-rating]')
        .textContent()
        .catch(() => '')) ?? ''
    if (!text.replace(/\s+/g, ' ').includes('4.5 from 2 reviews'))
      fail('hero-rating', `the rating line reads "${text.trim()}", not "4.5 from 2 reviews"`)
  } finally {
    seedPublished(null)
    await page.close()
  }
})

check('hero-stickers', async () => {
  seedPublished(heroWith(['med_a', 'med_b', 'med_c', 'med_d', 'med_e', 'med_f', 'med_g']))
  try {
    for (const [width, want] of [
      [1280, 7],
      [390, 4],
    ]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } })
      await page.goto(BASE + '/', { waitUntil: 'load' })
      const slots = page.locator('[data-sticker]')
      const boxes = []
      for (let i = 0; i < (await slots.count()); i++) {
        if (await slots.nth(i).isVisible()) boxes.push(await slots.nth(i).boundingBox())
      }
      if (boxes.length !== want)
        fail('hero-stickers', `${boxes.length} stickers show at ${width}px, not ${want}`)
      const h1 = await page.locator('h1').boundingBox()
      if (boxes.some((b) => b && h1 && overlaps(b, h1)))
        fail('hero-stickers', `a sticker covers the headline at ${width}px`)
      await page.close()
    }
  } finally {
    seedPublished(null)
  }
})

check('hero-phone-motion', async () => {
  for (const reduced of [false, true]) {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      reducedMotion: reduced ? 'reduce' : 'no-preference',
    })
    const page = await ctx.newPage()
    await page.goto(BASE + '/', { waitUntil: 'load' })
    await page.waitForTimeout(4200)
    const moved = await page
      .locator('[data-auto-screens]')
      .evaluate((el) => el.getBoundingClientRect().top !== el.parentElement.getBoundingClientRect().top)
      .catch(() => null)
    if (moved === null) fail('hero-phone-motion', 'no playing phone in the hero')
    else if (reduced && moved) fail('hero-phone-motion', 'the phone screen moves with reduced motion')
    else if (!reduced && !moved) fail('hero-phone-motion', 'the phone screen does not play')
    await ctx.close()
  }
})

// ---------------------------------------------------------------- strip, cards and numbers (Part 3, Task 5)
const REAL_DESIGNS = { 'rose-swan': 'Rosé Swan', celeste: 'Céleste', starter: 'Simple' }

check('strip', async () => {
  for (const reduced of [false, true]) {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      reducedMotion: reduced ? 'reduce' : 'no-preference',
    })
    const page = await ctx.newPage()
    await page.goto(BASE + '/', { waitUntil: 'load' })
    const ids = await page
      .locator('[data-strip] [data-strip-design]')
      .evaluateAll((els) => els.map((e) => e.dataset.stripDesign))
    if (!ids.length) fail('strip', 'no design covers in the strip')
    const fake = ids.filter((id) => !(id in REAL_DESIGNS))
    if (fake.length) fail('strip', `the strip shows designs that don't exist: ${fake.join(', ')}`)
    // The row moves by itself (not with reduced motion) and is a real sideways scroller a finger can swipe.
    const view = page.locator('[data-strip] [data-drift-view]')
    await view.scrollIntoViewIfNeeded()
    await page.waitForTimeout(400)
    const before = await view.evaluate((el) => el.scrollLeft)
    await page.waitForTimeout(700)
    const after = await view.evaluate((el) => el.scrollLeft)
    if (reduced && after !== before) fail('strip', 'the strip moves with reduced motion')
    if (!reduced && after <= before) fail('strip', 'the strip does not move by itself')
    const swipe = await view.evaluate((el) => getComputedStyle(el).overflowX)
    if (swipe !== 'auto' && swipe !== 'scroll') fail('strip', 'the strip cannot be swiped sideways')
    await ctx.close()
  }
})

check('design-cards', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await page.goto(BASE + '/', { waitUntil: 'load' })
  const cards = page.locator('#designs [data-design-card]:visible')
  const ids = await cards.evaluateAll((els) => els.map((e) => e.dataset.designCard))
  if (ids.sort().join(',') !== Object.keys(REAL_DESIGNS).sort().join(','))
    fail('design-cards', `the cards are ${ids.join(', ') || 'none'}, not the real designs`)
  const celeste = page.locator('#designs [data-design-card="celeste"]')
  for (const word of ['New', 'Premium'])
    if (!(await celeste.getByText(word, { exact: true }).isVisible()))
      fail('design-cards', `Céleste has no ${word} tag`)
  // Owner, 4 Dec 2026: a card is the name and one short line; no list of what the design shows.
  if (
    await page
      .locator('#designs')
      .getByText(/^Shows /)
      .count()
  )
    fail('design-cards', 'a card lists what the design shows')
  if (
    await page.locator('#designs [data-design-card="starter"]').getByText('Premium', { exact: true }).count()
  )
    fail('design-cards', 'Simple (free) carries a Premium tag')
  if (!(await page.locator('#designs').getByRole('link', { name: 'See all designs' }).count()))
    fail('design-cards', 'no "See all designs" link')
  // The heart is remembered in this browser.
  const heart = celeste.getByRole('button', { name: 'Save Céleste' })
  await heart.click()
  await page.reload({ waitUntil: 'load' })
  if ((await heart.getAttribute('aria-pressed')) !== 'true')
    fail('design-cards', 'the heart is forgotten after a reload')
  await heart.click()
  if ((await heart.getAttribute('aria-pressed')) !== 'false')
    fail('design-cards', 'a second tap does not unsave')
  await page.close()
})

check('numbers', async () => {
  seedPublished(null)
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' })
  const page = await ctx.newPage()
  await page.goto(BASE + '/', { waitUntil: 'load' })
  if (await page.locator('#numbers').count())
    fail('numbers', 'the numbers show with no real couples or reviews')
  seedPublished({ stats: { couples: 2400 } })
  try {
    await page.reload({ waitUntil: 'load' })
    const text =
      (await page
        .locator('#numbers')
        .textContent()
        .catch(() => '')) ?? ''
    if (!text.includes('2,400')) fail('numbers', 'the couples number does not read 2,400')
    // Counting up once when seen still ends on the real number.
    const moving = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    await moving.goto(BASE + '/', { waitUntil: 'load' })
    await moving.waitForTimeout(2500)
    await moving.locator('#numbers').scrollIntoViewIfNeeded()
    await moving.waitForTimeout(2500)
    const counted = await moving
      .locator('[data-num="couples"] [data-count]')
      .textContent()
      .catch(() => '')
    if (counted !== '2,400') fail('numbers', `the couples number counts up to "${counted}", not 2,400`)
    await moving.close()
  } finally {
    seedPublished(null)
    await ctx.close()
  }
})

// ---------------------------------------------------------------- how it works and includes (Part 3, Task 6)
check('how-it-works', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await page.goto(BASE + '/', { waitUntil: 'load' })
  const steps = page.locator('#how [data-step]')
  if ((await steps.count()) !== 3) fail('how-it-works', `expected 3 steps, saw ${await steps.count()}`)
  await page
    .locator('#how [data-step-trig="1"]')
    .evaluate((el) => el.scrollIntoView({ block: 'center' }))
    .catch(() => fail('how-it-works', 'no scroll marker for step 2'))
  // The page scrolls smoothly: wait for step 2 to become current, then for its picture to fade in.
  await page
    .waitForFunction(
      () => document.querySelectorAll('#how [data-step]')[1]?.getAttribute('aria-current') === 'step',
      null,
      {
        timeout: 3000,
      },
    )
    .catch(() => {})
  await page.waitForTimeout(700)
  if ((await steps.nth(1).getAttribute('aria-current')) !== 'step')
    fail('how-it-works', 'step 2 is not current after scrolling to it')
  if (await steps.nth(0).getAttribute('aria-current')) fail('how-it-works', 'step 1 is still current')
  if (!(await steps.nth(1).locator('[data-step-pic]').isVisible()))
    fail('how-it-works', 'step 2 does not show its picture')
  if (await steps.nth(0).locator('[data-step-pic]').isVisible())
    fail('how-it-works', 'step 1 still shows its picture')
  const top1 = await page.locator('#how [data-stick]').evaluate((el) => el.getBoundingClientRect().top)
  await page.mouse.wheel(0, 300)
  await page.waitForTimeout(400)
  const top2 = await page.locator('#how [data-stick]').evaluate((el) => el.getBoundingClientRect().top)
  if (Math.abs(top1 - top2) > 2)
    fail('how-it-works', 'the index and picture do not hold still while the steps scroll')
  await page.close()
})

check('includes', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await page.goto(BASE + '/', { waitUntil: 'load' })
  const screens = page.locator('#includes [data-part-screens]')
  const countdown = page.locator('#includes').getByRole('button', { name: /^Countdown/ })
  await countdown.click().catch(() => fail('includes', 'no Countdown part to tap'))
  await page.waitForTimeout(900)
  const before = await screens.evaluate((el) => getComputedStyle(el).transform).catch(() => null)
  if (before === null) fail('includes', 'no phone screen in What your page includes')
  const replies = page.locator('#includes').getByRole('button', { name: /^Replies/ })
  await replies.click()
  await page.waitForTimeout(900)
  if ((await replies.getAttribute('aria-current')) !== 'true')
    fail('includes', 'Replies is not marked current after a tap')
  const after = await screens.evaluate((el) => getComputedStyle(el).transform).catch(() => null)
  if (after === before) fail('includes', 'tapping Replies does not move the phone screen')
  for (const part of [
    'Cover',
    'Countdown',
    'Our story',
    'Functions',
    'Dress code',
    'Replies',
    'Photos',
    'Wishes',
    'Questions',
  ])
    if (!(await page.locator('#includes [data-sections]').getByText(part, { exact: true }).count()))
      fail('includes', `"${part}" is missing from the sections list`)
  await page.close()
})

check('pinned-reduced', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
  const page = await ctx.newPage()
  await page.goto(BASE + '/', { waitUntil: 'load' })
  for (const id of ['how', 'includes']) {
    const pinned = await page
      .locator(`#${id}`)
      .evaluate((el) => el.classList.contains('is-pinned'))
      .catch(() => null)
    if (pinned === null) fail('pinned-reduced', `no #${id} section`)
    else if (pinned) fail('pinned-reduced', `#${id} is pinned with reduced motion`)
  }
  const pics = page.locator('#how [data-step-pic]')
  for (let i = 0; i < (await pics.count()); i++)
    if (!(await pics.nth(i).isVisible()))
      fail('pinned-reduced', `step ${i + 1}'s picture is hidden in the plain list`)
  await ctx.close()
})

// ---------------------------------------------------------------- quote, photos, try it live, team (Task 7)
const photoMedia = {
  med_haldi01: { name: 'Haldi at home', kind: 'photo', width: 1600, height: 1200 },
  med_team01: { name: 'Our designers at work', kind: 'photo', width: 1600, height: 1200 },
  med_video01: { name: 'The studio', kind: 'video', width: 1280, height: 720 },
}
const sectionWith = (id, patch) => ({
  id,
  shown: true,
  words: {},
  photos: [],
  video: null,
  stickers: [],
  ...patch,
})
function seedWithMedia(settings) {
  execFileSync(
    'pnpm',
    [
      'exec',
      'wrangler',
      'kv',
      'key',
      'put',
      '--local',
      '--binding',
      'SITE_KV',
      'site:published',
      JSON.stringify({ version: 1, settings, media: photoMedia, publishedAt: new Date().toISOString() }),
    ],
    { cwd: siteDirHero, stdio: 'ignore' },
  )
}

check('quote', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await page.goto(BASE + '/', { waitUntil: 'load' })
  if ((await page.locator('[data-quote] [data-quote-line]').count()) !== 3)
    fail('quote', 'the quote does not have its three lines')
  await page.close()
})

check('photos-and-team', async () => {
  seedPublished(null)
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await page.goto(BASE + '/', { waitUntil: 'load' })
  if (await page.locator('#photos').count()) fail('photos-and-team', 'a Photos section shows with no photos')
  if (await page.locator('#team').count()) fail('photos-and-team', 'a Team section shows with no video')
  seedWithMedia({
    home: {
      sections: [
        sectionWith('photos', { photos: ['med_haldi01'] }),
        sectionWith('team', { photos: ['med_team01'], video: 'med_video01' }),
      ],
    },
  })
  try {
    await page.reload({ waitUntil: 'load' })
    const photos = page.locator('#photos')
    if (!(await photos.getByText('Haldi at home').count()))
      fail('photos-and-team', 'the photo has no caption')
    if (!(await photos.locator('img[alt="Haldi at home"]').count()))
      fail('photos-and-team', 'the photo has no alt text')
    const video = page.locator('#team video')
    if (!(await video.count())) fail('photos-and-team', 'no video in the Team section')
    else {
      const v = await video.evaluate((el) => ({
        muted: el.muted,
        poster: el.getAttribute('poster'),
        preload: el.preload,
        auto: el.autoplay,
      }))
      if (!v.muted) fail('photos-and-team', 'the team video is not muted')
      if (!v.poster?.includes('med_team01')) fail('photos-and-team', 'the team video has no poster')
      if (v.preload !== 'none' || v.auto)
        fail('photos-and-team', 'the team video loads before it is on screen')
    }
  } finally {
    seedPublished(null)
    await page.close()
  }
})

check('try-it-live', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await page.goto(BASE + '/', { waitUntil: 'load' })
  const demo = page.locator('#demo')
  const phone = demo.locator('.phone[role="img"]')
  // It starts on the first design in the list: the newest, Rosé Swan (5 Dec 2026).
  if ((await phone.getAttribute('aria-label').catch(() => null)) !== 'Rosé Swan design')
    fail('try-it-live', 'the phone does not start on Rosé Swan')
  await demo
    .locator('label', { hasText: 'Simple' })
    .click()
    .catch(() => fail('try-it-live', 'no Simple to pick'))
  if ((await phone.getAttribute('aria-label').catch(() => null)) !== 'Simple design')
    fail('try-it-live', 'picking Simple does not change the phone')
  const live = await demo
    .getByRole('link', { name: 'Open the live demo' })
    .getAttribute('href')
    .catch(() => null)
  if (live !== '/_demo/starter') fail('try-it-live', `"Open the live demo" goes to ${live}`)
  const use = await demo
    .getByRole('link', { name: 'Try it with your names' })
    .getAttribute('href')
    .catch(() => null)
  if (!use?.endsWith('/make?design=starter')) fail('try-it-live', `"Try it with your names" goes to ${use}`)
  await page.close()
})

// ---------------------------------------------------------------- reviews, couples, celebrations, promise (Task 8)
const couple = (id, permission, over = {}) => ({
  id,
  names: `Couple ${id}`,
  city: 'Kochi',
  kind: 'page',
  mediaId: null,
  pageUrl: `https://linksmyevent.com/${id}`,
  permission,
  ...over,
})

check('reviews-and-couples', async () => {
  seedPublished(null)
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await page.goto(BASE + '/', { waitUntil: 'load' })
  if (await page.locator('#reviews').count())
    fail('reviews-and-couples', 'Reviews show with no verified reviews')
  if (await page.locator('#couples').count())
    fail('reviews-and-couples', 'Real couples show with none shared')
  seedPublished({
    reviews: [review('a', 5), review('b', 4), review('c', 1, false)],
    couples: [couple('c1', true), couple('c2', true), couple('c3', true), couple('c4', false)],
  })
  try {
    await page.reload({ waitUntil: 'load' })
    const reviews = page.locator('#reviews [data-review]')
    if ((await reviews.count()) !== 2)
      fail('reviews-and-couples', `${await reviews.count()} reviews show, not the 2 verified`)
    for (let i = 0; i < (await reviews.count()); i++)
      if (!(await reviews.nth(i).getByText('Verified', { exact: true }).count()))
        fail('reviews-and-couples', 'a review has no Verified mark')
    const couples = page.locator('#couples [data-couple]')
    if ((await couples.count()) !== 3)
      fail('reviews-and-couples', `${await couples.count()} couples show, not the 3 with permission`)
    if (await page.locator('#couples').getByText('Couple c4').count())
      fail('reviews-and-couples', 'a couple without permission shows')
  } finally {
    seedPublished(null)
    await page.close()
  }
})

check('stickers-where-allowed', async () => {
  // Stored data that tries a sticker in the questions too: it must never draw there.
  const withStickers = (id, stickers) => ({ id, shown: true, words: {}, photos: [], video: null, stickers })
  seedPublished({
    home: {
      sections: [
        withStickers('hero', ['med_h1', 'med_h2']),
        withStickers('celebrations', ['med_c1', 'med_c2']),
        withStickers('promise', ['med_p1', 'med_p2']),
        withStickers('faq', ['med_f1']),
      ],
    },
  })
  try {
    for (const width of [1280, 390]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } })
      await page.goto(BASE + '/', { waitUntil: 'load' })
      const homes = await page.locator('[data-sticker]').evaluateAll((els) =>
        els.map((el) => {
          const sec = el.closest('section')
          return sec?.id || sec?.className.split(' ')[0] || 'none'
        }),
      )
      const where = [...new Set(homes)].sort()
      if (where.join(',') !== 'celebrations,hero,promise')
        fail('stickers-where-allowed', `stickers at ${width}px are in: ${where.join(', ') || 'nowhere'}`)
      const h2 = await page.locator('#promise h2').boundingBox()
      for (const box of await page
        .locator('#promise [data-sticker]:visible')
        .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON())))
        if (h2 && overlaps(box, h2))
          fail('stickers-where-allowed', `a promise sticker covers the words at ${width}px`)
      await page.close()
    }
  } finally {
    seedPublished(null)
  }
})

// ---------------------------------------------------------------- offers (build roadmap Part 3)
// The preview reads the site's local KV (apps/site/.wrangler/state): seed an offer, or remove it.
const siteDir = new URL('..', import.meta.url).pathname
function seedOffers(offers) {
  const args = offers
    ? ['kv', 'key', 'put', '--local', '--binding', 'SITE_KV', 'site:offers', JSON.stringify(offers)]
    : ['kv', 'key', 'delete', '--local', '--binding', 'SITE_KV', 'site:offers']
  execFileSync('pnpm', ['exec', 'wrangler', ...args], { cwd: siteDir, stdio: 'ignore' })
}
const hoursFromNow = (h) => new Date(Date.now() + h * 3_600_000).toISOString()
const testOffer = (over = {}) => ({
  id: 'ofr_checkui',
  name: 'Check offer',
  barLine: '30% off Plus and Pro for a year',
  popupTitle: '30% off Plus and Pro, for a whole year',
  popupWords: 'Every design, every function and unlimited replies.',
  popupMediaId: null,
  plusPct: 30,
  proPct: 30,
  startsAt: hoursFromNow(-1),
  endsAt: hoursFromNow(86),
  endedAt: null,
  show: { bar: true, popup: true, plans: true },
  ...over,
})

check('continue-bar', async () => {
  // "Continue where you left off" (Part 8d): only with a page saved on this device, and it never runs HTML.
  const context = await browser.newContext({ viewport: { width: 390, height: 800 } })
  const page = await context.newPage()
  await page.goto(BASE + '/pricing', { waitUntil: 'load' })
  const bar = page.locator('[data-continue]')
  if (await bar.isVisible()) fail('continue-bar', 'the bar shows with no saved page')
  await page.evaluate(() =>
    localStorage.setItem('lme.make', JSON.stringify({ primary: '<b>Anu</b>', secondary: 'Rahul' })),
  )
  for (const path of ['/pricing', '/']) {
    await page.goto(BASE + path, { waitUntil: 'load' })
    if (!(await bar.isVisible())) {
      fail('continue-bar', `no bar on ${path} with a saved page`)
      continue
    }
    const text = (await bar.textContent()) ?? ''
    if (!text.includes('Your page for <b>Anu</b> & Rahul is saved.'))
      fail('continue-bar', `reads "${text.trim()}"`)
    if (await bar.locator('b').count()) fail('continue-bar', 'the typed name became HTML')
    const href = await bar.locator('a').getAttribute('href')
    if (href !== '/account/make') fail('continue-bar', `the link goes to ${href}`)
    for (const sel of ['a', '[data-continue-close]']) {
      const box = await bar.locator(sel).boundingBox()
      if (!box || box.height < 44) fail('continue-bar', `${sel} is ${box?.height}px tall on ${path}`)
    }
    const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
    if (wide) fail('continue-bar', `the page scrolls sideways on ${path}`)
    // Nothing may sit on top of it (the header floats).
    const covered = await bar.locator('a').evaluate((a) => {
      const r = a.getBoundingClientRect()
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      return !top || !a.contains(top)
    })
    if (covered) fail('continue-bar', `something covers the bar on ${path}`)
  }
  await bar.locator('[data-continue-close]').click()
  if (await bar.isVisible()) fail('continue-bar', 'closing did not hide the bar')
  await page.reload({ waitUntil: 'load' })
  if (await bar.isVisible()) fail('continue-bar', 'the bar came back after a reload in the same visit')
  await context.close()
})

check('offer-bar', async () => {
  seedOffers([testOffer()])
  try {
    for (const path of ['/', '/pricing', '/templates']) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
      await page.addInitScript(() => localStorage.setItem('lme-offer-seen:ofr_checkui', '1'))
      await page.goto(BASE + path, { waitUntil: 'load' })
      const bar = page.locator('[data-offer-bar]')
      if (!(await bar.isVisible())) fail('offer-bar', `no offer bar on ${path}`)
      else {
        const first = await bar.locator('.offer-bar-time').textContent()
        if (!/Ends in\s+\d+d \d\d:\d\d:\d\d/.test(first ?? ''))
          fail('offer-bar', `countdown reads "${first}"`)
        const look = await bar.evaluate((b) => ({
          bg: getComputedStyle(b).backgroundImage,
          name: getComputedStyle(b.querySelector('strong')).color,
          pill: getComputedStyle(b.querySelector('.offer-bar-time')).backgroundColor,
        }))
        if (!look.bg.includes('rgb(253, 232, 215)'))
          fail('offer-bar', `the bar is ${look.bg}, not the light blush`)
        if (look.name !== 'rgb(169, 58, 10)') fail('offer-bar', `the offer name is ${look.name}`)
        if (look.pill !== 'rgb(255, 255, 255)') fail('offer-bar', `the countdown pill is ${look.pill}`)
        await page.waitForTimeout(1300)
        if ((await bar.locator('.offer-bar-time').textContent()) === first)
          fail('offer-bar', 'the countdown does not tick')
      }
      await page.close()
    }
  } finally {
    seedOffers(null)
  }
})

check('offer-popup', async () => {
  seedOffers([testOffer()])
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
    const page = await ctx.newPage()
    await page.goto(BASE + '/', { waitUntil: 'load' })
    const dialog = page.getByRole('dialog', { name: '30% off Plus and Pro, for a whole year' })
    await dialog.waitFor({ timeout: 5000 }).catch(() => fail('offer-popup', 'no pop-up on the first visit'))
    if (!(await dialog.getByText('₹2,800').isVisible())) fail('offer-popup', 'no Plus offer price ₹2,800')
    await dialog.getByRole('button', { name: 'Not now' }).click()
    await page.reload({ waitUntil: 'load' })
    await page.waitForTimeout(1500)
    if (await dialog.isVisible()) fail('offer-popup', 'the pop-up came back after Not now')
    await page.locator('[data-offer-bar] button[aria-haspopup="dialog"]').click()
    if (!(await dialog.isVisible())) fail('offer-popup', 'the bar does not open the pop-up')
    await page.keyboard.press('Escape')
    await ctx.close()
  } finally {
    seedOffers(null)
  }
})

check('offer-ended', async () => {
  seedOffers([testOffer({ startsAt: hoursFromNow(-48), endsAt: hoursFromNow(-1) })])
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
    await page.goto(BASE + '/', { waitUntil: 'load' })
    await page.waitForTimeout(1500)
    if (await page.locator('[data-offer-bar]').count())
      fail('offer-ended', 'an ended offer still shows its bar')
    if (
      await page
        .getByRole('dialog')
        .isVisible()
        .catch(() => false)
    )
      fail('offer-ended', 'an ended offer opens a pop-up')
    const top = await page
      .locator('header')
      .first()
      .evaluate((h) => h.getBoundingClientRect().top)
    if (top > 30) fail('offer-ended', `the header starts ${top}px down: an empty gap where the bar was`)
    await page.close()
  } finally {
    seedOffers(null)
  }
})

// ---------------------------------------------------------------- try first (build roadmap Part 4)
check('start-free', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await page.goto(BASE + '/', { waitUntil: 'load' })
  const href = (selector) =>
    page
      .locator(selector)
      .first()
      .getAttribute('href')
      .catch(() => null)
  for (const [where, selector] of [
    ['the header', 'header.header a.start'],
    ['the hero', 'section.hero a.start'],
    ['the Free plan', 'a.cta-free'],
  ]) {
    const to = await href(selector)
    if (!to?.endsWith('/account/make')) fail('start-free', `"Start free" in ${where} goes to ${to}`)
  }
  const plus = await href('a.cta-plus')
  if (!plus?.endsWith('/signup?plan=plus')) fail('start-free', `the Plus plan goes to ${plus}`)
  await page.close()
})

// ---------------------------------------------------------------- header and footer (build roadmap Part 3)
check('header-menus', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await page.goto(BASE + '/', { waitUntil: 'load' })
  const nav = page.getByRole('navigation', { name: 'Main' })
  for (const [name, link] of [
    ['Designs', 'Weddings'],
    ['Plans', 'Compare plans'],
    ['Help', 'How it works'],
  ]) {
    const btn = nav.getByRole('button', { name })
    await btn.focus()
    await page.keyboard.press('Enter')
    const panel = page.locator(`#${await btn.getAttribute('aria-controls')}`)
    if ((await btn.getAttribute('aria-expanded')) !== 'true')
      fail('header-menus', `${name} is not marked open`)
    if (!(await panel.getByRole('link', { name: link }).first().isVisible()))
      fail('header-menus', `${name} has no "${link}"`)
    await page.keyboard.press('Escape')
    if (await panel.isVisible()) fail('header-menus', `Escape does not close ${name}`)
    if (!(await btn.evaluate((b) => b === document.activeElement)))
      fail('header-menus', `focus did not return to ${name}`)
  }
  // With a mouse: moving onto the button opens the menu, and the click that follows keeps it open.
  const designs = nav.getByRole('button', { name: 'Designs' })
  await designs.click()
  await page.waitForTimeout(200)
  if (!(await page.locator('#menu-designs').isVisible()))
    fail('header-menus', 'a click on Designs leaves its menu closed')
  await page.close()
})

check('header-shrink', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await page.goto(BASE + '/', { waitUntil: 'load' })
  const name = page.locator('header [data-part="my"]').first()
  if (!(await name.isVisible())) fail('header-shrink', 'no name at the top')
  await page.mouse.wheel(0, 600)
  await page.waitForTimeout(600)
  const width = await page
    .locator('header .wordmark')
    .first()
    .evaluate((w) => w.getBoundingClientRect().width)
  if (width > 2) fail('header-shrink', `the name is still ${width}px wide after scrolling`)
  await page.close()
})

check('phone-menu', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await page.goto(BASE + '/', { waitUntil: 'load' })
  const btn = page.getByRole('button', { name: 'Menu' })
  await btn.click()
  const menu = page.locator(`#${await btn.getAttribute('aria-controls')}`)
  if (!(await menu.getByRole('link', { name: 'Pricing' }).isVisible()))
    fail('phone-menu', 'the menu has no Pricing link')
  await page.keyboard.press('Escape')
  if (await menu.isVisible()) fail('phone-menu', 'Escape does not close the menu')
  if (!(await btn.evaluate((b) => b === document.activeElement)))
    fail('phone-menu', 'focus did not return to Menu')
  await page.close()
})

check('footer', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await page.goto(BASE + '/', { waitUntil: 'load' })
  const footer = page.locator('footer').last()
  const bg = await footer.evaluate((f) => getComputedStyle(f).backgroundColor)
  if (bg !== 'rgb(255, 241, 230)') fail('footer', `the footer is ${bg}, not light peach`)
  if ((await footer.getAttribute('data-variant')) !== 'full')
    fail('footer', 'the home page does not have the full footer')
  const fill = await footer.locator('[data-part="links"]').first().getAttribute('fill')
  if (fill !== '#5A2A10') fail('footer', `the name in the footer is ${fill}, not cocoa`)
  const heading = await footer
    .locator('h2')
    .first()
    .evaluate((h) => getComputedStyle(h).color)
  if (heading !== 'rgb(194, 65, 12)') fail('footer', `column headings are ${heading}, not orange`)
  if (await footer.getByText(/festival/i).count()) fail('footer', 'the footer still names festivals')
  const small = await browser.newPage({ viewport: { width: 390, height: 800 } })
  await small.goto(BASE + '/pricing', { waitUntil: 'load' })
  const compact = small.locator('footer').last()
  if ((await compact.getAttribute('data-variant')) !== 'compact')
    fail('footer', 'pricing does not have the compact footer')
  for (const name of ['Designs', 'Pricing', 'Ideas', 'Help', 'Privacy', 'Terms'])
    if (!(await compact.getByRole('link', { name, exact: true }).count()))
      fail('footer', `compact footer has no ${name}`)
  const low = await compact
    .locator('nav a')
    .evaluateAll((as) => Math.min(...as.map((a) => a.getBoundingClientRect().height)))
  if (low < 44) fail('footer', `a compact footer link is ${low}px tall`)
  await small.close()
  const hrefs = await footer
    .locator('a[href^="/"]')
    .evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute('href')))])
  for (const href of hrefs) {
    // The account is its own Worker, not part of this preview.
    if (href.startsWith('/account')) continue
    const res = await fetch(BASE + href.split('#')[0])
    if (res.status >= 400) fail('footer', `${href} answers ${res.status}`)
  }
  await page.close()
})

/** The name next to the logo is the drawn wordmark (owner, 30 Nov 2026): paths, never the Fraunces font. */
check('wordmark', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const fonts = []
  page.on('request', (r) => {
    if (/fraunces/i.test(r.url())) fonts.push(r.url())
  })
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
  if (!(await page.locator('header [data-part="my"]').count()))
    fail('wordmark', 'the header has no drawn wordmark')
  if (!(await page.locator('footer [data-part="my"]').count()))
    fail('wordmark', 'the footer has no drawn wordmark')
  if (fonts.length) fail('wordmark', `the page loads Fraunces: ${fonts[0]}`)
  await page.close()
})

// ---------------------------------------------------------------- pricing, questions, motion, width (Task 9)
check('plans-offer', async () => {
  for (const path of ['/', '/pricing']) {
    seedOffers(null)
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    await page.goto(BASE + path, { waitUntil: 'load' })
    const plus = page.locator('[data-plan="plus"]')
    if (await plus.locator('s:visible').count())
      fail('plans-offer', `${path}: a struck price shows with no offer`)
    if (!(await plus.getByText('₹4,000', { exact: true }).first().isVisible()))
      fail('plans-offer', `${path}: Plus yearly is not a plain ₹4,000 with no offer`)
    seedOffers([testOffer()])
    try {
      await page.addInitScript(() => localStorage.setItem('lme-offer-seen:ofr_checkui', '1'))
      await page.reload({ waitUntil: 'load' })
      const struck =
        (await plus
          .locator('s:visible')
          .first()
          .textContent()
          .catch(() => '')) ?? ''
      if (!struck.includes('₹4,000')) fail('plans-offer', `${path}: Plus yearly does not strike ₹4,000`)
      if (!(await plus.getByText('₹2,800', { exact: true }).first().isVisible()))
        fail('plans-offer', `${path}: no offer price ₹2,800`)
      if (!(await plus.getByText('Save ₹1,200').first().isVisible()))
        fail('plans-offer', `${path}: no "Save ₹1,200"`)
      if (!(await page.locator('[data-offer-strip]').first().isVisible()))
        fail('plans-offer', `${path}: no offer strip with the plans`)
    } finally {
      seedOffers(null)
      await page.close()
    }
  }
})

check('faq-keyboard', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await page.goto(BASE + '/', { waitUntil: 'load' })
  const items = page.locator('#questions details')
  const n = await items.count()
  if (!n) fail('faq-keyboard', 'no questions')
  for (let i = 0; i < n; i++) {
    const d = items.nth(i)
    const was = await d.evaluate((el) => el.open)
    await d.locator('summary').focus()
    await page.keyboard.press('Enter')
    if ((await d.evaluate((el) => el.open)) === was)
      fail('faq-keyboard', `question ${i + 1} does not ${was ? 'close' : 'open'} with Enter`)
    await page.keyboard.press('Enter')
    if ((await d.evaluate((el) => el.open)) !== was)
      fail('faq-keyboard', `question ${i + 1} does not ${was ? 'open' : 'close'} again with Enter`)
  }
  await page.close()
})

check('reduced-motion-still', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' })
  const page = await ctx.newPage()
  await page.goto(BASE + '/', { waitUntil: 'load' })
  await page.waitForTimeout(1500)
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 700) {
      scrollTo(0, y)
      await new Promise((r) => setTimeout(r, 60))
    }
  })
  await page.waitForTimeout(800)
  const running = await page.evaluate(() =>
    document
      .getAnimations()
      .filter((a) => a.playState === 'running')
      .map(
        (a) =>
          `${a.animationName || a.constructor.name} on ${a.effect?.target?.className || a.effect?.target?.tagName}`,
      ),
  )
  if (running.length)
    fail(
      'reduced-motion-still',
      `still moving with reduced motion: ${[...new Set(running)].slice(0, 5).join('; ')}`,
    )
  await ctx.close()
})

check('narrow-long-words', async () => {
  const headline = 'Celebrate every single moment with one lovely page for all'
  const line =
    'A long offer line that goes on: 30% off Plus and Pro for a whole year, only this wedding season'
  seedPublished({
    home: {
      sections: [{ id: 'hero', shown: true, words: { headline }, photos: [], video: null, stickers: [] }],
    },
  })
  seedOffers([testOffer({ barLine: line.slice(0, 90) })])
  try {
    for (const path of ['/', '/pricing']) {
      const page = await browser.newPage({ viewport: { width: 375, height: 800 } })
      await page.addInitScript(() => localStorage.setItem('lme-offer-seen:ofr_checkui', '1'))
      await page.goto(BASE + path, { waitUntil: 'load' })
      const sw = await page.evaluate(() => document.documentElement.scrollWidth)
      if (sw > 375) fail('narrow-long-words', `${path} is ${sw}px wide at 375px with long words`)
      await page.close()
    }
  } finally {
    seedPublished(null)
    seedOffers(null)
  }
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
// Astro 7 keeps its preview server running in the background: stop the one this run started.
if (preview) {
  spawnSync('pnpm', ['exec', 'astro', 'preview', 'stop'], {
    cwd: new URL('..', import.meta.url).pathname,
    stdio: 'ignore',
  })
  preview.kill()
}
if (failures.length) {
  console.error(`\n${failures.length} problem(s):\n  ` + failures.join('\n  '))
  process.exit(1)
}
console.log('\n✓ UI checks passed')
