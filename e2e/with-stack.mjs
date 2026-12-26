/**
 * Runs a command with the local stack up: prepares the local data (`pnpm dev:data`), starts the API
 * (8787), render (8788), couple app (5173) and admin (5174) dev servers, waits until all four answer,
 * runs the command with API_LOG pointing at the API log, then stops the servers.
 *
 *   node e2e/with-stack.mjs node e2e/couple-flow.mjs
 *   pnpm e2e:stack node e2e/admin-flow.mjs
 */
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, openSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = new URL('..', import.meta.url).pathname
const command = process.argv.slice(2)
if (!command.length) {
  console.error('Usage: node e2e/with-stack.mjs <command…>')
  process.exit(2)
}

const logs = join(root, '.wrangler')
mkdirSync(logs, { recursive: true })
const API_LOG = join(logs, 'e2e-api.log')

// Local servers only. Wrangler misreads long NO_PROXY lists (CIDR ranges, wildcards) and then sends
// requests for its own local R2 through an outside proxy, so keep the list short and plain here.
const local = 'localhost,127.0.0.1,::1,.localhost'
const env = { ...process.env, NO_PROXY: local, no_proxy: local }

const data = spawnSync('pnpm', ['dev:data'], { cwd: root, env, stdio: ['ignore', 'ignore', 'inherit'] })
if (data.status !== 0) {
  console.error('pnpm dev:data failed')
  process.exit(1)
}
// The starter kit is not published (Simple is gone, owner 26 Dec 2026); here it is the tests' plain design.
const kit = JSON.parse(readFileSync(join(root, 'packages/template-kit/template/template.json'), 'utf8'))
const offered = spawnSync(
  'pnpm',
  [
    ...['exec', 'wrangler', 'd1', 'execute', 'DB', '--local', '--persist-to', join(root, '.wrangler/state')],
    '--command',
    `INSERT INTO templates (id, slug, name, occasions, tags, tier, status, current_version, created_at) VALUES ('tpl_starter', 'starter', 'Starter kit', '["wedding","engagement","anniversary"]', '[]', 'free', 'published', '${kit.version}', '${new Date().toISOString()}') ON CONFLICT(slug) DO UPDATE SET name = excluded.name, status = 'published', current_version = excluded.current_version`,
  ],
  { cwd: join(root, 'workers/api'), env, stdio: ['ignore', 'ignore', 'inherit'] },
)
if (offered.status !== 0) {
  console.error('the starter kit could not be offered')
  process.exit(1)
}

const servers = [
  ['@linksmyevent/api', 8787, API_LOG],
  ['@linksmyevent/render', 8788, join(logs, 'e2e-render.log')],
  ['@linksmyevent/app', 5173, join(logs, 'e2e-app.log')],
  ['@linksmyevent/admin', 5174, join(logs, 'e2e-admin.log')],
].map(([pkg, port, log]) => {
  const out = openSync(log, 'w')
  // Own process group, so stopping it also stops wrangler/vite children.
  const child = spawn('pnpm', ['--filter', pkg, 'dev'], {
    cwd: root,
    env,
    detached: true,
    stdio: ['ignore', out, out],
  })
  return { pkg, port, log, child }
})

const stop = () => {
  for (const s of servers) {
    try {
      process.kill(-s.child.pid, 'SIGTERM')
    } catch {
      // already gone
    }
  }
}
process.on('SIGINT', () => {
  stop()
  process.exit(130)
})

async function answers(port) {
  try {
    await fetch(`http://localhost:${port}/`, { signal: AbortSignal.timeout(2000) })
    return true
  } catch {
    return false
  }
}

let code = 1
try {
  const deadline = Date.now() + 120_000
  for (const s of servers) {
    while (!(await answers(s.port))) {
      if (s.child.exitCode !== null) throw new Error(`${s.pkg} stopped; see ${s.log}`)
      if (Date.now() > deadline) throw new Error(`${s.pkg} did not answer on ${s.port}; see ${s.log}`)
      await new Promise((r) => setTimeout(r, 500))
    }
  }
  const run = spawnSync(command[0], command.slice(1), {
    cwd: root,
    stdio: 'inherit',
    env: { ...env, API_LOG },
  })
  code = run.status ?? 1
} catch (e) {
  console.error(e.message)
} finally {
  stop()
}
process.exit(code)
