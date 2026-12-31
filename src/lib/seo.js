/**
 * Structured data, generated from the same content the page renders.
 *
 * Two things this buys that meta tags alone do not:
 *
 *   · The FAQ block. Google has limited FAQ rich results to a few kinds of site
 *     since 2023, but Bing and AI answer engines still read it.
 *   · A ProfessionalService entity with a real location is what local search
 *     reads. No price range is emitted: projects are quoted, not listed. "Web designer near Edappal" is a query this studio
 *     should win and cannot win as an unlabelled div.
 *
 * Generated from site.js rather than hard-coded, for the same reason the
 * assistant reads site.js: one source of truth. The build writes it into the
 * served index.html (scripts/prerender.mjs), so crawlers that never run
 * JavaScript read it too; in dev it is injected at runtime. A service edited in
 * the data file must not leave a stale one in the markup — search engines
 * treat a mismatch between structured data and visible content as a reason to
 * distrust the whole block.
 */
import { brand, socials, services, faq, work } from '../data/site.js'

/**
 * `dateModified` is the date the home page content last changed (the build
 * reads it from git); left out when unknown.
 */
export function graph({ dateModified } = {}) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        // ProfessionalService is a LocalBusiness, which is an Organization, so
        // this one node answers both the "who is this company" and the "is
        // there one near me" questions.
        '@type': 'ProfessionalService',
        '@id': `${brand.url}/#studio`,
        name: brand.full,
        description: `${brand.tagline} We build websites, apps and AI tools: we learn how a business runs, build what it needs and stay on after launch. A full tech team's work, at a small business budget.`,
        url: brand.url,
        logo: `${brand.url}/icon-512.png`,
        image: `${brand.url}/og.png`,
        email: brand.email,
        // Unset fields are left out entirely: a null or placeholder value in
        // structured data is worse than an absent one.
        ...(brand.phone && { telephone: brand.phone }),
        contactPoint: {
          '@type': 'ContactPoint',
          contactType: 'sales',
          email: brand.email,
          ...(brand.phone && { telephone: brand.phone }),
          areaServed: ['IN', 'AE'],
        },
        address: {
          '@type': 'PostalAddress',
          ...(brand.address.street && { streetAddress: brand.address.street }),
          addressLocality: brand.address.locality,
          addressRegion: brand.address.region,
          postalCode: brand.address.postalCode,
          addressCountry: brand.address.country,
        },
        areaServed: [
          { '@type': 'City', name: 'Edappal' },
          { '@type': 'AdministrativeArea', name: 'Malappuram' },
          { '@type': 'State', name: 'Kerala' },
          { '@type': 'Country', name: 'India' },
          { '@type': 'Country', name: 'United Arab Emirates' },
        ],
        foundingDate: '2026',
        ...(socials.length > 0 && { sameAs: socials.map((s) => s.href) }),
        slogan: brand.tagline,
        knowsAbout: services.map((s) => s.title),
        makesOffer: services.map((s) => ({
          '@type': 'Offer',
          itemOffered: {
            '@type': 'Service',
            name: s.title,
            description: s.body,
          },
        })),
      },
      {
        '@type': 'WebSite',
        '@id': `${brand.url}/#website`,
        url: brand.url,
        name: brand.full,
        publisher: { '@id': `${brand.url}/#studio` },
        inLanguage: 'en',
      },
      {
        '@type': 'WebPage',
        '@id': `${brand.url}/#webpage`,
        url: `${brand.url}/`,
        name: `${brand.full} | ${brand.tagline}`,
        isPartOf: { '@id': `${brand.url}/#website` },
        about: { '@id': `${brand.url}/#studio` },
        primaryImageOfPage: { '@type': 'ImageObject', url: `${brand.url}/og.png`, width: 1200, height: 630 },
        ...(dateModified && { dateModified }),
        inLanguage: 'en',
      },
      // The Work section, so search engines and assistants can connect the
      // client names on the page to the studio that did the work.
      ...(work.length
        ? [
            {
              '@type': 'ItemList',
              '@id': `${brand.url}/#work`,
              name: 'Work by Orbelis',
              itemListElement: work.map((w, i) => ({
                '@type': 'ListItem',
                position: i + 1,
                item: {
                  '@type': 'CreativeWork',
                  name: `${w.title} ${w.role.toLowerCase()}`,
                  description: w.summary,
                  creativeWorkStatus: w.status,
                  dateCreated: w.year,
                  ...(w.href && { url: w.href }),
                  creator: { '@id': `${brand.url}/#studio` },
                  about: { '@type': 'Organization', name: w.title, description: w.who },
                },
              })),
            },
          ]
        : []),
      {
        '@type': 'FAQPage',
        '@id': `${brand.url}/#faq`,
        mainEntity: faq.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      },
    ],
  }
}

/** The same block as a <script> tag, for the build to write into index.html. */
export function structuredDataTag(opts) {
  // `<` is escaped so no string in the data can close the script element.
  const json = JSON.stringify(graph(opts)).replace(/</g, '\\u003c')
  return `<script type="application/ld+json" id="orbelis-jsonld">${json}</script>`
}

export function injectStructuredData() {
  if (typeof document === 'undefined') return
  if (document.getElementById('orbelis-jsonld')) return

  const el = document.createElement('script')
  el.type = 'application/ld+json'
  el.id = 'orbelis-jsonld'
  el.textContent = JSON.stringify(graph())
  document.head.appendChild(el)
}
