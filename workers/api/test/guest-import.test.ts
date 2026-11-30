import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { addGuest, saveRsvp } from '@linksmyevent/db'
import { guessColumns, readXlsx, rowsToGuests } from '@linksmyevent/sheets'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { guestWorkbook } from '../src/guest-export'
import { testApi } from './helpers'

type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<Api['signIn']>>
const json = async <T = any>(res: Response) => (await res.json()) as T

const fixtures = join(import.meta.dirname, '../../../packages/sheets/test/fixtures')
const table = readXlsx(new Uint8Array(readFileSync(join(fixtures, 'messy-300.xlsx'))))
const expected = JSON.parse(readFileSync(join(fixtures, 'messy-300.expected.json'), 'utf8')) as {
  guests: { name: string; normalised: string | null }[]
  counts: { inFileRepeats: number; unreadablePhones: number; uniqueAdds: number }
}
const rows = rowsToGuests(table, guessColumns(table).mapping).guests

let api: Api
let priya: Client
let stranger: Client
let event: { id: string; slug: string; content: Record<string, any> }

async function newEvent(client: Client, primary: string) {
  const created = (
    await json(
      await client.post('/v1/events', {
        occasion: 'wedding',
        primary,
        secondary: 'Arjun',
        mainDate: '2027-03-07',
      }),
    )
  ).event
  const content = structuredClone(created.content)
  content.functions = [
    {
      id: 'fn_haldi00001',
      name: 'Haldi',
      startsAt: '2027-03-06T10:00:00+05:30',
      venueName: 'Home',
      rsvpEnabled: true,
    },
    {
      id: 'fn_wedding001',
      name: 'Wedding',
      startsAt: '2027-03-07T10:30:00+05:30',
      venueName: 'Temple Hall',
      rsvpEnabled: true,
    },
  ]
  return (await json(await client.put(`/v1/events/${created.id}/content`, { content }))).event
}

beforeAll(async () => {
  api = await testApi()
  priya = await api.signIn('meera@example.com')
  stranger = await api.signIn('stranger@example.com')
  event = await newEvent(priya, 'Meera')
})
afterAll(() => api.dispose())

describe('adding many guests', () => {
  it('adds the messy Excel file with the right counts', async () => {
    const onList = expected.guests.filter((g) => g.normalised?.startsWith('+91')).slice(0, 5)
    for (const g of onList) await addGuest(api.db, event.id, { name: `Old ${g.name}`, phone: g.normalised })
    const before = (await json(await priya.get(`/v1/events/${event.id}/guests`))).guests.length

    const dry = await json(
      await priya.post(`/v1/events/${event.id}/guests/import`, { guests: rows, dryRun: true }),
    )
    expect(dry).toMatchObject({
      added: expected.counts.uniqueAdds - 5,
      alreadyOnList: expected.counts.inFileRepeats + 5,
      unreadablePhones: expected.counts.unreadablePhones,
    })
    expect(dry.names).toHaveLength(5)
    expect((await json(await priya.get(`/v1/events/${event.id}/guests`))).guests.length).toBe(before)

    const real = await json(await priya.post(`/v1/events/${event.id}/guests/import`, { guests: rows }))
    expect(real.added).toBe(expected.counts.uniqueAdds - 5)
    const { guests } = await json(await priya.get(`/v1/events/${event.id}/guests`))
    expect(guests.length).toBe(before + real.added)
    const byName = new Map(guests.map((g: { name: string; phone: string | null }) => [g.name, g.phone]))
    const seen = new Set(onList.map((g) => g.normalised))
    for (const g of expected.guests) {
      if (g.normalised && seen.has(g.normalised)) continue
      if (g.normalised) seen.add(g.normalised)
      expect([g.name, byName.get(g.name)]).toEqual([g.name, g.normalised])
    }
  })

  it('adds the same person once when the file writes their number two ways', async () => {
    const other = await newEvent(priya, 'Twice')
    const res = await json(
      await priya.post(`/v1/events/${other.id}/guests/import`, {
        guests: [
          { name: 'Ravi', phone: '98765 43210', partySize: 1 },
          { name: 'Ravi K', phone: '+91 98765 43210', partySize: 1 },
        ],
      }),
    )
    expect(res).toMatchObject({ added: 1, alreadyOnList: 1, unreadablePhones: 0 })
  })

  it('reads the first number from a long, messy phone cell', async () => {
    const other = await newEvent(priya, 'Long')
    const phone = `98765 12121 (home) / ${'0484 2345678 office, '.repeat(8)}`
    const res = await priya.post(`/v1/events/${other.id}/guests/import`, {
      guests: [{ name: 'Long Cell', phone, partySize: 1 }],
    })
    expect(res.status).toBe(200)
    expect(await json(res)).toMatchObject({ added: 1, unreadablePhones: 0 })
    const { guests } = await json(await priya.get(`/v1/events/${other.id}/guests`))
    expect(guests[0].phone).toBe('+919876512121')
  })

  it('refuses more than 2000 rows and saves nothing', async () => {
    const other = await newEvent(priya, 'Huge')
    const many = Array.from({ length: 2001 }, (_, i) => ({ name: `Guest ${i}`, partySize: 1 }))
    const res = await priya.post(`/v1/events/${other.id}/guests/import`, { guests: many })
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({
      error: {
        code: 'too_many',
        message: 'That’s more than 2000 guests. Split the file and add it in parts.',
      },
    })
    expect((await json(await priya.get(`/v1/events/${other.id}/guests`))).guests).toEqual([])
  })

  it('lets only the couple import, and only on their own events', async () => {
    const res = await stranger.post(`/v1/events/${event.id}/guests/import`, {
      guests: [{ name: 'X', partySize: 1 }],
    })
    expect(res.status).toBe(404)
  })
})

