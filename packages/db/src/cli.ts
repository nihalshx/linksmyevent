/**
 * Running Wrangler against local dev, staging or production, for our own command-line tools
 * (design upload, staff, feature flags). Node only: never imported by a Worker.
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export { sqlValue } from './sql'

export type Target = 'local' | 'staging' | 'production'
const API_DIR = join(import.meta.dirname, '..', '..', '..', 'workers', 'api')

/** `--env staging` / `--env production`; local dev data otherwise. */
export function targetFrom(argv: string[]): Target {
  const i = argv.indexOf('--env')
  const value = i >= 0 ? argv[i + 1] : 'local'
  if (value !== 'local' && value !== 'staging' && value !== 'production') {
    throw new Error(`Unknown --env "${value}". Use staging or production (or leave it out for local dev).`)
  }
  return value
}

/** The arguments after the command, without --env and its value. */
export function plainArgs(argv: string[]) {
  const i = argv.indexOf('--env')
  return i >= 0 ? [...argv.slice(0, i), ...argv.slice(i + 2)] : argv
}

const where = (target: Target) =>
  target === 'local' ? ['--local', '--persist-to', '../../.wrangler/state'] : ['--remote', '--env', target]

function wrangler(args: string[]) {
  return execFileSync('npx', ['wrangler', ...args], {
    cwd: API_DIR,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
  })
}

function withTempFile<T>(name: string, body: string, use: (path: string) => T): T {
  const dir = mkdtempSync(join(tmpdir(), 'lme-'))
  try {
    const file = join(dir, name)
    writeFileSync(file, body)
    return use(file)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/** Rows from one SELECT. */
export function d1Query<T>(target: Target, sql: string): T[] {
  const out = wrangler(['d1', 'execute', 'DB', '--json', '--command', sql, ...where(target)])
  const parsed = JSON.parse(out.slice(out.indexOf('['))) as { results: T[] }[]
  return parsed[0]?.results ?? []
}

/** Run SQL statements (one transaction per file, as Wrangler does). */
export function d1Run(target: Target, sql: string) {
  withTempFile('change.sql', sql, (file) =>
    wrangler(['d1', 'execute', 'DB', '--file', file, '--yes', ...where(target)]),
  )
}

export function kvPut(target: Target, key: string, value: string) {
  withTempFile('value.json', value, (file) =>
    wrangler(['kv', 'key', 'put', key, '--path', file, '--binding', 'KV', ...where(target)]),
  )
}

const BUCKETS: Record<string, string> = {
  local: 'lme-media-dev',
  staging: 'lme-media-staging',
  production: 'lme-media',
}

/** Put one file in file storage (R2): a design's film, which is too big for KV. */
export function r2Put(target: Target, key: string, bytes: Uint8Array, contentType: string) {
  const dir = mkdtempSync(join(tmpdir(), 'lme-r2-'))
  const file = join(dir, 'file.bin')
  try {
    writeFileSync(file, bytes)
    wrangler([
      'r2',
      'object',
      'put',
      `${BUCKETS[target]}/${key}`,
      '--file',
      file,
      '--content-type',
      contentType,
      ...(target === 'local' ? ['--local', '--persist-to', '../../.wrangler/state'] : ['--remote']),
    ])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

export function kvExists(target: Target, key: string) {
  try {
    wrangler(['kv', 'key', 'get', key, '--binding', 'KV', ...where(target)])
    return true
  } catch {
    return false
  }
}
