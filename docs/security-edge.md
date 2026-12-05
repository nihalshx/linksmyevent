# Security at the edge (Cloudflare)

What protects linksmyevent.com before a request reaches our Workers. These live in the Cloudflare dashboard,
not in code; this page is the record. Set up 28 Nov 2026 after a look at the traffic: almost all of it was
automated scanners (TLM-Audit-Scanner, LeakIX, research scanners) trying WordPress and `.env` paths — normal for
any new domain, because new HTTPS certificates are published in public logs that these bots watch.

## Zone settings (linksmyevent.com, Free plan)

| Setting | Value |
| --- | --- |
| Always Use HTTPS | on (every `http://` request is redirected) |
| Minimum TLS version | 1.2 |
| SSL/TLS mode | Full (strict) |
| HSTS | on: max-age 2 years, include subdomains, preload, nosniff |
| Security level | medium (higher would challenge real guests on Indian mobile networks) |
| DNSSEC | active (DS record added at GoDaddy on 28 Nov 2026; Cloudflare reports it active) |

DS record at GoDaddy (Domain → DNS → DS Records). If DNS ever moves away from Cloudflare, remove it there first: key tag `2371`, algorithm `13`, digest type `2`,
digest `AA01B4E1F10024380CFD41615DA1AE6390DFC40AB6BEB8670B4AF68A01F4442E`.

## Firewall (Security → WAF)

Custom rules (Free plan allows 5):

1. **Block probes for software we do not run** — paths containing `.php`, `/.env`, `/.git`, `/.aws`, `/.ssh`,
   `/.DS_Store`, or starting with `/wp-`, `/phpmyadmin`, `/cgi-bin`, `/vendor/`, `/actuator`, `/server-status`.
   Nothing we serve has these (event links are letters, digits and hyphens).
2. **Block known scanner and attack tools, and requests with no user agent** — user agents containing l9scan,
   tlm-audit-scanner, zgrab, masscan, nuclei, sqlmap, nikto, nmap, wpscan, gobuster, feroxbuster, dirbuster,
   monitord-discovery, iisec.ac.jp. Our own Workers talk to each other over service bindings, so they never
   pass this rule; curl and normal browsers are not blocked.

Rate limiting (Free plan allows 1 rule): `api.linksmyevent.com` and `api.staging.linksmyevent.com`, paths
starting with `/v1/auth/` — more than 20 requests in 10 seconds from one address is blocked for 10 seconds. The
API keeps its own limits as well (Better Auth, `RSVP_LIMITER`).

Cloudflare's free managed ruleset and DDoS protection stay on as they were.

Not turned on, on purpose: **Bot Fight Mode** (on the Free plan it cannot make exceptions, so it would block
payment webhooks in Phase D and some link-preview bots) and **country blocking** (guests live all over the world).

## Cloudflare Access (Zero Trust, team `dark-flower-9309.cloudflareaccess.com`)

| Access application | Hosts | Who gets in |
| --- | --- | --- |
| Linksmyevent admin | admin.linksmyevent.com | policy "Linksmyevent team" |
| Linksmyevent staging | admin.staging., staging.linksmyevent.com (the `app.staging.` address is gone, 3 Dec 2026; remove it from the Access app's list) | policy "Linksmyevent team" |
| Linksmyevent staging: public design files | staging.linksmyevent.com/_t and /_lme only | everyone (bypass), added 5 Dec 2026 |

Why the second one: "Try it live" and admin's review show a design boxed in (a sandbox), so the browser fetches
the design's script and the page script without the Access sign-in, and Access turned them away (the seal never
opened on staging). These folders hold only design pictures, styles and scripts, which are public on the live site
anyway. Production has no Access on the website, so it needs nothing. Staging test scripts carry the Access pass on
every request, so they could not see this: check "Try it live" in a normal signed-in browser too.

Sign-in is a one-time code by email (24-hour session). To add or remove a person, edit the emails in the
policy **Linksmyevent team** (Zero Trust → Access → Policies); each admin user must also be a staff member in
the admin panel. `api.staging.linksmyevent.com` stays open because the staging app calls it from the browser;
it still needs a signed-in account for anything private.

The API double-checks: `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD` in `workers/api/wrangler.toml` make every
`/v1/admin/*` request prove it came through the Access lock (signed `Cf-Access-Jwt-Assertion`, matching
audience, same email as the signed-in staff member). This part takes effect when the API is next deployed.
