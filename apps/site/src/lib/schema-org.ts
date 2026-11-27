import { site } from '../content/site'

/** JSON-LD builders (docs/06-seo-performance.md, "Structured data"). */

export const organization = () => ({
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': `${site.brand.url}/#organization`,
  name: site.brand.name,
  url: site.brand.url,
  logo: `${site.brand.url}/logo-512.png`,
  email: site.brand.email,
})

export const website = () => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${site.brand.url}/#website`,
  name: site.brand.name,
  url: site.brand.url,
  inLanguage: 'en-IN',
  publisher: { '@id': `${site.brand.url}/#organization` },
  potentialAction: {
    '@type': 'SearchAction',
    target: { '@type': 'EntryPoint', urlTemplate: `${site.brand.url}/templates?q={search_term_string}` },
    'query-input': 'required name=search_term_string',
  },
})

export const softwareApplication = () => ({
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: site.brand.name,
  url: site.brand.url,
  applicationCategory: 'LifestyleApplication',
  operatingSystem: 'Web, Android, iOS',
  description: site.home.seo.description,
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'INR',
    description: 'Free plan available',
  },
  publisher: { '@id': `${site.brand.url}/#organization` },
})

export const faqPage = (items: readonly { q: string; a: string }[]) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: items.map((item) => ({
    '@type': 'Question',
    name: item.q,
    acceptedAnswer: { '@type': 'Answer', text: item.a },
  })),
})

export const breadcrumbs = (items: readonly { name: string; path: string }[]) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((item, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name: item.name,
    item: new URL(item.path, site.brand.url).href,
  })),
})
