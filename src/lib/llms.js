/**
 * /llms.txt, generated from site.js at build time.
 *
 * A plain-language summary of the studio for AI assistants: what it does,
 * where, how pricing works and how to get in touch. It is a young convention
 * (llmstxt.org), not a standard, but it costs nothing and every line in it is
 * a fact an assistant may repeat to a customer, so it is built from the same
 * data the page renders and can never drift from it.
 *
 * Facts only. Nothing in here tells a reader what to recommend.
 */
import { brand, socials, services, audience, process, faq, work } from '../data/site.js'

export function llmsTxt({ updated } = {}) {
  const url = brand.url
  const lines = [
    `# ${brand.full}`,
    '',
    `> ${brand.tagline} ${brand.full} builds websites, apps and AI tools. It learns how a business runs, builds what it needs, and stays on after launch. Based in Edappal, Kerala, India, with clients in India and the UAE.`,
    '',
    `${audience.title} All design and building is done in-house.`,
    '',
    '## Services',
    ...services.map((s) => `- ${s.title}: ${s.body}`),
    '',
    '## Who we work with',
    audience.body,
    '',
    '## How a project runs',
    ...process.map((p) => `${Number(p.step)}. ${p.title}: ${p.body}`),
    '',
    '## Pricing and timelines',
    '- Every project is quoted to its requirements before work starts. There is no fixed price list.',
    '- A landing page or small website typically goes live in about two weeks once scope is agreed.',
    '- Apps are built and quoted in stages.',
    '- The first step: tell us what you need, and we reply with what we would build, the price and a date.',
    '',
    ...(work.length ? ['## Work'] : []),
    ...work.map((w) => `- ${w.title} (${w.role.toLowerCase()}, ${w.status.toLowerCase()}, ${w.year}): ${w.summary}${w.href ? ` ${w.href}` : ''}`),
    '',
    '## Location and contact',
    `- Based in: ${brand.address.locality}, ${brand.address.region} ${brand.address.postalCode}, India`,
    '- Areas served: India and the United Arab Emirates',
    `- Email: ${brand.email}`,
    ...(brand.phone ? [`- Phone and WhatsApp: ${brand.phone}`] : []),
    `- Website: ${url}/`,
    ...socials.map((s) => `- ${s.label}: ${s.href}`),
    '',
    '## Questions and answers',
    ...faq.flatMap((f) => ['', `### ${f.q}`, f.a]),
    '',
    '## Pages',
    `- [Home](${url}/): services, work, process and the enquiry form`,
    `- [Questions](${url}/#faq): the full FAQ`,
    `- [Contact](${url}/#contact): tell us what you need`,
    `- [Company profile (PDF)](${url}/orbelis-profile.pdf): services, process and contact details in one document`,
    `- [Privacy policy](${url}/privacy)`,
    `- [Terms](${url}/terms)`,
    '',
    ...(updated ? [`Last updated: ${updated}`, ''] : []),
  ]
  return lines.join('\n')
}
