import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import type { TemplateBundle } from '@linksmyevent/renderer'
import { bundleFromFiles, ignoredPath, type DesignFiles } from './bundle-core'

export { mimeFor } from './bundle-core'

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    if (name.startsWith('.') || name === 'node_modules') return []
    const path = join(dir, name)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })
}

/** Every file in a design folder, by its path inside the folder (forward slashes). */
export function readDirFiles(dir: string): DesignFiles {
  const files: DesignFiles = {}
  for (const file of walk(dir)) {
    const path = relative(dir, file).split(sep).join('/')
    if (!ignoredPath(path)) files[path] = new Uint8Array(readFileSync(file))
  }
  return files
}

/** Read a template folder into the bundle stored in KV as tpl:<id>@<version>. */
export function buildBundle(dir: string): TemplateBundle {
  return bundleFromFiles(readDirFiles(dir))
}
