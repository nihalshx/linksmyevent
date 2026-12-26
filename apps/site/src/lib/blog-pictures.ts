import type { Topic } from '@linksmyevent/content'
import type { ShotPart } from '../content/design-shots'

/**
 * The picture on a guide that has no cover photo (board WebBlog, owner 20 Dec 2026): a real screen of one of
 * our designs, shown in a phone. Each topic has its own screens, so a guide about replies shows a reply form and
 * a guide about functions shows a schedule. Guides of one topic take turns through that topic's screens.
 */
type Picture = readonly [cover: string, part: ShotPart]

const PICTURES: Record<Topic, readonly Picture[]> = {
  planning: [
    ['jacaranda-house', 'cover'],
    ['celeste', 'countdown'],
    ['rose-swan', 'countdown'],
  ],
  invitations: [
    ['celeste', 'opening'],
    ['rose-swan', 'cover'],
    ['celeste', 'cover'],
  ],
  guests: [
    ['celeste', 'reply'],
    ['rose-swan', 'reply'],
    ['midnight-lace', 'reply'],
  ],
  functions: [
    ['rose-swan', 'functions'],
    ['celeste', 'functions'],
    ['raj-bagh', 'functions'],
  ],
  photos: [
    ['celeste', 'photos'],
    ['rose-swan', 'photos'],
    ['raj-bagh', 'photos'],
  ],
}

/** The picture for the nth guide (from 0) of a topic. */
export function guidePicture(topic: Topic, n: number): Picture {
  const list = PICTURES[topic]
  return list[n % list.length]!
}

/** One picture per guide, in the list's order; each guide is counted within its own topic. */
export function guidePictures(list: readonly { topic: Topic }[]): Picture[] {
  const seen = new Map<Topic, number>()
  return list.map(({ topic }) => {
    const n = seen.get(topic) ?? 0
    seen.set(topic, n + 1)
    return guidePicture(topic, n)
  })
}
