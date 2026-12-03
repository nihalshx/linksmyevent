import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { strToU8, zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { SheetError, readCsv, readSheet, readXlsx } from '../src'

const fixtures = join(import.meta.dirname, 'fixtures')
const messy = new Uint8Array(readFileSync(join(fixtures, 'messy-300.xlsx')))
const expected = JSON.parse(readFileSync(join(fixtures, 'messy-300.expected.json'), 'utf8')) as {
  guests: { name: string; phone: string | null }[]
}

/** A one-sheet workbook written by hand, so the reader is not only tested against our own writer. */
function workbook(sheetXml: string, shared = '') {
  return zipSync({
    '[Content_Types].xml': strToU8(
      '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>',
    ),
    'xl/workbook.xml': strToU8(
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="A" sheetId="1" r:id="rId1"/></sheets></workbook>',
    ),
    'xl/_rels/workbook.xml.rels': strToU8(
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    ),
    'xl/worksheets/sheet1.xml': strToU8(`<worksheet><sheetData>${sheetXml}</sheetData></worksheet>`),
    ...(shared ? { 'xl/sharedStrings.xml': strToU8(`<sst>${shared}</sst>`) } : {}),
  })
}

describe('reading Excel files', () => {
  it('reads every cell of the messy Excel file by position', () => {
    const rows = readXlsx(messy)
    expect(rows[0]![0]).toBe('Meera & Arjun — guest list')
    expect(rows[2]).toEqual([
      'Sl. No',
      'Guest Name',
      'Mobile No.',
      'No. of guests',
      'Side',
      'Remarks',
      'Email',
    ])
    const data = rows.slice(3).filter((r) => /^\d+$/.test(r[0] ?? ''))
    expect(data).toHaveLength(300)
    data.forEach((row, i) => {
      const want = expected.guests[i]!
      expect(row[1]!.replace(/\s+/g, ' ').trim()).toBe(want.name)
      expect(row[2]).toBe(want.phone ?? '')
    })
    expect(data[1]![2]).toBe('9876500002') // written by Excel as a float
    expect(data.some((r) => r[1]!.includes('അനുപമ'))).toBe(true)
    expect(data.some((r) => r[1]!.includes('अनीता'))).toBe(true)
  })

  it('reads Excel’s float notation for big numbers', () => {
    const rows = readXlsx(
      workbook(
        '<row r="1"><c r="A1"><v>9.87654321E9</v></c><c r="C1" t="s"><v>0</v></c></row>',
        '<si><r><t>Ravi </t></r><r><t>&amp; Anu</t></r></si>',
      ),
    )
    expect(rows).toEqual([['9876543210', '', 'Ravi & Anu']])
  })

  it('reads inline strings, booleans and gaps between cells', () => {
    const rows = readXlsx(
      workbook(
        '<row r="2"><c r="B2" t="inlineStr"><is><t>Meera &lt;3</t></is></c><c r="D2" t="b"><v>1</v></c></row>',
      ),
    )
    expect(rows).toEqual([[], ['', 'Meera <3', '', 'TRUE']])
  })
})

describe('reading CSV files', () => {
  it('reads quotes, commas, line breaks, semicolons and a BOM', () => {
    expect(readCsv('﻿Name;Phone\n"Rao, Ravi";"98765 43210"\n"A ""B"" C";\r\n')).toEqual([
      ['Name', 'Phone'],
      ['Rao, Ravi', '98765 43210'],
      ['A "B" C', ''],
    ])
    expect(readCsv('Name\tPhone\nAnu\t98765 43210\n')).toEqual([
      ['Name', 'Phone'],
      ['Anu', '98765 43210'],
    ])
    expect(readCsv('Name,Note\n"Ravi","line one\nline two"\n')).toEqual([
      ['Name', 'Note'],
      ['Ravi', 'line one\nline two'],
    ])
  })

  it('reads a UTF-16 CSV saved by Excel', () => {
    const text = 'Name\tPhone\nഅനു\t98765 43210'
    const bytes = new Uint8Array(2 + text.length * 2)
    bytes[0] = 0xff
    bytes[1] = 0xfe
    for (let i = 0; i < text.length; i++) {
      bytes[2 + i * 2] = text.charCodeAt(i) & 0xff
      bytes[3 + i * 2] = text.charCodeAt(i) >> 8
    }
    expect(readSheet('list.txt', bytes)).toEqual([
      ['Name', 'Phone'],
      ['അനു', '98765 43210'],
    ])
  })

  it('reads an Excel file whatever its name', () => {
    expect(readSheet('guests (1).XLSX', messy)[2]![1]).toBe('Guest Name')
  })

  it('explains old .xls files and files that are not sheets', () => {
    const code = (bytes: Uint8Array) => {
      try {
        readSheet('x', bytes)
        return 'read'
      } catch (e) {
        return e instanceof SheetError ? e.code : 'other'
      }
    }
    expect(code(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))).toBe('old_xls')
    expect(code(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]))).toBe(
      'not_a_sheet',
    )
    expect(code(new Uint8Array([]))).toBe('empty')
    expect(code(strToU8('\n\n , \n'))).toBe('empty')
  })
})

describe('files made to be too much (the reader runs in the couple’s browser)', () => {
  const cell = (ref: string) => `<c r="${ref}" t="inlineStr"><is><t>x</t></is></c>`
  const tooBig = (make: () => unknown) => {
    try {
      make()
    } catch (err) {
      return err instanceof SheetError ? err.code : String(err)
    }
    return 'read'
  }

  it('refuses a row numbered far down the sheet instead of filling memory', () => {
    expect(tooBig(() => readXlsx(workbook(`<row r="999999999">${cell('A999999999')}</row>`)))).toBe('too_big')
  })

  it('refuses a cell far out to the right', () => {
    expect(tooBig(() => readXlsx(workbook(`<row r="1">${cell('ZZZZZZ1')}</row>`)))).toBe('too_big')
  })

  it('refuses a small file that unpacks into a very large one', () => {
    const bomb = workbook(`<row r="1">${cell('A1')}</row>${' '.repeat(60 * 1024 * 1024)}`)
    expect(bomb.length).toBeLessThan(1024 * 1024)
    expect(tooBig(() => readXlsx(bomb))).toBe('too_big')
  })

  it('refuses a file over 10 MB before reading it', () => {
    const big = new Uint8Array(10 * 1024 * 1024 + 1).fill(65)
    expect(tooBig(() => readSheet('guests.csv', big))).toBe('too_big')
  })

  it('reads a cell with a character number that does not exist', () => {
    const xml = '<row r="1"><c r="A1" t="inlineStr"><is><t>Anu&#x110000;!</t></is></c></row>'
    expect(readXlsx(workbook(xml))).toEqual([['Anu!']])
  })
})
