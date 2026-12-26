import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { checkTemplate } from '../src/check'
import { lighthouseProblems, sidewaysProblems } from '../src/check/browser'

const root = join(import.meta.dirname, '..', '..', '..')
const messages = (report: Awaited<ReturnType<typeof checkTemplate>>, id: number) =>
  report.checks.find((c) => c.id === id)?.messages.join('\n') ?? ''

describe('template checker (static checks)', () => {
  it('passes the starter template', async () => {
    const report = await checkTemplate(join(import.meta.dirname, '..', 'template'), { browser: false })
    expect(report.checks.filter((c) => c.status === 'fail')).toEqual([])
  })

  it('fails a broken template with clear messages', async () => {
    const report = await checkTemplate(join(import.meta.dirname, 'fixtures', 'broken'), { browser: false })
    expect(report.passed).toBe(false)
    expect(messages(report, 1)).toContain('Missing sections/faq.liquid')
  })

  it('explains each problem once the files exist', async () => {
    // Same broken template but with the missing file restored, so every later check runs.
    const { cpSync, mkdtempSync, writeFileSync } = await import('node:fs')
    const { tmpdir } = await import('node:os')
    const dir = mkdtempSync(join(tmpdir(), 'lme-broken-'))
    cpSync(join(import.meta.dirname, 'fixtures', 'broken'), dir, { recursive: true })
    writeFileSync(join(dir, 'sections', 'faq.liquid'), '<section id="faq"></section>')
    const report = await checkTemplate(dir, { browser: false })
    expect(report.passed).toBe(false)
    expect(messages(report, 3)).toContain(
      'fn.venueNmae → "functions[].venueNmae" is not in the content schema',
    )
    expect(messages(report, 3)).toContain('"couple" is not in the content schema')
    expect(messages(report, 4)).toContain('cannot add <script> tags')
    expect(messages(report, 4)).toContain('iframe to https://evil.example.com/ is not allowed')
    expect(messages(report, 4)).toContain('can only import from @linksmyevent/motion')
    expect(messages(report, 4)).toContain('cannot make network requests')
    expect(messages(report, 4)).toContain('eval and new Function are not allowed')
    expect(messages(report, 5)).toContain('"spin-wildly" is not a motion preset')
    expect(messages(report, 8)).toContain('Faint: text --ink on --bg is 1.92:1 (needs 4.5:1)')
  })

  it('fails a design script that scrolls with scrollIntoView (it moves the website around the phone preview)', async () => {
    const { cpSync, mkdtempSync, writeFileSync } = await import('node:fs')
    const { tmpdir } = await import('node:os')
    const dir = mkdtempSync(join(tmpdir(), 'lme-scroll-'))
    cpSync(join(root, 'packages/template-kit/template'), dir, { recursive: true })
    writeFileSync(
      join(dir, 'script.js'),
      "document.querySelector('#rsvp')?.scrollIntoView({ block: 'start' })\n",
    )
    const report = await checkTemplate(dir, { browser: false })
    expect(report.passed).toBe(false)
    expect(messages(report, 4)).toContain('script.js: scrollIntoView also moves the website around the phone')
  })

  it('fails a design whose footer never shows the Linksmyevent badge', async () => {
    const { cpSync, mkdtempSync, writeFileSync } = await import('node:fs')
    const { tmpdir } = await import('node:os')
    const dir = mkdtempSync(join(tmpdir(), 'lme-badge-'))
    cpSync(join(root, 'packages/template-kit/template'), dir, { recursive: true })
    writeFileSync(join(dir, 'sections', 'footer.liquid'), '<footer id="footer"><p>Thank you</p></footer>')
    const report = await checkTemplate(dir, { browser: false })
    expect(report.passed).toBe(false)
    expect(messages(report, 1)).toContain(
      'sections/footer.liquid must show the “Made with Linksmyevent” badge',
    )
  })

  it('the badge link in every footer we ship is nofollow: it is our own credit, not a vote', async () => {
    const { readFileSync } = await import('node:fs')
    for (const file of [
      'packages/template-kit/template/sections/footer.liquid',
      'packages/template-kit/family/sections/footer.liquid',
      'templates/celeste/sections/footer.liquid',
    ])
      expect(readFileSync(join(root, file), 'utf8'), file).toContain(
        'rel="nofollow noopener">Made with Linksmyevent',
      )
  })

  it('lets a partial read the values its caller passes in, and nothing else', async () => {
    const { cpSync, mkdtempSync, readFileSync, writeFileSync } = await import('node:fs')
    const { tmpdir } = await import('node:os')
    const dir = mkdtempSync(join(tmpdir(), 'lme-render-'))
    cpSync(join(root, 'packages/template-kit/template'), dir, { recursive: true })
    writeFileSync(
      join(dir, 'sections', '_words.liquid'),
      '{% if key == "hi" %}Hello {{ content.people.primary }}{% endif %}{{ stray }}',
    )
    const footer = join(dir, 'sections', 'footer.liquid')
    writeFileSync(
      footer,
      readFileSync(footer, 'utf8') + "{% render 'sections/_words', key: 'hi', content: content %}",
    )
    const report = await checkTemplate(dir, { browser: false })
    expect(messages(report, 3)).not.toContain('"key"')
    expect(messages(report, 3)).toContain(
      'sections/_words.liquid: "stray" is not something templates can read',
    )
  })
})

