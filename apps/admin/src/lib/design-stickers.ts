import { designStickerPath, type DesignStickerId } from '@linksmyevent/content'

/** Our own stickers as admin shows them: the website's files, built into admin. */
const files = import.meta.glob<string>('../../../site/public/stickers/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
})

export const designStickerSrc = (id: DesignStickerId) =>
  files[`../../../site/public${designStickerPath(id)}`] ?? ''
