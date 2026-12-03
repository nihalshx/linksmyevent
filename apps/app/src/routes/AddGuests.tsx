import {
  MAX_IMPORT,
  SheetError,
  guessColumns,
  readSheet,
  rowsToGuests,
  type ColumnInfo,
  type Field,
  type ImportGuest,
  type Mapping,
} from '@linksmyevent/sheets'
import { Icon, errorMessage, useToast } from '@linksmyevent/ui'
import { useQueryClient } from '@tanstack/react-query'
import { useState, type ChangeEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { api } from '../lib/api'
import { useCurrentEventId } from '../lib/queries'

/** The phone's contact picker (Android Chrome); not in TypeScript's DOM types yet. */
interface ContactsManager {
  select(
    props: ('name' | 'tel')[],
    options: { multiple: boolean },
  ): Promise<{ name?: string[]; tel?: string[] }[]>
}
const contacts = (): ContactsManager | null =>
  'contacts' in navigator && 'ContactsManager' in window
    ? ((navigator as unknown as { contacts: ContactsManager }).contacts ?? null)
    : null

interface Check {
  added: number
  alreadyOnList: number
  unreadablePhones: number
  names: string[]
}

const FIELDS: [Field, string][] = [
  ['name', 'Name'],
  ['surname', 'Surname'],
  ['phone', 'Phone'],
  ['people', 'How many people'],
  ['group', 'Group'],
]

const SHEET_WORDS: Record<SheetError['code'], string> = {
  old_xls: 'This is an old Excel file. Save it as .xlsx or CSV and try again.',
  not_a_sheet: 'This isn’t an Excel or CSV file.',
  empty: 'This file is empty.',
  too_big: 'This file is too big. Keep only the guest list in it, or split it and add it in parts.',
}
const TOO_MANY = 'That’s more than 2000 guests. Split the file and add it in parts.'

/**
 * "Add many" (task 2.7, spec 2026-11-30-guest-groups-import-export), one question per screen: where from,
 * which column is which, then a check and one button. The file is read on the phone; the server cleans
 * the numbers, skips guests already on the list and saves.
 */
export default function AddGuests() {
  const { id } = useCurrentEventId()
  const qc = useQueryClient()
  const toast = useToast()
  const navigate = useNavigate()
  const [table, setTable] = useState<string[][] | null>(null)
  const [columns, setColumns] = useState<ColumnInfo[]>([])
  const [mapping, setMapping] = useState<Mapping | null>(null)
  const [guests, setGuests] = useState<ImportGuest[] | null>(null)
  const [skipped, setSkipped] = useState(0)
  const [check, setCheck] = useState<Check | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const picker = contacts()

  async function dryRun(list: ImportGuest[]) {
    if (list.length === 0) return setError('There are no guests with a name to add.')
    if (list.length > MAX_IMPORT) return setError(TOO_MANY)
    setBusy(true)
    setError(null)
    try {
      setCheck(
        await api<Check>(`/v1/events/${id}/guests/import`, {
          method: 'POST',
          json: { guests: list, dryRun: true },
        }),
      )
      setGuests(list)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  async function pickFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError(null)
    try {
      const read = readSheet(file.name, new Uint8Array(await file.arrayBuffer()))
      const guess = guessColumns(read)
      setTable(read)
      setColumns(guess.columns)
      setMapping(guess.mapping)
    } catch (err) {
      setError(
        err instanceof SheetError
          ? SHEET_WORDS[err.code]
          : 'We couldn’t read this file. Try saving it as CSV.',
      )
    }
  }

  async function pickContacts() {
    if (!picker) return
    setError(null)
    try {
      const chosen = await picker.select(['name', 'tel'], { multiple: true })
      const list = chosen
        .map((c) => ({
          name: (c.name?.[0] ?? '').trim(),
          phone: c.tel?.[0]?.trim() || undefined,
          partySize: 1,
        }))
        .filter((c) => c.name)
      if (list.length) await dryRun(list)
    } catch {
      setError('We couldn’t open your contacts. Try a file instead.')
    }
  }

  function toCheck() {
    if (!table || !mapping) return
    if (mapping.columns.name === undefined) return setError('Choose the column with the names.')
    const read = rowsToGuests(table, mapping)
    setSkipped(read.skipped)
    void dryRun(read.guests)
  }

  async function addAll() {
    if (!guests) return
    setBusy(true)
    try {
      const done = await api<Check>(`/v1/events/${id}/guests/import`, { method: 'POST', json: { guests } })
      await qc.invalidateQueries({ queryKey: ['guests', id] })
      toast(`${done.added} ${done.added === 1 ? 'guest' : 'guests'} added`)
      navigate('/guests')
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  const back = () => {
    setError(null)
    if (check) setCheck(null)
    else if (table) {
      setTable(null)
      setMapping(null)
    }
  }
  const step = check ? 'check' : table ? 'columns' : 'choose'

  return (
    <div className="screen stack add-many">
      <header className="stack-sm">
        {step === 'choose' ? (
          <Link className="link-btn back-link" to="/guests">
            <Icon name="back" size={18} /> Guests
          </Link>
        ) : (
          <button type="button" className="link-btn back-link" onClick={back}>
            <Icon name="back" size={18} /> Back
          </button>
        )}
        <h1>
          {step === 'choose'
            ? 'Add many guests'
            : step === 'columns'
              ? 'Which column is which?'
              : 'Check and add'}
        </h1>
        <p className="muted">
          {step === 'choose'
            ? 'Add your whole list at once. Phone numbers are cleaned up, and nobody is added twice.'
            : step === 'columns'
              ? 'We guessed from your file. Change any that are wrong.'
              : 'Nothing is added until you press the button.'}
        </p>
      </header>

      {step === 'choose' && (
        <div className="stack">
          <label className="btn btn-primary btn-lg btn-block file-btn">
            <input
              type="file"
              className="sr-only"
              aria-label="Excel or CSV file"
              accept=".xlsx,.csv,.txt,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
              onChange={pickFile}
            />
            <Icon name="upload" /> From a file (Excel or CSV)
          </label>
          {picker && (
            <button
              type="button"
              className="btn btn-secondary btn-lg btn-block"
              onClick={pickContacts}
              disabled={busy}
            >
              <Icon name="phone" /> From my phone’s contacts
            </button>
          )}
          <p className="small muted">
            Your file stays on your phone: only the names, numbers and groups you choose are saved.
          </p>
        </div>
      )}

      {step === 'columns' && mapping && (
        <div className="stack">
          {FIELDS.filter(([f]) => f !== 'surname' || mapping.columns.surname !== undefined).map(
            ([field, label]) => {
              const index = mapping.columns[field]
              const samples = index === undefined ? [] : (columns[index]?.samples ?? [])
              return (
                <label key={field} className="field">
                  <span>
                    {label}
                    {field === 'name' ? '' : ' (optional)'}
                  </span>
                  <select
                    aria-label={label}
                    value={index ?? ''}
                    onChange={(e) => {
                      const value = e.target.value === '' ? undefined : Number(e.target.value)
                      setMapping({ ...mapping, columns: { ...mapping.columns, [field]: value } })
                    }}
                  >
                    <option value="">Not in my file</option>
                    {columns.map((c) => (
                      <option key={c.index} value={c.index}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  {samples.length > 0 && <small className="muted">e.g. {samples.join(', ')}</small>}
                </label>
              )
            },
          )}
          <button
            type="button"
            className="btn btn-primary btn-lg btn-block"
            onClick={toCheck}
            disabled={busy}
          >
            {busy ? 'Checking…' : 'Continue'}
          </button>
        </div>
      )}

      {step === 'check' && check && (
        <div className="stack">
          <ul className="card check-list">
            <li>
              <strong>{check.added} guests to add</strong>
              {check.names.length > 0 && (
                <span className="small muted">
                  {check.names.join(', ')}
                  {check.added > check.names.length ? '…' : ''}
                </span>
              )}
            </li>
            {check.alreadyOnList > 0 && <li>{check.alreadyOnList} already on your list (skipped)</li>}
            {check.unreadablePhones > 0 && (
              <li>{check.unreadablePhones} numbers we couldn’t read (added without a number)</li>
            )}
            {skipped > 0 && <li>{skipped} rows without a name (skipped)</li>}
          </ul>
          {check.added > 0 ? (
            <button
              type="button"
              className="btn btn-primary btn-lg btn-block"
              onClick={addAll}
              disabled={busy}
            >
              {busy ? 'Adding…' : `Add ${check.added} guests`}
            </button>
          ) : (
            <p className="small">Everyone here is already on your list.</p>
          )}
        </div>
      )}

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
