import type { Occasion } from '@linksmyevent/content'
import { site } from './site'

/**
 * The designs shown on the website. Since the fresh start on 29 Nov 2026 the owner's new designs are added
 * here as each one is built (with its cover in components/covers/<id>.html). In phase 2 this comes from
 * the `templates` table and the admin chooses the order and the featured ones per occasion.
 */
export type Ornament =
  'arch' | 'line' | 'toran' | 'kasavu' | 'leaves' | 'stars' | 'flowers' | 'rings' | 'lights' | 'none'

/** A design's cover drawing in components/covers/<id>.html. */
export type CoverId = string

export interface TemplateCard {
  /** The design's id in the app (/account/make?design=), e.g. "midnight-lace". */
  id: CoverId
  /** Its page on the website: /templates/<slug>. */
  slug: string
  name: string
  /** For its page and for Google: what it is, in one or two sentences (at most 155 characters). */
  description: string
  /** "What's inside": what the design does, one line each. */
  features: readonly string[]
  /** Its colour choices, as couples see them in the app. */
  colours: readonly { name: string; bg: string; accent: string }[]
  /** Short label under the name on cards, e.g. "Wedding". */
  tag: string
  blurb: string
  occasions: readonly Occasion[]
  /** Premium designs need a paid plan (Plus); the server enforces it. */
  tier: 'free' | 'premium'
  /** Shows a New badge on its card and leads "Just added" in the header (build roadmap Part 3). */
  isNew: boolean
  /** Has an opening moment before its cover (Céleste's envelope), drawn in components/covers/<id>-opening.html. */
  opening: boolean
  /** What the design draws, for "Shows …" on its card: the first word capitalised, in the page's order. */
  shows: readonly string[]
  /** How many photos the design shows: its photoSpots in template.json (Part 8d). "photos" in `shows` says it. */
  photos: number
  /** False when the design's page has no photo album part of its own (its photos sit in other parts). */
  album?: boolean
  ornament: Ornament
  /** Which cover the real-phone preview draws. */
  cover: CoverId
  /** Card backdrop tint behind the phone. */
  tint: string
  /** Colours used to draw the preview; the real palettes live in each template.json. */
  look: { bg: string; ink: string; accent: string; soft: string; display: 'serif' | 'sans' }
  sample: { names: string; line: string }
}

/**
 * In the order the website shows them: the home page's cards are the first nine (homeDesigns), its moving row
 * and the designs page show them all. The newest designs stand near the front, and the free one among the cards (owner, 26 Dec 2026).
 */
