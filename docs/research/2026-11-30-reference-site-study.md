# Reference site study: layout, motion and behaviour (30 Nov 2026)

The owner shared a 3-minute screen recording of a digital wedding invitation site (made-to-order invitations,
priced in euros). It is **not our niche**: they design each invitation for the couple; with us, couples make
their own page. The owner asked for a detailed study of its sections and animations, **without changing
anything**. This file is that study, so later design and build work can draw on it. Nothing here is a decision;
ideas we adopt go through the owner first. We never copy their look, words or illustrations.

How it was studied: frames every 3 s for the whole video, every 0.5 s through the main page, and 4 to 10 frames a
second for each animation (timings below are measured from those frames, so they are accurate to about 0.1 s).

## 1. The page, top to bottom

| # | Section | What it shows | Motion and behaviour |
| --- | --- | --- | --- |
| 1 | Offer pop-up | Shown on load. Left: a large invitation illustration. Right: small label, two-line italic serif title, one sentence, a countdown box (days, hrs, min, sec), three plan tiles (name, "Save €x", old price struck, new price), a full-width dark button, a ghost "Not now", and fine print with the end time and "while places last". | Countdown ticks every second. Closing is near instant (under 0.1 s): the dim layer and the card disappear together. |
| 2 | Offer bar | Thin dark-red bar above the header: offer name, "Ends in 0d 15:13:47", a small chevron, a close X on the far right. | Ticks every second. Stays on every page. |
| 3 | Header | Logo wordmark left; centre menu with chevrons (Invitations, Plans & pricing, the planner app with a NEW badge, Help); right: language and currency, Sign in, a dark "Buy now" pill. | Sticky. **The wordmark shrinks to just the icon once you scroll.** Menus open on hover as a full-width white panel under the header with a small grey label and large serif links; moving to the next menu cross-fades in about 0.15 s. |
| 4 | Hero | Left: rating line (stars, 4.9/5, 278 reviews, 3,000+ couples), small caps label, big italic serif headline over four lines, short paragraph, one dark pill button, a "Compare plans" text link, and a small line with the starting price and social follower counts. Right: one phone in the middle of hand-painted objects (swans, lilies, rings, lockets, an envelope, a key with a tassel, a small house). | **The phone plays the real invitation by itself**: its screen scrolls smoothly through the day's timeline, a drawn dinner table and the dress code, about one screen every 1 to 1.5 s. The painted objects sit around and in front of the phone (the key overlaps it) and drift at different speeds when you scroll (parallax). |
| 5 | Design strip + numbers | Thin rule with tiny labels at each end ("37 invitations · 16 save the dates"), italic headline "37 designs. Every one made yours by hand.", then one long row of invitation covers in phones and cards, staggered up and down like a wave. Below: three big numbers (rating, couples, followers). | The row **drifts left on its own, without stopping** (a slow marquee). When the numbers come into view they **count up over about 2 s with an ease-out** (0.1 → 2.0 → 3.3 → 4.1 → 4.6 → 4.8 → 4.9; 3,078 → 77,472 → 128,930 → … → 190,000+). |
| 6 | Sticky button | A small dark pill fixed at the bottom centre: "Your invitation, designed by hand · Start my invitation". | Appears after the hero and stays while scrolling. **It hides (fades) when the section on screen already has its own main button**, so there are never two of the same button. |
| 7 | Chat helper | A round mascot avatar bottom-right with a red dot. | See §2. |
| 8 | Collection grid | Section label and hairline, italic title "Wedding invitations", "View all designs" ghost button. Cards on a warm grey-beige background: phone with the opening screen plus the flat invitation card beside it, NEW badge top-left, heart top-right, serif name, one-line description, old price struck, "From €145", a small "Save €30" pill. Then "Show all 37 designs", a line that save-the-dates are free with one plan, and a row "Looking for something fully custom? See Excellence →". | Cards rise in gently as they enter. |
| 9 | Reviews | "See what others are saying" + big "4.9" with stars, three review cards (stars, quote, name, date, "verified"), "View all reviews". | Fade up on entry. |
| 10 | How it works | Three steps: 01 Choose your design and plan, 02 We create it, 03 Share one link. Left: a tiny numbered step index. Centre: one picture per step (a fan of cards; a briefing form card; a "your draft is ready, approve or ask for changes" card; a WhatsApp chat with the invitation and a reply summary). Right: step title and two lines. | **Pinned while you scroll**: the left index highlights the current step, the centre picture changes with a soft fade and a little blur (about 0.5 s), and the right text rises in. |
| 11 | Quote | Large italic serif sentence: the memory of the wedding starts when guests open the invitation. | Lines fade up one after another as you scroll. |
| 12 | Save-the-dates | Title, "View all", two tabs (Classic, and a newer kind with a NEW badge). Classic cards are different kinds of save-the-date: Custom, a photobooth strip, Heartfelt, The Lovebirds, a photo you scratch to reveal. | Switching tab: the grid clears (0.25 s), empty frames fade in, then pictures. **Each card of the new kind loops a short animation: a coloured envelope with a gold monogram opens and an illustrated scene pops up out of it.** The cards are not in sync, so the row always has something moving. |
| 13 | Atelier | A wide dark-red rounded panel: autoplaying video of a designer drawing on a tablet, title "Handcrafted by our team", three small steps. | Rises in as one block; the video plays without sound. |
| 14 | Everything your guests need | Left: a list of what a page holds (countdown, ceremony with map and calendar, scratch to reveal, dress code and programme, gifts and travel, RSVP), each with one line of description; the current one has a thin left bar. Under it, chips "Your sections, in your order" and one button. Right: one phone. | **The phone stays pinned and scrolls the real invitation to the part you are reading** (a smooth scroll inside the phone of about 0.6 s, fast then settling). A thin progress line under the phone moves too. When the list ends, the phone scrolls away with the page. |
| 15 | Plans | Offer strip with the same live countdown above the title "Choose your plan.", three checks under it, three cards: the left plain, the middle one taller with a warm gradient and a "Recommended" badge, the right one with a cool blue glow and a scarcity badge. Each: old price struck, "Save €x", big price, timing line, description, button, a link "Choose the design first", then a box of what is included (with "worth €x · FREE" tags in the middle card, and add-ons with checkboxes in the left card). | Cards rise in; the big price fades in with a slight blur. |
| 16 | Two levels | Same design shown twice on two cards (as it is / redrawn for you) with an arrow between. | Slide in from the sides. |
| 17 | Compare table | Full plan table with a **"Show only differences" checkbox**. | Rows hide and show instantly. |
| 18 | Gift card | A dark-red card with gold script and a small cupid, caption "Move your cursor over the card". Right: title, one line, four choices (each a row with a price; the chosen one has a border), and a button whose label carries the price ("Give this card – €175"). | **The card tilts in 3D toward the pointer** (about ±10°), with the shadow moving under it, following smoothly rather than snapping. The button label updates with the choice. |
| 19 | Promise | "You'll love it." in huge italic serif, small line, painted objects around it. | The objects drift with the scroll. |
| 20 | Long text for search | Two-column text: what a digital invitation is, one link for every guest, multilingual, timing and price, with links to the guides. | None. |
| 21 | Questions | Six questions in an accordion. | Opening one slides the answer open and pushes the rest down smoothly (about 0.3 s). |
| 22 | Live demo index | A phone on the left; on the right the design's name, one line, "Open the live demo →", and a cloud of every design's name as small chips. | **Pointing at a name swaps the phone to that design's cover** (cross-fade about 0.3 s), the title changes, the chosen chip fills dark, the pointed one gets a light tint. |
| 23 | Real couples | Row of short vertical videos (play icon, handle under each) with arrows and dots. | Slides sideways. |
| 24 | Newsletter | "Letters to help you plan your invitation": email, wedding month and year, email language, consent box, Subscribe. | None. |
| 25 | Footer | Wordmark and one line; social pills with follower counts; email; WhatsApp; columns Collections, Service, Legal, Company. | None. |

