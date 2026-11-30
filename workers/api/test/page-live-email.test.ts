import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { APP, testApi } from './helpers'

const json = async (res: Response) => (await res.json()) as any

describe('“Your page is live” email (task 1.24)', () => {
  let api: Awaited<ReturnType<typeof testApi>>
  beforeAll(async () => {
    api = await testApi()
  })
  afterAll(() => api.dispose())

  it('is sent on the first publish only, with the link and a WhatsApp share', async () => {
    const couple = await api.signIn('priya@example.com')
    const { event } = await json(
      await couple.post('/v1/events', {
        occasion: 'wedding',
        primary: 'Priya',
        secondary: 'Rahul',
        mainDate: '2027-02-14',
      }),
    )
    const content = structuredClone(event.content)
    content.functions = [
      {
        id: 'fn_wedding0001',
        name: 'Wedding',
        startsAt: '2027-02-14T10:30:00+05:30',
        venueName: 'Hall',
        rsvpEnabled: true,
      },
    ]
    await couple.put(`/v1/events/${event.id}/content`, { content })
    const before = api.outbox.length
    const { event: live } = await json(await couple.post(`/v1/events/${event.id}/publish`))

    expect(api.outbox).toHaveLength(before + 1)
    const mail = api.outbox.at(-1)!
    expect(mail.to).toBe('priya@example.com')
    expect(mail.subject).toBe(`Your page is live: ${content.title}`)
    expect(mail.text).toContain(`Here’s your link: ${live.url}`)
    expect(mail.html).toContain(`href="${live.url}"`)
    expect(mail.html).toContain('https://wa.me/?text=')
    expect(mail.html).toContain('Priya &amp; Rahul') // the title is escaped in the HTML
    // Replies are seen in the account, which lives on the website at /account (build roadmap Part 1).
    expect(mail.html).toContain(`href="${APP}/account"`)

    await couple.post(`/v1/events/${event.id}/publish`)
    expect(api.outbox).toHaveLength(before + 1) // publishing again: no second email
  })
})
