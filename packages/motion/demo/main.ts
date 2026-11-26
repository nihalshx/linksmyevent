import { animate, scan, type Playback } from '../src/index'

scan()

let petals: Playback | null = null
document.querySelectorAll<HTMLButtonElement>('[data-play]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const id = btn.dataset.play!
    if (id === 'falling-petals') {
      if (petals) {
        petals.stop()
        petals = null
      } else petals = animate(document.body, id)
      return
    }
    animate(document.body, id)
  })
})
