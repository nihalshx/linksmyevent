/**
 * Checks the coming-soon Worker before it is deployed: node workers/coming-soon/check.mjs
 * It shows "Coming soon" on every path, keeps out of search engines, and says nothing about the product.
 */
import assert from 'node:assert/strict'
import worker from './index.js'

const get = (path, method = 'GET') => worker.fetch(new Request(`https://linksmyevent.com${path}`, { method }))

for (const path of ['/', '/pricing', '/account', '/signin', '/priya-rahul']) {
  const res = await get(path)
  assert.equal(res.status, 200, path)
  assert.match(res.headers.get('content-type'), /text\/html/)
  assert.equal(res.headers.get('x-robots-tag'), 'noindex, nofollow')
  const html = await res.text()
  assert.match(html, /<h1>Coming soon<\/h1>/)
  assert.match(html, /aria-label="Linksmyevent"/)
  // Nothing about what we are building.
  for (const word of [
    'wedding',
    'rsvp',
    'guest',
    'invitation',
    'invite',
    'event page',
    'price',
    'sign in',
    'free',
    'plus',
    'design',
  ])
    assert.ok(
      !html
        .toLowerCase()
        .replace(/<[^>]*d="[^"]*"/g, '')
        .includes(word),
      `"${word}" on ${path}`,
    )
}
assert.equal((await get('/', 'POST')).status, 405)
assert.equal((await get('/', 'HEAD')).status, 200)
assert.equal(await (await get('/robots.txt')).text(), 'User-agent: *\nAllow: /\n')
console.log('Coming soon passed')