## 2. Other pages and pieces

- **Blog**: page fades in from blank (about 0.7 s), centred serif title, one big framed picture per article (phone and card on a plain backdrop), title and one-line summary under it. The header shows the full wordmark again at the top.
- **"Our story"**: centred italic title over a short intro, then a **vertical timeline down the middle: a thin line that draws itself as you scroll, a dot that travels down it, and short story blocks that alternate left and right** and fade in when the line reaches them. It ends with three counted-up numbers in boxes, a closing line and one button.
- **Invitation guide**: title, "Print or save as PDF" button, a small contents box, then a two-column checklist with ticks, a vertical timeline (save the date, choose style and plan, form and first proposal…), wording examples as quote cards, "choose a style" with three demo cards, common mistakes, a dark "Next step" card with two buttons, the newsletter.
- **Chat helper**: tapping the mascot opens a panel from the bottom-right corner with a fade and slight scale (about 0.2 s): the mascot, "Hi, I'm …" and two lines, four ready questions as rows with chevrons (set up my order, help me choose, plan differences, how long it takes), "Talk directly to a designer" with a WhatsApp icon, a text box with a send button, and a line of privacy text. It closes the same way.

## 3. How their motion behaves (the rules underneath)

1. **Big motion only shows the product.** The large moving things are real invitations playing: the hero phone
   scrolling by itself, envelopes opening, the pinned phone scrolling to each part. Everything else is quiet.
