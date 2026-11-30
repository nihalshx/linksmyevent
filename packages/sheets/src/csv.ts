import type { Table } from './table'

/** The separator the first line uses most: comma, semicolon or tab (comma on a tie). */
function separatorOf(text: string): string {
  const line = text.slice(0, text.search(/\r?\n|$/))
  const count = (ch: string) => line.split(ch).length - 1
  const options = [',', ';', '\t'].map((ch) => [ch, count(ch)] as const)
  const best = options.reduce((a, b) => (b[1] > a[1] ? b : a))
  return best[1] > 0 ? best[0] : ','
}

/**
 * A CSV (or tab-separated) file as rows of cells: quoted fields may hold separators, quotes ("") and
 * line breaks; a leading BOM is dropped; trailing empty rows are dropped.
 */
export function readCsv(input: string): Table {
  const text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input
  const sep = separatorOf(text)
  const rows: Table = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"'
        i++
      } else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"' && cell === '') quoted = true
    else if (ch === sep) {
      row.push(cell)
      cell = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += ch
  }
  if (cell !== '' || row.length) {
    row.push(cell)
    rows.push(row)
  }
  return trimTable(rows)
}

/** Drop trailing rows with nothing in them. */
export function trimTable(rows: Table): Table {
  let end = rows.length
  while (end > 0 && rows[end - 1]!.every((c) => c === '')) end--
  return rows.slice(0, end)
}
