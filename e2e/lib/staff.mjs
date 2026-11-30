/**
 * Signs the seeded super admin (admin@linksmyevent.com) into admin with a fresh 2-step setup, for e2e
 * scripts (plan 2026-11-30-website-settings). Mirrors the steps in e2e/admin-flow.mjs.
 */
import { execFileSync } from 'node:child_process'
import { createHmac } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { latestCode } from './couple.mjs'

export const ADMIN = process.env.ADMIN_URL ?? 'http://localhost:5174'
export const API = process.env.API_URL ?? 'http://localhost:8787'

/** RFC 6238 code, like the staff member's authenticator app. */
export function totp(base32, now = Date.now()) {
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

export async function signInStaff(page, log) {
  execFileSync(
    'pnpm',
    [
      'exec',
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
    { cwd: new URL('../../workers/api', import.meta.url).pathname, stdio: 'ignore' },
  )
  await page.goto(ADMIN)
  await page.waitForURL(/\/signin/)
  const start = readFileSync(log, 'utf8').length
  await page.fill('input[type=email]', 'admin@linksmyevent.com')
  await page.click('text=Email me a code')
  await page.waitForSelector('text=Check your email')
  await page.fill('input[autocomplete="one-time-code"]', await latestCode(log, start))
  await page.waitForURL(/\/two-step/)
  await page.getByRole('button', { name: 'Start' }).click()
  await page.click('text=Can’t scan? Show the key')
  const secret = (await page.textContent('.key-box code')).replace(/\s/g, '')
  await page.fill('input[autocomplete="one-time-code"]', totp(secret))
  await page.waitForSelector('h1:has-text("Good")')
}
