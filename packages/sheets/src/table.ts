/** Rows of cells as text, as a sheet shows them. A missing cell is ''. */
export type Table = string[][]

/** Why a file could not be read, for plain-word messages in the app. */
export class SheetError extends Error {
  constructor(
    readonly code: 'old_xls' | 'not_a_sheet' | 'empty',
    message = code,
  ) {
    super(message)
    this.name = 'SheetError'
  }
}

/** 0 → "A", 27 → "AB". */
export function columnName(index: number): string {
  let name = ''
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26))
    name = String.fromCharCode(65 + ((n - 1) % 26)) + name
  return name
}

/** "AB" → 27. */
export function columnIndex(letters: string): number {
  let n = 0
  for (const ch of letters.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64)
  return n - 1
}
