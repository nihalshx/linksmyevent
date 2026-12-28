# Legal pages: what was checked, what was applied, what is left

> **20 Dec 2026:** the owner removed the Pro plan, the photo album after the day and face search. The legal
> pages no longer mention them, and no face numbers or face pictures are kept. Points below about faces and the
> album's 90 days no longer apply.

Phase F, 5 December 2026. The pages are drafts written by Claude, not legal advice:

- `/privacy` (`apps/site/src/pages/privacy.astro`)
- `/terms` (`apps/site/src/pages/terms.astro`)
- `/refunds`, now titled "Cancellation and refund policy" (`apps/site/src/pages/refunds.astro`)
- `/contact`, which now shows who runs Linksmyevent and the grievance officer

The owner asked Claude to research the open points and apply the answers (5 Dec 2026). A lawyer who knows
Indian internet and data law should still read the pages before live payments are turned on
(`docs/07-launch.md`). Razorpay also reviews these pages before it allows live payments.

## What the research found (sources checked 5 Dec 2026)

- **IT (Intermediary Guidelines) Amendment Rules 2026**, in force from 20 February 2026 (Business Standard,
  Outlook India, Bar & Bench):
  - acknowledge a complaint within 24 hours and resolve it within **7 days** (was 15);
  - follow a court or government order within **3 hours** (was 36);
  - take down intimate images and impersonation, including changed or made-up pictures, within **2 hours**
    of the person's complaint (was 24).
- **DPDP Rules 2025**, notified 13 November 2025. Most duties apply after 18 months (about May 2027). After a
  breach: tell the people affected and the Data Protection Board without delay, with a full report to the
  Board within 72 hours.
- **IT Rules 2021, rule 3(2):** publish a grievance officer's name and how to reach them. A complainant who is
  not happy can appeal to the **Grievance Appellate Committee within 30 days** (gac.gov.in).
- **Consumer Protection (E-Commerce) Rules 2020:** show the legal name, address, customer-care number and
  grievance officer; a cancellation and refund policy.
- **Razorpay:** refunds are possible only within 6 months of the payment.
- **Receipts:** Indian tax law asks a business to keep its accounts for up to 7 years after the end of the
  tax year, so receipts are kept 8 years from the payment.
- **Data outside India:** allowed, except to countries the Government of India blocks. Cloudflare
  (worldwide), Sentry (European Union), Resend (Japan), Google sign-in (worldwide), Razorpay (India).

## Applied on 5 December 2026

1. **Who we are** (privacy, terms, refunds, contact): the legal name, address, phone and grievance officer
   come from `apps/site/src/content/business.json`. Lines still empty are left off the pages.
   `pnpm preflight production` refuses to go live while any of them is empty (`scripts/business-facts.mjs`).
2. **Complaints** (terms, "Complaints and our grievance officer"; privacy; contact): 24 hours to confirm,
   7 days to resolve, 2 hours for intimate images and impersonation, 36 hours for other unlawful content,
   3 hours for court or government orders, and the appeal to the GAC within 30 days.
   - The law's general limit for other unlawful content is 72 hours; the pages promise 36, which is
     stricter and so safe either way.
3. **"What isn't allowed"** (terms) now carries the whole list from IT Rules rule 3(1)(b) in plain words, the
   scam rules, a copyright complaint line, and what we do (take down, remove access, close the account; we
   email you and you can appeal).
4. **Privacy notice** (DPDP): the Act and Rules named; consent and how to withdraw it; the rights (summary,
   correct, delete, withdraw, nominate someone); a breach notice; the Data Protection Board; sign-in records
   (IP address and browser) kept one year after the sign-in ends, then deleted by the nightly job
   (`deleteOldSignIns`, tested).
5. **Guests** (privacy, "For guests"):
   - The reply forms of all three designs (Simple, Céleste, Rosé Swan) already said "Your reply is shared
     only with …" with a Privacy link. The "Leave a wish" form now says the same.
   - The couple can now **delete a reply or a wish for good** in their account (Guests and Wishes). Before
     this, nobody could, though the old page promised it.
   - The album says "The family turned on face search for this album" where guests pick a face, with how to
     be taken out (the family hides the person in one tap, or turns face search off).
   - A guest who can't reach the family writes to us; we pass the request on and answer within 7 days.
6. **Children**: accounts are for adults (18+); a parent or guardian adds a child's details; no tracking, no
   profiles, no ads.
7. **Information kept outside India**: named, company by company.
8. **Cancellation and refund policy**: renamed; delivery ("shipping") section; mistakes reported within 6
   months; full refund if a plan isn't as promised, if Built for you isn't ready within 7 days, or if we
   close an account that broke no rule; refunds started within 2 working days; how to cancel each kind of
   plan.
9. **Terms**: "Nothing here takes away your rights under the Consumer Protection Act, 2019."

Corrected earlier the same day (the pages said something the product doesn't do): face pictures are shown to
guests in a Pro album (the numbers never are); account deletion deletes replies; Sentry, visit counts,
contact messages, songs, the page password cookie, old links, Free's 14 days (30 until 14 Dec 2026) and the album's 90 days are now
on the pages.

## Only the owner can give these

1. **Business details** for `business.json` (the production check refuses to go live without them):
   - legal name: your own name "trading as Linksmyevent" for a sole proprietor, or the registered company
     name;
   - a postal address in India (a shared or virtual office is fine; a PO box isn't);
   - a customer-care phone number;
   - the grievance officer's name and designation (it can be you, "Founder"); their email and phone if they
     differ from hello@linksmyevent.com and the customer-care number.
2. **Refund rules**: confirm the draft (full refund within 7 days of paying; mistakes within 6 months; Built
   for you refunded before the team starts, or in full if not ready in 7 days). Plans are sold by the year only
   since 14 Dec 2026, so the pages no longer speak of monthly plans.
3. **Built for you delivery time**: the pages say "usually within 2 days, at most 7".
4. **Who handles a breach**: one named person who decides and writes to the people affected and the Board.

## Still for the lawyer

1. Is the sign-in line "By continuing you agree to the Terms and Privacy Policy" enough consent under DPDP, or
   is a separate tick needed before May 2027?
2. Guests' replies and faces: is the couple the data fiduciary (personal or domestic use, section 3(c)(i)) and
   Linksmyevent its processor? The pages are written that way.
3. Face search on pages about children (birthday, naming ceremony): allow it, or turn it off for those?
4. **The periodic rules reminder** (IT Rules rule 3(1)(c)): users must be reminded of the rules regularly.
   Not built yet. Claude's suggestion: a short note on the account's Home every three months (there are no
   emails about replies any more, owner 28 Dec 2026). Say yes and how often.
5. GST: the owner has no GST registration (3 Dec 2026); receipts say "not a GST invoice". A CA confirms the
   turnover limit.

## After the answers

Claude fills in `business.json`, changes the pages, sets the "Updated" date, runs the site checks and pushes to
staging. The owner reads the pages on staging before go-live.
