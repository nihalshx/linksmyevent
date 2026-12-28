import { beforeEach, describe, expect, it } from 'vitest'
import {
  MAKE_STEPS,
  arrivingDesign,
  nextLabel,
  loadDraft,
  newDraft,
  wantedSlug,
  previewDraft,
  readyDraft,
  stepProblem,
  storeDraft,
  type DraftInProgress,
} from '../src/lib/draft'

/** The draft a visitor makes at /make (design first): the rules the steps show before "Make my page live". */

const saved = new Map<string, string>()
Object.assign(globalThis, {
  localStorage: {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
    removeItem: (key: string) => void saved.delete(key),
  },
})
beforeEach(() => saved.clear())

const AFTER = 'The year you married can’t be after the celebration.'
const CHECK = 'Please check the year you married.'

const anniversary = (patch: Partial<DraftInProgress> = {}): DraftInProgress => ({
  ...newDraft('anniversary'),
  primary: 'Joseph',
  secondary: 'Mary',
  date: '2027-05-01',
  time: '18:00',
  place: 'St Mary’s Hall',
  ...patch,
})

describe('the year an anniversary couple married', () => {
  it('is not needed', () => {
    expect(newDraft('anniversary').marriedYear).toBe('')
    expect(stepProblem('names', anniversary())).toBeNull()
    expect(readyDraft(anniversary()).ok).toBe(true)
  })

  it.each(['20', '2o02', '1800', '3000'])('asks to check "%s"', (marriedYear) => {
    expect(stepProblem('names', anniversary({ marriedYear }))).toBe(CHECK)
  })

  it('explains a year after the celebration once the date is known', () => {
    expect(stepProblem('names', anniversary({ marriedYear: '2030' }))).toBe(AFTER)
    expect(stepProblem('names', anniversary({ marriedYear: '2030', date: '' }))).toBeNull()
  })

  it('sends "Make my page live" back to the names with the message', () => {
    expect(readyDraft(anniversary({ marriedYear: '2030' }))).toEqual({
      ok: false,
      step: 'names',
      message: AFTER,
    })
  })

  it('goes live with the year', () => {
    const ready = readyDraft(anniversary({ marriedYear: ' 2002 ' }))
    expect(ready.ok ? ready.draft.marriedYear : null).toBe(2002)
  })

  it('stays out of a page that is not an anniversary', () => {
    const wedding = anniversary({ occasion: 'wedding', marriedYear: '2030' })
    expect(stepProblem('names', wedding)).toBeNull()
    const ready = readyDraft(wedding)
    expect(ready.ok && 'marriedYear' in ready.draft).toBe(false)
  })

  it('shows in the preview only when it is a real year before the day', () => {
    expect(previewDraft(anniversary({ marriedYear: '2002' })).marriedYear).toBe(2002)
    expect(previewDraft(anniversary({ marriedYear: '20' })).marriedYear).toBeUndefined()
    expect(previewDraft(anniversary({ marriedYear: '2030' })).marriedYear).toBeUndefined()
    expect(previewDraft(anniversary({ occasion: 'wedding', marriedYear: '2002' }))).not.toHaveProperty(
      'marriedYear',
    )
  })

  it('is kept on this phone, and a broken one is dropped', () => {
    storeDraft(anniversary({ marriedYear: '2002' }))
    expect(loadDraft()?.marriedYear).toBe('2002')
    saved.set('lme.make', JSON.stringify({ ...anniversary(), marriedYear: '<b>2002</b>' }))
    expect(loadDraft()?.marriedYear).toBe('')
    const { marriedYear: _gone, ...older } = anniversary()
    saved.set('lme.make', JSON.stringify(older))
    expect(loadDraft()?.marriedYear).toBe('')
  })
})

describe('a draft for a celebration that is hidden for now', () => {
  it.each(['birthday', 'baby_shower', 'other'])('%s starts fresh', (occasion) => {
    saved.set('lme.make', JSON.stringify({ ...newDraft(), occasion, primary: 'Aarav' }))
    expect(loadDraft()).toBeNull()
  })
})

describe('the design picked on the website ("Use it")', () => {
  it('comes from the address, or else from an older "Use it" link kept through sign-in', () => {
    expect(arrivingDesign('celeste', 'midnight-lace')).toBe('celeste')
    expect(arrivingDesign(null, 'celeste')).toBe('celeste')
    expect(arrivingDesign(null, null)).toBeNull()
  })

  it('ignores anything that is not a design name', () => {
    expect(arrivingDesign('../x', null)).toBeNull()
    expect(arrivingDesign(null, 'Céleste!')).toBeNull()
    expect(arrivingDesign('', 'celeste')).toBe('celeste')
  })
})

describe('nextLabel', () => {
  it('names the step that comes next', () => {
    expect(nextLabel('design')).toBe('Next: Couple')
    expect(nextLabel('names')).toBe('Next: Details')
    expect(nextLabel('when')).toBe('Next: Extras')
    expect(nextLabel('extras')).toBe('Next: Publish')
  })

  it('is the go-live button on the last step', () => {
    expect(nextLabel('publish')).toBe('Make my page live')
  })
})

describe('MAKE_STEPS', () => {
  it('names the steps in plain words', () => {
    expect(MAKE_STEPS.map((s) => s.name)).toEqual(['Design', 'Couple', 'Details', 'Extras', 'Publish'])
  })
})

describe('the extras', () => {
  const full = {
    ...newDraft(),
    primary: 'Meera',
    secondary: 'Arjun',
    date: '2027-03-10',
    time: '10:30',
    place: 'Temple Hall',
  }

  it('asks for the link made from their names until they type their own', () => {
    expect(wantedSlug(newDraft())).toBe('')
    expect(wantedSlug(full)).toBe('meera-arjun')
    expect(wantedSlug({ ...full, slug: 'our-big-day' })).toBe('our-big-day')
  })

  it('sends the line, the song and the link only when there are any', () => {
    const plain = readyDraft(full)
    expect(plain.ok && plain.draft).toMatchObject({ slug: 'meera-arjun' })
    expect(plain.ok && 'tagline' in plain.draft).toBe(false)
    expect(plain.ok && 'song' in plain.draft).toBe(false)
    const song = { id: 'med_abcdefgh12', title: 'Morning raga' }
    const rich = readyDraft({ ...full, tagline: ' With our families ', song })
    expect(rich.ok && rich.draft).toMatchObject({ tagline: 'With our families', song })
    expect(previewDraft({ ...full, song }).song).toEqual(song)
    // The preview is drawn without a link name.
    expect('slug' in previewDraft(full)).toBe(false)
  })
})
