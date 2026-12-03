import { readCsv } from './csv'
import { MAX_FILE_BYTES, SheetError, type Table } from './table'
import { readXlsx } from './xlsx-read'

/** UTF-16 text by hand (some runtimes only know utf-8 and utf-16le labels). */
function utf16(bytes: Uint8Array, littleEndian: boolean): string {
  let out = ''
  for (let i = 2; i + 1 < bytes.length; i += 2)
    out += String.fromCharCode(
      littleEndian ? bytes[i]! | (bytes[i + 1]! << 8) : (bytes[i]! << 8) | bytes[i + 1]!,
    )
  return out
}

/**
 * Any file a couple picks: .xlsx (by its zip signature, whatever the name), or CSV/tab text in UTF-8
 * or UTF-16. Old .xls files and anything else are refused with a SheetError the app explains.
 */
export function readSheet(_fileName: string, bytes: Uint8Array): Table {
  if (bytes.length === 0) throw new SheetError('empty')
  if (bytes.length > MAX_FILE_BYTES) throw new SheetError('too_big')
  const [a, b, c, d] = bytes
  let table: Table
  if (a === 0x50 && b === 0x4b && c === 0x03 && d === 0x04) table = readXlsx(bytes)
  else if (a === 0xd0 && b === 0xcf && c === 0x11 && d === 0xe0) throw new SheetError('old_xls')
  else {
    const text =
      a === 0xff && b === 0xfe
        ? utf16(bytes, true)
        : a === 0xfe && b === 0xff
          ? utf16(bytes, false)
          : new TextDecoder('utf-8').decode(bytes)
    const broken = (text.match(/�/g)?.length ?? 0) > text.length / 20
    if (text.includes('\u0000') || broken) throw new SheetError('not_a_sheet')
    table = readCsv(text)
  }
  if (!table.some((row) => row.some((cell) => cell.trim() !== ''))) throw new SheetError('empty')
  return table
}
