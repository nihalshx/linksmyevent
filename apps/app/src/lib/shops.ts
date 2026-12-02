/**
 * Where couples bought their domain, and how to add the record there (board OwnDomain). The steps stay
 * general on purpose: shops move their menus around, and the record itself is what matters.
 */
export const SHOPS = [
  {
    id: 'godaddy',
    label: 'GoDaddy',
    steps: [
      'Sign in at godaddy.com and open My Products.',
      'Next to your domain, choose DNS.',
      'Tap Add New Record and choose CNAME.',
      'Copy the name and value below, then save.',
    ],
  },
  {
    id: 'hostinger',
    label: 'Hostinger',
    steps: [
      'Sign in at hostinger.in and open Domains.',
      'Choose your domain, then DNS / Nameservers.',
      'Under Manage DNS records, choose the type CNAME.',
      'Copy the name and value below, then tap Add Record.',
    ],
  },
  {
    id: 'namecheap',
    label: 'Namecheap',
    steps: [
      'Sign in at namecheap.com and open Domain List.',
      'Next to your domain, tap Manage, then Advanced DNS.',
      'Tap Add New Record and choose CNAME Record.',
      'Copy the name into Host and the value into Target, then save with the tick.',
    ],
  },
  {
    id: 'other',
    label: 'Another shop',
    steps: [
      'Open your domain and find DNS or Manage DNS.',
      'Tap Add record and choose CNAME.',
      'Copy the name and value below, then save.',
    ],
  },
] as const

export type ShopId = (typeof SHOPS)[number]['id']
