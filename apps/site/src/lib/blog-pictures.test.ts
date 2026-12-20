import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { ARTICLE_TOPICS } from '@linksmyevent/content'
import { describe, expect, it } from 'vitest'
import { shotSrc } from '../content/design-shots'
import { guidePicture, guidePictures } from './blog-pictures'

const file = (src: string) => fileURLToPath(new URL(`../../public${src}.webp`, import.meta.url))

describe('guide pictures', () => {
  it('gives every topic real design pictures, in three sizes', () => {
    for (const topic of ARTICLE_TOPICS)
      for (let n = 0; n < 6; n++) {
        const src = shotSrc(...guidePicture(topic, n))
        expect(existsSync(file(src)), src).toBe(true)
        expect(existsSync(file(`${src}-300`)), `${src}-300`).toBe(true)
        expect(existsSync(file(`${src}-450`)), `${src}-450`).toBe(true)
      }
  })

  it('does not show the same picture on two guides of a topic in a row', () => {
    for (const topic of ARTICLE_TOPICS) expect(guidePicture(topic, 0)).not.toEqual(guidePicture(topic, 1))
  })

  it('counts each guide within its own topic', () => {
    const list = [{ topic: 'guests' }, { topic: 'photos' }, { topic: 'guests' }] as const
    expect(guidePictures(list)).toEqual([
      guidePicture('guests', 0),
      guidePicture('photos', 0),
      guidePicture('guests', 1),
    ])
  })
})