2. **Quiet entrances everywhere else**: fade plus a short rise (about 0.4 to 0.6 s, ease-out), lines of a quote
   one after another, no bouncing, no spinning.
3. **Scroll tells the story in three places**: "How it works" and "Everything your guests need" are pinned while
   their content changes; the story page draws its timeline as you scroll.
4. **Something is always gently alive** while you read: the countdown, the drifting design row, the looping
   envelopes, the painted objects drifting with the scroll.
5. **Small replies to the visitor**: numbers count up once, the gift card tilts to the pointer, chips tint on
   hover, menus cross-fade, the price on the button follows the choice.
6. **Fast for controls, slower for content**: menus, pop-up closing and tabs in 0.1 to 0.25 s; pictures and
   phone scrolls in 0.3 to 0.6 s; count-ups about 2 s.
7. **No two of the same button on screen**: the sticky button steps aside when a section has its own.
8. **The same editorial pattern for every section**: a tiny label left and right over a hairline, then a large
   italic serif title, then content. It makes a long page feel calm and ordered.

The recording does not show how they treat visitors who ask their phone for less motion, or how heavy the
videos and looping animations are on phones. Both matter for us (golden rules 5 and 6).

## 4. Next to what we already have

Already on our website, built earlier: the offer bar and pop-up (designed 30 Nov), word-by-word hero headline,
a ticker strip, numbers that count up, "Every function on one page" with a function list and a phone, a live
invitation demo that opens an envelope, reviews rows, plans with a monthly/yearly switch, questions.

Seen there and not yet on ours (candidates only, for the owner to choose; listed without priority):
hero phone that plays the invitation by itself; painted objects around the hero phone with gentle parallax;
a drifting row of all designs; header wordmark that shrinks on scroll; a sticky main button that hides near
other main buttons; pinned "How it works" with changing pictures; a pinned phone that scrolls to each part of
the page as the list is read; looping envelope-opening previews on design cards; a live demo index (point at a
design name, the phone changes); a 3D-tilt card for a gift-a-plan offer; "Show only differences" on the compare
table; a story page with a self-drawing timeline; an invitation guide with print to PDF; a chat helper with
ready questions and WhatsApp; a newsletter with the wedding month.

If any of these are adopted, our versions must stay within our rules: every motion off for visitors who ask for
less motion, the website's speed and Lighthouse budget, our own colours, fonts and words, and real numbers only.
