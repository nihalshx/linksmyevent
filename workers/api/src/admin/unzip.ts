import { unzipSync } from 'fflate'
import { ignoredPath, type DesignFiles } from '@linksmyevent/template-kit/server'

/**
 * Upload limits. Designs themselves have no size limit (owner, 5 Dec 2026); these only keep one upload inside
 * the Worker's 128 MB of memory, where the zip, its files and their encoded copy all sit at once.
 */
export const LIMITS = { zipBytes: 20 * 1024 * 1024, files: 300, unzippedBytes: 30 * 1024 * 1024 }
export const TOO_BIG = 'The zip is over 20 MB. Make the films or pictures smaller.'

const unsafe = (name: string) =>
  name.startsWith('/') || name.includes('\\') || /^[a-z]:/i.test(name) || name.split('/').includes('..')

/**
 * A design zip into its files (path → bytes). A zip made from the folder itself ("celeste/template.json")
 * loses that one top folder. Hidden files, node_modules and macOS clutter are left out.
 */
export function unzipDesign(bytes: Uint8Array): { files: DesignFiles } | { problem: string } {
  if (bytes.byteLength > LIMITS.zipBytes) return { problem: TOO_BIG }
  let total = 0
  let count = 0
  let bad: string | null = null
  let entries: Record<string, Uint8Array>
  try {
    entries = unzipSync(bytes, {
      filter: (f) => {
        if (f.name.endsWith('/')) return false
        if (unsafe(f.name)) bad ??= f.name
        total += f.originalSize
        count++
        return !bad && total <= LIMITS.unzippedBytes && count <= LIMITS.files
      },
    })
  } catch {
    return { problem: 'That file is not a zip we can open. Zip the design folder and try again.' }
  }
  if (bad) return { problem: `The zip has a file outside the design folder: ${bad}` }
  if (count > LIMITS.files) return { problem: `The zip has more than ${LIMITS.files} files.` }
  if (total > LIMITS.unzippedBytes)
    return { problem: 'The design is over 30 MB unzipped. Make the films or pictures smaller.' }
  const names = Object.keys(entries).filter((n) => !ignoredPath(n))
  const top = names[0]?.split('/')[0]
  const oneFolder = !entries['template.json'] && top && names.every((n) => n.startsWith(`${top}/`))
  const files: DesignFiles = {}
  for (const name of names) files[oneFolder ? name.slice(top!.length + 1) : name] = entries[name]!
  return { files }
}
