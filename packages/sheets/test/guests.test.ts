import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { guessColumns, readXlsx, rowsToGuests, MAX_IMPORT } from '../src'

const fixtures = join(import.meta.dirname, 'fixtures')
const messy = readXlsx(new Uint8Array(readFileSync(join(fixtures, 'messy-300.xlsx'))))
const expected = JSON.parse(readFileSync(join(fixtures, 'messy-300.expected.json'), 'utf8')) as {
  guests: {
    name: string
    phone: string | null
    partySize: number
    group: string | null
    notes: string | null
  }[]
  counts: { rows: number; skippedRows: number }
}

describe('which column is which', () => {
  it('finds the heading row under a title and guesses the columns', () => {
    const { mapping, columns } = guessColumns(messy)
    expect(mapping).toEqual({ headerRow: 2, columns: { name: 1, phone: 2, people: 3, group: 4, notes: 5 } })
    expect(columns.map((c) => c.label)).toEqual([
      'Sl. No',
      'Guest Name',
      'Mobile No.',
      'No. of guests',
      'Side',
      'Remarks',
      'Email',
    ])
    expect(columns[1]!.samples).toHaveLength(2)
  })

  it('works without a heading row', () => {
    const table = [
      ['Ravi Kumar', '98765 43210'],
      ['Anu', ''],
    ]
    const { mapping, columns } = guessColumns(table)
    expect(mapping).toEqual({ headerRow: null, columns: { name: 0, phone: 1 } })
    expect(columns.map((c) => c.label)).toEqual(['Column A', 'Column B'])
    expect(rowsToGuests(table, mapping).guests.map((g) => g.name)).toEqual(['Ravi Kumar', 'Anu'])
  })

  it('joins a separate surname', () => {
    const table = [
      ['First Name', 'Last Name', 'Phone'],
      ['Ravi', 'Kumar', '98765 43210'],
    ]
    const { mapping } = guessColumns(table)
    expect(mapping.columns).toEqual({ name: 0, surname: 1, phone: 2 })
    expect(rowsToGuests(table, mapping).guests).toEqual([
      { name: 'Ravi Kumar', phone: '98765 43210', partySize: 1 },
    ])
  })

  it('knows Hindi and Malayalam headings', () => {
    expect(
      guessColumns([
        ['नाम', 'मोबाइल'],
        ['अनीता', '98765 43210'],
      ]).mapping.columns,
    ).toEqual({ name: 0, phone: 1 })
    expect(
      guessColumns([
        ['പേര്', 'ഫോൺ'],
        ['അനു', '98765 43210'],
      ]).mapping.columns,
    ).toEqual({ name: 0, phone: 1 })
  })
})

describe('rows to guests', () => {
  it('turns the messy rows into guests', () => {
    const { mapping } = guessColumns(messy)
    const { guests, skipped } = rowsToGuests(messy, mapping)
    expect(guests).toHaveLength(expected.counts.rows)
    expect(skipped).toBe(expected.counts.skippedRows)
    guests.forEach((g, i) => {
      const want = expected.guests[i]!
      expect(g).toEqual({
        name: want.name,
        partySize: want.partySize,
        ...(want.phone ? { phone: want.phone } : {}),
        ...(want.group ? { group: want.group } : {}),
        ...(want.notes ? { notes: want.notes } : {}),
      })
    })
  })

  it('cuts names to 80, groups to 40 and phone cells to 200 characters', () => {
    const table = [
      ['Name', 'Group', 'Phone'],
      ['x'.repeat(100), 'y'.repeat(60), '9'.repeat(300)],
    ]
    const [g] = rowsToGuests(table, guessColumns(table).mapping).guests
    expect(g!.name).toHaveLength(80)
    expect(g!.group).toHaveLength(40)
    expect(g!.phone).toHaveLength(200)
  })

  it('allows up to 2000 guests in one go', () => {
    expect(MAX_IMPORT).toBe(2000)
  })
})
