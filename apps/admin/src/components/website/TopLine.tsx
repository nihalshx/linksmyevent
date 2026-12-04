import {
  announcementLive,
  fromIndiaInput,
  isSafeSiteLink,
  liveOffer,
  toIndiaInput,
  type Announcement,
} from '@linksmyevent/content'
import { TextField, Toggle } from '@linksmyevent/ui'
import { useState } from 'react'
import { useOffers } from '../../lib/website'

const when = (iso: string) =>
  new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(iso))

/** What the line would do if published now, in plain words. */
function status(a: Announcement, offerBar: boolean, now: Date) {
  if (!a.enabled) return 'Switched off.'
  if (!a.text.trim()) return 'Add the words to show it.'
  if (a.startsAt && now.getTime() < Date.parse(a.startsAt)) return `Starts ${when(a.startsAt)}, India time.`
  if (!announcementLive({ announcement: a }, now)) return `Ended ${when(a.endsAt!)}, India time.`
  if (offerBar) return 'Hidden for now: an offer’s top bar is showing, and the offer wins.'
  return a.endsAt ? `Shows until ${when(a.endsAt)}, India time.` : 'Shows until you switch it off.'
}

/**
 * The line at the top of the website (Website → Designs and top line): a switch, the words, a link and an
 * optional start and end, typed in India time and saved in UTC. A link or a pair of dates that is not right
 * yet is kept here with a plain message and saved only once it is right.
 */
export function TopLine({
  value,
  onChange,
}: {
  value: Announcement
  onChange: (next: Announcement) => void
}) {
  const offers = useOffers()
  // What is typed but can't be saved yet.
  const [badLink, setBadLink] = useState<string | null>(null)
  const [badDates, setBadDates] = useState<{ start: string; end: string } | null>(null)
  const [now] = useState(() => new Date())
  const offer = liveOffer(offers.data ?? [], now)
  const start = badDates?.start ?? toIndiaInput(value.startsAt)
  const end = badDates?.end ?? toIndiaInput(value.endsAt)

  function setLink(link: string) {
    if (!isSafeSiteLink(link)) return setBadLink(link)
    setBadLink(null)
    onChange({ ...value, link })
  }
  function setDates(nextStart: string, nextEnd: string) {
    const startsAt = fromIndiaInput(nextStart)
    const endsAt = fromIndiaInput(nextEnd)
    if (startsAt && endsAt && Date.parse(endsAt) <= Date.parse(startsAt))
      return setBadDates({ start: nextStart, end: nextEnd })
    setBadDates(null)
    onChange({ ...value, startsAt, endsAt })
  }

  return (
    <section className="panel stack" aria-labelledby="topline-h">
      <h2 id="topline-h">Line at the top of the website</h2>
      <p className="muted small">
        One short line above the menu on every page, with a link. If an offer’s top bar is showing, the offer
        wins and this line stays hidden.
      </p>
      <Toggle
        label="Show the line"
        hint={status(value, Boolean(offer?.show.bar), now)}
        checked={value.enabled}
        onChange={(enabled) => onChange({ ...value, enabled })}
      />
      <TextField
        label="Words"
        placeholder="New designs for the wedding season are here."
        maxLength={140}
        hint={`${value.text.length} of 140 letters`}
        value={value.text}
        onChange={(e) => onChange({ ...value, text: e.target.value })}
      />
      <div className="field-pair">
        <TextField
          label="Link"
          placeholder="/templates"
          maxLength={300}
          inputMode="url"
          autoCapitalize="none"
          hint="A page on the website, like /pricing, or an address starting with https://. Leave empty for no link."
          error={
            badLink === null
              ? null
              : 'Use a page on the website (like /pricing) or an address starting with https://'
          }
          value={badLink ?? value.link}
          onChange={(e) => setLink(e.target.value.trim())}
        />
        <TextField
          label="Words on the link"
          placeholder="See designs"
          maxLength={40}
          value={value.linkText}
          onChange={(e) => onChange({ ...value, linkText: e.target.value })}
        />
      </div>
      <div className="field-pair">
        <TextField
          label="Starts (India time)"
          type="datetime-local"
          hint="Leave empty to start as soon as it is published."
          value={start}
          onChange={(e) => setDates(e.target.value, end)}
        />
        <TextField
          label="Ends (India time)"
          type="datetime-local"
          hint="Leave empty to show it until you switch it off."
          error={badDates ? 'The end must be after the start.' : null}
          value={end}
          onChange={(e) => setDates(start, e.target.value)}
        />
      </div>
      {(start || end) && (
        <div className="row-wrap">
          {start && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDates('', end)}>
              Remove the start
            </button>
          )}
          {end && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDates(start, '')}>
              Remove the end
            </button>
          )}
        </div>
      )}
    </section>
  )
}
