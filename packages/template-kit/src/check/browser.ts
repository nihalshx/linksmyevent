import { existsSync } from 'node:fs'
import { startPreview } from '../preview'
import { sampleNames } from '../samples'
import { result, type CheckResult } from './types'

import type { Browser } from 'playwright-core'

/** Chromium for the browser checks and template tests, or null when none is installed. */
export async function launchBrowser(port?: number): Promise<Browser | null> {
  const { chromium } = await import('playwright-core')
  const args = ['--no-sandbox', ...(port ? [`--remote-debugging-port=${port}`] : [])]
  const candidates = [
    process.env.CHROME_PATH,
    '/opt/pw-browsers/chromium/chrome-linux/chrome',
    '/opt/pw-browsers/chromium',
  ]
  for (const executablePath of candidates) {
    if (!executablePath || !existsSync(executablePath)) continue
    try {
      return await chromium.launch({ executablePath, args })
    } catch {
      /* try the next one */
    }
  }
  for (const options of [{}, { channel: 'chrome' }]) {
    try {
      return await chromium.launch({ ...options, args })
    } catch {
      /* not installed */
    }
  }
  return null
}

// Google Fonts may be unreachable on a designer's network or in CI; that is not the template's fault.
const ignorable = (text: string) =>
  /fonts\.(googleapis|gstatic)\.com|ERR_TUNNEL|ERR_NAME_NOT_RESOLVED|net::ERR_/i.test(text)

/** Messages for pages that scroll sideways on a phone (the page is wider than the screen). */
export function sidewaysProblems(
  measures: { sample: string; scrollWidth: number; width: number }[],
): string[] {
  return measures
    .filter((m) => m.scrollWidth > m.width)
    .map(
      (m) =>
        `No sideways scroll on phones: with ${m.sample} the page is ${m.scrollWidth} px wide on a ${m.width} px screen`,
    )
}

/**
 * What fails check 7: accessibility under 90. The speed score is only shown: no design is held back for its
 * size or speed, as the design team looks after quality (owner, 5 Dec 2026).
 */
export function lighthouseProblems(_performance: number, accessibility: number): string[] {
  return accessibility < 90 ? [`Accessibility ${accessibility} (needs 90)`] : []
}

/** 7 (Lighthouse), 9 (reduced motion) and 10 (phone width) need a real browser. */
export async function browserChecks(dir: string, options: { lighthouse: boolean }): Promise<CheckResult[]> {
  const debugPort = 9300 + Math.floor(Math.random() * 500)
  const browser = await launchBrowser(debugPort)
  if (!browser) {
    const msg = ['No Chrome or Chromium found. Set CHROME_PATH to run this check.']
    return [
      { id: 7, name: 'Lighthouse mobile', status: 'skip', messages: msg },
      { id: 9, name: 'Works with reduced motion', status: 'skip', messages: msg },
      { id: 10, name: 'No sideways scroll on phones', status: 'skip', messages: msg },
    ]
  }
  const { server, port } = await startPreview(dir, 0, { quiet: true })
  const base = `http://localhost:${port}`
  try {
    // ---- 9: reduced motion and normal motion both load without errors ----
    const motionProblems: string[] = []
    for (const reducedMotion of ['reduce', 'no-preference'] as const) {
      for (const sample of sampleNames()) {
        const context = await browser.newContext({ reducedMotion, viewport: { width: 390, height: 844 } })
        const page = await context.newPage()
        const errors: string[] = []
        page.on('pageerror', (e) => errors.push(e.message))
        page.on('console', (m) => m.type() === 'error' && !ignorable(m.text()) && errors.push(m.text()))
        await page.goto(`${base}/render?sample=${sample}&intro=1`, { waitUntil: 'load' })
        await page.waitForTimeout(600)
        for (const e of errors) motionProblems.push(`${sample} (${reducedMotion}): ${e}`)
        if (reducedMotion === 'reduce') {
          const moving = await page.evaluate(
            () => document.querySelectorAll('.lme-curtain, .lme-envelope, .lme-petals, .lme-word').length,
          )
          if (moving)
            motionProblems.push(`${sample}: animations ran although the guest asked for reduced motion`)
          const hidden = await page.evaluate(
            () =>
              [...document.querySelectorAll<HTMLElement>('[data-anim]')].filter(
                (el) => getComputedStyle(el).opacity === '0',
              ).length,
          )
          if (hidden)
            motionProblems.push(`${sample}: ${hidden} element(s) stay invisible with reduced motion`)
        }
        await context.close()
      }
    }
    const motion = result(9, 'Works with reduced motion', motionProblems)

    // ---- 10: nothing pokes out sideways on a small phone (360 px), with any sample ----
    const measures: { sample: string; scrollWidth: number; width: number }[] = []
    for (const sample of sampleNames()) {
      const width = 360
      const context = await browser.newContext({ reducedMotion: 'reduce', viewport: { width, height: 780 } })
      const page = await context.newPage()
      await page.goto(`${base}/render?sample=${sample}`, { waitUntil: 'load' })
      await page.waitForTimeout(300)
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth)
      measures.push({ sample, scrollWidth, width })
      await context.close()
    }
    const phone = result(10, 'No sideways scroll on phones', sidewaysProblems(measures))

    // ---- 7: Lighthouse mobile: accessibility >= 90; the speed score is shown, never a limit ----
    let lh: CheckResult
    if (!options.lighthouse) {
      lh = { id: 7, name: 'Lighthouse mobile', status: 'skip', messages: ['Skipped with --no-lighthouse'] }
    } else {
      const { default: lighthouse } = await import('lighthouse')
      const run = await lighthouse(`${base}/render?sample=wedding-5-functions.json`, {
        port: debugPort,
        output: 'json',
        logLevel: 'error',
        onlyCategories: ['performance', 'accessibility'],
      })
      const perf = Math.round((run?.lhr.categories.performance?.score ?? 0) * 100)
      const a11y = Math.round((run?.lhr.categories.accessibility?.score ?? 0) * 100)
      const problems = lighthouseProblems(perf, a11y)
      const failing = Object.values(run?.lhr.audits ?? {})
        .filter((a) => a.score !== null && a.score < 0.9 && a.scoreDisplayMode === 'binary')
        .map((a) => a.title)
      lh = result(
        7,
        `Lighthouse mobile (performance ${perf}, accessibility ${a11y})`,
        problems,
        problems.length ? failing.slice(0, 6) : [],
      )
      if (lh.status === 'warn') lh.status = 'pass'
    }
    return [lh, motion, phone]
  } finally {
    await browser.close()
    server.close()
  }
}
