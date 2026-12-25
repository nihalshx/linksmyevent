#!/usr/bin/env node
/**
 * Before deploying (task 1.25): is everything filled in for this environment?
 *   node scripts/preflight.mjs staging|production
 * Checks every wrangler.toml for placeholder IDs and keys, and, when CLOUDFLARE_API_TOKEN is set,
 * that each worker's secrets exist. Problems stop the deploy; warnings are printed.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { businessFactNotes } from './business-facts.mjs'
import { mapsKeyNotes } from './maps-key.mjs'
import { razorpayKeyProblems, razorpayPlanNotes } from './razorpay-keys.mjs'

const target = process.argv[2]
if (target !== 'staging' && target !== 'production') {
  console.error('Usage: node scripts/preflight.mjs staging|production')
  process.exit(2)
}
const root = join(import.meta.dirname, '..')

const WORKERS = [
  {
    dir: 'workers/api',
    secrets: [
      'BETTER_AUTH_SECRET',
      'IP_HASH_SALT',
      'STAFF_SECRET_KEY',
      'RESEND_API_KEY',
      'TURNSTILE_SECRET_KEY',
    ],
    optional: {
      SENTRY_DSN: 'errors won’t reach Sentry',
      GOOGLE_CLIENT_ID: 'no “Continue with Google”',
      GOOGLE_CLIENT_SECRET: 'no “Continue with Google”',
      RAZORPAY_KEY_ID: 'payments stay closed',
      RAZORPAY_KEY_SECRET: 'payments stay closed',
      RAZORPAY_WEBHOOK_SECRET: 'a payment made after the window is closed starts the plan up to a day late',
      CF_ANALYTICS_TOKEN: 'couples see no visit counts (token with “Account Analytics: Read”)',
    },
  },
  { dir: 'workers/render', secrets: [], optional: { SENTRY_DSN: 'errors won’t reach Sentry' } },
  { dir: 'apps/admin', secrets: [], optional: {} },
  { dir: 'apps/site', secrets: [], optional: {} },
  { dir: 'apps/app', secrets: [], optional: {} },
]

// Placeholders that only weaken something on staging (admin still needs the email code and 2-step login).
// For production they stop the deploy.
const SOFT = {
  ACCESS_: 'the admin panel isn’t behind Cloudflare Access yet',
  // Staging uses Cloudflare's always-pass test key so automatic tests can sign in (owner, 4 Dec 2026).
  TURNSTILE_SITE_KEY: 'the bot check is Cloudflare’s test key, which lets everyone through',
}

const problems = []
const warnings = []

/** Names of the secrets set on a worker, or null if Wrangler can't tell (not deployed yet). */
function listSecrets(dir) {
  try {
    const out = execFileSync('npx', ['wrangler', 'secret', 'list', '--env', target, '--format', 'json'], {
      cwd: join(root, dir),
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    return JSON.parse(out.slice(out.indexOf('['))).map((s) => s.name)
  } catch {
    return null
  }
}

/** The lines of one environment's sections in a wrangler.toml. */
function envSection(toml, env = target) {
  const out = []
  let inside = false
  for (const line of toml.split('\n')) {
    const header = line.match(/^\s*\[\[?env\.([a-z]+)/)
    if (header) inside = header[1] === env
    else if (/^\s*\[/.test(line)) inside = false
    if (inside) out.push(line)
  }
  return out
}

for (const w of WORKERS) {
  const file = join(root, w.dir, 'wrangler.toml')
  const lines = envSection(readFileSync(file, 'utf8'))
  if (!lines.length) problems.push(`${w.dir}/wrangler.toml has no [env.${target}] section`)
  for (const line of lines) {
    const m = line.match(/^\s*([A-Za-z_]+)\s*=\s*"([^"]*(?:REPLACE_|00000000)[^"]*)"/)
    if (!m) continue
    const soft = Object.entries(SOFT).find(([prefix]) => m[1].startsWith(prefix))
    const what = `${w.dir}/wrangler.toml [env.${target}] ${m[1]} = "${m[2]}"`
    // On staging this only weakens something. Production never goes out with it missing.
    if (soft && target !== 'production') warnings.push(`${what}: ${soft[1]}`)
    else if (soft) problems.push(`${what}: ${soft[1]}`)
    else problems.push(`${what} is a placeholder`)
  }
}

/** The plain `NAME = "value"` settings in one environment's sections. */
function envVars(lines) {
  const vars = {}
  for (const line of lines) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*"([^"]*)"/)
    if (m) vars[m[1]] = m[2]
  }
  return vars
}

// Plans are sold by the year only (owner, 14 Dec 2026): a monthly plan id that is set warns.
{
  const apiToml = readFileSync(join(root, 'workers/api/wrangler.toml'), 'utf8')
  const plans = razorpayPlanNotes(
    target,
    envVars(envSection(apiToml)),
    envVars(envSection(apiToml, 'staging')),
  )
  problems.push(...plans.problems.map((p) => `workers/api: ${p}`))
  warnings.push(...plans.warnings.map((w) => `workers/api: ${w}`))
}

// Live maps on guest pages need the Google Maps key.
{
  const notes = mapsKeyNotes(
    target,
    envVars(envSection(readFileSync(join(root, 'workers/render/wrangler.toml'), 'utf8'))),
  )
  problems.push(...notes.problems.map((p) => `workers/render: ${p}`))
  warnings.push(...notes.warnings.map((w) => `workers/render: ${w}`))
}

// Who runs the business: the law asks for it on the website before we take payments.
{
  const facts = JSON.parse(readFileSync(join(root, 'apps/site/src/content/business.json'), 'utf8'))
  const notes = businessFactNotes(target, facts)
  problems.push(...notes.problems)
  warnings.push(...notes.warnings)
}

if (process.env.CLOUDFLARE_API_TOKEN) {
  for (const w of WORKERS) {
    const wanted = [...w.secrets, ...Object.keys(w.optional)]
    if (!wanted.length) continue
    const have = listSecrets(w.dir)
    if (!have) {
      warnings.push(`${w.dir}: couldn’t list secrets (first deploy?)`)
      continue
    }
    for (const s of w.secrets)
      if (!have.includes(s))
        problems.push(`${w.dir}: secret ${s} is not set (wrangler secret put ${s} --env ${target})`)
    for (const [s, why] of Object.entries(w.optional))
      if (!have.includes(s)) warnings.push(`${w.dir}: ${s} is not set, so ${why}`)
  }
} else {
  warnings.push('CLOUDFLARE_API_TOKEN isn’t set here, so secrets weren’t checked')
}

// Payments: production never runs with a test key, staging never with a live one. The key id is the public
// half of the key; give it to this check as RAZORPAY_KEY_ID (the API itself refuses the wrong kind too).
if (process.env.RAZORPAY_KEY_ID)
  problems.push(...razorpayKeyProblems(target, process.env.RAZORPAY_KEY_ID).map((p) => `workers/api: ${p}`))
else warnings.push('RAZORPAY_KEY_ID isn’t given here, so the kind of Razorpay key wasn’t checked')

for (const w of warnings) console.log(`warning  ${w}`)
for (const p of problems) console.log(`PROBLEM  ${p}`)
console.log(
  problems.length
    ? `\n${problems.length} problem${problems.length === 1 ? '' : 's'}: fix before deploying to ${target} (docs/07-launch.md).`
    : `\nReady to deploy to ${target}.`,
)
process.exitCode = problems.length ? 1 : 0
