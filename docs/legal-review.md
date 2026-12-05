# Legal pages: what the owner and a lawyer need to check

Phase F, 5 December 2026. The three pages are drafts written by Claude, not legal advice:

- `/privacy` (`apps/site/src/pages/privacy.astro`)
- `/terms` (`apps/site/src/pages/terms.astro`)
- `/refunds` (`apps/site/src/pages/refunds.astro`)

They were checked line by line against what the product does today. A lawyer who knows Indian internet and
data law should read them before live payments are turned on (`docs/07-launch.md`, go-live step 1). Razorpay
also reviews these pages before it allows live payments.

## Corrected on 5 December 2026 (the pages said something the product doesn't do)

1. **Face pictures were said to be "never shown to guests".** That was wrong. Guests who open a Pro album see a
   small picture of each person who is in at least two photos, so they can tap their own face. The page now
   says so. The face numbers are still never shown to anyone.
2. **Account deletion was described two ways** ("guest details removed from replies" and "replies deleted").
   The product deletes them. Both places now say "deleted".
3. **Missing:**
   - Sentry (error reports, with what people typed, emails and phone numbers taken out);
   - the visit counts (where a visit came from, and a scrambled code that changes daily);
   - messages sent through the contact form;
   - songs a couple uploads;
   - the page password, and the one cookie it sets on a guest's phone;
   - old links that keep working after a link change;
   - the Free plan's 30 days;
   - the album being deleted 90 days after Pro ends.
   All of these are now on the pages.
4. **Refund page:** new part "When you get what you paid for". Nothing is posted; a plan starts at once;
   Built for you usually within 2 days. Razorpay's website review usually asks for a delivery policy.

## Added as drafts: the owner and lawyer confirm or remove

5. Terms: **"You must be 18 or older to make an account."** India's DPDP Act needs a parent's consent before
   handling a child's data. An adults-only account is the simple way to stay clear of that.
6. Privacy: **a child on a page** (birthday, naming ceremony) is added "as their parent or guardian". Is that
   enough under DPDP section 9, or is more needed?
7. Terms: **the designs stay ours**; couples may use them for their own page.
8. Terms: **link names.** First come, first served. Old links stay reserved for the page (up to three) while
   the account is open.

## Only the owner can decide

9. **Refund rules** (`/refunds`). Today's draft says:
   - Full refund within 7 days of paying for a plan.
   - Full refund for a mistake, whenever it is reported.
   - Built for you: refunded only before the team starts building.
   - Monthly plans: months already paid are not refunded after the 7 days.
   - Every refund is the whole payment, and the plan ends at once.
   Say what the real rules are.
10. **Grievance officer** (IT Rules 2021, rule 3(2)). Linksmyevent hosts what couples write and upload, so it
    is very likely an "intermediary". The rules need a named person and how to reach them, published on the
    website. The pages show only hello@linksmyevent.com today. The owner gives the name (and the lawyer says
    whether an address is needed). The rules also set the times:
    - say a complaint was received within 24 hours;
    - resolve it within 15 days;
    - take down some content (for example intimate images shared without consent) within 24 hours.
11. **Who the business is.** Legal name, and whether a postal address must be shown. The Consumer Protection
    (E-Commerce) Rules 2020 ask online sellers of goods or services to show their legal name, address,
    contact details and grievance officer. The owner decided that receipts say "LINKSMYEVENT" with no address
    (5 Dec 2026). The lawyer says whether the legal pages may do the same.

## Points for the lawyer

12. **DPDP Act 2023 and DPDP Rules 2025, the notice.** Is the privacy page a complete notice: what is
    collected, why, how to withdraw consent, the rights, and how to complain to the Data Protection Board? Is
    the sign-in line "By continuing you agree to the Terms and Privacy Policy" enough consent, or is a
    separate tick needed?
13. **Guests' replies.** Who is the data fiduciary for a guest's name and phone number: the couple, or
    Linksmyevent? The couple may count as personal or domestic use under section 3(c)(i). Guests get no
    notice where they reply today.
    - **Claude's recommendation:** one line under every reply form, "Your reply goes only to the couple.
      Privacy policy", linking to `/privacy`.
    - Both designs (Simple and Céleste) would get a new version, uploaded again, and the design checker
      would make every future design include it.
    - Say yes and give the wording.
14. **Find yourself by face.** It is the most sensitive feature:
    - The couple's browser works out a set of numbers for each face in the album photos, including the
      faces of guests who never agreed to it.
    - The couple can hide a person, and guests can write to us.
    - Is the couple's own choice to turn it on enough? Do guests need a way to opt out themselves?
    - Should the album say that face search is on?
15. **How long things are kept.**
    - Backups: 30 days.
    - Receipts: 8 years, unlinked from the account. That figure comes from company law; the right period
      depends on what kind of business Linksmyevent is.
    - Guest data is never written to logs.
    - Check these against any period the DPDP Rules 2025 require (for example keeping some records for a
      year).
16. **Data leaving India.**
    - Cloudflare (worldwide);
    - Sentry (European Union);
    - Resend (its Tokyo region);
    - Google sign-in;
    - Razorpay (India).
    The DPDP Act allows transfers except to countries the government restricts. Does the privacy page need to
    name the countries?
17. **If data leaks.** The DPDP Rules 2025 ask for telling affected people and the Board. Agree a short
    written plan (who decides, who writes the emails, within how many hours).
18. **"What isn't allowed" in the terms** is shorter than the list in IT Rules rule 3(1)(b). Should the terms
    carry the full list?
19. **GST.** The owner has no GST registration (3 Dec 2026): receipts are plain receipts and the terms say
    "not a GST invoice". A CA confirms the turnover limit and when registration becomes necessary.
20. **Music and photos.** The terms say to upload only photos and songs the couple has the right to share.
    Is a notice-and-takedown line for copyright needed too?

## After the lawyer's answers

Claude:

- changes the three pages;
- sets the "Updated" date;
- if asked, adds the reply-form line (13) to both designs;
- runs the site checks and pushes to staging.

The owner reads the pages on staging before go-live.
