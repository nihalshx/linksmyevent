/**
 * A design's films (the opening film, owner, 25 Dec 2026) are megabytes. In the KV bundle they would be read
 * and parsed with every guest page, so they are kept in file storage (R2) at tpl/<id>@<version>/<path> and the
 * bundle keeps only where. Whoever saves a bundle calls splitStored and puts the files it returns.
 */
import type { TemplateBundle } from './manifest'

export interface StoredFile {
  key: string
  mime: string
  bytes: Uint8Array
}

const isFilm = (mime: string) => mime.startsWith('video/')

export const storedKey = (id: string, version: string, path: string) => `tpl/${id}@${version}/${path}`

/** The bundle without its films, and the films to put in storage. The bundle given is not changed. */
export function splitStored(bundle: TemplateBundle): { bundle: TemplateBundle; stored: StoredFile[] } {
  const stored: StoredFile[] = []
  const assets: TemplateBundle['assets'] = {}
  for (const [path, asset] of Object.entries(bundle.assets)) {
    if (!isFilm(asset.mime) || asset.stored) {
      assets[path] = asset
      continue
    }
    const bytes = Uint8Array.from(atob(asset.base64), (ch) => ch.charCodeAt(0))
    const key = storedKey(bundle.manifest.id, bundle.manifest.version, path)
    stored.push({ key, mime: asset.mime, bytes })
    assets[path] = { mime: asset.mime, base64: '', stored: { key, size: bytes.length } }
  }
  return { bundle: { ...bundle, assets }, stored }
}
