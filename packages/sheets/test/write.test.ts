import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { readXlsx, writeXlsx } from '../src'

const hasOpenpyxl = spawnSync('python3', ['-I', '-c', 'import openpyxl']).status === 0

describe('writing Excel files', () => {
  it('writes sheets that read back the same', () => {
    const file = writeXlsx([
      {
        name: 'Guests',
        rows: [
          ['Name', 'People'],
          ['അനു & Ravi <3', 2],
        ],
      },
      {
        name: 'Headcount',
        rows: [
          ['Function', 'People coming'],
          ['Haldi', 12],
        ],
      },
    ])
    expect(readXlsx(file)).toEqual([
      ['Name', 'People'],
      ['അനു & Ravi <3', '2'],
    ])
    expect(readXlsx(file, 1)).toEqual([
      ['Function', 'People coming'],
      ['Haldi', '12'],
    ])
  })

  it.skipIf(!hasOpenpyxl)('writes files real spreadsheet software opens', () => {
    const dir = mkdtempSync(join(tmpdir(), 'lme-sheets-'))
    const path = join(dir, 'out.xlsx')
    writeFileSync(
      path,
      writeXlsx([
        {
          name: 'Guests',
          rows: [
            ['Name', 'People'],
            ['അനു & Ravi <3', 2],
          ],
        },
        { name: 'Head/count: [all]', rows: [['Function'], ['Haldi']] },
      ]),
    )
    const out = execFileSync(
      'python3',
      [
        '-I',
        '-c',
        'import sys, json, openpyxl; wb = openpyxl.load_workbook(sys.argv[1]); ws = wb.worksheets[0]; print(json.dumps({"sheets": wb.sheetnames, "b2": ws["B2"].value, "a2": ws["A2"].value, "bold": ws["A1"].font.b}, ensure_ascii=False))',
        path,
      ],
      { encoding: 'utf8' },
    )
    expect(JSON.parse(out)).toEqual({
      sheets: ['Guests', 'Headcount all'],
      b2: 2,
      a2: 'അനു & Ravi <3',
      bold: true,
    })
  })
})
