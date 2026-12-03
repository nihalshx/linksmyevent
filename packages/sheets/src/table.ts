/** Rows of cells as text, as a sheet shows them. A missing cell is ''. */
export type Table = string[][]

/** Why a file could not be read, for plain-word messages in the app. */
export class SheetError extends Error {
  constructor(
    readonly code: 'old_xls' | 'not_a_sheet' | 'empty' | 'too_big',
    message = code,
  ) {
    super(message)
    this.name = 'SheetError'
  }
}

/** The largest file, sheet and unpacked size the reader takes: far above any real guest list. */
export const MAX_FILE_BYTES = 10 * 1024 * 1024
export const MAX_UNPACKED_BYTES = 50 * 1024 * 1024
export const MAX_ROWS = 20_000
export const MAX_COLUMNS = 200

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
