/**
 * The Google Maps Embed key (MAPS_EMBED_KEY in workers/render/wrangler.toml). Without it every design leaves
 * its live map out, and the couple's "Show a live Google map" switch does nothing. The key is public (each
 * guest's browser sends it with the map); its limit to our own web addresses is what protects it. Used by
 * scripts/preflight.mjs.
 *
 * @param {'staging' | 'production'} target
 * @param {Record<string, string>} vars  this environment's [vars] from workers/render/wrangler.toml
 * @returns {{ problems: string[], warnings: string[] }}
 */
export function mapsKeyNotes(target, vars) {
  if (vars.MAPS_EMBED_KEY) return { problems: [], warnings: [] }
  const note = 'MAPS_EMBED_KEY is empty, so no live map shows on any page (docs/07-launch.md)'
  return target === 'production' ? { problems: [note], warnings: [] } : { problems: [], warnings: [note] }
}
