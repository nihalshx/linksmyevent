/**
 * The built site as Cloudflare sends it, for Lighthouse CI (lighthouserc.cjs). `astro preview` sends pages and
 * scripts uncompressed, while Cloudflare compresses them (Brotli or gzip) on the way to the phone, so Lighthouse
 * would weigh a page several times heavier than a guest downloads it and wait longer for it. This starts
 * `astro preview` on a side port and serves it on PORT (default 4321), compressing text the same way.
 * Pictures and fonts are already compressed and pass through unchanged.
 *   node scripts/preview-compressed.mjs
 */
import { spawn } from 'node:child_process'
import http from 'node:http'
import { brotliCompressSync, constants, gzipSync } from 'node:zlib'

const PORT = Number(process.env.PORT ?? 4321)
const INNER = PORT + 1
const TEXT = /^(text\/|application\/(javascript|json|xml|manifest\+json)|image\/svg\+xml)/

// --ignore-lock keeps it in the foreground, tied to this script, even beside another preview server.
const astro = spawn('pnpm', ['exec', 'astro', 'preview', '--port', String(INNER), '--ignore-lock'], {
  stdio: 'inherit',
})
const stop = () => {
  astro.kill()
  process.exit(0)
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
astro.on('exit', (code) => process.exit(code ?? 1))

/** Waits for astro preview to answer (it takes a few seconds to start). */
async function ready() {
  for (let i = 0; i < 120; i++) {
    const ok = await new Promise((resolve) => {
      http
        .get({ port: INNER, path: '/robots.txt' }, (r) => {
          r.resume()
          resolve(true)
        })
        .on('error', () => resolve(false))
    })
    if (ok) return
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error(`astro preview did not start on port ${INNER}`)
}

/** Brotli when the browser takes it (Chrome does), as Cloudflare sends; gzip otherwise. */
function encode(body, accept) {
  if (/\bbr\b/.test(accept))
    return ['br', brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 4 } })]
  if (/\bgzip\b/.test(accept)) return ['gzip', gzipSync(body)]
  return [null, body]
}

await ready()
http
  .createServer((req, res) => {
    const headers = { ...req.headers }
    delete headers['accept-encoding']
    const up = http.request({ port: INNER, path: req.url, method: req.method, headers }, (r) => {
      const chunks = []
      r.on('data', (c) => chunks.push(c))
      r.on('end', () => {
        const out = { ...r.headers }
        if (req.method === 'HEAD') {
          res.writeHead(r.statusCode ?? 502, out)
          res.end()
          return
        }
        delete out['content-length']
        delete out['transfer-encoding']
        let body = Buffer.concat(chunks)
        if (TEXT.test(String(r.headers['content-type'] ?? '')) && body.length > 1024) {
          const [enc, packed] = encode(body, String(req.headers['accept-encoding'] ?? ''))
          if (enc) {
            out['content-encoding'] = enc
            out.vary = out.vary ? `${out.vary}, Accept-Encoding` : 'Accept-Encoding'
            body = packed
          }
        }
        out['content-length'] = String(body.length)
        res.writeHead(r.statusCode ?? 502, out)
        res.end(body)
      })
    })
    up.on('error', () => {
      res.writeHead(502)
      res.end()
    })
    req.pipe(up)
  })
  .listen(PORT, () => console.log(`Compressed preview at http://localhost:${PORT}`))
