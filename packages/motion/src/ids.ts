/**
 * Preset ids without the animation code, for places that only need to validate ids
 * (template manifests, the checker, the API) and must not pull in the engine.
 */
export const PRESET_IDS = [
  'fade-on-scroll',
  'rise-by-word',
  'draw-in',
  'curtain-reveal',
  'envelope-open',
  'falling-petals',
  'twinkle',
  'soft-zoom',
  'count-up',
  'sway',
  'float',
  'spin-slow',
] as const
export type PresetId = (typeof PRESET_IDS)[number]

/** Presets that cover the page on load. Couples pick one of these as their "opening animation". */
export const INTRO_PRESET_IDS = ['curtain-reveal', 'envelope-open'] as const satisfies readonly PresetId[]

export function isPresetId(id: string): id is PresetId {
  return (PRESET_IDS as readonly string[]).includes(id)
}
