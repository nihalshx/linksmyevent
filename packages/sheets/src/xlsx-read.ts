import { strFromU8, unzipSync } from 'fflate'
import { trimTable } from './csv'
import { MAX_COLUMNS, MAX_ROWS, MAX_UNPACKED_BYTES, SheetError, columnIndex, type Table } from './table'

const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e: string) => {
    const k = e.toLowerCase()
    if (k === 'amp') return '&'
    if (k === 'lt') return '<'
    if (k === 'gt') return '>'
    if (k === 'quot') return '"'
    if (k === 'apos') return "'"
    const code = k.startsWith('#x') ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10)
    // A number that is no character (a broken or crafted file) is left out.
    return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ''
  })

/** All <t> runs of a shared or inline string, phonetic guides (<rPh>) left out. */
const textOf = (xml: string) =>
  [...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)]
    .map((m) => decode(m[1]!))
    .join('')

const attr = (tag: string, name: string) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1]

/** Whole numbers as written (9876543210, not 9.87654321E9 or 9876543210.0). */
function numberText(v: string): string {
  const n = Number(v)
  if (!Number.isFinite(n)) return decode(v)
  return Number.isInteger(n) && Math.abs(n) < 1e21 ? n.toFixed(0) : String(n)
}

/** The path inside the zip of the workbook's nth sheet, in the workbook's own order. */
function sheetPath(files: Record<string, Uint8Array>, sheet: number): string | undefined {
  const workbook = files['xl/workbook.xml']
  const rels = files['xl/_rels/workbook.xml.rels']
  if (workbook && rels) {
    const ids = [...strFromU8(workbook).matchAll(/<sheet\b[^>]*?\s(?:\w+:)?id="([^"]+)"/g)].map((m) => m[1])
    const targets = new Map(
      [...strFromU8(rels).matchAll(/<Relationship\b[^>]*>/g)].map((m) => [
        attr(m[0], 'Id'),
        attr(m[0], 'Target'),
      ]),
    )
    const target = targets.get(ids.at(sheet))
    if (target) return target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^\.\//, '')}`
  }
  return Object.keys(files)
    .filter((f) => /^xl\/worksheets\/sheet\d+\.xml$/.test(f))
    .sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]))
    .at(sheet)
}

/** The nth sheet (the first by default) of an .xlsx file as text cells, placed by their reference. */
export function readXlsx(bytes: Uint8Array, sheet = 0): Table {
  let files: Record<string, Uint8Array>
  // A small file can unpack into a huge one: add up what the zip says before unpacking any of it.
  let unpacked = 0
  try {
    files = unzipSync(bytes, {
      filter: (file) => {
        unpacked += file.originalSize
        return unpacked <= MAX_UNPACKED_BYTES
      },
    })
  } catch {
    throw new SheetError('not_a_sheet')
  }
  if (unpacked > MAX_UNPACKED_BYTES) throw new SheetError('too_big')
  const path = sheetPath(files, sheet)
  const xml = path && files[path] ? strFromU8(files[path]) : null
  if (xml === null) throw new SheetError('not_a_sheet')
  const shared = files['xl/sharedStrings.xml']
    ? [...strFromU8(files['xl/sharedStrings.xml']).matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) =>
        textOf(m[1]!),
      )
    : []

  const rows: Table = []
  let nextRow = 0
  for (const row of xml.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const r = Number(attr(row[0].slice(0, row[0].indexOf('>') + 1), 'r'))
    const rowIndex = Number.isFinite(r) && r > 0 ? r - 1 : nextRow
    if (rowIndex >= MAX_ROWS) throw new SheetError('too_big')
    nextRow = rowIndex + 1
    const cells: string[] = []
    let nextCol = 0
    for (const c of (row[2] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = attr(` ${c[1]}`, 'r')?.match(/^([A-Z]+)\d*$/i)?.[1]
      const col = ref ? columnIndex(ref) : nextCol
      if (col >= MAX_COLUMNS) throw new SheetError('too_big')
      nextCol = col + 1
      const type = attr(` ${c[1]}`, 't')
      const body = c[2] ?? ''
      const v = body.match(/<v>([\s\S]*?)<\/v>/)?.[1]
      let value = ''
      if (type === 's') value = shared[Number(v)] ?? ''
      else if (type === 'inlineStr') value = textOf(body)
      else if (type === 'b') value = v === '1' ? 'TRUE' : 'FALSE'
      else if (type === 'str' || type === 'e') value = v === undefined ? '' : decode(v)
      else if (v !== undefined) value = numberText(v)
      while (cells.length < col) cells.push('')
      cells[col] = value
    }
    while (rows.length < rowIndex) rows.push([])
    rows[rowIndex] = cells
  }
  return trimTable(rows)
}
