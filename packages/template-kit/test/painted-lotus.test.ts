import { join } from 'node:path'
import type { Server } from 'node:http'
import type { Browser, BrowserContextOptions, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { EventContent } from '@linksmyevent/content'
import { buildBundle } from '../src/bundle'
import { launchBrowser } from '../src/check/browser'
import { renderLocal } from '../src/local-render'
import { startPreview } from '../src/preview'
import { loadSample } from '../src/samples'

const dir = join(import.meta.dirname, '..', '..', '..', 'templates', 'painted-lotus')
const SAMPLE = 'wedding-5-functions.json'
const ASSETS = '/_t/painted-lotus@1.0.0/assets'

const named = (content: EventContent, names: string[]): EventContent => ({
  ...content,
  functions: names.map((name, i) => ({ ...content.functions[0]!, id: `fn_test${i}`, name })),
})
/** The same page with only these sections, in this order. */
const ordered = (content: EventContent, types: string[]): EventContent => ({
  ...content,
  sections: types.map((type) => ({ type, enabled: true })) as EventContent['sections'],
})
const switched = (content: EventContent, settings: Partial<EventContent['settings']>): EventContent => ({
  ...content,
  settings: { ...content.settings, ...settings },
})
/** The small framed painting each function gets, in order. */
const paintings = (html: string) =>
  [...html.matchAll(/<img class="lo-medal" src="[^"]*\/fn-(\w+)\.webp"/g)].map((m) => m[1])
/** The big pieces of the page, from top to bottom. */
const pieces = (html: string) =>
  [
    ...html.matchAll(
      /<(?:section|div|footer) class="(?:lo-sec )?(?:lo-scene )?(?:lo-dark )?lo-(stage|invite|with|countdown|story|functions|venue|dress|reply|photos|more|live|links|know|wishbox|closing|made)\b/g,
    ),
  ].map((m) => m[1])
const places = (html: string) =>
  [
    ...html.matchAll(
      /<div class="lo-card"><p class="lo-for">.*?<img class="lo-deco lo-sprig"[^>]*><\/div>/gs,
    ),
  ].map((m) => m[0])
const part = (html: string, name: string) =>
  html.match(new RegExp(`<section class="[^"]*\\blo-${name}\\b[^"]*".*?</section>`, 's'))?.[0] ?? ''
/** The calendar page: the letters, the empty squares before the first, and the days. */
const calendar = (html: string) => {
  const grid = html.match(/<div class="lo-grid" aria-hidden="true">(.*?)<\/div><\/div>/s)?.[1] ?? ''
  return {
    month: html.match(/<p class="lo-mon">([^<]*)<\/p>/)?.[1],
    letters: [...grid.matchAll(/<b>(\w)<\/b>/g)].map((m) => m[1]).join(''),
    lead: grid.match(/<i><\/i>/g)?.length ?? 0,
    days: grid.match(/<span[^>]*>\d+/g)?.length ?? 0,
    circled: grid.match(/<span class="lo-day">(\d+)<svg/)?.[1],
  }
}

describe('Painted Lotus (markup)', () => {
  const content = loadSample(SAMPLE)
  const bundle = buildBundle(dir)
  const draw = (c: EventContent, options: Partial<Parameters<typeof renderLocal>[2]> = {}) =>
    renderLocal(bundle, c, { origin: 'http://localhost', ...options })
  const html = draw(content)

  it('opens on the owner’s film: the lotus bud before sunrise, the names and "Open invitation"', () => {
    const film = html.match(/<video[^>]*>/)?.[0] ?? ''
    expect(film).toContain(`src="${ASSETS}/opening.mp4"`)
    expect(film).toContain(`poster="${ASSETS}/film-start.webp"`)
    expect(film).toContain('muted')
    expect(film).toContain('playsinline')
    expect(html).toContain(
      `<img class="lo-shut" src="${ASSETS}/film-start.webp" alt="" width="1080" height="1920">`,
    )
    expect(html).toContain(
      '<div class="lo-opening" data-part="envelope"><p class="lo-names lo-openNames lo-two" aria-hidden="true"><span>Priya</span> <span class="lo-amp">&amp;</span> <span>Rahul</span></p><button class="lo-btn lo-open" type="button">Open invitation</button></div>',
    )
    // The bud and the film lie on the cover's own plate, over the open lotus and its falling petals, as in the kit.
    const stage = html.match(/<section class="lo-stage".*?<\/section>/s)?.[0] ?? ''
    const plate = stage.match(/<div class="lo-plate">.*?<\/video>/s)?.[0] ?? ''
    expect(plate).toContain('<img class="lo-shut"')
    expect(plate).toContain('<video class="lo-film"')
    expect(plate.indexOf('class="lo-still"')).toBeLessThan(plate.indexOf('class="lo-drift"'))
    expect(plate.indexOf('class="lo-drift"')).toBeLessThan(plate.indexOf('class="lo-shut"'))
    expect(stage).toContain('class="lo-opening"')
    expect(html).not.toContain('<!--open-->')
    expect(html).not.toContain('<!--film-->')
    expect(html).toContain(`href="${ASSETS}/film-start.webp" fetchpriority="high"`)
    // The kit has no Sound button, and neither has ours.
    expect(html).not.toMatch(/Sound/)
  })

  it('leaves the opening out of the couple’s preview', () => {
    const preview = draw(content, { preview: 'page' })
    expect(preview).not.toContain('<video')
    expect(preview).not.toContain('class="lo-shut"')
    expect(preview).not.toContain('<div class="lo-opening"')
    expect(preview).toContain('<h1 class="lo-names lo-two" data-part="names">')
    expect(preview).toContain(`href="${ASSETS}/cover.webp" fetchpriority="high"`)
    expect(draw(content, { preview: 'opening' })).toContain('<div class="lo-opening" data-part="envelope">')
  })

  it('writes the hosts, the names, the tagline and the date over the open lotus, with five falling petals', () => {
    expect(html).toContain(
      `<img class="lo-still" src="${ASSETS}/cover.webp" alt="" width="1080" height="1920"`,
    )
    expect(html).toContain(
      '<p class="lo-hosts" data-part="above-names">With the blessings of the Menon and Nair families</p>',
    )
    expect(html).toContain(
      '<h1 class="lo-names lo-two" data-part="names"><span>Priya</span> <span class="lo-amp">&amp;</span> <span>Rahul</span></h1>',
    )
    expect(html).toContain('<p class="lo-tagline">Two families, one celebration</p>')
    expect(html).toContain('<p class="lo-date" data-part="date">Sunday, 14 February 2027</p>')
    // The kit's five petals: where each starts, how wide it is, how long it falls and when it began.
    const drift = html.match(/<div class="lo-drift" aria-hidden="true">(.*?)<\/div>/s)?.[1] ?? ''
    expect(
      [...drift.matchAll(/petal(\d)\.webp"[^>]*style="([^"]*)"/g)].map((m) => `${m[1]} ${m[2]}`),
    ).toEqual([
      '1 left:8%;--w:6%;--d:19s;--y:0s',
      '2 left:30%;--w:4%;--d:24s;--y:-10s',
      '3 left:54%;--w:5%;--d:21s;--y:-5s',
      '4 left:72%;--w:4.4%;--d:26s;--y:-16s',
      '1 left:88%;--w:6%;--d:20s;--y:-12s',
    ])
    const one = draw({ ...content, people: { primary: 'Anjali' }, cover: {} })
    expect(one).toContain('<h1 class="lo-names lo-two" data-part="names"><span>Anjali</span></h1>')
    expect(one).not.toContain('class="lo-hosts"')
    expect(one).not.toContain('class="lo-tagline"')
  })

  it('holds the cover photo in the white lace heart on the pond; the first letters when there is no photo', () => {
    const invite = part(html, 'invite')
    expect(invite).toContain(`<img src="${ASSETS}/sc-water.webp" alt="" width="900" height="749"`)
    expect(invite).toContain('<h2>We are getting married</h2>')
    expect(invite).toMatch(/<div class="lo-heart"><div class="lo-in"><img src="[^"]+" srcset="[^"]+"/)
    expect(invite).toContain(`/${content.cover.photo!.id}/`)
    expect(invite).toContain(`<img class="lo-rim" src="${ASSETS}/heart.webp" alt="" width="900" height="919"`)
    expect(
      invite.match(/<div class="lo-float" aria-hidden="true">(<img [^>]*petal\d\.webp[^>]*>){4}<\/div>/),
    ).not.toBeNull()
    const bare = part(draw({ ...content, cover: {} }), 'invite')
    expect(bare).toContain(
      '<div class="lo-in"><span aria-hidden="true"><span class="lo-i">P</span> <small>&amp;</small> <span class="lo-i">R</span></span></div>',
    )
    expect(bare).not.toMatch(/<div class="lo-in"><img/)
    expect(part(draw({ ...content, people: { primary: 'Anjali' }, cover: {} }), 'invite')).toContain(
      '<div class="lo-in"><span aria-hidden="true"><span class="lo-i">A</span></span></div>',
    )
    expect(part(draw({ ...content, occasion: 'engagement' }), 'invite')).toContain(
      '<h2>We are getting engaged</h2>',
    )
    expect(part(draw({ ...content, occasion: 'anniversary' }), 'invite')).toContain(
      '<h2>We are celebrating</h2>',
    )
  })

  it('writes the names on the porcelain plate in the meadow, with the two flowers laid on it', () => {
    const plate = part(html, 'with')
    expect(plate).toContain(`<img src="${ASSETS}/sc-meadow.webp" alt="" width="900" height="1574"`)
    expect(plate).toContain(
      `<div class="lo-dish"><img class="lo-rim" src="${ASSETS}/plate.webp" alt="" width="880" height="891" loading="lazy"><div class="lo-on"><p>With love, we invite you to our wedding</p><p class="lo-names lo-two"><span>Priya</span>`,
    )
    expect(plate).toContain(`<img class="lo-deco lo-d1" src="${ASSETS}/peony.webp"`)
    expect(plate).toContain(`<img class="lo-deco lo-d2" src="${ASSETS}/sweetpea.webp"`)
    expect(draw({ ...content, occasion: 'engagement' })).toContain(
      'With love, we invite you to our engagement',
    )
    expect(draw({ ...content, occasion: 'anniversary' })).toContain(
      'With love, we invite you to our anniversary',
    )
  })

  it('makes the calendar page from the date, with a heart drawn round the day', () => {
    // February 2027 starts on a Monday and has 28 days.
    expect(calendar(html)).toEqual({
      month: 'February 2027',
      letters: 'SMTWTFS',
      lead: 1,
      days: 28,
      circled: '14',
    })
    expect(html).toContain(
      '<span class="lo-day">14<svg viewBox="0 0 60 54"><path pathLength="100" d="M30 50C10 36 3 25 5 14C8 3 23 3 30 15C36 2 53 2 56 14C58 27 47 37 28 51"/></svg></span>',
    )
    const now = new Date('2027-01-01T06:00:00Z')
    // A leap year: February 2028 starts on a Tuesday and has 29 days.
    expect(calendar(draw({ ...content, mainDate: '2028-02-29' }, { now }))).toEqual({
      month: 'February 2028',
      letters: 'SMTWTFS',
      lead: 2,
      days: 29,
      circled: '29',
    })
    // A month of thirty days that starts on a Sunday, and a time late in the evening in India.
    expect(calendar(draw({ ...content, mainDate: '2027-11-30T22:30:00+05:30' }, { now }))).toEqual({
      month: 'November 2027',
      letters: 'SMTWTFS',
      lead: 1,
      days: 30,
      circled: '30',
    })
    expect(calendar(draw({ ...content, mainDate: '2027-08-01' }, { now }))).toEqual({
      month: 'August 2027',
      letters: 'SMTWTFS',
      lead: 0,
      days: 31,
      circled: '1',
    })
  })

  it('counts down over the lake, and the countdown is gone after the day', () => {
    expect(html).toMatch(/class="lo-sec lo-scene lo-countdown" id="countdown"[^>]*data-lo-clock="[^"]+"/)
    expect(part(html, 'countdown')).toContain(`<img src="${ASSETS}/sc-lake.webp"`)
    expect(html).toContain('<h2>Counting down</h2>')
    expect(html).toMatch(
      /<p class="lo-big lo-n">\d+<\/p><p>days to go<\/p><div class="lo-hms" hidden><div><b class="lo-n">00<\/b><span>hours<\/span>/,
    )
    expect(draw(content, { now: new Date('2027-03-01T06:00:00Z') })).not.toContain('id="countdown"')
  })

  it('hangs the story photo in the gold frame behind the kit’s brush stroke, over the letter the dove brought', () => {
    const story = part(html, 'story')
    expect(story).toContain(`<img src="${ASSETS}/sc-pavilion.webp"`)
    expect(story).toContain(
      `<div class="lo-gold"><img class="lo-rim" src="${ASSETS}/frame.webp" alt="" width="840" height="1085"`,
    )
    // One long zigzag stroke uncovers the photo: the kit's own mask, with its numbers.
    expect(story).toContain(
      '<svg class="lo-paint" viewBox="0 0 300 404" role="img" aria-label="Priya and Rahul laughing at a cafe">',
    )
    expect(story).toContain(
      '<feTurbulence type="fractalNoise" baseFrequency=".012 .11" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="14" xChannelSelector="R" yChannelSelector="G"/>',
    )
    expect(story).toContain(
      '<mask id="lo-pm1" maskUnits="userSpaceOnUse" x="-30" y="-30" width="360" height="464"><g filter="url(#lo-pm1f)"><path d="M-40,4L340,15.2L-29,71.33L329,82.53L-31,138.67L331,149.87L-33,206L333,217.2L-35,273.33L335,284.53L-37,340.67L337,351.87L-39,408L339,419.2" pathLength="100" stroke-width="88"/></g></mask>',
    )
    expect(story).toMatch(
      /<g mask="url\(#lo-pm1\)"><image href="[^"]*med_sample0002[^"]*" width="300" height="404" preserveAspectRatio="xMidYMid slice"\/><\/g>/,
    )
    expect(story).toMatch(
      /<div class="lo-letter"><img class="lo-deco lo-dove" [^>]*><h2>How it started<\/h2><p class="lo-text">.*<\/p><img class="lo-deco lo-lily"/s,
    )
    // The story's own line breaks are kept, and the frame is left out when there is no photo.
    const plain = draw({
      ...content,
      story: { heading: 'Our story', text: 'We met at a wedding.\n\nHe offered me jalebi.' },
    })
    expect(plain).toContain('<p class="lo-text">We met at a wedding.\n\nHe offered me jalebi.</p>')
    expect(plain).not.toContain('class="lo-gold"')
    expect(plain).not.toContain('<svg class="lo-paint"')
    const { story: _story, ...without } = content
    expect(draw(without)).not.toContain('id="story"')
  })

  it('picks each function’s small painting from its name, with the kit’s list in the kit’s order; any other name gets the two swans', () => {
    expect(paintings(html)).toEqual(['haldi', 'mehendi', 'sangeet', 'wedding', 'reception'])
    expect(
      paintings(
        draw(
          named(content, [
            'Mehndi night',
            'Nikah',
            'Shaadi',
            'Muhurtham',
            'Ring ceremony',
            'हल्दी',
            'വിവാഹം',
            'Wedding reception',
            'Engagement',
            'Manjal',
            'Mylanchi',
            'सगाई',
            'സൽക്കാരം',
            'Nischayam',
            'संगीत',
          ]),
        ),
      ),
    ).toEqual([
      'mehendi',
      'wedding',
      'wedding',
      'wedding',
      'other',
      'haldi',
      'wedding',
      // the kit looks for "reception" before "wedding"
      'reception',
      'wedding',
      'haldi',
      'mehendi',
      'wedding',
      'reception',
      'wedding',
      'sangeet',
    ])
    // The Malayalam sample's own names find their paintings too.
    expect(paintings(draw(loadSample('malayalam.json')))).toEqual([
      'haldi',
      'mehendi',
      'sangeet',
      'wedding',
      'reception',
    ])
    const fns = part(html, 'functions')
    expect(fns).toContain(`<img src="${ASSETS}/sc-dusk.webp"`)
    expect(fns).toContain(
      `<div class="lo-fn" id="fn_haldi0001"><img class="lo-medal" src="${ASSETS}/fn-haldi.webp" alt="" width="420" height="420" loading="lazy"><div><h3>Haldi</h3><p><b>Friday, 12 February</b><br>9:00 am to 12:00 pm</p></div></div>`,
    )
    expect(html).toContain('<h2>The celebrations</h2>')
    expect(draw(named(content, ['Mehendi and Mangala Snanam']))).toContain('<h2>The celebration</h2>')
    // The kit turns every other card round by counting the scene's own boxes: the painting is the first of them.
    expect(fns).toMatch(
      /^<section[^>]*>\s*<div class="lo-bg" aria-hidden="true">.*?<\/div>\s*<h2>[^<]*<\/h2>\s*<div class="lo-fn"/s,
    )
  })

  it('writes one card for each place in the cypress avenue, with its functions, directions, a calendar button for each and a flower', () => {
    const venue = part(html, 'venue')
    expect(venue).toContain(`<img src="${ASSETS}/sc-avenue.webp"`)
    // Amaranth hangs from the top on both sides.
    expect(venue.match(/<img class="lo-deco lo-am[12]" src="[^"]*\/amaranth\.webp"/g)).toHaveLength(2)
    expect(places(html)).toHaveLength(new Set(content.functions.map((f) => f.venueName)).size)
    expect(places(html)[0]).toContain('>Add to calendar</a>')
    // The kit's flowers in turn: peony, lily, sweet pea.
    expect(places(html).map((p) => p.match(/lo-sprig" src="[^"]*\/(\w+)\.webp"/)?.[1])).toEqual([
      'peony',
      'lily',
      'sweetpea',
      'peony',
      'lily',
    ])
    const shared = draw({
      ...content,
      functions: content.functions.map((f, i) => ({
        ...f,
        venueName: i < 2 ? 'Menon Family Home' : 'The Lake Pavilion',
        notes: i < 2 ? 'Shoes off at the gate, please.' : undefined,
      })),
    })
    const two = places(shared)
    expect(two).toHaveLength(2)
    expect(two[0]).toContain('<p class="lo-for">Haldi, Mehendi</p><h3>Menon Family Home</h3>')
    // The same note written on two functions is said once.
    expect(two[0]!.match(/class="lo-notes"/g)).toHaveLength(1)
    expect(two[0]!.match(/>Get directions<\/a>/g)).toHaveLength(1)
    expect(two[0]).toContain('>Add Haldi to calendar</a>')
    expect(two[0]).toContain('>Add Mehendi to calendar</a>')
    expect(two[1]!.match(/to calendar<\/a>/g)).toHaveLength(3)
    expect(two[0]).toContain('href="/_ics/evt_preview/fn_haldi0001.ics" download')
  })

  it('shows a live map of each place only when the couple switch it on', () => {
    expect(html).not.toContain('<iframe')
    // The map needs Linksmyevent's map key; without one the directions button stands alone.
    const live = draw(switched(content, { liveMap: true }))
    if (live.includes('<iframe'))
      expect(live).toMatch(/<iframe src="https:\/\/www\.google\.com\/maps\/embed[^"]*" title="Map of /)
    expect(bundle.manifest.options).toEqual(['liveMap', 'dressColours'])
  })

  it('what to wear: only functions with a dress code, and the couple’s switch hides the five dabs of paint', () => {
    const worn = draw({
      ...content,
      functions: content.functions.map((f, i) => ({
        ...f,
        dressCode: i === 0 ? 'Yellows and whites' : undefined,
      })),
    })
    const dress = part(worn, 'dress')
    expect(dress).toContain(`<img src="${ASSETS}/sc-room.webp"`)
    expect(dress).toContain('<div class="lo-letter"><h2>What to wear</h2>')
    expect(dress).toContain('<dt>Haldi</dt><dd>Yellows and whites</dd>')
    expect(dress.match(/<dt>/g)).toHaveLength(1)
    // Five dabs in the kit's colours, each roughened by its own brush filter.
    expect([...dress.matchAll(/stroke="(#[0-9a-f]{6})" stroke-width="13"/g)].map((m) => m[1])).toEqual([
      '#e8a9b8',
      '#8f79ad',
      '#8fa98c',
      '#f6e7cf',
      '#c9a45c',
    ])
    expect(
      [...dress.matchAll(/<filter id="lo-hb(\d)"[^>]*><feTurbulence[^>]* seed="(\d)"/g)].map(
        (m) => m[1]! + m[2],
      ),
    ).toEqual(['03', '14', '25', '36', '47'])
    const hidden = draw(
      switched(
        { ...content, functions: content.functions.map((f) => ({ ...f, dressCode: 'Silks' })) },
        { dressColours: false },
      ),
    )
    expect(hidden).toContain('class="lo-sec lo-scene lo-dress"')
    expect(hidden).not.toContain('class="lo-hues"')
    const none = draw({
      ...content,
      functions: content.functions.map((f) => ({ ...f, dressCode: undefined })),
    })
    expect(none).not.toContain('id="dress"')
  })

  it('keeps the kit’s order whatever order the couple chose, with a painted scene behind every part', () => {
    const kit = pieces(html)
    expect(kit).toEqual([
      'stage',
      'invite',
      'with',
      'countdown',
      'story',
      'functions',
      'venue',
      'dress',
      'reply',
      'photos',
      'more',
      'live',
      'links',
      'know',
      'wishbox',
      'closing',
      'made',
    ])
    // One painting for each scene, in the kit's order.
    expect(
      [...html.matchAll(/<div class="lo-bg" aria-hidden="true"><img src="[^"]*\/sc-(\w+)\.webp"/g)].map(
        (m) => m[1],
      ),
    ).toEqual([
      'water',
      'meadow',
      'lake',
      'pavilion',
      'dusk',
      'avenue',
      'room',
      'terrace',
      'house',
      'lanterns',
    ])
    const mixed = draw(
      ordered(content, ['footer', 'album', 'rsvp', 'functions', 'story', 'countdown', 'cover']),
    )
    expect(pieces(mixed).filter((p) => p !== 'wishbox')).toEqual([
      'stage',
      'invite',
      'with',
      'countdown',
      'story',
      'functions',
      'venue',
      'dress',
      'reply',
      'photos',
      'closing',
      'made',
    ])
    // Nothing is left over, there is no lantern garden without something to put in it, and the strip under the
    // closing lies on the same canvas, inside the page.
    expect(mixed).not.toContain('<!--lo:')
    expect(mixed).not.toContain('sc-lanterns.webp')
    expect(mixed.indexOf('class="lo-made"')).toBeLessThan(mixed.indexOf('</main>'))
  })

  it('gathers watch live, links and good to know in the lantern garden at night', () => {
    const garden =
      html.match(/<div class="lo-scene lo-dark lo-more">.*?<\/dl><\/section>\s*<\/div>/s)?.[0] ?? ''
    expect(garden).toContain(
      `<img src="${ASSETS}/sc-lanterns.webp" alt="" width="900" height="1574" loading="lazy">`,
    )
    expect(garden).toContain('<section class="lo-sec lo-live" id="livestream"><h2>Watch live</h2>')
    expect(garden).toContain('<section class="lo-sec lo-links" id="links"><h2>Links</h2>')
    expect(garden).toContain(
      '<section class="lo-sec lo-know" id="faq" data-part="good-to-know"><h2>Good to know</h2><dl class="lo-list">',
    )
    // Only the links: the garden holds them alone.
    const few = draw(ordered(content, ['cover', 'links', 'footer']))
    expect(pieces(few).filter((p) => p !== 'wishbox')).toEqual([
      'stage',
      'invite',
      'with',
      'more',
      'links',
      'closing',
      'made',
    ])
  })

  it('lays the photos in the kit’s reel of carved oval frames, and ships none of the kit’s sample photos', () => {
    const photos = part(html, 'photos')
    expect(photos).toContain(`<img src="${ASSETS}/sc-house.webp"`)
    const ovals = [
      ...photos.matchAll(
        /<button type="button" aria-label="Open photo (\d+)"><img class="lo-ph" src="[^"]+" srcset="[^"]+"[^>]*><img class="lo-rim" src="[^"]*\/oval\.webp" alt="" width="760" height="1098" loading="lazy"><\/button>/g,
      ),
    ]
    expect(ovals).toHaveLength(content.album.photos.length)
    expect(photos).toContain('<div class="lo-reel" tabindex="0" aria-label="Photos">')
    expect(photos).toContain('id="album"')
    for (const name of ['ph1', 'ph2', 'ph3', 'ph4'])
      expect(Object.keys(bundle.assets)).not.toContain(`assets/${name}.webp`)
    // The kit's own GSAP files are not shipped either.
    expect(Object.keys(bundle.assets).filter((f) => f.endsWith('.js'))).toEqual([])
  })

  it('keeps the reply form the renderer expects, in the kit’s words, on the card with the bow, with the wishes before the closing', () => {
    const reply = part(html, 'reply')
    expect(reply).toContain(`<img src="${ASSETS}/sc-terrace.webp"`)
    expect(reply).toContain(`<div class="lo-sheet"><img class="lo-deco lo-bow" src="${ASSETS}/bow.webp"`)
    expect(html).toContain('<form class="lo-form" data-rsvp')
    expect(html).toContain('<h2>Will you be there?</h2>')
    expect(html).toContain('name="fn-fn_haldi0001" value="coming" data-fn="fn_haldi0001"')
    expect(html).toContain('data-when-coming')
    expect(html).toContain('data-stepper')
    expect(html).toContain('data-turnstile')
    expect(html).toContain('data-rsvp-status')
    expect(html).toContain('<button class="lo-btn lo-send" type="submit">Send reply</button>')
    expect(html).toContain('<div class="lo-done" tabindex="-1" hidden><h3>Thank you</h3>')
    expect(html).toMatch(/<div class="lo-sec lo-wishbox"><section id="lme-wishes"/)
    const kit = pieces(html)
    expect(kit.indexOf('wishbox')).toBe(kit.indexOf('closing') - 1)
    expect(kit.indexOf('wishbox')).toBeGreaterThan(kit.indexOf('know'))
  })

  it('offers the kit’s two colour sets and its two other letterings', () => {
    expect(bundle.manifest.palettes.map((p) => p.id)).toEqual(['dawn', 'pond'])
    expect(bundle.manifest.palettes.map((p) => [p.vars['--bg'], p.vars['--ink'], p.vars['--deep']])).toEqual([
      ['#F5EDE3', '#3F2F4D', '#54406A'],
      ['#F0EFE4', '#234039', '#2F5850'],
    ])
    expect(html).not.toMatch(/<html[^>]*data-lo-fonts/)
    expect(draw(content, { palette: 'pond' })).toContain('--deep:#2F5850')
    expect(draw({ ...content, look: { ...content.look, fonts: 'easy' } })).toContain(
      'data-lo-fonts="elders" style=',
    )
    expect(draw({ ...content, look: { ...content.look, fonts: 'modern' } })).toContain(
      'data-lo-fonts="modern" style=',
    )
  })

  it('closes with evening over the lotus, the names and the two swans, and leaves out the kit’s closing line', () => {
    const closing = part(html, 'closing')
    expect(closing).toContain(
      `<div class="lo-last"><img src="${ASSETS}/cover.webp" alt="" width="1080" height="1920" loading="lazy"><img class="lo-dusk" src="${ASSETS}/film-start.webp"`,
    )
    expect(closing).toContain(
      '<div class="lo-bye"><p class="lo-love">With love</p><p class="lo-names lo-two"><span>Priya</span> <span class="lo-amp">&amp;</span> <span>Rahul</span></p></div>',
    )
    // The same picture twice: each half shows one swan, so they can swim in from both sides.
    expect(
      closing.match(
        /<div class="lo-swans" aria-hidden="true">(<img src="[^"]*\/swans\.webp"[^>]*>){2}<\/div>/,
      ),
    ).not.toBeNull()
    expect(closing.match(/<p /g)).toHaveLength(2)
  })

  it('escapes the couple’s words everywhere, marks included', () => {
    const sly = draw({
      ...content,
      people: { primary: '<!--lo:bye-->', secondary: '<b>x</b>' },
      story: { heading: '<!--open-->', text: '<script>1</script><!--film-->' },
    })
    expect(sly).not.toContain('<b>x</b>')
    expect(sly).not.toContain('<script>1</script>')
    expect(pieces(sly).filter((p) => p === 'closing')).toHaveLength(1)
    expect(sly.match(/<video/g)).toHaveLength(1)
  })
})

// ---------------------------------------------------------------- in a browser
let browser: Browser | null = null
let server: Server | undefined
let base = ''

beforeAll(async () => {
  browser = await launchBrowser()
  if (!browser) return
  const preview = await startPreview(dir, 0, { quiet: true })
  server = preview.server
  base = `http://localhost:${preview.port}/render?sample=`
}, 60_000)

afterAll(async () => {
  await browser?.close()
  server?.close()
})

async function phone(
  options: BrowserContextOptions = {},
  sample = SAMPLE,
  before?: (page: Page) => Promise<void>,
): Promise<{ page: Page; errors: string[] }> {
  const context = await browser!.newContext({ viewport: { width: 390, height: 844 }, ...options })
  const page = await context.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  if (before) await before(page)
  await page.goto(base + sample, { waitUntil: 'load' })
  return { page, errors }
}
const has = (page: Page, name: string) =>
  page.evaluate((n) => document.documentElement.classList.contains(n), name)
const locked = (page: Page) => has(page, 'lo-locked')
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
/** Past the opening the quick way: the tap, then a second tap that plays the film 2.5 times faster. */
async function open(page: Page) {
  await page.waitForFunction(() => document.documentElement.classList.contains('lo-locked'))
  await page.locator('.lo-open').click()
  await page.waitForTimeout(400)
  await page.locator('.lo-stage').click({ position: { x: 195, y: 300 } })
  await page.waitForFunction(() => document.documentElement.classList.contains('lo-set'), null, {
    timeout: 30_000,
  })
}
/** Brings a part to a place on the screen: its top edge this far down. */
const bring = (page: Page, selector: string, down = 300) =>
  page.evaluate(
    ([sel, d]) => {
      const el = document.querySelector(sel as string)!
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - (d as number))
    },
    [selector, down] as const,
  )
/** How a thing stands now: seen or not, and whether it has come to rest. */
const rest = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((e) => `${getComputedStyle(e).opacity} ${getComputedStyle(e).transform}`)
const AT_REST = /^1 (none|matrix\(1, 0, 0, 1, 0, 0\))$/
/**
 * Pictures that stand above words (the dove, the flowers on the plate and on the cards, the lily, the bow): how many
 * points of a word lie under a painted point of one of them. Read from each picture's own pixels.
 */
const covered = (page: Page) =>
  page.evaluate(async () => {
    document.querySelectorAll<HTMLImageElement>('img[loading]').forEach((i) => (i.loading = 'eager'))
    await Promise.all([...document.images].map((i) => i.decode().catch(() => {})))
    await document.fonts.ready
    await new Promise((r) => setTimeout(r, 300))
    const found: string[] = []
    for (const img of document.querySelectorAll<HTMLImageElement>(
      '.lo-dove, .lo-d1, .lo-d2, .lo-sprig, .lo-lily, .lo-bow',
    )) {
      const sec = img.closest('.lo-scene')
      if (!sec || !img.naturalWidth) continue
      const W = 160
      const H = Math.round((W * img.naturalHeight) / img.naturalWidth)
      const canvas = document.createElement('canvas')
      canvas.width = W
      canvas.height = H
      const g = canvas.getContext('2d')!
      g.drawImage(img, 0, 0, W, H)
      const data = g.getImageData(0, 0, W, H).data
      const r = img.getBoundingClientRect()
      const turn = getComputedStyle(img).rotate
      const angle = turn && turn !== 'none' ? (parseFloat(turn) * Math.PI) / 180 : 0
      const w = img.offsetWidth
      const h = img.offsetHeight
      const painted = (px: number, py: number) => {
        const dx = px - (r.left + r.width / 2)
        const dy = py - (r.top + r.height / 2)
        const x = dx * Math.cos(-angle) - dy * Math.sin(-angle) + w / 2
        const y = dx * Math.sin(-angle) + dy * Math.cos(-angle) + h / 2
        if (x < 0 || y < 0 || x >= w || y >= h) return false
        return data[(Math.floor((y / h) * H) * W + Math.floor((x / w) * W)) * 4 + 3]! > 80
      }
      const walk = document.createTreeWalker(sec, NodeFilter.SHOW_TEXT)
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const el = n.parentElement
        if (!n.textContent?.trim() || !el?.offsetParent) continue
        const range = document.createRange()
        range.selectNodeContents(n)
        let hits = 0
        for (const c of range.getClientRects()) {
          const pad = c.height * 0.2
          for (let y = c.top + pad; y < c.bottom - pad; y += 2)
            for (let x = c.left + 1; x < c.right - 1; x += 2) if (painted(x, y)) hits++
        }
        if (hits >= 4) found.push(`${img.className} over "${n.textContent.trim().slice(0, 24)}" (${hits})`)
      }
    }
    return found
  })

describe('Painted Lotus in a browser', () => {
  it('waits on the lotus bud, plays the film on the tap, writes the names at 6 s and fades the film away', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await page.waitForFunction(() => document.documentElement.classList.contains('lo-locked'))
    // The names write in over the bud (0.3 to 1.9 s), then the button.
    expect(await page.locator('.lo-openNames').innerText()).toContain('Priya')
    await expect
      .poll(() => page.locator('.lo-open').evaluate((e) => getComputedStyle(e).opacity), { timeout: 5_000 })
      .toBe('1')
    // The cover's words wait under the film, and the floating buttons wait too.
    expect(await page.locator('.lo-cover-in').evaluate((e) => getComputedStyle(e).visibility)).toBe('hidden')
    expect(await page.locator('.lo-film').evaluate((e: HTMLVideoElement) => e.paused)).toBe(true)
    expect(await page.locator('.lo-shut').count()).toBe(1)
    const started = Date.now()
    await page.locator('.lo-open').click()
    await page.waitForSelector('.lo-opening', { state: 'detached', timeout: 5_000 })
    const film = await page
      .locator('.lo-film')
      .evaluate((e: HTMLVideoElement) => ({ paused: e.paused, muted: e.muted, rate: e.playbackRate }))
    expect(film).toEqual({ paused: false, muted: true, rate: 1 })
    expect(await locked(page)).toBe(true)
    // The names are written over the film from 6 s, and scrolling unlocks then.
    await page.waitForSelector('.lo-stage.lo-opened', { timeout: 30_000 })
    expect(Date.now() - started).toBeGreaterThan(5_800)
    expect(await locked(page)).toBe(false)
    expect(await page.locator('.lo-cover-in.lo-lit').count()).toBe(1)
    // At 7.25 s the film fades (0.6 s) onto the same picture, the open lotus, and is removed with the bud.
    await page.waitForSelector('.lo-film', { state: 'detached', timeout: 30_000 })
    expect(Date.now() - started).toBeGreaterThan(7_300)
    expect(await page.locator('.lo-shut').count()).toBe(0)
    await page.waitForFunction(() => document.documentElement.classList.contains('lo-set'))
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    for (const sel of ['.lo-cover-in .lo-names', '.lo-hosts', '.lo-tagline', '.lo-date'])
      await expect
        .poll(() =>
          page.locator(sel).evaluate((e) => {
            const s = getComputedStyle(e)
            return `${s.visibility} ${s.opacity} ${s.clipPath}`
          }),
        )
        .toBe('visible 1 none')
    // The falling petals have come in over the cover.
    await expect.poll(() => page.locator('.lo-drift').evaluate((e) => getComputedStyle(e).opacity)).toBe('1')
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('a second tap plays the film 2.5 times faster', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone()
    await page.waitForFunction(() => document.documentElement.classList.contains('lo-locked'))
    const started = Date.now()
    await page.locator('.lo-open').click()
    await page.waitForTimeout(400)
    await page.locator('.lo-stage').click({ position: { x: 195, y: 300 } })
    expect(await page.locator('.lo-film').evaluate((e: HTMLVideoElement) => e.playbackRate)).toBe(2.5)
    await page.waitForSelector('.lo-film', { state: 'detached', timeout: 30_000 })
    expect(Date.now() - started).toBeLessThan(6_000)
    expect(await locked(page)).toBe(false)
    await page.context().close()
  }, 60_000)

  it('a film that cannot play gives way to the kit’s own sunrise: the bud melts into the open lotus and petals drift up', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({}, SAMPLE, async (p) => {
      await p.route('**/opening.mp4', (route) => route.abort())
    })
    await page.waitForFunction(() => document.documentElement.classList.contains('lo-locked'))
    const started = Date.now()
    await page.locator('.lo-open').click()
    await page.waitForSelector('.lo-film', { state: 'detached', timeout: 10_000 })
    // Fourteen painted petals rise from the lotus while the bud fades into the open flower.
    await expect.poll(() => page.locator('.lo-up img').count(), { timeout: 10_000 }).toBe(14)
    expect(await page.locator('.lo-up img').first().getAttribute('src')).toContain('/petal1.webp')
    expect(await locked(page)).toBe(true)
    // The names write in 3 s into it.
    await page.waitForSelector('.lo-stage.lo-opened', { timeout: 15_000 })
    expect(Date.now() - started).toBeGreaterThan(2_800)
    expect(await locked(page)).toBe(false)
    await page.waitForFunction(() => document.documentElement.classList.contains('lo-set'))
    expect(await page.locator('.lo-cover-in .lo-names').isVisible()).toBe(true)
    await page.waitForSelector('.lo-shut', { state: 'detached', timeout: 15_000 })
    await expect.poll(() => page.locator('.lo-up').count(), { timeout: 10_000 }).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('runs the kit’s loops with the kit’s times: petals fall over the cover and bob on the pond, the lace heart sways', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone()
    await open(page)
    const loops = await page.evaluate(() => {
      const of = (sel: string) =>
        [...document.querySelectorAll(sel)].map((e) => {
          const a = e.getAnimations().find((x) => !(x instanceof CSSTransition))
          const t = a?.effect?.getComputedTiming()
          const frames = (a?.effect as KeyframeEffect | undefined)?.getKeyframes() ?? []
          return {
            ms: t?.duration,
            delay: t?.delay,
            forever: t?.iterations === Infinity,
            way: t?.direction,
            ease: t?.easing,
            at: frames
              .map((f) => `${f.computedOffset}:${f.transform ?? ''}:${f.rotate ?? ''}:${f.opacity ?? ''}`)
              .join(' | '),
          }
        })
      return { fall: of('.lo-drift img'), bob: of('.lo-float img'), sway: of('.lo-heart') }
    })
    expect(loops.fall.map((f) => [f.ms, f.delay])).toEqual([
      [19000, 0],
      [24000, -10000],
      [21000, -5000],
      [26000, -16000],
      [20000, -12000],
    ])
    for (const f of loops.fall) {
      expect(f.forever).toBe(true)
      expect(f.ease).toBe('linear')
      expect(f.at).toBe(
        '0:none::0 | 0.06:::1 | 0.25:translate(18px, 28cqh) rotate(80deg):: | 0.5:translate(-14px, 56cqh) rotate(170deg):: | 0.75:translate(20px, 84cqh) rotate(250deg):: | 0.92:::1 | 1:translate(0px, 112cqh) rotate(350deg)::0',
      )
    }
    expect(loops.bob.map((f) => [f.ms, f.delay, f.way, f.ease, f.forever])).toEqual([
      [6000, 0, 'alternate', 'ease-in-out', true],
      [6000, -2000, 'alternate', 'ease-in-out', true],
      [6000, -4000, 'alternate', 'ease-in-out', true],
      [6000, -3000, 'alternate', 'ease-in-out', true],
    ])
    expect(loops.bob[0]!.at).toBe('0:none:: | 1:translate(12px, -9px) rotate(18deg)::')
    expect(loops.sway).toHaveLength(1)
    expect(loops.sway[0]).toMatchObject({ ms: 7000, way: 'alternate', ease: 'ease-in-out', forever: true })
    expect(loops.sway[0]!.at).toBe('0::-1.6deg: | 1::1.6deg:')
    await page.context().close()
  }, 60_000)

  it('each painted scene stays still behind while its objects scroll over it, and grows by a tenth', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await open(page)
    const scene = '.lo-functions'
    const painting = () =>
      page.locator(`${scene} > .lo-bg > img`).evaluate((e) => {
        const r = e.getBoundingClientRect()
        const m = getComputedStyle(e).transform.match(/matrix\(([\d.]+)/)
        return {
          middle: Math.round(r.top + r.height / 2),
          tall: e.clientHeight,
          scale: m ? parseFloat(m[1]!) : 1,
        }
      })
    const card = () =>
      page
        .locator(`${scene} .lo-fn`)
        .nth(1)
        .evaluate((e) => Math.round(e.getBoundingClientRect().top))
    // Before the scene comes up, its painting has its own size.
    expect((await painting()).scale).toBe(1)
    await bring(page, scene, 0)
    await page.waitForTimeout(400)
    const first = await painting()
    const cardFirst = await card()
    await page.evaluate(() => window.scrollBy(0, 300))
    await page.waitForTimeout(400)
    const second = await painting()
    // The painting fills the screen and has not moved; the cards have gone up by the 300 px.
    expect(first.tall).toBe(844)
    expect(first.middle).toBe(422)
    expect(second.middle).toBe(422)
    expect(cardFirst - (await card())).toBe(300)
    // It grows as the guest passes: a tenth by the time the scene has gone by.
    expect(first.scale).toBeGreaterThan(1)
    expect(second.scale).toBeGreaterThan(first.scale)
    expect(second.scale).toBeLessThan(1.1)
    await bring(page, '.lo-venue', -900)
    await expect.poll(async () => (await painting()).scale, { timeout: 5_000 }).toBeCloseTo(1.1, 3)
    expect(await sideways(page)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('the lace heart lands, the plate turns once, the calendar’s heart is drawn and the story photo is painted in with one stroke', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await open(page)
    // Waiting below the fold: the heart small and turned, the plate turned away, the photo not yet painted.
    expect(await rest(page, '.lo-heart')).toMatch(/^0 matrix/)
    expect(await rest(page, '.lo-dish > .lo-rim')).toMatch(/^0 matrix/)
    const stroke = () =>
      page.locator('.lo-paint path').evaluate((e) => {
        const s = getComputedStyle(e)
        return `${s.strokeDasharray} ${Math.round(parseFloat(s.strokeDashoffset))}`
      })
    expect(await stroke()).toBe('100px, 200px 101')
    expect(await page.locator('.lo-paint g[mask]').count()).toBe(1)

    await bring(page, '.lo-heart', 200)
    // (The heart keeps its sway and its place: GSAP folds both into the same transform, as in the kit.)
    const landed = () =>
      page.locator('.lo-heart').evaluate((e) => {
        const m = new DOMMatrix(getComputedStyle(e).transform)
        return `${getComputedStyle(e).opacity} ${Math.hypot(m.a, m.b).toFixed(3)}`
      })
    await expect.poll(landed, { timeout: 8_000 }).toBe('1 1.000')
    await expect.poll(() => rest(page, '.lo-heart .lo-in img'), { timeout: 8_000 }).toMatch(AT_REST)
    await bring(page, '.lo-dish', 200)
    await expect.poll(() => rest(page, '.lo-dish > .lo-rim'), { timeout: 8_000 }).toMatch(AT_REST)
    // The two flowers are laid on the plate after it; they keep their own turn.
    for (const flower of ['.lo-d1', '.lo-d2'])
      await expect
        .poll(() => page.locator(flower).evaluate((e) => getComputedStyle(e).opacity), { timeout: 8_000 })
        .toBe('1')

    const heart = () =>
      page
        .locator('.lo-day path')
        .evaluate((e) => Math.round(parseFloat(getComputedStyle(e).strokeDashoffset)))
    expect(await heart()).toBe(101)
    await bring(page, '.lo-cal', 300)
    await expect.poll(heart, { timeout: 8_000 }).toBe(0)

    await bring(page, '.lo-gold', 200)
    await expect.poll(stroke, { timeout: 10_000 }).toBe('100px, 200px 0')
    // No mask is needed once it is painted.
    await expect.poll(() => page.locator('.lo-paint g[mask]').count(), { timeout: 5_000 }).toBe(0)
    await expect.poll(() => rest(page, '.lo-gold'), { timeout: 8_000 }).toMatch(/^1 /)
    // The dove has flown in with the letter.
    await bring(page, '.lo-dove', 300)
    await expect.poll(() => rest(page, '.lo-dove'), { timeout: 10_000 }).toMatch(AT_REST)
    expect(await sideways(page)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('function cards come in from the sides, amaranth grows down, the bow drops, and at the end evening comes and the swans meet', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await open(page)
    // The cards wait at the sides, one from the right, the next from the left.
    const waiting = await page
      .locator('.lo-fn')
      .evaluateAll((all) => all.map((e) => new DOMMatrix(getComputedStyle(e).transform).e))
    expect(waiting).toEqual([130, -130, 130, -130, 130])
    await bring(page, '.lo-fn:nth-of-type(6)', 500)
    for (const sel of ['.lo-fn', '.lo-fn:nth-of-type(6)', '.lo-fn:nth-of-type(6) .lo-medal'])
      await expect.poll(() => rest(page, sel), { timeout: 10_000 }).toMatch(AT_REST)

    await bring(page, '.lo-venue', 300)
    for (const sel of ['.lo-am1', '.lo-am2'])
      await expect
        .poll(() => page.locator(sel).evaluate((e) => getComputedStyle(e).opacity), { timeout: 8_000 })
        .toBe('1')
    await bring(page, '.lo-card', 300)
    await expect.poll(() => rest(page, '.lo-card'), { timeout: 8_000 }).toMatch(AT_REST)

    expect(await rest(page, '.lo-bow')).toMatch(/^0 matrix/)
    await bring(page, '.lo-sheet', 400)
    await expect.poll(() => rest(page, '.lo-bow'), { timeout: 8_000 }).toMatch(AT_REST)
    await expect.poll(() => rest(page, '.lo-sheet'), { timeout: 8_000 }).toMatch(AT_REST)

    // Before the end: day over the open lotus, each swan three quarters of its width away.
    expect(await page.locator('.lo-dusk').evaluate((e) => getComputedStyle(e).opacity)).toBe('0')
    const swans = () =>
      page
        .locator('.lo-swans img')
        .evaluateAll((all) =>
          all.map((e) => Math.round((new DOMMatrix(getComputedStyle(e).transform).e / e.clientWidth) * 100)),
        )
    expect(await swans()).toEqual([-75, 75])
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await expect
      .poll(() => page.locator('.lo-dusk').evaluate((e) => Number(getComputedStyle(e).opacity)), {
        timeout: 10_000,
      })
      .toBeGreaterThan(0.99)
    await expect.poll(swans, { timeout: 10_000 }).toEqual([0, 0])
    await expect
      .poll(() => page.locator('.lo-bye').evaluate((e) => getComputedStyle(e).opacity), { timeout: 8_000 })
      .toBe('1')
    expect(await sideways(page)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('once the reply is saved the kit’s card takes the form’s place', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone()
    await open(page)
    await page.route('**/_rsvp', (route) =>
      route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true }) }),
    )
    await bring(page, '.lo-sheet', 100)
    await page.locator('#lo-name').fill('Asha')
    // The radios are chosen directly: the page is still moving.
    await page.locator('.lo-pick input[value="coming"]').evaluateAll((all) =>
      all.forEach((r) => {
        ;(r as HTMLInputElement).checked = true
        r.dispatchEvent(new Event('input', { bubbles: true }))
        r.dispatchEvent(new Event('change', { bubbles: true }))
      }),
    )
    // The kit's stepper, on the field the reply is read from.
    await page.getByRole('button', { name: 'One more' }).click()
    expect(await page.locator('.lo-step input').inputValue()).toBe('2')
    await page.getByRole('button', { name: 'Send reply' }).click()
    await page.waitForSelector('.lo-done:not([hidden])', { state: 'attached', timeout: 15_000 })
    expect(await page.locator('.lo-done h3').textContent()).toBe('Thank you')
    expect(await page.locator('.lo-doneText').textContent()).toBe('We can’t wait to see you.')
    expect(await page.locator('form[data-rsvp]').isVisible()).toBe(false)
    expect(await sideways(page)).toBe(0)
    expect(errors).toEqual([])
    await page.context().close()
  }, 90_000)

  it('counts down every second', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('.lo-hms').isVisible()).toBe(true)
    const cells = page.locator('.lo-countdown .lo-n')
    expect(await cells.count()).toBe(4)
    const seconds = cells.last()
    const first = await seconds.innerText()
    await expect.poll(() => seconds.innerText(), { timeout: 5_000 }).not.toBe(first)
    await page.context().close()
  }, 60_000)

  it('with less motion: no opening, nothing hidden, nothing moves', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({ reducedMotion: 'reduce' })
    expect(await page.locator('.lo-opening').count()).toBe(0)
    expect(await page.locator('.lo-film').count()).toBe(0)
    expect(await page.locator('.lo-shut').count()).toBe(0)
    expect(await locked(page)).toBe(false)
    expect(await has(page, 'lo-set')).toBe(false)
    for (const sel of [
      '.lo-cover-in .lo-names',
      '.lo-hosts',
      '.lo-heart',
      '.lo-heart .lo-in img',
      '.lo-dish > .lo-rim',
      '.lo-cal',
      '.lo-letter',
      '.lo-dove',
      '.lo-fn',
      '.lo-medal',
      '.lo-card',
      '.lo-sheet',
      '.lo-bow',
      '.lo-form',
      '.lo-reel button',
      '.lo-swans img',
      '.lo-dusk',
      '.lo-bye .lo-names',
    ])
      expect(
        await page
          .locator(sel)
          .first()
          .evaluate((e) => {
            const s = getComputedStyle(e)
            return `${s.visibility} ${s.opacity} ${s.transform}`
          }),
        sel,
      ).toBe('visible 1 none')
    // The photo is whole behind its stroke, the calendar's heart is drawn, and no loop runs.
    expect(await page.locator('.lo-paint path').evaluate((e) => getComputedStyle(e).strokeDasharray)).toBe(
      'none',
    )
    expect(await page.locator('.lo-day path').evaluate((e) => getComputedStyle(e).strokeDasharray)).toBe(
      'none',
    )
    expect(
      await page.evaluate(() =>
        [...document.querySelectorAll('.lo-drift img, .lo-float img, .lo-heart, .lo-cover-in')].reduce(
          (n, e) => n + e.getAnimations({ subtree: true }).length,
          0,
        ),
      ),
    ).toBe(0)
    expect(
      await page.locator('.lo-functions > .lo-bg > img').evaluate((e) => getComputedStyle(e).transform),
    ).toBe('none')
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('shrinks very long names until the opening, the cover, the plate and the closing hold them, with no sideways scroll', async (ctx) => {
    if (!browser) return ctx.skip()
    for (const width of [360, 430]) {
      const { page } = await phone({ viewport: { width, height: 800 } }, 'long-names.json')
      await page.waitForFunction(() => document.documentElement.classList.contains('lo-locked'))
      const fits = (sel: string) =>
        page.locator(sel).evaluate((e) => {
          const box = e.getBoundingClientRect()
          const words = [...e.querySelectorAll('span')].map((s) => s.getBoundingClientRect())
          return {
            size: parseFloat(getComputedStyle(e).fontSize),
            inside: words.every((w) => w.left >= -1 && w.right <= window.innerWidth + 1),
            wide: e.scrollWidth <= e.clientWidth + 1,
            top: box.top,
            bottom: box.bottom,
          }
        })
      const bud = await fits('.lo-openNames')
      expect(bud.size).toBeLessThan(124)
      // (the soft light behind these names is wider than they are)
      expect(bud.inside).toBe(true)
      // The names end above the button.
      const button = (await page.locator('.lo-open').boundingBox())!
      expect(bud.bottom).toBeLessThanOrEqual(button.y)
      await page.locator('.lo-open').click()
      await page.waitForTimeout(400)
      await page.locator('.lo-stage').click({ position: { x: width / 2, y: 300 } })
      await page.waitForFunction(() => document.documentElement.classList.contains('lo-set'), null, {
        timeout: 30_000,
      })
      const names = await fits('.lo-cover-in .lo-names')
      expect(names.size).toBeLessThan(124)
      expect(names.inside && names.wide).toBe(true)
      // The cover's words stay in the sky, above the open lotus (the lower 39 hundredths of the picture).
      const pond = await page.locator('.lo-plate').evaluate((e) => {
        const r = e.getBoundingClientRect()
        return r.bottom - r.height * 0.39
      })
      const date = (await page.locator('.lo-date').boundingBox())!
      expect(date.y + date.height).toBeLessThanOrEqual(pond + 1)
      const hosts = (await page.locator('.lo-hosts').boundingBox())!
      expect(hosts.y).toBeGreaterThanOrEqual(0)
      // On the plate the names stay inside the plate's own space, under the line above them.
      const plate = await fits('.lo-dish .lo-names')
      expect(plate.size).toBeLessThan(92)
      const space = await page.locator('.lo-on').evaluate((e) => {
        const r = e.getBoundingClientRect()
        return { top: r.top, bottom: r.bottom, left: r.left, right: r.right }
      })
      expect(plate.inside && plate.wide).toBe(true)
      expect(plate.top).toBeGreaterThanOrEqual(space.top)
      expect(plate.bottom).toBeLessThanOrEqual(space.bottom + 1)
      // In the closing the names end above the swans.
      const last = await fits('.lo-bye .lo-names')
      expect(last.size).toBeLessThan(112)
      expect(last.inside && last.wide).toBe(true)
      const swans = (await page.locator('.lo-swans').boundingBox())!
      expect(last.bottom).toBeLessThanOrEqual(swans.y)
      expect(await sideways(page)).toBe(0)
      await page.context().close()
    }
  }, 120_000)

  it('no picture lies over words, with five functions, long names and Malayalam, from 360 to 430 px', async (ctx) => {
    if (!browser) return ctx.skip()
    for (const [sample, width] of [
      [SAMPLE, 360],
      [SAMPLE, 390],
      [SAMPLE, 430],
      ['long-names.json', 360],
      ['long-names.json', 390],
      ['malayalam.json', 360],
      ['malayalam.json', 430],
      ['no-photos.json', 430],
    ] as const) {
      const { page } = await phone({ viewport: { width, height: 844 }, reducedMotion: 'reduce' }, sample)
      expect(await covered(page), `${sample} at ${width}`).toEqual([])
      expect(await sideways(page)).toBe(0)
      await page.context().close()
    }
  }, 180_000)

  it('a wide last button on a place’s card gets room above the flower laid on the card’s corner', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone(
      { viewport: { width: 360, height: 844 }, reducedMotion: 'reduce' },
      'long-names.json',
    )
    // The long-names sample holds every function at one place: eight wide calendar buttons, the last by the peony.
    const card = page.locator('.lo-card').first()
    const gap = await card.evaluate((e) => {
      const last = [...e.querySelectorAll('.lo-acts .lo-btn')].pop()!
      return e.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom
    })
    // The peony reaches three rem above the card's lower edge.
    expect(gap).toBeGreaterThanOrEqual(47)
    expect(await covered(page)).toEqual([])
    await page.context().close()
  }, 60_000)

  it('writes the first letters in the lace heart whatever the script', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ reducedMotion: 'reduce' }, 'no-photos.json')
    expect(await page.locator('.lo-heart .lo-i').allInnerTexts()).toEqual(['P', 'R'])
    const inside = await page.locator('.lo-heart .lo-in > span').evaluate((e) => {
      const heart = e.parentElement!.getBoundingClientRect()
      const range = document.createRange()
      range.selectNodeContents(e)
      const r = range.getBoundingClientRect()
      return r.left >= heart.left && r.right <= heart.right && r.top >= heart.top && r.bottom <= heart.bottom
    })
    expect(inside).toBe(true)
    await page.context().close()
  }, 60_000)

  it('a tap on a carved frame, or Enter on it, opens that photo in Linksmyevent’s viewer', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page, errors } = await phone({ reducedMotion: 'reduce' })
    await bring(page, '.lo-reel', 200)
    const frame = page.locator('.lo-reel button').first()
    // The carving is in front of the photo, and lets the tap through.
    expect(await frame.locator('.lo-rim').evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none')
    await frame.focus()
    await page.keyboard.press('Enter')
    await page.waitForSelector('.lme-viewer[open]', { timeout: 5_000 })
    expect(await page.locator('.lme-viewer figure img').count()).toBe(1)
    expect(errors).toEqual([])
    await page.context().close()
  }, 60_000)

  it('without JavaScript: no opening, and the names, the functions, the photo and the reply form are there', async (ctx) => {
    if (!browser) return ctx.skip()
    const { page } = await phone({ javaScriptEnabled: false })
    expect(await page.locator('.lo-opening').isVisible()).toBe(false)
    expect(await page.locator('.lo-film').isVisible()).toBe(false)
    expect(await page.locator('.lo-shut').isVisible()).toBe(false)
    expect(await page.locator('.lo-cover-in .lo-names').isVisible()).toBe(true)
    expect(await page.locator('.lo-fn').count()).toBe(5)
    expect(await page.locator('.lo-big').isVisible()).toBe(true)
    expect(await page.locator('.lo-hms').isVisible()).toBe(false)
    expect(await page.locator('.lo-paint').isVisible()).toBe(true)
    expect(await page.locator('form[data-rsvp] button[type=submit]').isVisible()).toBe(true)
    expect(await sideways(page)).toBe(0)
    await page.context().close()
  }, 60_000)
})
