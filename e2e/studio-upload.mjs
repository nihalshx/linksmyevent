/**
 * Design uploads in admin (plan 2026-11-29-studio-upload), end to end with the local stack:
 *   node e2e/with-stack.mjs node e2e/studio-upload.mjs
 *
 * A designer's new design (a copy of Simple) is checked with `pnpm template:check` on "their computer",
 * zipped, uploaded in admin (ten checks, three from the designer's report), reviewed on the page server
 * with another sample couple and width, renamed and published. A zip without the report is turned away.
 */
import { createHmac } from 'node:crypto'
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'

const ADMIN = process.env.ADMIN_URL ?? 'http://localhost:5174'
const LOG = process.env.API_LOG
const root = new URL('..', import.meta.url).pathname
if (!LOG) throw new Error('Set API_LOG to the API dev server log (node e2e/with-stack.mjs runs it)')

const started = Date.now()
const step = (msg) => console.log(`${((Date.now() - started) / 1000).toFixed(1).padStart(5)}s  ${msg}`)
const fail = (msg) => {
  console.error(`FAIL: ${msg}`)
  process.exitCode = 1
}
function totp(base32, now = Date.now()) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let bits = ''
  for (const ch of base32.replace(/[\s=]/g, '').toUpperCase())
    bits += alphabet.indexOf(ch).toString(2).padStart(5, '0')
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)))
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 30_000)))
  const h = createHmac('sha1', key).update(counter).digest()
  const o = h[h.length - 1] & 15
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, '0')
}
async function latestCode(after) {
  for (let i = 0; i < 40; i++) {
    const m = [
      ...readFileSync(LOG, 'utf8')
        .slice(after)
        .matchAll(/sign-in code is (\d{3}) (\d{3})/g),
    ].at(-1)
    if (m) return m[1] + m[2]
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('no sign-in code in the API log')
}

// ---- the designer's computer: a new design, checked, then zipped ----
const id = `e2e-garden-${Date.now().toString(36)}`
const work = mkdtempSync(join(tmpdir(), 'lme-studio-'))
const dir = join(work, id)
cpSync(join(root, 'packages/template-kit/template'), dir, { recursive: true })
const manifest = JSON.parse(readFileSync(join(dir, 'template.json'), 'utf8'))
writeFileSync(
  join(dir, 'template.json'),
  JSON.stringify({ ...manifest, id, name: 'E2E Garden', version: '0.0.1' }, null, 2),
)
execFileSync('pnpm', ['template:check', dir], {
  cwd: root,
  stdio: 'ignore',
  env: { ...process.env, CHROME_PATH: process.env.CHROME_PATH ?? '/opt/pw-browsers/chromium' },
})
const zip = join(work, `${id}.zip`)
execFileSync('zip', ['-qr', zip, id], { cwd: work })
const noReport = join(work, 'no-report.zip')
execFileSync('zip', ['-qr', noReport, id, '-x', `${id}/check-report.json`], { cwd: work })
step(`design ${id} checked and zipped on the designer's computer`)

// Local dev data only: the seeded super admin starts without 2-step login.
execFileSync(
  'npx',
  [
    'wrangler',
    'd1',
    'execute',
    'DB',
    '--local',
    '--persist-to',
    '../../.wrangler/state',
    '--command',
    "update staff set two_factor_enabled = 0, totp_secret = null, totp_last_step = null where id = 'stf_seedadmin001'",
  ],
  { cwd: join(root, 'workers/api'), stdio: 'ignore' },
)

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1366, height: 900 } })
try {
  await page.goto(ADMIN)
  await page.waitForURL(/\/signin/)
  const logStart = readFileSync(LOG, 'utf8').length
  await page.fill('input[type=email]', 'admin@linksmyevent.com')
  await page.click('text=Email me a code')
  await page.fill('input[autocomplete="one-time-code"]', await latestCode(logStart))
  await page.waitForURL(/\/two-step/)
  await page.click('button:has-text("Start")')
  await page.click('text=Can’t scan? Show the key')
  const secret = (await page.textContent('.key-box code')).replace(/\s/g, '')
  await page.fill('input[autocomplete="one-time-code"]', totp(secret))
  await page.waitForSelector('h1:has-text("Good")')
  step('signed in to admin with 2-step login')

  // ---- upload ----
  await page.goto(`${ADMIN}/designs`)
  await page.getByRole('link', { name: 'Upload a design' }).click()
  await page.waitForURL(/\/designs\/upload/)
  await page.getByLabel('Design zip').setInputFiles(noReport)
  await page.getByRole('button', { name: 'Upload and check' }).click()
  await page
    .getByText('Run pnpm check before zipping, so the report is inside.')
    .waitFor({ timeout: 20_000 })
    .catch(() => fail('a zip without the report was not turned away with the right words'))
  await page.getByLabel('Design zip').setInputFiles(zip)
  await page.getByRole('button', { name: 'Upload and check' }).click()
  await page.getByText(`Sent for review: E2E Garden 0.0.1`).waitFor({ timeout: 30_000 })
  const rows = await page.locator('.report-row').count()
  const fromDesigner = await page.locator('.report-row', { hasText: 'from the designer’s check' }).count()
  if (rows !== 10 || fromDesigner !== 3)
    fail(`upload shows ${rows} checks, ${fromDesigner} from the designer`)
  if (process.env.SHOTS)
    await page.screenshot({ path: join(process.env.SHOTS, 'studio-upload.png'), fullPage: true })
  step('uploaded: ten checks, three from the designer’s check, sent for review')

  // ---- review ----
  await page.getByRole('link', { name: 'Review it' }).click()
  await page.waitForURL(new RegExp(`/designs/${id}/review`))
  const frame = page.locator('iframe.review-frame')
  await frame.waitFor()
  const src = () => frame.getAttribute('src')
  if (!(await src())?.includes(`/_demo/${id}?version=0.0.1`)) fail(`preview frame is ${await src()}`)
  await page.getByLabel('Sample couple').selectOption('long-names.json')
  if (!(await src())?.includes('sample=long-names.json'))
    fail('changing the sample did not change the preview')
  await page.getByRole('button', { name: 'Tablet' }).click()
  if ((await frame.evaluate((f) => f.getBoundingClientRect().width)) !== 768)
    fail('Tablet is not 768 px wide')
  await page
    .frameLocator('iframe.review-frame')
    .getByText('Anantha', { exact: false })
    .first()
    .waitFor({ timeout: 15_000 })
    .catch(() => fail('the preview did not show the long-names sample'))
  if (process.env.SHOTS)
    await page.screenshot({ path: join(process.env.SHOTS, 'studio-review.png'), fullPage: true })
  step('previewed on the page server with another sample and width')

  await page.getByLabel('Name', { exact: true }).fill('E2E Garden Party')
  await page.getByRole('button', { name: 'Save details' }).click()
  await page.getByText('Details saved').waitFor()
  await page.getByRole('button', { name: 'Publish 0.0.1' }).click()
  await page.locator('dialog[open]').getByRole('button', { name: 'Publish' }).click()
  await page.getByText('E2E Garden Party 0.0.1 is live for couples.').waitFor()
  await page.goto(`${ADMIN}/designs`)
  const card = page.locator('.card.design', { hasText: id })
  await card
    .getByText('Live for couples')
    .waitFor({ timeout: 10_000 })
    .catch(() => fail('the design is not live after publishing'))
  step('renamed and published from the review screen')
} catch (err) {
  fail(err instanceof Error ? err.message : String(err))
  await page.screenshot({ path: join(root, '.wrangler/studio-failure.png'), fullPage: true }).catch(() => {})
} finally {
  await browser.close()
}
if (!process.exitCode) console.log('Studio upload flow passed')
