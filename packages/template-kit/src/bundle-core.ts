/**
 * A design's files (path → bytes) into the bundle stored in KV as tpl:<id>@<version>. No file system, so the
 * API can read an uploaded zip with the same rules as `pnpm template:upload` (bundle.ts reads a folder).
 */
import { TemplateManifestSchema, type TemplateBundle } from '@linksmyevent/renderer'

export type DesignFiles = Record<string, Uint8Array>

const TEXT = new Set(['.liquid', '.css', '.js', '.json', '.svg', '.txt', '.md'])
const MIME: Record<string, string> = {
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.css': 'text/css',
  '.js': 'text/javascript',
}

const extOf = (path: string) => {
  const name = path.slice(path.lastIndexOf('/') + 1)
  const dot = name.lastIndexOf('.')
  return dot > 0 ? name.slice(dot).toLowerCase() : ''
}

export function mimeFor(path: string) {
  return MIME[extOf(path)] ?? 'application/octet-stream'
}

/** Hidden files and folders (.DS_Store, .git), node_modules and macOS zip clutter are never part of a design. */
export const ignoredPath = (path: string) =>
  path.split('/').some((part) => part.startsWith('.') || part === 'node_modules' || part === '__MACOSX')

const utf8 = new TextDecoder('utf-8', { fatal: false, ignoreBOM: true })
export const textOf = (bytes: Uint8Array) => utf8.decode(bytes)

export function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000)
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}

export function bundleFromFiles(files: DesignFiles): TemplateBundle {
  const manifestBytes = files['template.json']
  if (!manifestBytes) throw new Error('template.json is missing')
  const manifest = TemplateManifestSchema.parse(JSON.parse(textOf(manifestBytes)))
  const out: Record<string, string> = {}
  const assets: TemplateBundle['assets'] = {}
  for (const path of Object.keys(files).sort()) {
    if (ignoredPath(path) || path === 'CLAUDE.md' || path === 'README.md') continue
    const bytes = files[path]!
    if (path.startsWith('assets/')) assets[path] = { mime: mimeFor(path), base64: toBase64(bytes) }
    else if (TEXT.has(extOf(path))) out[path] = textOf(bytes)
  }
  return { manifest, files: out, assets }
}
