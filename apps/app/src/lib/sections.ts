import { defaultTitle, type EventContent, type Section, type SectionType } from '@linksmyevent/content'

/**
 * The parts of a page, for My page and "Order of your page" (owner, 26 Dec 2026): what is on the page now, and
 * one switch per part. Two parts also have a switch of their own in the content (the countdown and guest replies);
 * here they are one, so the couple never meets two switches for the same thing.
 */
const enabled = (c: EventContent, type: SectionType) =>
  c.sections.find((s) => s.type === type)?.enabled ?? false

/** The couple's own choice: this part is meant to be on the page. */
export function isOn(c: EventContent, type: SectionType): boolean {
  if (type === 'countdown') return enabled(c, type) && c.settings.showCountdown
  if (type === 'rsvp') return enabled(c, type) && c.rsvp.enabled
  return enabled(c, type)
}

export function turn(c: EventContent, type: SectionType, on: boolean): void {
  c.sections = c.sections.map((s) => (s.type === type ? { ...s, enabled: on } : s))
  if (type === 'countdown') c.settings.showCountdown = on
  if (type === 'rsvp') c.rsvp.enabled = on
}

/** Something is written in it. A part with nothing in it is never on the page, whatever its switch says. */
export function hasWords(c: EventContent, type: SectionType): boolean {
  if (type === 'story') return Boolean(c.story?.text)
  if (type === 'album') return c.album.photos.length > 0
  if (type === 'functions') return c.functions.length > 0
  if (type === 'livestream') return Boolean(c.livestream?.url)
  if (type === 'links') return c.links.length > 0
  if (type === 'faq') return Boolean(c.faq?.length)
  return true
}

export const onPage = (c: EventContent, type: SectionType) => isOn(c, type) && hasWords(c, type)

/** What each design says it draws (`shows` of /v1/templates), in the words it uses. */
const DRAWN_AS: Partial<Record<SectionType, string>> = {
  countdown: 'Countdown',
  story: 'Our story',
  functions: 'Functions',
  rsvp: 'Replies',
  album: 'Photos',
  livestream: 'Live stream',
  links: 'Links',
  faq: 'Questions',
}
/** Whether the design has a place for this part. A design we know nothing about is taken to have one. */
export function draws(shows: string[] | null | undefined, type: SectionType): boolean {
  const word = DRAWN_AS[type]
  return !shows || !word || shows.includes(word)
}

/** Move one part to where another is now. By name, not by number, so it stays right whatever changed before. */
export function moveTo(c: EventContent, type: SectionType, over: SectionType): void {
  const rows = movable(c.sections)
  const from = rows.findIndex((s) => s.type === type)
  const to = rows.findIndex((s) => s.type === over)
  if (from < 0 || to < 0 || from === to) return
  const [row] = rows.splice(from, 1)
  rows.splice(to, 0, row!)
  c.sections = inOrder(c.sections, rows)
}

/** The parts a couple can move: the names are always first and the thank-you line always last. */
export const movable = (sections: Section[]) =>
  sections.filter((s) => s.type !== 'cover' && s.type !== 'footer')

/** The whole page again, with its movable parts in this order. */
export function inOrder(sections: Section[], order: Section[]): Section[] {
  const only = (type: SectionType) => sections.filter((s) => s.type === type)
  return [...only('cover'), ...order, ...only('footer')]
}

/** The page title we make: "Meera & Arjun’s wedding". */
export const madeTitle = (c: EventContent) =>
  defaultTitle(c.occasion, c.people.primary.trim(), c.people.secondary?.trim() || undefined)

/**
 * What one form changes, put on the page as it is stored by then. The rest of the page (the order of the parts,
 * photos that arrived while the form was open) stays as stored.
 */
export function putPart(c: EventContent, from: EventContent, type: SectionType) {
  if (type === 'cover') {
    const photo = c.cover.photo
    Object.assign(c, {
      people: from.people,
      occasion: from.occasion,
      title: from.title,
      mainDate: from.mainDate,
      city: from.city,
      cover: { ...from.cover, photo },
    })
    if (!photo) delete c.cover.photo
    if (!c.city) delete c.city
  } else if (type === 'story') {
    const photo = c.story?.photo
    if (!from.story) delete c.story
    else {
      const { photo: _old, ...words } = from.story
      c.story = { ...words, ...(photo ? { photo } : {}) }
    }
  } else if (type === 'functions') {
    c.functions = from.functions
    c.settings.liveMap = from.settings.liveMap
    c.settings.dressColours = from.settings.dressColours
  } else if (type === 'rsvp') c.rsvp = from.rsvp
  else if (type === 'links') c.links = from.links
  else if (type === 'livestream') {
    if (from.livestream) c.livestream = from.livestream
    else delete c.livestream
  } else if (type === 'faq') {
    if (from.faq) c.faq = from.faq
    else delete c.faq
  }
  turn(c, type, isOn(from, type))
}
