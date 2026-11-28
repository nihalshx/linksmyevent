import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { checkTemplate } from '../src/check'
import { sidewaysProblems } from '../src/check/browser'

const root = join(import.meta.dirname, '..', '..', '..')
const messages = (report: Awaited<ReturnType<typeof checkTemplate>>, id: number) =>
  report.checks.find((c) => c.id === id)?.messages.join('\n') ?? ''

describe('template checker (static checks)', () => {
  it('passes Royal', async () => {
    const report = await checkTemplate(join(root, 'templates/royal'), { browser: false })
    expect(report.checks.filter((c) => c.status === 'fail')).toEqual([])
    expect(report.checks.map((c) => c.id)).toEqual([1, 2, 3, 4, 5, 6, 8])
  })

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

  it('fails a design whose footer never shows the Linksmyevent badge', async () => {
    const { cpSync, mkdtempSync, writeFileSync } = await import('node:fs')
    const { tmpdir } = await import('node:os')
    const dir = mkdtempSync(join(tmpdir(), 'lme-badge-'))
    cpSync(join(root, 'templates/royal'), dir, { recursive: true })
    writeFileSync(join(dir, 'sections', 'footer.liquid'), '<footer id="footer"><p>Thank you</p></footer>')
    const report = await checkTemplate(dir, { browser: false })
    expect(report.passed).toBe(false)
    expect(messages(report, 1)).toContain(
      'sections/footer.liquid must show the “Made with Linksmyevent” badge',
    )
  })

  it('lets a partial read the values its caller passes in, and nothing else', async () => {
    const { cpSync, mkdtempSync, readFileSync, writeFileSync } = await import('node:fs')
    const { tmpdir } = await import('node:os')
    const dir = mkdtempSync(join(tmpdir(), 'lme-render-'))
    cpSync(join(root, 'templates/royal'), dir, { recursive: true })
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
