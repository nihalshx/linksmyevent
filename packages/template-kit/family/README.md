# Shared sections for the new designs

Ivory, Marigold, Mehendi, Kasavu, Noel and Balloons share every section except the cover. Edit them
here, then run `pnpm template:family` to copy them into each design (`templates/<id>/sections/`).
A test fails if a copy is edited by hand.

Each design adds its own `sections/cover.liquid`, `sections/_words.liquid`, `styles.css` and ornaments.

## Words (`sections/_words.liquid`)

Called as `{% render 'sections/_words', key: '<key>', content: content %}`. Every design answers these
keys (a `{% case key %}` block; `content.occasion` and the filters `number_words` and `day_count` help):

| Key                 | Board example                                                                |
| ------------------- | ---------------------------------------------------------------------------- |
| `countdown_kicker`  | "Counting down to the wedding"                                               |
| `countdown_today`   | "Today is the day"                                                           |
| `countdown_after`   | "Thank you for celebrating with us"                                          |
| `functions_kicker`  | "Two days, five functions"                                                   |
| `functions_heading` | "The celebrations"                                                           |
| `story_kicker`      | "How it started"                                                             |
| `story_heading`     | "Our story" (used when the couple gives no heading)                          |
| `album_heading`     | "Photos"                                                                     |
| `rsvp_heading`      | "Will you join us?"                                                          |
| `rsvp_sub`          | "Tap for each function. It takes a minute." (when there is no reply-by date) |
| `faq_heading`       | "Good to know"                                                               |
| `live_heading`      | "Watching from far away?"                                                    |
| `footer_title`      | "Anu & Rahul" / "Welcome home"                                               |
| `footer_line`       | "With love, the Varghese and Menon families"                                 |

## Styling hooks (classes each design's `styles.css` styles)

`wrap`, `kicker`, `h`, `h-sm`, `sr-only`, `btn`, `btn-main`, `btn-soft`, `btn-block`, `divider`;
countdown: `countdown`, `clock`, `clock-box`, `clock-n`, `clock-l`, `clock-today`, `clock-after`, `[data-done]`;
functions: `functions`, `fn-list`, `fn-card`, `fn-name`, `fn-when`, `fn-where`, `fn-chip`, `fn-notes`, `fn-map`,
`fn-actions`; story: `story`, `story-photo`, `story-text`; album: `album`, `album-grid`, `album-item`;
reply card: `rsvp`, `rsvp-card`, `rsvp-sub`, `form`, `field`, `opt`, `answers`, `answer`, `answer-name`,
`answer-pick`, `pill`, `people`, `stepper`, `turnstile`, `consent`, `status`; `livestream`, `live-card`;
`links`, `link-pills`; `faq`, `qa`; footer: `footer`, `footer-title`, `footer-line`, `footer-small`, `badge`.
