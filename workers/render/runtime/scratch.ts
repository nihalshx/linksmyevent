/**
 * The save-the-date's scratch card: how much of the cover a guest has scratched away (0 to 1).
 * `rgba` is canvas pixel data; `step` is the bytes per pixel (4 for RGBA).
 */
export function scratchedShare(rgba: Uint8ClampedArray, step = 4): number {
  let clear = 0
  let seen = 0
  for (let i = 3; i < rgba.length; i += step) {
    seen++
    if (rgba[i]! < 128) clear++
  }
  return seen ? clear / seen : 0
}
