import { describe, expect, it } from 'vitest'
import {
  LOOK_ANIMS,
  LOOK_FONTS,
  LookSchema,
  lookAnims,
  lookCss,
  lookFontQuery,
  readLook,
  type Look,
  type TemplateBundle,
} from '../src'

/** The look file (plan 2026-12-02-studio-editor-and-team, Task 1). */

const names: Look = {
  v: 1,
  parts: { names: { ink: '#3A2A10', size: 70, align: 'center', font: 'pinyon-script' } },
}

describe('lookCss', () => {
  it('turns a part’s look into one rule that wins over the design', () => {
    const css = lookCss(names, { fonts: true })
    expect(css).toContain(
      `[data-part="names"]{--ink:#3A2A10 !important;color:#3A2A10 !important;font-family:'Pinyon Script',`,
    )
    expect(css).toContain('font-size:min(70px,17.95vw) !important')
    expect(css).toContain('text-align:center !important')
  })

  it('leaves fonts out when the couple chose a font', () => {
    expect(lookCss(names, { fonts: false })).not.toContain('font-family')
  })

  it('maps every colour and space', () => {
    const css = lookCss(
      { v: 1, parts: { cover: { bg: '#FFFFFF', accent: '#C9A227', line: '#E0D4C0', space: 26 } } },
      { fonts: true },
    )
    expect(css).toContain('--bg:#FFFFFF !important;background-color:#FFFFFF !important')
    expect(css).toContain('--accent:#C9A227 !important')
    expect(css).toContain('--line:#E0D4C0 !important;border-color:#E0D4C0 !important')
    expect(css).toContain('padding:26px !important')
  })

  it('never writes "<", whatever valid look it gets', () => {
    for (const font of LOOK_FONTS)
      for (const align of ['left', 'center', 'right'] as const) {
        const look = LookSchema.parse({
          v: 1,
          parts: {
            'a-b': {
              bg: '#000',
              ink: '#ffffff',
              accent: '#12345678',
              font: font.id,
              size: 12,
              space: 80,
              align,
            },
          },
        })
        const css = lookCss(look, { fonts: true })
        expect(css).not.toContain('<')
        expect(css.match(/\{/g)).toHaveLength(1)
      }
  })

  it('is empty for an empty look', () => {
    expect(lookCss({ v: 1, parts: {} }, { fonts: true })).toBe('')
  })
})

describe('LookSchema', () => {
  const bad = (part: Record<string, unknown>, id = 'names') =>
    LookSchema.safeParse({ v: 1, parts: { [id]: part } }).success
  it('refuses anything that could carry CSS or markup', () => {
    expect(bad({ ink: '#fff;}</style><script>' })).toBe(false)
    expect(bad({ ink: '#fff' }, 'x"]{}')).toBe(false)
    expect(bad({ size: 500 })).toBe(false)
    expect(bad({ size: 20.5 })).toBe(false)
    expect(bad({ font: 'comic-sans' })).toBe(false)
    expect(bad({ align: 'justify' })).toBe(false)
    expect(bad({ anim: { preset: 'curtain-reveal', delay: 0, strength: 'normal' } })).toBe(false)
    expect(bad({ anim: { preset: 'float', delay: 4, strength: 'normal' } })).toBe(false)
  })
  it('takes the board’s animations', () => {
    expect(LOOK_ANIMS).toEqual(['fade-on-scroll', 'rise-by-word', 'float'])
    expect(bad({ anim: { preset: 'rise-by-word', delay: 0.4, strength: 'gentle' } })).toBe(true)
  })
})

describe('lookFontQuery and lookAnims', () => {
  it('loads only the fonts the look uses', () => {
    expect(lookFontQuery(names)).toBe('family=Pinyon+Script')
    expect(lookFontQuery({ v: 1, parts: { a: { ink: '#000' } } })).toBe('')
  })
  it('lists each part’s animation', () => {
    expect(
      lookAnims({
        v: 1,
        parts: { names: { anim: { preset: 'rise-by-word', delay: 0.4, strength: 'gentle' } }, date: {} },
      }),
    ).toEqual([{ part: 'names', preset: 'rise-by-word', delay: 0.4, strength: 'gentle' }])
  })
})

describe('readLook', () => {
  const bundle = (look?: string): TemplateBundle =>
    ({
      manifest: { parts: [{ id: 'names', name: 'Names' }] },
      files: look === undefined ? {} : { 'look.json': look },
      assets: {},
    }) as unknown as TemplateBundle
  it('reads the design’s look, dropping parts it doesn’t list', () => {
    const look = readLook(
      bundle(JSON.stringify({ v: 1, parts: { names: { ink: '#000' }, gone: { ink: '#111' } } })),
    )
    expect(look).toEqual({ v: 1, parts: { names: { ink: '#000' } } })
  })
  it('is null without a look, or with a broken one', () => {
    expect(readLook(bundle())).toBeNull()
    expect(readLook(bundle('{nope'))).toBeNull()
  })
})
