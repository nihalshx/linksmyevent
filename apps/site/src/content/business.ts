import facts from './business.json'
import { site } from './site'

/**
 * Who runs Linksmyevent, for the legal pages and /contact. Indian law asks for these on the website: the
 * Consumer Protection (E-Commerce) Rules 2020 (legal name, address, customer-care phone and the grievance
 * officer) and the IT Rules 2021, rule 3(2) (the grievance officer's name and how to reach them). Only the
 * owner can give them: they live in business.json, and `pnpm preflight production` refuses to go live while
 * any of them is empty (scripts/business-facts.mjs). A line that is still empty is simply left off the pages.
 */
export interface Business {
  /** "Asha Menon, trading as Linksmyevent" for a proprietorship, or the company's registered name. */
  legalName: string
  /** A full postal address in India (a PO box isn't enough; a shared or virtual office is fine). */
  address: string
  /** Customer-care phone, e.g. "+91 98765 43210". */
  phone: string
  grievanceOfficer: { name: string; designation: string; email: string; phone: string }
}

export const business: Business = facts

/** The grievance officer's email and phone, falling back to the general ones. */
export const grievance = {
  name: business.grievanceOfficer.name,
  designation: business.grievanceOfficer.designation,
  email: business.grievanceOfficer.email || site.brand.email,
  phone: business.grievanceOfficer.phone || business.phone,
}