describe('groups', () => {
  it('keeps a group per guest and lists the groups in use', async () => {
    const other = await newEvent(priya, 'Groups')
    const a = (
      await json(
        await priya.post(`/v1/events/${other.id}/guests`, { name: 'Lakshmi', group: "bride's side" }),
      )
    ).guest
    await priya.post(`/v1/events/${other.id}/guests`, { name: 'Meena', group: "Bride's Side " })
    await priya.post(`/v1/events/${other.id}/guests`, { name: 'Ravi', group: 'Office' })
    let data = await json(await priya.get(`/v1/events/${other.id}/guests`))
    expect(data.groups).toEqual(["bride's side", 'Office'])
    expect(data.guests.find((g: { name: string }) => g.name === 'Meena').group).toBe("bride's side")
    expect((await priya.patch(`/v1/events/${other.id}/guests/${a.id}`, { group: null })).status).toBe(200)
    data = await json(await priya.get(`/v1/events/${other.id}/guests`))
    expect(data.guests.find((g: { name: string }) => g.name === 'Lakshmi').group).toBeNull()
    const long = await priya.post(`/v1/events/${other.id}/guests`, { name: 'X', group: 'y'.repeat(41) })
    expect(long.status).toBe(400)
  })
})

describe('downloading the guest list', () => {
  it('downloads an Excel file with the guests and a headcount', async () => {
    const other = await newEvent(priya, 'Export')
    await priya.post(`/v1/events/${other.id}/guests`, {
      name: 'Lakshmi Aunty',
      phone: '98765 00001',
      group: 'Bride',
    })
    await saveRsvp(api.db, {
      eventId: other.id,
      name: 'Lakshmi',
      phone: '+919876500001',
      attending: 'yes',
      guestCount: 3,
      food: 'Vegetarian',
      message: 'See you!',
      functions: [
        { functionId: 'fn_haldi00001', attending: true, count: 3 },
        { functionId: 'fn_wedding001', attending: false, count: 0 },
      ],
    })
    await saveRsvp(api.db, {
      eventId: other.id,
      name: 'Fatima',
      attending: 'yes',
      guestCount: 2,
      food: 'Non-vegetarian',
      functions: [
        { functionId: 'fn_haldi00001', attending: false, count: 0 },
        { functionId: 'fn_wedding001', attending: true, count: 2 },
      ],
    })
    const res = await priya.get(`/v1/events/${other.id}/guests/export.xlsx`)
    expect(res.status).toBe(200)
    expect(res.headers.get('content-disposition')).toBe(`attachment; filename="${other.slug}-guests.xlsx"`)
    expect(res.headers.get('cache-control')).toBe('no-store')
    const bytes = new Uint8Array(await res.arrayBuffer())
    const guests = readXlsx(bytes)
    expect(guests[0]).toEqual([
      'Name',
      'Phone',
      'Group',
      'People invited',
      'Reply',
      'People coming',
      'Food',
      'Haldi',
      'Wedding',
      'Notes',
      'Message',
    ])
    expect(guests[1]).toEqual([
      'Lakshmi Aunty',
      '+919876500001',
      'Bride',
      '1',
      'Coming',
      '3',
      'Vegetarian',
      'Coming',
      'Can’t come',
      '',
      'See you!',
    ])
    expect(guests[2]!.slice(0, 7)).toEqual([
      'Fatima',
      '',
      'Replied on the page',
      '',
      'Coming',
      '2',
      'Non-vegetarian',
    ])
    expect(readXlsx(bytes, 1)).toEqual([
      ['Function', 'Date', 'People coming', 'Vegetarian', 'Non-vegetarian', 'Jain'],
      ['Haldi', 'Sat 6 Mar 2027, 10:00 am', '3', '3', '0', '0'],
      ['Wedding', 'Sun 7 Mar 2027, 10:30 am', '2', '0', '2', '0'],
    ])
    expect((await stranger.get(`/v1/events/${other.id}/guests/export.xlsx`)).status).toBe(404)
    expect(typeof guestWorkbook).toBe('function')
  })
})
