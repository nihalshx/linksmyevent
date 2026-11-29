# Approved app screens (design canvas copy)

A copy of the **Couple app**, sign-in and **Guest pages** boards from the approved design canvas
(https://claude.ai/artifact/2tLsBzg7rcX4juNqbLnheP, approved 27 Nov 2026). Phase B builds the app to match these.

`support.js` is a small local stand-in for the canvas runtime so the boards open in a browser:
open any `*.dc.html` file directly (file://) in Chromium. Taps that change state (setup steps, the add-guest
sheet, the sign-in email and code steps) work.

| Board | Screen |
| --- | --- |
| `SignIn.dc.html`, `SignInMobile.dc.html` | Sign in and sign up (computer, phone) |
| `AppSetup.dc.html` | Setup, 5 steps (tap Next) |
| `AppHome.dc.html`, `AppHomeDesktop.dc.html` | Home (phone, computer) |
| `AppGuests.dc.html` | Guests and the add-guest sheet |
| `AppMyPage.dc.html`, `AppEditorDesktop.dc.html` | My page (phone), section editor (computer) |
| `AppPhotos.dc.html`, `AppShare.dc.html`, `AppMore.dc.html` | Photos, Share and QR, More |
| `GuestIvory`, `GuestMarigold`, `GuestMehendi` `.dc.html` | Wedding designs: Ivory, Marigold, Mehendi (built in `templates/`) |
| `GuestOnam`, `GuestChristmas`, `GuestBirthday` `.dc.html` | Kasavu (Onam), Noel (Christmas), Balloons (birthday) (built in `templates/`) |
| `GuestChapel`, `GuestRing`, `GuestLittleStar`, `GuestForever` `.dc.html` | Chapel (church wedding), Ring (engagement), Little star (baby shower), Forever (anniversary); approved 29 Nov 2026, built in `templates/` |

The guest boards are built as the designs in `templates/` (Phase C). Board words that only fit the sample
("Nikah and Walima", "how many leaves to set", "Happy Onam", "One evening") became words that fit any page of that kind;
see each design's `sections/_words.liquid`.

Sample names, counts and later-phase pieces on these boards (plan card, co-editors, own domain, page password,
language, guest import, photo albums per function) are design placeholders: the app shows only real data and
only features that exist.