describe('template checker (phone width)', () => {
  it('fails a page that scrolls sideways on a 360 px phone, naming the sample and the width', () => {
    expect(
      sidewaysProblems([
        { sample: 'long-names.json', scrollWidth: 412, width: 360 },
        { sample: 'birthday.json', scrollWidth: 360, width: 360 },
      ]),
    ).toEqual([
      'No sideways scroll on phones: with long-names.json the page is 412 px wide on a 360 px screen',
    ])
  })
})

// No size limit on any design, free or premium: the design team looks after quality (owner, 5 Dec 2026).
describe('template checker (page weight is shown, never a limit)', () => {
  /** The starter with one big image on the cover (`times` times), marked free or premium. */
  async function heavy(tier: 'free' | 'premium', kb = 1300, times = 1) {
    const { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } = await import('node:fs')
    const { tmpdir } = await import('node:os')
    const dir = mkdtempSync(join(tmpdir(), 'lme-heavy-'))
    cpSync(join(root, 'packages/template-kit/template'), dir, { recursive: true })
    mkdirSync(join(dir, 'assets'), { recursive: true })
    writeFileSync(join(dir, 'assets/big.webp'), Buffer.alloc(kb * 1024, 7))
    const cover = join(dir, 'sections/cover.liquid')
    writeFileSync(
      cover,
      readFileSync(cover, 'utf8') +
        `<img src="{{ 'assets/big.webp' | asset_url }}" alt="" width="10" height="10">`.repeat(times),
    )
    const manifest = JSON.parse(readFileSync(join(dir, 'template.json'), 'utf8'))
    writeFileSync(join(dir, 'template.json'), JSON.stringify({ ...manifest, tier }))
    return checkTemplate(dir, { browser: false })
  }

  it('never fails or warns a design for its weight, free or premium', async () => {
    for (const tier of ['free', 'premium'] as const) {
      const report = await heavy(tier, 3000)
      const weight = report.checks.find((c) => c.id === 6)!
      expect(weight.status, tier).toBe('pass')
      expect(weight.messages, tier).toEqual([])
      expect(weight.name, tier).toMatch(/^Page weight \(heaviest page about \d+ KB/)
      expect(weight.name, tier).not.toMatch(/limit|of \d+ KB/)
    }
  })

  it('counts an image used twice once, as the phone downloads it once', async () => {
    const free = await heavy('free', 600, 2)
    expect(free.weightKb).toBeLessThan(1000)
  })

  it('records the heaviest page in the report', async () => {
    const premium = await heavy('premium')
    expect(premium.weightKb).toBeGreaterThan(1300)
  })
})

describe('template checker (Lighthouse)', () => {
  it('shows the speed score but only fails on accessibility', () => {
    expect(lighthouseProblems(40, 95)).toEqual([])
    expect(lighthouseProblems(99, 80)).toEqual(['Accessibility 80 (needs 90)'])
  })
})

describe('template checker (photo spots)', () => {
  it('fails a design that does not say how many photos it shows', async () => {
    const { cpSync, mkdtempSync, readFileSync, writeFileSync } = await import('node:fs')
    const { tmpdir } = await import('node:os')
    const dir = mkdtempSync(join(tmpdir(), 'lme-spots-'))
    cpSync(join(root, 'packages/template-kit/template'), dir, { recursive: true })
    const manifest = JSON.parse(readFileSync(join(dir, 'template.json'), 'utf8'))
    expect(manifest.photoSpots).toMatchObject({ cover: true, story: true, gallery: 4 })
    delete manifest.photoSpots
    writeFileSync(join(dir, 'template.json'), JSON.stringify(manifest))
    const report = await checkTemplate(dir, { browser: false })
    expect(report.passed).toBe(false)
    expect(messages(report, 1)).toContain(
      'Say how many photos this design shows: add photoSpots to template.json.',
    )
  })

  it('refuses more than 24 gallery photos', async () => {
    const { cpSync, mkdtempSync, readFileSync, writeFileSync } = await import('node:fs')
    const { tmpdir } = await import('node:os')
    const dir = mkdtempSync(join(tmpdir(), 'lme-spots-'))
    cpSync(join(root, 'packages/template-kit/template'), dir, { recursive: true })
    const manifest = JSON.parse(readFileSync(join(dir, 'template.json'), 'utf8'))
    manifest.photoSpots = { cover: true, story: true, gallery: 40 }
    writeFileSync(join(dir, 'template.json'), JSON.stringify(manifest))
    const report = await checkTemplate(dir, { browser: false })
    expect(messages(report, 1)).toContain('template.json photoSpots.gallery')
  })
})