export const templates: readonly TemplateCard[] = [
  {
    id: 'rose-swan',
    slug: 'rose-swan',
    name: 'Rosé Swan',
    description:
      'A rosé wedding invitation: embossed roses light up in gold on a velvet envelope, light pours out, and two swans glide on a painted lake.',
    features: [
      'A velvet envelope with your initials on the wax seal; a film opens it with one tap',
      'Two swans on a painted lake under your names and the date',
      'A live countdown, and a rose that moves down your schedule as guests scroll',
      'Every venue with its map, directions and Add to calendar, with gold leaves drifting by',
      'A dress code for each function, and four framed photos of your moments',
      'Guests tap a wax seal to reply, and answer for each function',
    ],
    colours: [{ name: 'Rosé and burgundy', bg: '#F3CFC4', accent: '#5A1A24' }],
    tag: 'Wedding',
    blurb: 'A velvet envelope, swans on a painted lake, roses and gold leaves.',
    occasions: ['wedding', 'engagement', 'anniversary'],
    tier: 'premium',
    isNew: true,
    opening: true,
    shows: ['countdown', 'functions', 'map', 'replies', 'photos'],
    photos: 4,
    ornament: 'none',
    cover: 'rose-swan',
    tint: '#F6DCD3',
    look: { bg: '#F3CFC4', ink: '#5A1A24', accent: '#5A1A24', soft: '#F4E6E2', display: 'serif' },
    sample: { names: 'Priya & Rahul', line: 'Sunday, 14 February 2027, Kochi' },
  },
  {
    id: 'celeste',
    slug: 'celeste',
    name: 'Céleste',
    description:
      'A French-romantic wedding invitation: a sealed envelope opens, blue silk curtains part, and lace frames, swans and birds carry your day.',
    features: [
      'A film that starts with one tap: the wax-sealed envelope opens and its tassel swings away',
      'Blue silk curtains that part to show your names in a lace frame with swans',
      'Every function on a painted band, with directions and Add to calendar',
      'Your photo behind sheer curtains, and an album that fades through your photos',
      'The reply card comes out of a mailbox; guests answer for each function',
    ],
    colours: [{ name: 'Powder blue', bg: '#F6EEE2', accent: '#3F5A80' }],
    tag: 'Wedding',
    blurb: 'A sealed envelope, blue silk curtains, lace frames and swans.',
    occasions: ['wedding', 'engagement', 'anniversary'],
    tier: 'premium',
    isNew: true,
    opening: true,
    shows: ['countdown', 'functions', 'map', 'replies', 'photos'],
    photos: 6,
    ornament: 'none',
    cover: 'celeste',
    tint: '#D6E4F2',
    look: { bg: '#F6EEE2', ink: '#24324D', accent: '#3F5A80', soft: '#D6E4F2', display: 'serif' },
    sample: { names: 'Priya & Rahul', line: 'Sunday, 14 February 2027, Kochi' },
  },
  {
    id: 'kingfisher-courtyard',
    slug: 'kingfisher-courtyard',
    name: 'Kingfisher Courtyard',
    description:
      'A Kerala courtyard wedding invitation: carved doors open onto a painted courtyard, and kingfishers fly through the page.',
    features: [
      'A film of the garland untied and the carved doors opening, started with one tap on a brass plate with your names',
      'Your photo in a brass oval, under a jasmine garland and hanging lamps',
      'Kingfishers that swoop in, dive into the lotus tank and lead guests down the page',
      'A brass lamp, a turmeric bowl, tablas or a flower plate for each function',
      'A lace sheet for every place, with directions and a calendar button for each function',
      'A countdown in a jasmine wreath, your story, and up to eight photos',
      'A reply that a kingfisher carries off as a letter, and the courtyard at dusk',
    ],
    colours: [{ name: 'Silk teal', bg: '#F6EEDD', accent: '#A93A22' }],
    tag: 'Wedding',
    blurb: 'Carved doors open onto a painted courtyard where kingfishers fly.',
    occasions: ['wedding', 'engagement', 'anniversary'],
    tier: 'premium',
    isNew: true,
    opening: true,
    shows: ['countdown', 'functions', 'map', 'replies', 'photos'],
    photos: 10,
    ornament: 'none',
    cover: 'kingfisher-courtyard',
    tint: '#D7E5E0',
    look: { bg: '#F6EEDD', ink: '#143A3B', accent: '#A93A22', soft: '#DCE6DF', display: 'serif' },
    sample: { names: 'Priya & Rahul', line: 'Sunday, 14 February 2027, Kochi' },
  },
  {
    id: 'peony-cake',
    slug: 'peony-cake',
    name: 'Peony Cake',
    description:
      'A dark velvet wedding invitation: flower-covered doors open in a film onto a scrapbook of cakes, lace and candlelight.',
    features: [
      'A film of flower-covered doors opening and petals rushing past, started with one tap',
      'Your photo in a gold frame, with painted flowers that sway',
      'A wedding cake whose tiers settle as guests scroll',
      'A cake on a lace doily for each function, with its time on a torn paper card',
      'A torn letter for every place, with directions and a calendar link',
      'A countdown on lace, your story under a velvet bow, and your photos as prints',
      'A reply that dissolves into petals, and candles that light at the end',
    ],
    colours: [{ name: 'Wine velvet', bg: '#3A0C16', accent: '#F0CDBD' }],
    tag: 'Wedding',
    blurb: 'Flower-covered doors open onto velvet, lace and a table of cakes.',
    occasions: ['wedding', 'engagement', 'anniversary'],
    tier: 'premium',
    isNew: true,
    opening: true,
    shows: ['countdown', 'functions', 'map', 'replies', 'photos'],
    photos: 11,
    ornament: 'none',
    cover: 'peony-cake',
    tint: '#EAD3D3',
    look: { bg: '#3A0C16', ink: '#F5E6D6', accent: '#F0CDBD', soft: '#7A1F38', display: 'serif' },
    sample: { names: 'Priya & Rahul', line: 'Sunday, 14 February 2027, Kochi' },
  },
  {
    id: 'the-ring-box',
    slug: 'the-ring-box',
    name: 'The Ring Box',
    description:
      'An engagement invitation on blush paper: a velvet ring box opens in a film, and the date hides under a gold leaf heart.',
    features: [
      'A film of the velvet box opening on silk and a bouquet blooming around the ring',
      'A gold leaf heart guests rub away to find your date',
      'A locket on a flower garland that opens on two of your photos',
      'A cut flower beside every function, with its stem growing as guests arrive at it',
      'A countdown inside a band of diamonds and fresh flowers',
      'Your photos as a pile of prints to swipe through',
      'A reply in a fine gold arch that turns into a thank-you with the ring',
    ],
    colours: [{ name: 'Blush', bg: '#F9E8E1', accent: '#8E2F3B' }],
    tag: 'Engagement',
    blurb: 'A velvet box opens on silk, and a gold heart hides the date.',
    occasions: ['engagement', 'wedding', 'anniversary'],
    tier: 'premium',
    isNew: true,
    opening: true,
    shows: ['countdown', 'functions', 'map', 'replies', 'photos'],
    photos: 10,
    ornament: 'none',
    cover: 'the-ring-box',
    tint: '#F6DDD3',
    look: { bg: '#F9E8E1', ink: '#5A3236', accent: '#8E2F3B', soft: '#F3D6CB', display: 'serif' },
    sample: { names: 'Priya & Rahul', line: 'Sunday, 14 February 2027, Kochi' },
  },
  {
    id: 'garden-gate',
    slug: 'garden-gate',
    name: 'Garden Gate',
    description:
      'A watercolour garden wedding invitation: garden gates swing open in a film and goldfinches fly out over the hills.',
    features: [
      'A film of the garden gates swinging open, with your names above them',
      'Your photo in an arch among painted bluebells, ranunculus and daisies',
      'Goldfinches that cross the page and settle beside your photo',
      'A flower for every function, joined by a dotted trail a bird draws as guests scroll',
      'A card for every place, with directions and a calendar button',
      'A countdown under wisteria, dress colour cards that turn over, and your photos',
      'Petals that burst after a yes, and a flower arch with your names at the end',
    ],
    colours: [
      { name: 'Bluebell', bg: '#FBFAF5', accent: '#1F3F63' },
      { name: 'Fern', bg: '#FBFAF5', accent: '#24482F' },
    ],
    tag: 'Wedding',
    blurb: 'Garden gates swing open and goldfinches fly out over the hills.',
    occasions: ['wedding', 'engagement', 'anniversary'],
    tier: 'premium',
    isNew: true,
    opening: true,
    shows: ['countdown', 'functions', 'map', 'replies', 'photos'],
    photos: 14,
    ornament: 'none',
    cover: 'garden-gate',
    tint: '#E9EFF5',
    look: { bg: '#FBFAF5', ink: '#29415A', accent: '#1F3F63', soft: '#E9EFF5', display: 'serif' },
    sample: { names: 'Priya & Rahul', line: 'Sunday, 14 February 2027, Kochi' },
  },
  {
    id: 'orchard-lights',
    slug: 'orchard-lights',
    name: 'Orchard Lights',
    description:
      'A bright orchard wedding invitation: the camera flies past a lantern and through the blossom to a party table under the trees.',
    features: [
      'A film that flies past a hanging lantern, through the blossom and down to the party table',
      'Your names written by hand on brushed paper, and your photo painted on',
      'Paper lanterns that drop onto a string for the countdown',
      'A bird that flies the route between your functions and draws the line',
      'A card for every place, with directions and a calendar button',
      'Dress colour swatches that turn over, and your photos',
      'Petals that burst after a yes, and the orchard turning from day to night at the end',
    ],
    colours: [
      { name: 'Orchard', bg: '#FFFAF0', accent: '#17696B' },
      { name: 'Plum', bg: '#FFFAF0', accent: '#6D3A77' },
    ],
    tag: 'Wedding',
    blurb: 'Past a lantern, through the blossom, to a party table under the trees.',
    occasions: ['wedding', 'engagement', 'anniversary'],
    tier: 'premium',
    isNew: true,
    opening: true,
    shows: ['countdown', 'functions', 'map', 'replies', 'photos'],
    photos: 14,
    ornament: 'none',
    cover: 'orchard-lights',
    tint: '#FFE9B8',
    look: { bg: '#FFFAF0', ink: '#173F42', accent: '#B23A24', soft: '#FFE9B8', display: 'serif' },
    sample: { names: 'Priya & Rahul', line: 'Sunday, 14 February 2027, Kochi' },
  },
  {
    id: 'ink-and-petal',
    slug: 'ink-and-petal',
    name: 'Ink and Petal',
    description:
      'A hand-drawn wedding invitation: an ink couple waltz in a film, the skirt turns to ribbons of ink and the ink to poppies.',
    features: [
      'A film of an ink couple waltzing until the ink turns into poppies and the petals drift away',
      'A dancing couple drawn stroke by stroke, with watercolour that blooms into the drawing',
      'Frames that draw themselves around your photos',
      'A butterfly that leads one unbroken line around each function date',
      'A bicycle that rides across the countdown',
      'A bouquet that is drawn piece by piece as guests tap what to wear',
      'Petals that burst after a yes, and birds that draw themselves at the end',
    ],
    colours: [
      { name: 'Petal', bg: '#FFFAF6', accent: '#A03348' },
      { name: 'Ink', bg: '#FFFAF6', accent: '#2B3A6B' },
    ],
    tag: 'Wedding',
    blurb: 'An ink couple waltz, and the ink turns to poppies.',
    occasions: ['wedding', 'engagement', 'anniversary'],
    tier: 'premium',
    isNew: true,
    opening: true,
    shows: ['countdown', 'functions', 'map', 'replies', 'photos'],
    photos: 14,
    ornament: 'none',
    cover: 'ink-and-petal',
    tint: '#F8DEDB',
    look: { bg: '#FFFAF6', ink: '#24453A', accent: '#A03348', soft: '#F8DEDB', display: 'serif' },
    sample: { names: 'Priya & Rahul', line: 'Sunday, 14 February 2027, Kochi' },
  },
  {
    id: 'jacaranda-house',
    slug: 'jacaranda-house',
    name: 'Jacaranda House',
    description:
      'A hill-station wedding invitation: a garlanded train pulls out, its steam clears, and an old tea-estate house stands under a jacaranda.',
    features: [
      'A film of a hill train pulling out; its steam clears to show the house, started with one tap',
      'The light on the house follows the time of each function, from morning to fireflies',
      'A ticket for every function, with its own object, directions and Add to calendar',
      'A little train that runs behind the hedge as guests scroll',
      'A countdown on a station board, your story, and up to eight photos',
      'A reply letter that is folded and posted in a red post box',
    ],
    colours: [{ name: 'Hill poster', bg: '#F8EDD4', accent: '#9E2F22' }],
    tag: 'Wedding',
    blurb: 'A hill train pulls out and a tea-estate house appears under a jacaranda.',
    occasions: ['wedding', 'engagement', 'anniversary'],
    tier: 'premium',
    isNew: true,
    opening: true,
    shows: ['countdown', 'functions', 'map', 'replies', 'photos'],
    photos: 10,
    ornament: 'none',
    cover: 'jacaranda-house',
    tint: '#E6E0F0',
    look: { bg: '#F8EDD4', ink: '#16314D', accent: '#9E2F22', soft: '#E4E8D8', display: 'serif' },
    sample: { names: 'Priya & Rahul', line: 'Sunday, 14 February 2027, Kochi' },
  },
  {
    id: 'shikara-lake',
    slug: 'shikara-lake',
    name: 'Shikara Lake',
    description:
      'A Kashmiri wedding invitation: embroidered curtains part onto a lake at dawn, and a wedding boat rows guests to every function.',
    features: [
      'A film of embroidered curtains opening onto a lake at dawn, started with one tap',
      'Your names written in the sky, over a boat full of flowers',
      'A wedding boat that rows from landing to landing as guests scroll',
      'A tent, an island of chinars, a houseboat or a rose pavilion for each function, with directions',
      'A countdown on lotus leaves, your story, and up to eight photos',
      'A reply letter that goes into a painted box, and the lake at dusk with floating lamps',
    ],
    colours: [{ name: 'Lake at dawn', bg: '#F8F2E6', accent: '#97381F' }],
    tag: 'Wedding',
    blurb: 'Embroidered curtains part, and a wedding boat rows guests to each function.',
    occasions: ['wedding', 'engagement', 'anniversary'],
    tier: 'premium',
    isNew: true,
    opening: true,
    shows: ['countdown', 'functions', 'map', 'replies', 'photos'],
    photos: 10,
    ornament: 'none',
    cover: 'shikara-lake',
    tint: '#DCE8EE',
    look: { bg: '#F8F2E6', ink: '#1D3646', accent: '#97381F', soft: '#D9E6E4', display: 'serif' },
    sample: { names: 'Priya & Rahul', line: 'Sunday, 14 February 2027, Kochi' },
  },
  {
    id: 'kavad-nights',
    slug: 'kavad-nights',
    name: 'Kavad Nights',
    description:
      'A Rajasthani wedding invitation: a painted story box opens, and every function is a painted world with small people who move.',
    features: [
      'A film of the painted story box opening, started with one tap',
      'Your names in the arch above a wedding procession of horse, drummers and elephant',
      'A painted world for every function: a swing for mehendi, dancers for sangeet, a canopy for the wedding',
      'Two string puppets that dance when guests tap them',
      'A countdown on painted tiles, your story, and up to eight photos',
      'A reply letter that drops into a painted letter box, and a camel riding home',
    ],
    colours: [{ name: 'Story box', bg: '#F4DEB3', accent: '#A92A22' }],
    tag: 'Wedding',
    blurb: 'A painted story box opens, with a little moving world for each function.',
    occasions: ['wedding', 'engagement', 'anniversary'],
    tier: 'premium',
    isNew: true,
    opening: true,
    shows: ['countdown', 'functions', 'map', 'replies', 'photos'],
    photos: 10,
    ornament: 'none',
    cover: 'kavad-nights',
    tint: '#F6DDC2',
    look: { bg: '#F4DEB3', ink: '#3B2116', accent: '#A92A22', soft: '#EBCB92', display: 'serif' },
    sample: { names: 'Priya & Rahul', line: 'Sunday, 14 February 2027, Kochi' },
  },
  {
    id: 'midnight-lace',
    slug: 'midnight-lace',
    name: 'Midnight Lace',
    description:
      'A midnight blue wedding invitation: a navy envelope parts along its flap over the words You are cordially Invited, then lace-framed cards.',
    features: [
      'A navy envelope with your initials on an ivory seal that parts with one tap',
      'The words You are cordially Invited waiting underneath',
      'Your photo and names on a lace-framed cover',
      'A timeline, the details of each place and a dress code',
      'Framed cards in silver on midnight blue',
      'Guests reply on a sheet that slides up',
    ],
    colours: [{ name: 'Midnight and silver', bg: '#111A2C', accent: '#DCE0E8' }],
    tag: 'Wedding',
    blurb: 'A navy envelope parts over the words You are cordially Invited.',
    occasions: ['wedding', 'engagement', 'anniversary'],
    tier: 'free',
    isNew: true,
    opening: true,
    shows: ['functions', 'replies', 'photos'],
    photos: 2,
    album: false,
    ornament: 'none',
    cover: 'midnight-lace',
    tint: '#D9DEEA',
    look: { bg: '#111A2C', ink: '#DCE0E8', accent: '#DCE0E8', soft: '#1C2740', display: 'serif' },
    sample: { names: 'Priya & Rahul', line: 'Sunday, 14 February 2027, Kochi' },
  },
  {
    id: 'raj-bagh',
    slug: 'raj-bagh',
    name: 'Raj Bagh',
    description:
      'A royal wedding invitation: palace doors open onto a lake at night, and guests walk through a painted hall for every part of the day.',
    features: [
      'A film of palace doors opening onto a lake at night, started with one tap',
      'Your names over the water, then one walk through the palace as guests scroll',
      'A painted hall for every function, with its time, place and directions',
      'Your photo in an arched frame, and a hall of up to eight photos',
      'A live countdown, your story and answers to guests’ questions',
      'A reply hall where guests answer for each function',
    ],
    colours: [{ name: 'Palace halls', bg: '#0C2E35', accent: '#ECCD8C' }],
    tag: 'Wedding',
    blurb: 'Palace doors open, and guests walk through a painted hall for each function.',
    occasions: ['wedding', 'engagement', 'anniversary'],
    tier: 'premium',
    isNew: true,
    opening: true,
    shows: ['countdown', 'functions', 'map', 'replies', 'photos'],
    photos: 10,
    ornament: 'none',
    cover: 'raj-bagh',
    tint: '#E9DDC4',
    look: { bg: '#0C2E35', ink: '#FBEFD6', accent: '#ECCD8C', soft: '#0F4552', display: 'serif' },
    sample: { names: 'Priya & Rahul', line: 'Sunday, 14 February 2027, Kochi' },
  },
  {
    id: 'kesar-mahal',
    slug: 'kesar-mahal',
    name: 'Kesar Mahal',
    description:
      'A saffron palace wedding invitation: guests light a lantern, it lifts into the evening sky, and your names appear above the domes.',
    features: [
      'Guests light a lantern with one tap, and a film lifts it into the sky',
      'Your names among floating lanterns, above a saffron palace',
      'The palace, its courtyard and a running fountain as guests scroll',
      'A painted window for every function, with directions and Add to calendar',
      'Your story and up to eight photos in arches, with a flower-decked vintage car',
      'A reply form for each function, a countdown and wishes',
    ],
    colours: [{ name: 'Saffron palace', bg: '#01224A', accent: '#F8D98A' }],
    tag: 'Wedding',
    blurb: 'A lantern lifts into the evening sky above a saffron palace.',
    occasions: ['wedding', 'engagement', 'anniversary'],
    tier: 'premium',
    isNew: true,
    opening: true,
    shows: ['countdown', 'functions', 'map', 'replies', 'photos'],
    photos: 10,
    ornament: 'none',
    cover: 'kesar-mahal',
    tint: '#F4E3C2',
    look: { bg: '#01224A', ink: '#FFF5DF', accent: '#F8D98A', soft: '#327855', display: 'serif' },
    sample: { names: 'Priya & Rahul', line: 'Sunday, 14 February 2027, Kochi' },
  },
  {
    id: 'thirumanam',
    slug: 'thirumanam',
    name: 'Thirumanam',
    description:
      'A South Indian wedding invitation: temple doors open, the camera rises to a sky of lanterns, and guests walk in through the gopuram.',
    features: [
      'A film of temple doors opening under jasmine and mango leaves, started with one tap',
      'Your names in a sky of lanterns, above a painted gopuram',
      'A walk through the temple doorway onto the carpet as guests scroll',
      'Every function on a hanging gold card with directions and Add to calendar',
      'A temple elephant that walks between the rooms, and your photos in arches',
      'A reply form for each function, a countdown, and the tower lit up at night',
    ],
    colours: [{ name: 'Temple blue', bg: '#0A2F8C', accent: '#F3D489' }],
    tag: 'Wedding',
    blurb: 'Temple doors open to a sky of lanterns and a painted gopuram.',
    occasions: ['wedding', 'engagement', 'anniversary'],
    tier: 'premium',
    isNew: true,
    opening: true,
    shows: ['countdown', 'functions', 'map', 'replies', 'photos'],
    photos: 8,
    ornament: 'none',
    cover: 'thirumanam',
    tint: '#DDE3F3',
    look: { bg: '#0A2F8C', ink: '#FFF6E0', accent: '#F3D489', soft: '#00784F', display: 'serif' },
    sample: { names: 'Priya & Rahul', line: 'Sunday, 14 February 2027, Kochi' },
  },
  {
    id: 'riviera-garden',
    slug: 'riviera-garden',
    name: 'Riviera Garden',
    description:
      'A watercolour garden by the sea: a sage envelope opens, flowers rise into an arch, and your names are written inside it.',
    features: [
      'A sage envelope with your initials on the gold wax; a film opens it with one tap',
      'Flowers fly into an arch around your names, with the sea behind',
      'A live countdown, and your photo in a painted oval',
      'Every function on its own card with directions and Add to calendar, among shells, lemons and butterflies',
      'A dress code card, and the day’s programme inside a wreath',
      'A strip of your photos under your story, and a reply form',
    ],
    colours: [{ name: 'Garden and cream', bg: '#F5ECDF', accent: '#4B6640' }],
    tag: 'Wedding',
    blurb: 'A sage envelope opens and flowers rise into an arch by the sea.',
    occasions: ['wedding', 'engagement', 'anniversary'],
    tier: 'premium',
    isNew: true,
    opening: true,
    shows: ['countdown', 'functions', 'map', 'replies', 'photos'],
    photos: 5,
    ornament: 'none',
    cover: 'riviera-garden',
    tint: '#EADFCF',
    look: { bg: '#F5ECDF', ink: '#46483A', accent: '#4B6640', soft: '#E2D4C1', display: 'serif' },
    sample: { names: 'Priya & Rahul', line: 'Sunday, 14 February 2027, Kochi' },
  },
  {
    id: 'candlelit-garden',
    slug: 'candlelit-garden',
    name: 'Candlelit Garden',
    description:
      'A cream and wine wedding invitation: embroidered silk opens, a peony garden paints itself in, and candles light at each celebration.',
    features: [
      'An embroidered silk envelope with your initials; a film opens it with one tap',
      'A garden of wine peonies paints itself around your names and moves in a light breeze',
      'Candles that light as guests reach each celebration',
      'Your photo in an oval of flowers, with your story',
      'A countdown under a tall candelabra',
      'Your photos to swipe, and a reply form for each function',
    ],
    colours: [{ name: 'Cream and wine', bg: '#FCF8EF', accent: '#7A1B2E' }],
    tag: 'Wedding',
    blurb: 'Embroidered silk opens onto a peony garden, with candles for each function.',
    occasions: ['wedding', 'engagement', 'anniversary'],
    tier: 'premium',
    isNew: true,
    opening: true,
    shows: ['countdown', 'functions', 'map', 'replies', 'photos'],
    photos: 8,
    ornament: 'none',
    cover: 'candlelit-garden',
    tint: '#EFE4D2',
    look: { bg: '#FCF8EF', ink: '#46202A', accent: '#7A1B2E', soft: '#F1E9DA', display: 'serif' },
    sample: { names: 'Priya & Rahul', line: 'Sunday, 14 February 2027, Kochi' },
  },
  {
    id: 'nacre',
    slug: 'nacre',
    name: 'Nacre',
    description:
      'A mother-of-pearl wedding invitation: a ginkgo envelope opens, a satin bow unties, and your names appear on an ivory card framed in roses.',
    features: [
      'A pearl ginkgo envelope with your initials on the wax seal; a film opens it with one tap',
      'A satin bow unties and the satin parts to show your names and the date',
      'A live countdown, and your photo under a scratch-to-reveal oval',
      'The day hour by hour between satin curtains',
      'The venue with a painted view and directions, and a dress code card',
      'Guests reply from an envelope that opens into the reply form',
    ],
    colours: [{ name: 'Pearl and navy', bg: '#F4F2F3', accent: '#45526B' }],
    tag: 'Wedding',
    blurb: 'A pearl ginkgo envelope, a satin bow and an ivory card framed in roses.',
    occasions: ['wedding', 'engagement', 'anniversary'],
    tier: 'premium',
    isNew: true,
    opening: true,
    shows: ['countdown', 'functions', 'replies', 'photos'],
    photos: 1,
    album: false,
    ornament: 'none',
    cover: 'nacre',
    tint: '#F1E7DF',
    look: { bg: '#F4F2F3', ink: '#4E5468', accent: '#45526B', soft: '#EFE3D8', display: 'serif' },
    sample: { names: 'Priya & Rahul', line: 'Sunday, 14 February 2027, Kochi' },
  },
  {
    id: 'ruby',
    slug: 'ruby',
    name: 'Ruby',
    description:
      'A ruby and gold wedding invitation: glitter bursts away, velvet curtains sweep open on a dancing couple, and your names write themselves in gold.',
    features: [
      'An invitation hiding under red glitter: one tap sends it away',
      'A film of velvet curtains sweeping open on a dancing couple',
      'Your names written on in gold over the stage',
      'A letter in an envelope, and a calendar that turns to your date',
      'The evening hour by hour on lace paper, and the venue in a gold arch',
      'A gold button that stays in reach so guests can reply',
    ],
    colours: [{ name: 'Ruby and gold', bg: '#1A0506', accent: '#E9C886' }],
    tag: 'Wedding',
    blurb: 'Glitter, velvet curtains and a dancing couple, with your names in gold.',
    occasions: ['wedding', 'engagement', 'anniversary'],
    tier: 'premium',
    isNew: true,
    opening: true,
    shows: ['functions', 'replies', 'photos'],
    photos: 1,
    album: false,
    ornament: 'none',
    cover: 'ruby',
    tint: '#F3DCD6',
    look: { bg: '#1A0506', ink: '#EBD9C0', accent: '#E9C886', soft: '#3A0B10', display: 'serif' },
    sample: { names: 'Priya & Rahul', line: 'Sunday, 14 February 2027, Kochi' },
  },
  {
    id: 'blue-florence',
    slug: 'blue-florence',
    name: 'Blue Florence',
    description:
      'A powder blue wedding invitation: an embossed envelope opens, white petals drift past, and your names sit in a watercolour stroke and a wreath.',
    features: [
      'An embossed blue envelope with your initials on the seal; a film opens it with one tap',
      'White petals drift past as the envelope melts into pale blue mist',
      'Your photo on the cover, and your names in a watercolour stroke',
      'A classic invitation with your initials in a wreath',
      'Our Moments with two of your photos, a drawn map and a live countdown',
      'A reply form in the same soft blue',
    ],
    colours: [{ name: 'Powder blue', bg: '#B3C1DC', accent: '#2E3650' }],
    tag: 'Wedding',
    blurb: 'An embossed blue envelope, drifting petals and a watercolour wreath.',
    occasions: ['wedding', 'engagement', 'anniversary'],
    tier: 'premium',
    isNew: true,
    opening: true,
    shows: ['countdown', 'functions', 'map', 'replies', 'photos'],
    photos: 3,
    ornament: 'none',
    cover: 'blue-florence',
    tint: '#DCE5F3',
    look: { bg: '#B3C1DC', ink: '#2E3650', accent: '#2E3650', soft: '#DCE5F3', display: 'serif' },
    sample: { names: 'Priya & Rahul', line: 'Sunday, 14 February 2027, Kochi' },
  },
  {
    id: 'pearl',
    slug: 'pearl',
    name: 'Pearl',
    description:
      'A pearl wedding invitation: gold light wakes in the seams, shell petals part and a pearl glides down to your names in an oval of mother-of-pearl.',
    features: [
      'A film of shell petals parting and a pearl gliding down, started with one tap',
      'Your photo in a ring of pearls above your names',
      'A shell that opens to show the date, with the days to go',
      'A pour of pearls and a string of beads under your story',
      'Every function with its place, map and Add to calendar',
      'A reply card that rises out of a pocket',
    ],
    colours: [{ name: 'Pearl', bg: '#F8F3EF', accent: '#625C5C' }],
    tag: 'Wedding',
    blurb: 'Shell petals part and a pearl glides down to your names.',
    occasions: ['wedding', 'engagement', 'anniversary'],
    tier: 'premium',
    isNew: true,
    opening: true,
    shows: ['countdown', 'functions', 'map', 'replies', 'photos'],
    photos: 1,
    album: false,
    ornament: 'none',
    cover: 'pearl',
    tint: '#F3E4E2',
    look: { bg: '#F8F3EF', ink: '#625C5C', accent: '#625C5C', soft: '#F0E3DF', display: 'serif' },
    sample: { names: 'Priya & Rahul', line: 'Sunday, 14 February 2027, Kochi' },
  },
  {
    id: 'peony',
    slug: 'peony',
    name: 'Peony',
    description:
      'A blush wedding invitation: four peony petals curl open, a cameo glides down, and your names sit on a pearl-edged card tied with a bow.',
    features: [
      'A film of four peony petals curling open, started with one tap',
      'A pearl-edged card with a bow, your photo in a ring of pearls and your names',
      'A letter on soft paper, and a bud that opens on your date',
      'The day hour by hour, and the venue on a mother-of-pearl plaque',
      'A dress code card with colour swatches',
      'Guests reply on a sheet that slides up',
    ],
    colours: [{ name: 'Blush and pearl', bg: '#F7EDE2', accent: '#6B5050' }],
    tag: 'Wedding',
    blurb: 'Peony petals curl open on a pearl-edged card tied with a bow.',
    occasions: ['wedding', 'engagement', 'anniversary'],
    tier: 'premium',
    isNew: true,
    opening: true,
    shows: ['functions', 'replies', 'photos'],
    photos: 1,
    album: false,
    ornament: 'none',
    cover: 'peony',
    tint: '#F8DDE0',
    look: { bg: '#F7EDE2', ink: '#6B5050', accent: '#6B5050', soft: '#F4E3DF', display: 'serif' },
    sample: { names: 'Priya & Rahul', line: 'Sunday, 14 February 2027, Kochi' },
  },
  {
    id: 'bordeaux',
    slug: 'bordeaux',
    name: 'Bordeaux',
    description:
      'A wine and ivory wedding invitation: a velvet flap glows ruby and lifts, a white letter shows, and a dark peony blooms through it.',
    features: [
      'A film of a velvet envelope glowing ruby and lifting open, started with one tap',
      'A dark peony blooming through a white letter, then your names',
      'Satin and petals between every part of the page',
      'The schedule down a fine line, with a drawing for each moment',
      'A dress code with colour circles and a rail of gowns',
      'A reply form in the same fine type',
    ],
    colours: [{ name: 'Wine and ivory', bg: '#EBD8CC', accent: '#6D001A' }],
    tag: 'Wedding',
    blurb: 'A velvet envelope glows ruby and a dark peony blooms through a letter.',
    occasions: ['wedding', 'engagement', 'anniversary'],
    tier: 'premium',
    isNew: true,
    opening: true,
    shows: ['functions', 'map', 'replies'],
    photos: 0,
    album: false,
    ornament: 'none',
    cover: 'bordeaux',
    tint: '#EFD9D3',
    look: { bg: '#EBD8CC', ink: '#442721', accent: '#6D001A', soft: '#F0E2D8', display: 'serif' },
    sample: { names: 'Priya & Rahul', line: 'Sunday, 14 February 2027, Kochi' },
  },
  {
    id: 'calla',
    slug: 'calla',
    name: 'Calla',
    description:
      'A save-the-date in olive and ivory: a sealed envelope curls open over calla lilies, then your names, your date and your initials in a silver frame.',
    features: [
      'A film of a sealed envelope curling open over calla lilies, started with one tap',
      'Save the Date written over the lilies',
      'Your names over your photo, then the date line by line',
      'Your initials in a silver frame, and an envelope that closes and opens again',
      'Full-screen scenes guests swipe through one by one',
      'Your functions and the reply form sit between the scenes when you add them',
    ],
    colours: [{ name: 'Olive and ivory', bg: '#28231F', accent: '#E9E0CF' }],
    tag: 'Wedding',
    blurb: 'A sealed envelope curls open over calla lilies: a save-the-date in four scenes.',
    occasions: ['wedding', 'engagement', 'anniversary'],
    tier: 'premium',
    isNew: true,
    opening: true,
    shows: ['functions', 'replies', 'photos'],
    photos: 1,
    album: false,
    ornament: 'none',
    cover: 'calla',
    tint: '#E6DFD0',
    look: { bg: '#28231F', ink: '#E9E0CF', accent: '#E9E0CF', soft: '#3A342E', display: 'serif' },
    sample: { names: 'Priya & Rahul', line: 'Sunday, 14 February 2027, Kochi' },
  },
  {
    id: 'photo-booth',
    slug: 'photo-booth',
    name: 'Photo Booth',
    description:
      'A playful crimson velvet invitation: guests press the heart, a photo strip of your four photos prints, and a paper collage lands with your date.',
    features: [
      'A brass photo booth: guests press the heart to begin',
      'A strip of your four photos prints in black and white',
      'Rose petals fall and a paper collage lands piece by piece',
      'A live countdown and every function with its place',
      'A record that plays your song',
      'Guests reply from an envelope that opens into the reply form',
    ],
    colours: [{ name: 'Crimson velvet', bg: '#7E0C1A', accent: '#D7B98A' }],
    tag: 'Wedding',
    blurb: 'Press the heart and a strip of your photos prints.',
    occasions: ['wedding', 'engagement', 'anniversary'],
    tier: 'premium',
    isNew: true,
    opening: true,
    shows: ['countdown', 'functions', 'replies', 'photos'],
    photos: 4,
    album: false,
    ornament: 'none',
    cover: 'photo-booth',
    tint: '#F2D9D6',
    look: { bg: '#7E0C1A', ink: '#F6EBDD', accent: '#D7B98A', soft: '#9A1626', display: 'serif' },
    sample: { names: 'Priya & Rahul', line: 'Sunday, 14 February 2027, Kochi' },
  },
]

