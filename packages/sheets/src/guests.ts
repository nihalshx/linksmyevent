import { columnName, type Table } from './table'

/** What a column can hold, for a guest list. */
export type Field = 'name' | 'surname' | 'phone' | 'people' | 'group' | 'notes'

export interface Mapping {
  /** The row holding the headings, or null when the sheet starts with guests. */
  headerRow: number | null
  columns: Partial<Record<Field, number>>
}

export interface ColumnInfo {
  index: number
  /** The heading, or "Column A" when there is none. */
  label: string
  /** Up to two values from the guest rows, to recognise the column by. */
  samples: string[]
}

export interface ImportGuest {
  name: string
  phone?: string
  partySize: number
  group?: string
  notes?: string
}

/** The most guests one import takes (the API refuses more). */
export const MAX_IMPORT = 2000

const clean = (s: string | undefined) => (s ?? '').replace(/\s+/g, ' ').trim()

// Checked in this order, so "No. of guests" is people (not a name) and "Last name" a surname.
const HEADINGS: [Field | 'ignore', RegExp][] = [
  ['ignore', /^(s\.?|sl\.?|sr\.?)\s*no\.?$|^#$|serial|e-?mail/],
  ['people', /\bno\.?\s*of\b|number of|count|pax|persons|people|members|adults|how many/],
  ['surname', /last\s*name|surname|family\s*name/],
  ['phone', /phone|mobile|\bmob\b|contact|whatsapp|\bcell\b|\btel\b|number|फोन|फ़ोन|मोबाइल|ഫോൺ|ഫോണ്|മൊബൈൽ/],
  ['name', /name|guest|naam|invitee|नाम|പേര്/],
  ['group', /group|side|relation|category|circle|गुट|പക്ഷം/],
  ['notes', /note|remark|comment/],
]

function headingField(cell: string): Field | 'ignore' | null {
  const text = clean(cell).toLowerCase()
  if (!text || text.length > 30) return null
  return HEADINGS.find(([, re]) => re.test(text))?.[0] ?? null
}

/** The first of the first 10 rows that reads as headings: two known headings, or one alone and short. */
function findHeaderRow(table: Table): number | null {
  for (let r = 0; r < Math.min(10, table.length); r++) {
    const cells = table[r]!.filter((c) => clean(c) !== '')
    const known = table[r]!.filter((c) => headingField(c) !== null).length
    if (known >= 2 || (known === 1 && cells.length === 1 && clean(cells[0]).length <= 20)) return r
  }
  return null
}

const digitsOf = (s: string) => s.replace(/\D/g, '').length

/** Which column is which, from the headings (or, with none, from what the cells hold). */
export function guessColumns(table: Table): { mapping: Mapping; columns: ColumnInfo[] } {
  const headerRow = findHeaderRow(table)
  const data = table.slice(headerRow === null ? 0 : headerRow + 1)
  const width = Math.max(0, ...table.slice(headerRow ?? 0).map((r) => r.length))
  const columns: ColumnInfo[] = Array.from({ length: width }, (_, index) => ({
    index,
    label: (headerRow !== null && clean(table[headerRow]![index])) || `Column ${columnName(index)}`,
    samples: data
      .map((r) => clean(r[index]))
      .filter(Boolean)
      .slice(0, 2),
  }))

  const found: Partial<Record<Field, number>> = {}
  if (headerRow !== null) {
    table[headerRow]!.forEach((cell, index) => {
      const field = headingField(cell)
      if (field && field !== 'ignore' && found[field] === undefined) found[field] = index
    })
  } else {
    const filled = (i: number) => data.map((r) => clean(r[i])).filter(Boolean)
    const phone = columns.find((c) => {
      const cells = filled(c.index)
      return cells.length > 0 && cells.filter((v) => digitsOf(v) >= 10).length * 2 > cells.length
    })
    if (phone) found.phone = phone.index
    const name = columns
      .filter((c) => c.index !== found.phone)
      .map((c) => ({ c, words: filled(c.index).filter((v) => /\p{L}/u.test(v) && digitsOf(v) === 0).length }))
      .sort((a, b) => b.words - a.words)[0]
    if (name && name.words > 0) found.name = name.c.index
  }
  return { mapping: { headerRow, columns: found }, columns }
}

const TOTAL = /^(grand\s*)?(sub\s*)?total$/i

/** One guest per row with a name; rows with no name and "Total" rows are skipped and counted. */
export function rowsToGuests(table: Table, mapping: Mapping): { guests: ImportGuest[]; skipped: number } {
  const { columns: m, headerRow } = mapping
  const guests: ImportGuest[] = []
  let skipped = 0
  for (const row of table.slice(headerRow === null ? 0 : headerRow + 1)) {
    if (row.every((c) => clean(c) === '')) continue
    const at = (f: Field) => (m[f] === undefined ? '' : clean(row[m[f]!]))
    const name = [at('name'), at('surname')].filter(Boolean).join(' ').slice(0, 80).trim()
    if (!name || TOTAL.test(name)) {
      skipped++
      continue
    }
    const people = Number(at('people').match(/\d+/)?.[0] ?? 1)
    const guest: ImportGuest = { name, partySize: Math.min(20, Math.max(1, people)) }
    const phone = at('phone').slice(0, 200).trim()
    const group = at('group').slice(0, 40).trim()
    const notes = at('notes').slice(0, 300).trim()
    if (phone) guest.phone = phone
    if (group) guest.group = group
    if (notes) guest.notes = notes
    guests.push(guest)
  }
  return { guests, skipped }
}
