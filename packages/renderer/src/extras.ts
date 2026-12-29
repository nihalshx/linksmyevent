import { musicOf, type EventContent } from '@linksmyevent/content'
import { escapeHtml, type RenderRuntime } from './render'

/**
 * What Linksmyevent adds to every design's page in Part 8 (boards GuestSimple and GuestThanks): the "Leave a
 * wish" block and the "Play our song" button. Drawn here, so designs need nothing new. Couples' and guests'
 * words are escaped; styles live in SHARED_CSS.
 */

export type ShownWish = { name: string; message: string }

/** "Priya and Rahul", or "Asha" when there is one name. */
export function coupleNames(content: EventContent) {
  return [content.people.primary, content.people.secondary].filter(Boolean).join(' and ')
}

/** The shown wishes as a list, newest first. */
export function wishListHtml(wishes: readonly ShownWish[]) {
  if (!wishes.length) return ''
  return (
    '<ul class="lme-wish-list">' +
    wishes
      .map(
        (w) =>
          `<li class="lme-wish"><p class="lme-wish-words">${escapeHtml(w.message)}</p><p class="lme-wish-name">${escapeHtml(w.name)}</p></li>`,
      )
      .join('') +
    '</ul>'
  )
}

/**
 * "Leave a wish": the form (shown by the page script, which adds the person check and sends it as JSON to
 * /_wish) and the wishes the couple chose to show.
 */
export function wishesHtml(content: EventContent, runtime: RenderRuntime) {
  // A birthday is often a child's: the family reads the wishes, not the one whose day it is.
  const birthday = content.occasion === 'birthday'
  const who = escapeHtml(coupleNames(content))
  const readers = birthday ? 'The family reads' : 'They read'
  const kept = birthday ? `${who}’s family` : who
  return [
    '<section id="lme-wishes" class="lme-wishes" aria-labelledby="lme-wishes-title">',
    '<h2 id="lme-wishes-title">Leave a wish</h2>',
    `<p class="lme-wishes-intro">A few words for ${who}. ${readers} every one before it shows here.</p>`,
    '<form class="lme-wish-form" data-wish action="/_wish" method="post" hidden novalidate>',
    '<label for="lme-wish-name">Your name</label>',
    '<input id="lme-wish-name" name="name" required maxlength="60" autocomplete="name">',
    '<label for="lme-wish-message">Your wish</label>',
    '<textarea id="lme-wish-message" name="message" required maxlength="300" rows="4"></textarea>',
    '<div data-turnstile></div>',
    `<p class="lme-wish-note">Your name and wish go only to ${kept}. <a href="https://linksmyevent.com/privacy#guests">Privacy</a></p>`,
    '<button type="submit">Send my wish</button>',
    '<p class="lme-wish-status" data-wish-status role="status" aria-live="polite"></p>',
    '</form>',
    '<noscript><p class="lme-wishes-intro">Turn on JavaScript to leave a wish.</p></noscript>',
    wishListHtml(runtime.wishes ?? []),
    '</section>',
  ].join('')
}

/** True when the page has a song guests can play. */
export function hasSong(content: EventContent, runtime: RenderRuntime) {
  return Boolean(runtime.songUrl && musicOf(content).on && musicOf(content).song)
}

/**
 * "Play our song": shown by the page script (it does nothing without it). The audio loads nothing until the
 * guest taps (preload="none"); music never starts by itself.
 */
export function songButtonHtml(content: EventContent, runtime: RenderRuntime) {
  if (!hasSong(content, runtime)) return ''
  return (
    '<button type="button" class="lme-song" data-lme-song aria-pressed="false" hidden>' +
    '<span class="lme-song-note" aria-hidden="true">♪</span><span data-lme-song-label>Play our song</span></button>' +
    `<audio data-lme-song-audio preload="none" src="${escapeHtml(runtime.songUrl!)}"></audio>`
  )
}
