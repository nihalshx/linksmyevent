/**
 * Our own stickers for the top of the home page: small pictures cut from our designs (owner, 26 Dec 2026).
 * The pictures are apps/site/public/stickers/<name>.webp, made by apps/site/scripts/design-stickers.mjs.
 * Settings name them "art_<name>", beside the stickers admin uploads ("med_…").
 */
export const DESIGN_STICKERS = {
  art_calla: 'Calla lily',
  art_blossom: 'White blossoms',
  art_jasmine: 'Golden jasmine',
  art_swans: 'Two swans',
  art_hummingbird: 'Hummingbird',
  art_lantern_one: 'Lantern 1',
  art_lantern_two: 'Lantern 2',
  art_gramophone: 'Gramophone',
  art_butterfly: 'Butterfly',
  art_lotus: 'Lotus',
  art_candle: 'Candle and flowers',
  art_letter: 'Sealed letter',
  art_garlands: 'Jasmine garlands',
  art_car: 'Wedding car',
  art_nadaswaram: 'Nadaswaram and drum',
  art_elephant: 'Elephant',
  art_horse: 'White horse',
  art_lantern: 'Oil lantern',
  art_toran: 'Marigold strings',
  art_peony: 'Peony',
  art_scooter: 'Flower scooter',
  art_musicbox: 'Music box',
  art_heart: 'Lace heart',
} as const
export type DesignStickerId = keyof typeof DESIGN_STICKERS

export const isDesignSticker = (id: unknown): id is DesignStickerId =>
  typeof id === 'string' && Object.hasOwn(DESIGN_STICKERS, id)

/** The picture's address on the website. */
export const designStickerPath = (id: DesignStickerId) =>
  `/stickers/${id.slice('art_'.length).replaceAll('_', '-')}.webp`

/**
 * Around the home page's phone until admin chooses others (owner's picks, 28 Dec 2026); the first five and the
 * seventh also show on phones. The eighth place, at the bottom left, stays free.
 */
export const HOME_STICKERS: readonly DesignStickerId[] = [
  'art_calla',
  'art_lantern_one',
  'art_lantern_two',
  'art_blossom',
  'art_jasmine',
  'art_lotus',
  'art_swans',
]