/** "Shows Countdown, functions, map, replies, 6 photos" for a design's card. */
export const showsLine = (t: TemplateCard) => {
  const words = t.shows.flatMap((w) =>
    w !== 'photos' ? [w] : t.photos === 0 ? [] : [t.photos === 1 ? '1 photo' : `${t.photos} photos`],
  )
  const [first = '', ...rest] = words
  return `Shows ${[first.charAt(0).toUpperCase() + first.slice(1), ...rest].join(', ')}`
}

/** A design's page on the website. */
export const designPath = (t: TemplateCard) => `/templates/${t.slug}`

/** "Use it": make a page on this design (by its real id), starting at the names. */
export const useItUrl = (t: TemplateCard) => `${site.brand.appUrl}/make?design=${t.id}`

/** Up to three other designs, those for the same occasions first. */
export function relatedDesigns(t: TemplateCard): TemplateCard[] {
  const others = templates.filter((x) => x.id !== t.id)
  const shared = (x: TemplateCard) => x.occasions.filter((o) => t.occasions.includes(o)).length
  return [...others].sort((a, b) => shared(b) - shared(a)).slice(0, 3)
}

/** Look up a design by id; unknown ids fail the build instead of drawing an empty phone. */
export function templateById(id: string): TemplateCard {
  const t = templates.find((x) => x.id === id)
  if (!t) throw new Error(`Unknown design id: ${id}`)
  return t
}

export const occasionFilters: readonly { id: Occasion | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'wedding', label: 'Weddings' },
  { id: 'engagement', label: 'Engagement' },
  { id: 'anniversary', label: 'Anniversaries' },
]

/** "What's inside" says how many of the couple's own photos the design shows (owner, 28 Dec 2026). */
export function photosLine(t: Pick<TemplateCard, 'photos'>): string {
  if (t.photos === 0) return 'No photos needed: the design is all drawn art'
  return t.photos === 1 ? 'Room for 1 photo of yours' : `Room for ${t.photos} of your photos`
}
