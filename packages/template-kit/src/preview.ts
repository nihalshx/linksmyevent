import { readFileSync, readdirSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { eventPageHeaders, icsFile } from '@linksmyevent/renderer'
import { build } from 'esbuild'
import { buildBundle } from './bundle'
import { renderLocal } from './local-render'
import { PHOTOS_DIR, loadSample, sampleNames } from './samples'

const PAGE_RUNTIME = join(import.meta.dirname, '..', '..', '..', 'workers', 'render', 'runtime', 'page.ts')

function latestChange(dir: string): number {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .reduce((max, e) => Math.max(max, statSync(join(e.parentPath, e.name)).mtimeMs), 0)
}

/** The same two files the render worker serves: /_lme/page.js and /_lme/motion.js. */
export async function pageScript() {
  const common = { bundle: true, format: 'esm', write: false, minify: true } as const
  const [page, motion] = await Promise.all([
    build({
      ...common,
      entryPoints: [PAGE_RUNTIME],
      plugins: [
        {
          name: 'motion-next-to-me',
          setup: (b) =>
            b.onResolve({ filter: /^@linksmyevent\/motion$/ }, () => ({
              path: './motion.js',
              external: true,
            })),
        },
      ],
    }),
    build({ ...common, entryPoints: [join(import.meta.dirname, '..', '..', 'motion', 'src', 'index.ts')] }),
  ])
  return { page: page.outputFiles[0]!.text, motion: motion.outputFiles[0]!.text }
}

function shell(templateName: string, palettes: { id: string; name: string }[]) {
  const options = (items: string[]) => items.map((i) => `<option>${i}</option>`).join('')
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${templateName} preview</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
body{margin:0;font:14px system-ui,sans-serif;background:#e9ece9;color:#0b0f0d}
header{position:sticky;top:0;display:flex;flex-wrap:wrap;gap:10px;align-items:center;padding:10px 14px;background:#fff;border-bottom:1px solid #dde2df;z-index:1}
label{display:flex;gap:6px;align-items:center;font-weight:600}select,button{font:inherit;padding:6px 8px;border-radius:8px;border:1px solid #c9d0cc;background:#fff}
main{display:grid;place-items:start center;padding:24px}iframe{border:0;background:#fff;box-shadow:0 20px 50px rgba(0,0,0,.15);border-radius:18px;height:calc(100vh - 110px)}
</style></head><body><header><strong>${templateName}</strong>
<label>Sample <select id="sample">${options(sampleNames())}</select></label>
<label>Palette <select id="palette">${palettes.map((p) => `<option value="${p.id}">${p.name}</option>`).join('')}</select></label>
<label>Width <select id="width"><option>360</option><option selected>390</option><option>768</option><option>1280</option></select></label>
<label><input type="checkbox" id="intro"> Opening animation</label>
<button id="open">Open full page</button></header>
<main><iframe id="frame" title="Template preview"></iframe></main>
<script>
const $=(id)=>document.getElementById(id);const frame=$('frame');
const url=()=>'/render?sample='+encodeURIComponent($('sample').value)+'&palette='+$('palette').value+($('intro').checked?'&intro=1':'');
const apply=()=>{frame.style.width=$('width').value+'px';frame.src=url()};
['sample','palette','width','intro'].forEach((id)=>$(id).addEventListener('change',apply));
$('open').onclick=()=>open(url());apply();
let v=0;setInterval(async()=>{const n=+(await (await fetch('/__version')).text());if(v&&n!==v)frame.contentWindow.location.reload();v=n},1000);
</script></body></html>`
}

/**
 * The preview's sample guests for `?g=`: `sampleguest` (no reply yet), `repliedguest` (coming to the
 * first function with two people), `htmlguest` (a name with markup, shown as text), `longguest` (a very
 * long name). Real tokens are 8 to 24 letters and digits, so these are too.
 * Any other token is a link that has changed.
 */
export function sampleGuest(token: string) {
  const name = {
    sampleguest: 'Anjali Nair',
    repliedguest: 'Anjali Nair',
    htmlguest: "<b>Ravi</b> O'Brien",
    longguest: 'Anantha Padmanabhan Venkataraman and family',
  }[token]
  if (!name) return null
  if (token !== 'repliedguest') return { name, reply: null }
  const content = loadSample('wedding-5-functions.json')
  const asking = content.functions.filter((f) => f.rsvpEnabled)
  return {
    name,
    reply: {
      attending: 'yes',
      guestCount: 2,
      food: content.rsvp.foodOptions[0] ?? null,
      functions: asking.map((f, i) => ({ functionId: f.id, attending: i === 0 })),
    },
  }
}

/** `pnpm dev` in the starter kit: preview a template folder with every sample file, hot reload. */
export async function startPreview(dir: string, port = 5190, options: { quiet?: boolean } = {}) {
  let script = await pageScript()
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost')
    const send = (status: number, type: string, body: string | Buffer) => {
      res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' })
      res.end(body)
    }
    try {
      const bundle = buildBundle(dir)
      if (url.pathname === '/')
        return send(200, 'text/html; charset=utf-8', shell(bundle.manifest.name, bundle.manifest.palettes))
      if (url.pathname === '/favicon.ico') return send(204, 'image/x-icon', '')
      if (url.pathname === '/__version') return send(200, 'text/plain', String(latestChange(dir)))
      if (url.pathname === '/render') {
        const content = loadSample(url.searchParams.get('sample') ?? 'wedding-5-functions.json')
        const html = renderLocal(bundle, content, {
          origin: `http://${req.headers.host ?? 'localhost'}`,
          palette: url.searchParams.get('palette') ?? undefined,
          intro: url.searchParams.has('intro'),
        })
        // The same headers as live pages, so CSP problems show up in the preview too.
        res.writeHead(200, { ...eventPageHeaders(), 'Cache-Control': 'no-store' })
        return res.end(html)
      }
      if (url.pathname === '/_lme/page.js' || url.pathname === '/_lme/motion.js') {
        if (url.searchParams.has('rebuild')) script = await pageScript()
        return send(200, 'text/javascript', url.pathname.endsWith('page.js') ? script.page : script.motion)
      }
      if (url.pathname.startsWith('/_t/')) {
        const path = url.pathname.split('/').slice(3).join('/')
        if (path === 'script.js' && bundle.files['script.js'])
          return send(200, 'text/javascript', bundle.files['script.js'])
        const asset = bundle.assets[path]
        return asset
          ? send(200, asset.mime, Buffer.from(asset.base64, 'base64'))
          : send(404, 'text/plain', 'Not found')
      }
      const photo = url.pathname.match(/^\/_m\/[^/]+\/(med_[A-Za-z0-9_-]+)\/(400|800|1600)\.webp$/)
      if (photo) return send(200, 'image/webp', readFileSync(join(PHOTOS_DIR, photo[1]!, `${photo[2]}.webp`)))
      const ics = url.pathname.match(/^\/_ics\/[^/]+\/(fn_[A-Za-z0-9_-]+)\.ics$/)
      if (ics) {
        const content = loadSample('wedding-5-functions.json')
        const fn = content.functions.find((f) => f.id === ics[1])
        return fn
          ? send(200, 'text/calendar', icsFile(content, fn, `http://${req.headers.host ?? 'localhost'}/`))
          : send(404, 'text/plain', 'Not found')
      }
      if (url.pathname === '/_guest' && req.method === 'POST') {
        // Sample guests for `?g=` (docs/03-template-spec.md, greeting for personal links).
        const chunks: Buffer[] = []
        for await (const chunk of req) chunks.push(chunk as Buffer)
        const { token } = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') as { token?: string }
        const answer = sampleGuest(token ?? '')
        return answer
          ? send(200, 'application/json', JSON.stringify(answer))
          : send(
              404,
              'application/json',
              JSON.stringify({
                error: {
                  code: 'not_found',
                  message: 'This link has changed. Ask the couple for their new link.',
                },
              }),
            )
      }
      if (url.pathname === '/_rsvp' && req.method === 'POST') {
        return send(
          200,
          'application/json',
          JSON.stringify({ ok: true, message: 'Thank you! (Preview: nothing was saved.)' }),
        )
      }
      send(404, 'text/plain', 'Not found')
    } catch (err) {
      send(
        500,
        'text/plain; charset=utf-8',
        `Template error:\n\n${err instanceof Error ? err.message : String(err)}`,
      )
    }
  })
  await new Promise<void>((resolve) => server.listen(port, resolve))
  const address = server.address()
  const actual = typeof address === 'object' && address ? address.port : port
  if (!options.quiet) console.log(`Preview: http://localhost:${actual}  (template: ${dir})`)
  return { server, port: actual }
}
