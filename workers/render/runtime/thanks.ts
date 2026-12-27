import { thanksLine, thanksWait, type ThanksFor } from './thanks-words'

/** Opens the design's thank-you over the page. Does nothing on a page without one. */
export function openThanks(name: string, what: ThanksFor, sample = false): void {
  const template = document.querySelector<HTMLTemplateElement>('template#lme-thanks')
  const source = template?.content.querySelector('dialog')
  if (!source || document.querySelector('.lme-ty-card')) return
  const wait =
    what === 'wish' ? 500 : thanksWait(source.querySelector<HTMLElement>('[data-ty-wait]')?.dataset.tyWait)
  const card = document.importNode(source, true)
  const who = card.querySelector('[data-ty-who]')
  const line = card.querySelector('[data-ty-line]')
  if (who) who.textContent = name
  const scene = card.querySelector<HTMLElement>('.lme-ty')
  if (scene && name.length > 22 && scene.dataset.long !== '2')
    scene.dataset.long = name.length > 44 ? '2' : '1'
  if (line) line.textContent = thanksLine(what, sample)
  card.querySelector('.lme-ty-back')?.addEventListener('click', () => card.close())
  // Closing gives the focus back to where the guest was.
  card.addEventListener('close', () => card.remove())
  // In the page at once, still closed: its pictures load while the design finishes its own scene.
  document.body.append(card)
  setTimeout(() => card.showModal(), wait)
}
