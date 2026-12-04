# Approved app screens (design canvas copy)

A copy of the **Couple app** and sign-in boards from the approved design canvas
(https://claude.ai/artifact/2tLsBzg7rcX4juNqbLnheP, approved 27 Nov 2026). Phase B builds the app to match these.

`support.js` is a small local stand-in for the canvas runtime so the boards open in a browser:
open any `*.dc.html` file directly (file://) in Chromium. Taps that change state (setup steps, the add-guest
sheet, the sign-in email and code steps) work.

| Board | Screen |
| --- | --- |
| `SignIn.dc.html`, `SignInMobile.dc.html` | Sign in and sign up (computer, phone) |
| `AppSetup.dc.html` | Setup, 5 steps (tap Next). Retired in the app on 4 Dec 2026: making a page is design first at `/make` (boards MakePage, MakePagePhone) |
| `AppHome.dc.html`, `AppHomeDesktop.dc.html` | Home (phone, computer) |
| `AppGuests.dc.html` | Guests and the add-guest sheet |
| `AppMyPage.dc.html`, `AppEditorDesktop.dc.html` | My page (phone), section editor (computer) |
| `AppPhotos.dc.html`, `AppShare.dc.html`, `AppMore.dc.html` | Photos, Share and QR, More |

Sample names, counts and later-phase pieces on these boards (plan card, co-editors, own domain, page password,
language, guest import, photo albums per function) are design placeholders: the app shows only real data and
only features that exist.
