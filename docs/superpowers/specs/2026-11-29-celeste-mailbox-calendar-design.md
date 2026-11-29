# Céleste: the mailbox opens the reply card, and a calendar menu (short design)

Approved by the owner on 29 Nov 2026 ("Ok"), as part 1 of four after their reference video (a paid design by
another company, used only as a guide for features and motion: no art, words or layout are copied).

## Why

The owner wants Céleste to feel as rich as their reference: the reply card comes out of the mailbox when the
guest taps it, and "Add to calendar" offers the guest's own calendar app. Parts 2–4 (dress-code colours, where
to stay and getting there, more reply questions) are separate pieces of work that follow this one.

## Goals

- **Mailbox:** in the RSVP section the mailbox says "Tap to open". Tapping it gives the mailbox a little shake
  and the lace reply card slides up out of it. A clear "Reply now" button does the same, so nobody misses the
  form. The card opens by itself when the page is opened with `#rsvp` at the end of the link.
- **Calendar:** "Add to calendar" (under the countdown) and each function's "Calendar" button open a short
  list: Google Calendar, Apple Calendar, Outlook. Google uses its link (`gcal_url`); Apple and Outlook use the
  calendar file the page already offers (`ics_url`).

## Non-goals and anti-goals

- No new questions for couples, no change to the content schema, the API or other designs.
- Anti-goal: a guest who can't reach the reply form. Without JavaScript or with reduced motion the card is
  simply open and the tap controls are not shown. A keyboard or screen-reader user gets a real button
  (`aria-expanded`), and focus moves to the card when it opens (without popping the phone keyboard).

## Approaches considered

1. **Card hidden until the tap, plus "Reply now" and `#rsvp` (chosen).** Gives the guest the moment from
   the owner's reference while keeping a plain button.
2. Card always visible; the mailbox only shakes when it scrolls into view. Safest for replies, but there is
   no "tap to open" moment, which is what the owner asked for.
3. Card opens by itself when it scrolls into view. The guest gets the moment without a tap, but has no
   control over it, and it moves the page while they scroll.

Calendar: a `<details>` list that opens in place (chosen; works without JavaScript and never overflows a
360 px screen), rather than a pop-up menu (needs script, can run off small screens) or three separate buttons
on every function (crowded with five functions).

## Builder's calls

- The open-card animation replaces the card's fade-on-scroll; the shake and slide use the design's own
  `script.js` (Web Animations), nothing new in `packages/motion`.
- One calendar list open at a time; tapping elsewhere or Escape closes it.
- All ten checks must still pass; Lighthouse stays at or above 85.
