import type { EventFunction } from '@linksmyevent/content'
import { newId } from '@linksmyevent/content/ids'
import { useEffect, useState, type FormEvent } from 'react'
import { api, ApiError } from '../lib/api'
import { fromIso, toIso } from '../lib/time'
import { Field, TextArea, TextField, Toggle } from './Field'
import { Icon } from './Icon'
import { Sheet } from './Sheet'

type MapsState =
  { kind: 'idle' } | { kind: 'checking' } | { kind: 'ok' | 'fallback' | 'error'; message: string }

interface Props {
  open: boolean
  onClose: () => void
  onSave: (fn: EventFunction) => void
  onDelete?: () => void
  initial: Partial<EventFunction> | null
  defaultDate: string
  timeZone: string
}

/** Add or change one function: name, when, where (with a Google Maps link), dress code. */
export function FunctionSheet({ open, onClose, onSave, onDelete, initial, defaultDate, timeZone }: Props) {
  const start = initial?.startsAt ? fromIso(initial.startsAt, timeZone) : { date: defaultDate, time: '' }
  const end = initial?.endsAt ? fromIso(initial.endsAt, timeZone) : null
  const [name, setName] = useState('')
  const [date, setDate] = useState(defaultDate)
  const [time, setTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [venueName, setVenue] = useState('')
  const [address, setAddress] = useState('')
  const [mapsUrl, setMapsUrl] = useState('')
  const [mapPlace, setMapPlace] = useState<EventFunction['mapPlace']>(undefined)
  const [dressCode, setDress] = useState('')
  const [notes, setNotes] = useState('')
  const [rsvpEnabled, setRsvp] = useState(true)
  const [maps, setMaps] = useState<MapsState>({ kind: 'idle' })
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!open) return
    setName(initial?.name ?? '')
    setDate(start.date)
    setTime(start.time)
    setEndTime(end?.time ?? '')
    setVenue(initial?.venueName ?? '')
    setAddress(initial?.address ?? '')
    setMapsUrl(initial?.mapsUrl ?? '')
    setMapPlace(initial?.mapPlace)
    setDress(initial?.dressCode ?? '')
    setNotes(initial?.notes ?? '')
    setRsvp(initial?.rsvpEnabled ?? true)
    setMaps(
      initial?.mapsUrl
        ? initial.mapPlace
          ? { kind: 'ok', message: 'Map and directions added' }
          : { kind: 'fallback', message: 'We’ll show a Get directions button' }
        : { kind: 'idle' },
    )
    setErrors({})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial])

  async function checkMaps(value: string) {
    const url = value.trim()
    if (!url) {
      setMapPlace(undefined)
      return setMaps({ kind: 'idle' })
    }
    setMaps({ kind: 'checking' })
    try {
      const res = await api<{ mapPlace: EventFunction['mapPlace'] | null; message: string }>(
        '/v1/maps/resolve',
        { method: 'POST', json: { url } },
      )
      setMapPlace(res.mapPlace ?? undefined)
      setMaps({ kind: res.mapPlace ? 'ok' : 'fallback', message: res.message })
    } catch (e) {
      setMapPlace(undefined)
      setMaps({ kind: 'error', message: e instanceof ApiError ? e.message : 'We couldn’t check that link.' })
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    const next: Record<string, string> = {}
    if (!name.trim()) next.name = 'Please add a name, like Haldi or Reception.'
    if (!date) next.date = 'Please pick the date.'
    if (!time) next.time = 'Please pick the start time.'
    if (!venueName.trim()) next.venue = 'Please add the venue name.'
    if (endTime && time && endTime <= time) next.end = 'The end time must be after the start time.'
    if (maps.kind === 'error') next.maps = maps.message
    setErrors(next)
    if (Object.keys(next).length) return
    onSave({
      id: initial?.id ?? newId('fn'),
      name: name.trim(),
      startsAt: toIso(date, time, timeZone),
      ...(endTime ? { endsAt: toIso(date, endTime, timeZone) } : {}),
      venueName: venueName.trim(),
      ...(address.trim() ? { address: address.trim() } : {}),
      ...(mapsUrl.trim() ? { mapsUrl: mapsUrl.trim() } : {}),
      ...(mapsUrl.trim() && mapPlace ? { mapPlace } : {}),
      ...(dressCode.trim() ? { dressCode: dressCode.trim() } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
      rsvpEnabled,
    })
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={initial?.id ? `Change ${initial.name ?? 'function'}` : 'Add a function'}
    >
      <form className="stack" onSubmit={submit} noValidate>
        <TextField
          label="Name"
          placeholder="Haldi, Sangeet, Reception…"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
          maxLength={60}
        />
        <div className="row" style={{ alignItems: 'start' }}>
          <TextField
            label="Date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            error={errors.date}
          />
          <TextField
            label="Starts"
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            error={errors.time}
          />
        </div>
        <TextField
          label="Ends (optional)"
          type="time"
          value={endTime}
          onChange={(e) => setEndTime(e.target.value)}
          error={errors.end}
        />
        <TextField
          label="Venue name"
          placeholder="Grand Hyatt, Menon House…"
          value={venueName}
          onChange={(e) => setVenue(e.target.value)}
          error={errors.venue}
          maxLength={120}
        />
        <Field
          label="Google Maps link (optional)"
          hint="Open the place in Google Maps, tap Share, copy the link and paste it here."
          error={maps.kind === 'error' ? maps.message : errors.maps}
        >
          <input
            type="url"
            inputMode="url"
            placeholder="https://maps.app.goo.gl/…"
            value={mapsUrl}
            onChange={(e) => setMapsUrl(e.target.value)}
            onBlur={(e) => void checkMaps(e.target.value)}
            onPaste={(e) => {
              const text = e.clipboardData.getData('text')
              if (text) setTimeout(() => void checkMaps(text), 0)
            }}
          />
        </Field>
        {maps.kind === 'checking' && <p className="hint">Checking the link…</p>}
        {maps.kind === 'ok' && (
          <p className="ok row">
            <Icon name="check" size={18} /> {maps.message}
          </p>
        )}
        {maps.kind === 'fallback' && <p className="hint">{maps.message}</p>}
        <TextField
          label="Address (optional)"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          maxLength={300}
        />
        <TextField
          label="Dress code (optional)"
          placeholder="Yellow, traditional…"
          value={dressCode}
          onChange={(e) => setDress(e.target.value)}
          maxLength={120}
        />
        <TextArea
          label="Note for guests (optional)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={500}
          rows={3}
        />
        <Toggle
          label="Ask guests if they’re coming"
          hint="Guests choose this function in their reply"
          checked={rsvpEnabled}
          onChange={setRsvp}
        />
        <button type="submit" className="btn btn-primary btn-lg btn-block">
          {initial?.id ? 'Save' : 'Add function'}
        </button>
        {onDelete && (
          <button type="button" className="btn btn-danger btn-block" onClick={onDelete}>
            <Icon name="trash" /> Remove this function
          </button>
        )}
      </form>
    </Sheet>
  )
}
