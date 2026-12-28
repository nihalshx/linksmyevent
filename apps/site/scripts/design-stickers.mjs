/**
 * Cuts the home page's stickers from our designs' own pictures into public/stickers (names and list:
 * packages/content/src/design-stickers.ts). Run after changing the list: node scripts/design-stickers.mjs
 */
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

// name: [design, its picture]
const FROM = {
  calla: ['photo-booth', 'calla'],
  blossom: ['kesar-mahal', 'blossom'],
  jasmine: ['thirumanam', 'jasmine'],
  swans: ['rose-swan', 'swans'],
  hummingbird: ['riviera-garden', 'hummingbird-ruby'],
  'lantern-one': ['kesar-mahal', 'lantern-1'],
  'lantern-two': ['thirumanam', 'lantern-2'],
  garlands: ['jacaranda-house', 'garlands'],
  gramophone: ['jacaranda-house', 'gramophone'],
  butterfly: ['riviera-garden', 'butterfly-orange'],
  lotus: ['thirumanam', 'lotus'],
  candle: ['candlelit-garden', 'lantern'],
  car: ['thirumanam', 'car-1'],
  letter: ['candlelit-garden', 'letter'],
  nadaswaram: ['thirumanam', 'nadaswaram'],
  elephant: ['raj-bagh', 'elephant'],
  horse: ['raj-bagh', 'horse'],
  lantern: ['jacaranda-house', 'lantern'],
  toran: ['raj-bagh', 'toran'],
  peony: ['riviera-garden', 'peony'],
  scooter: ['riviera-garden', 'scooter'],
  musicbox: ['celeste', 'musicbox'],
  heart: ['photo-booth', 'heart'],
}
const path = (p) => fileURLToPath(new URL(p, import.meta.url))
mkdirSync(path('../public/stickers'), { recursive: true })
for (const [name, [design, picture]] of Object.entries(FROM)) {
  // Two dots for each point at the widest place (190–200 points); never enlarged.
  const cut = await sharp(path(`../../../templates/${design}/assets/${picture}.webp`))
    .trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 1 })
    .toBuffer()
  const out = await sharp(cut)
    .resize(400, 400, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 80, alphaQuality: 85, effort: 6 })
    .toFile(path(`../public/stickers/${name}.webp`))
  console.log(name, `${out.width}x${out.height}`, `${(out.size / 1024).toFixed(1)} KB`)
}

// The hero's headline: the three small circles (haldi, music and love) and the pearl, 46 points across at most.
for (const [name, [design, picture]] of Object.entries({
  'mini-kalash': ['raj-bagh', 'kalash'],
  'mini-music': ['thirumanam', 'nadaswaram'],
  'mini-heart': ['photo-booth', 'heart'],
  'mini-pearl': ['pearl', 'pearl1'],
})) {
  const cut = await sharp(path(`../../../templates/${design}/assets/${picture}.webp`))
    .trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 1 })
    .toBuffer()
  const out = await sharp(cut)
    .resize(96, 96, { fit: 'inside' })
    .webp({ quality: 82, effort: 6 })
    .toFile(path(`../public/stickers/${name}.webp`))
  console.log(name, `${out.width}x${out.height}`, `${(out.size / 1024).toFixed(1)} KB`)
}
