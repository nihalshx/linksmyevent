#!/usr/bin/env node
/**
 * Put every Worker secret in place for one environment, before or after the first deploy (task 1.25).
 *   pnpm secrets staging      (then: pnpm secrets production)
 *
 * - Our own keys (BETTER_AUTH_SECRET, IP_HASH_SALT, STAFF_SECRET_KEY) are generated here and sent
 *   straight to Cloudflare. Nobody sees or copies them.
 * - Keys from your accounts (Resend, Sentry, Turnstile, Google) are asked for with hidden typing.
 *   Press Enter to skip one for now and run this again later.
 * - A secret that is already set is never replaced: a new BETTER_AUTH_SECRET would sign everyone
 *   out, and a new STAFF_SECRET_KEY would lock the team out of 2-step login.
 * - If a Worker doesn't exist yet, Wrangler creates an empty one with its name; the first deploy
 *   replaces the code and keeps the secrets.
 *
 * Needs `npx wrangler login` (or CLOUDFLARE_API_TOKEN). Values are passed to Wrangler on stdin,
 * never as arguments, so they don't show in the process list or shell history.
 */
import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { join } from 'node:path'
import { createInterface } from 'node:readline'

const target = process.argv[2]
if (target !== 'staging' && target !== 'production') {
  console.error('Usage: pnpm secrets staging|production')
  process.exit(2)
}
const root = join(import.meta.dirname, '..')
// Tests point this at a stand-in; normally it's Wrangler from the repo.
const WRANGLER = process.env.LME_WRANGLER ? [process.env.LME_WRANGLER] : ['npx', 'wrangler']
const NAMES = {
  api: target === 'production' ? 'lme-api' : 'lme-api-staging',
  render: target === 'production' ? 'lme-render' : 'lme-render-staging',
}

function wrangler(dir, args, input) {
  const [cmd, ...pre] = WRANGLER
  return execFileSync(cmd, [...pre, ...args], {
    cwd: join(root, dir),
    encoding: 'utf8',
    input,
    stdio: ['pipe', 'pipe', 'pipe'],
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
  })
}

function existing(dir) {
  try {
    const out = wrangler(dir, ['secret', 'list', '--env', target, '--format', 'json'])
    return new Set(JSON.parse(out.slice(out.indexOf('['))).map((s) => s.name))
  } catch {
    return new Set() // the Worker doesn't exist yet
  }
}

/** Hidden typing in a terminal; plain lines when piped (tests). One reader for every question. */
const rl = createInterface({
  input: process.stdin,
  output: process.stdout,
  terminal: Boolean(process.stdin.isTTY),
})
let hiding = false
if (process.stdin.isTTY) {
  rl._writeToOutput = (s) => {
    if (!hiding) process.stdout.write(s)
    else if (s.includes('\n') || s.includes('\r')) process.stdout.write('\n')
    else process.stdout.write('•')
  }
}
const lines = []
const waiting = []
if (!process.stdin.isTTY) rl.on('line', (line) => (waiting.length ? waiting.shift()(line) : lines.push(line)))
function ask(question) {
  if (!process.stdin.isTTY) {
    process.stdout.write(question + '\n')
    return new Promise((resolve) =>
      lines.length ? resolve(lines.shift().trim()) : waiting.push((l) => resolve(l.trim())),
    )
  }
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      hiding = false
      resolve(answer.trim())
    })
    hiding = true
  })
}

// ---- signed in?
try {
  const who = wrangler('workers/api', ['whoami'])
  if (/not authenticated/i.test(who)) throw new Error()
} catch {
  console.error('Sign in to Cloudflare first: npx wrangler login')
  process.exit(1)
}

const have = { api: existing('workers/api'), render: existing('workers/render') }
const generated = () => randomBytes(32).toString('base64')

const plan = [
  { dir: 'workers/api', worker: 'api', name: 'BETTER_AUTH_SECRET', make: generated },
  { dir: 'workers/api', worker: 'api', name: 'IP_HASH_SALT', make: generated },
  { dir: 'workers/api', worker: 'api', name: 'STAFF_SECRET_KEY', make: generated },
  { dir: 'workers/api', worker: 'api', name: 'RESEND_API_KEY', prompt: 'Resend API key (re_…)' },
  { dir: 'workers/api', worker: 'api', name: 'TURNSTILE_SECRET_KEY', prompt: 'Turnstile secret key' },
  {
    dir: 'workers/api',
    worker: 'api',
    name: 'SENTRY_DSN',
    prompt: 'Sentry DSN (https://…ingest…sentry.io/…)',
  },
  { dir: 'workers/render', worker: 'render', name: 'SENTRY_DSN', prompt: 'Sentry DSN', reuse: 'SENTRY_DSN' },
  { dir: 'workers/api', worker: 'api', name: 'GOOGLE_CLIENT_ID', prompt: 'Google client ID (optional)' },
  {
    dir: 'workers/api',
    worker: 'api',
    name: 'GOOGLE_CLIENT_SECRET',
    prompt: 'Google client secret (optional)',
  },
]

console.log(`Secrets for ${target} (${NAMES.api}, ${NAMES.render}). Press Enter to skip one for now.\n`)
const typed = {}
const done = []
const skipped = []
for (const step of plan) {
  const where = NAMES[step.worker]
  if (have[step.worker].has(step.name)) {
    console.log(`= ${step.name} on ${where}: already set, left as it is`)
    continue
  }
  const value = step.make
    ? step.make()
    : step.reuse && typed[step.reuse]
      ? typed[step.reuse]
      : await ask(`${step.prompt}: `)
  if (!value) {
    skipped.push(`${step.name} on ${where}`)
    continue
  }
  if (step.prompt) typed[step.name] = value
  try {
    wrangler(step.dir, ['secret', 'put', step.name, '--env', target], value)
    done.push(step.name)
    console.log(`✓ ${step.name} on ${where}${step.make ? ' (generated)' : ''}`)
  } catch (error) {
    // Wrangler's errors never contain the value.
    console.error(
      `✗ ${step.name} on ${where}: ${String(error.stderr || error.message)
        .trim()
        .split('\n')
        .slice(-3)
        .join(' ')}`,
    )
    process.exitCode = 1
  }
}

rl.close()
console.log(
  `\n${done.length} set${skipped.length ? `, ${skipped.length} skipped: ${skipped.join(', ')}` : ''}.`,
)
if (typed.SENTRY_DSN || have.api.has('SENTRY_DSN')) {
  console.log(
    'Also add the Sentry DSN in GitHub: Settings → Secrets and variables → Actions → Variables → SENTRY_DSN (a variable, not a secret).',
  )
}
console.log(
  `Check everything with: pnpm preflight ${target} (with CLOUDFLARE_API_TOKEN set, it checks secrets too).`,
)
