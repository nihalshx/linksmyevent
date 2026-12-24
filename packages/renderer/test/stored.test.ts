import { describe, expect, it } from 'vitest'
import { splitStored, type TemplateBundle } from '../src'

const b64 = (bytes: number[]) => btoa(String.fromCharCode(...bytes))
const bundle = (): TemplateBundle => ({
  manifest: { id: 'rose-swan', version: '1.1.0' } as TemplateBundle['manifest'],
  files: { 'styles.css': 'a{}' },
  assets: {
    'assets/opening.mp4': { mime: 'video/mp4', base64: b64([1, 2, 3, 4, 5]) },
    'assets/paper.webp': { mime: 'image/webp', base64: b64([9, 9]) },
  },
})

describe('splitStored', () => {
  it('moves a film out of the bundle and says where it is kept', () => {
    const { bundle: light, stored } = splitStored(bundle())
    expect(stored).toHaveLength(1)
    expect(stored[0]!.key).toBe('tpl/rose-swan@1.1.0/assets/opening.mp4')
    expect(stored[0]!.mime).toBe('video/mp4')
    expect([...stored[0]!.bytes]).toEqual([1, 2, 3, 4, 5])
    expect(light.assets['assets/opening.mp4']).toEqual({
      mime: 'video/mp4',
      base64: '',
      stored: { key: 'tpl/rose-swan@1.1.0/assets/opening.mp4', size: 5 },
    })
  })

  it('leaves pictures in the bundle and does not change the bundle it was given', () => {
    const given = bundle()
    const { bundle: light } = splitStored(given)
    expect(light.assets['assets/paper.webp']).toEqual(given.assets['assets/paper.webp'])
    expect(given.assets['assets/opening.mp4']!.base64).not.toBe('')
  })

  it('keeps a film that is already stored elsewhere as it is (a copied look)', () => {
    const once = splitStored(bundle()).bundle
    const copy = { ...once, manifest: { ...once.manifest, version: '1.1.0-look2' } }
    const again = splitStored(copy)
    expect(again.stored).toHaveLength(0)
    expect(again.bundle.assets['assets/opening.mp4']!.stored!.key).toBe(
      'tpl/rose-swan@1.1.0/assets/opening.mp4',
    )
  })
})
