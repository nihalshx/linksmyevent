import { readFileSync, readdirSync, statSync } from 'node:fs'
import { extname, join, relative, sep } from 'node:path'
import { TemplateManifestSchema, type TemplateBundle } from '@linksmyevent/renderer'

const TEXT = new Set(['.liquid', '.css', '.js', '.json', '.svg', '.txt', '.md'])
const MIME: Record<string, string> = {
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
  '.css': 'text/css',
  '.js': 'text/javascript',
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    if (name.startsWith('.') || name === 'node_modules') return []
    const path = join(dir, name)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })
}

export function mimeFor(path: string) {
  return MIME[extname(path).toLowerCase()] ?? 'application/octet-stream'
}

/** Read a template folder into the bundle stored in KV as tpl:<id>@<version>. */
export function buildBundle(dir: string): TemplateBundle {
  const manifest = TemplateManifestSchema.parse(JSON.parse(readFileSync(join(dir, 'template.json'), 'utf8')))
  const files: Record<string, string> = {}
  const assets: TemplateBundle['assets'] = {}
  for (const file of walk(dir)) {
    const path = relative(dir, file).split(sep).join('/')
    if (path === 'CLAUDE.md' || path === 'README.md') continue
    if (path.startsWith('assets/')) {
      assets[path] = { mime: mimeFor(path), base64: readFileSync(file).toString('base64') }
    } else if (TEXT.has(extname(path))) {
      files[path] = readFileSync(file, 'utf8')
    }
  }
  return { manifest, files, assets }
}
