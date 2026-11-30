// Checks a finished build of the account (served at linksmyevent.com/account through the site's
// Worker, build roadmap Part 1). Run after `vite build` and `finish-build.mjs`; exits 1 on a problem.
import { existsSync, readFileSync, readdirSync } from 'node:fs'

const dist = new URL('../dist/', import.meta.url)
const problems = []
const read = (path) => readFileSync(new URL(path, dist), 'utf8')

if (!existsSync(new URL('account/index.html', dist))) {
  problems.push('dist/account/index.html is missing: the account must be built under /account.')
} else {
  const html = read('account/index.html')
  // The assets server answers unknown paths with the root index.html (single-page fallback).
  if (!existsSync(new URL('index.html', dist)))
    problems.push('dist/index.html is missing (the fallback copy).')
  else if (read('index.html') !== html) problems.push('dist/index.html differs from dist/account/index.html.')
  for (const [, url] of html.matchAll(/\b(?:src|href)="(\/[^"]*)"/g)) {
    if (!url.startsWith('/account/')) problems.push(`index.html links ${url}, outside /account/.`)
  }
  const assets = new URL('account/assets/', dist)
  for (const name of existsSync(assets) ? readdirSync(assets) : []) {
    if (!/\.(js|css)$/.test(name)) continue
    const text = readFileSync(new URL(name, assets), 'utf8')
    for (const root of ['"/signin/', '"/brand/', '"/fonts/']) {
      if (text.includes(root)) problems.push(`${name} links a public file from the root (${root}…).`)
    }
  }
}

if (!existsSync(new URL('_headers', dist))) problems.push('dist/_headers is missing.')
else {
  const headers = read('_headers')
  for (const rule of ['/account/assets/*', '/account/fonts/*']) {
    if (!headers.split('\n').includes(rule)) problems.push(`dist/_headers has no rule for ${rule}.`)
  }
}

if (problems.length) {
  console.error(`The account build is not ready for /account:\n- ${problems.join('\n- ')}`)
  process.exit(1)
}
console.log('dist: the account is built for /account')
