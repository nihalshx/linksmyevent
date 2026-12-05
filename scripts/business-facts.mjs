/**
 * Who runs Linksmyevent (apps/site/src/content/business.json). Indian law asks for these on the website: the
 * Consumer Protection (E-Commerce) Rules 2020 (legal name, address, customer-care phone and the grievance
 * officer) and the IT Rules 2021, rule 3(2) (the grievance officer's name and how to reach them). Only the
 * owner can give them, so scripts/preflight.mjs refuses to go live while any is empty. The website uses the
 * same list (apps/site/src/content/business.ts).
 */

const FILE = 'apps/site/src/content/business.json'

/**
 * The facts still missing, in words the owner understands.
 *
 * @param {{ legalName: string, address: string, phone: string,
 *   grievanceOfficer: { name: string, designation: string } }} b
 * @returns {string[]}
 */
export function missingBusinessFacts(b) {
  const empty = (s) => !String(s ?? '').trim()
  const missing = []
  if (empty(b.legalName)) missing.push('legal name')
  if (empty(b.address)) missing.push('business address')
  if (empty(b.phone)) missing.push('customer-care phone')
  if (empty(b.grievanceOfficer?.name)) missing.push('grievance officer’s name')
  if (empty(b.grievanceOfficer?.designation)) missing.push('grievance officer’s designation')
  return missing
}

/**
 * Production never goes live without them; staging only warns.
 *
 * @param {'staging' | 'production'} target
 * @param {Parameters<typeof missingBusinessFacts>[0]} b
 * @returns {{ problems: string[], warnings: string[] }}
 */
export function businessFactNotes(target, b) {
  const missing = missingBusinessFacts(b)
  if (!missing.length) return { problems: [], warnings: [] }
  const what = `${FILE}: ${missing.join(', ')} ${missing.length === 1 ? 'is' : 'are'} empty`
  return target === 'production'
    ? {
        problems: [
          `${what}. Indian law asks for ${missing.length === 1 ? 'it' : 'them'} on the website before taking payments`,
        ],
        warnings: [],
      }
    : {
        problems: [],
        warnings: [`${what} (production won’t go live without ${missing.length === 1 ? 'it' : 'them'})`],
      }
}
