/** The "Play our song" button (build roadmap Part 8): its words say what a tap will do. */
export function songLabel(playing: boolean): string {
  return playing ? 'Pause our song' : 'Play our song'
}
