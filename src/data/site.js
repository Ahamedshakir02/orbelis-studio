/**
 * Single source of truth for every piece of copy on the site.
 *
 * VOICE. The studio speaks as "we", and the copy is about the client's
 * business, never about who works here: no founder, no team size, no CVs. Sentences
 * are short and plain, written for a clinic owner rather than a developer:
 * name what a thing does, not what it is called. No claim here is softer or
 * louder than what is actually delivered.
 *
 * The studio name is deliberately isolated here: if the brand changes, edit
 * `brand` and nothing else in the codebase needs to move.
 */

import { SITE_URL } from './domain.js'

export const brand = {
  name: 'Orbelis',
  full: 'Orbelis',
  tagline: 'Your own tech team, without the hiring.',
  email: 'hello@orbelis.co',
  /**
   * Phone, WhatsApp, street and social links are null until the real value
   * exists. Nothing renders while a field is null — not in the footer, not in
   * the mobile CTA, not in the structured data — so a placeholder can never
   * reach a visitor or a crawler. Fill one in and it appears everywhere.
   */
  // Display format, e.g. '+91 98765 43210'.
  phone: '+91 75105 33289',
  // Digits only, with country code — used to build wa.me links.
  whatsapp: '917510533289',
  location: 'Edappal, Kerala. Clients in India and the UAE',
  // From src/data/domain.js: the Vercel address until orbelis.co is live.
  url: SITE_URL,

  /**
   * Postal address. Shown in the footer and emitted as schema.org PostalAddress,
   * which is what local search reads.
   *
   * `street` stays null until it is the real registered address. A business
   * address that does not resolve is worse than none: it fails verification,
   * and for anyone paying by invoice it reads as a warning sign.
   */
  address: {
    street: null,
    locality: 'Edappal',
    region: 'Kerala',
    postalCode: '679576',
    country: 'IN',
  },
  // `href` must be the studio's own profile URL, never the bare domain.
  socials: [
    { label: 'GitHub', href: null },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/company/orbelis/' },
    { label: 'Instagram', href: 'https://www.instagram.com/orbelis.co/' },
  ],
}

/**
 * The WhatsApp link every button on the site uses, with a short opening line
 * already typed so the visitor only has to press send. Null while
 * brand.whatsapp is null, and every button hides itself then.
 */
export const whatsappHref = brand.whatsapp
  ? `https://wa.me/${brand.whatsapp}?text=${encodeURIComponent(
      "Hi Orbelis, I'd like to talk about a project.",
    )}`
  : null

/** Only the social links that actually point somewhere. */
export const socials = brand.socials.filter((s) => s.href)

// In page order: what is sold comes before what has been built.
export const nav = [
  { label: 'Services', href: '#services' },
  { label: 'Work', href: '#work' },
  { label: 'Process', href: '#process' },
  { label: 'About', href: '#studio' },
]

export const manifesto = [
  'Start with the problem, not the package. Sometimes the answer is an app, sometimes a page, sometimes one automation.',
  'Shaped to how your business already runs, not a template it has to fit into.',
  'We own the result, from the first sketch to launch, and after.',
]

/**
 * Three things, in this order: websites, apps, AI tools. `enquiry` is the
 * matching option in `projectTypes`, so "Get a quote" on a card opens the form
 * with that service already chosen.
 *
 * There is no `price` field, on purpose. Projects are quoted to their
 * requirements, so the site states how pricing works and never a figure.
 */
export const services = [
  {
    index: '01',
    enquiry: 'Website',
    title: 'Websites',
    body: 'From one page to a full site that takes bookings. Designed for your business, not from a template, fast on a phone and easy for your team to update.',
    points: ['One page, or as many as the business needs', 'Enquiry and booking forms', 'An editor for content that changes often', 'Small sites live in two weeks'],
  },
  {
    index: '02',
    enquiry: 'App',
    title: 'Apps',
    body: 'Web and mobile apps built around how you work: a customer portal, an internal tool, a dashboard or a new product. A first version people can use, then built up in stages.',
    points: ['Web and mobile apps', 'Logins, payments and links to your tools', 'Dashboards from your own numbers', 'Built in stages, each with a date'],
  },
  {
    index: '03',
    enquiry: 'AI tool',
    title: 'AI tools',
    body: 'Tools that take repeat work off your hands: an assistant that answers customers from your own information, and automations that move data, send follow-ups and write the weekly report.',
    points: ['Answers only from your own content', 'Follow-ups that never forget', 'Works with WhatsApp, email and spreadsheets', 'Told plainly when something is not worth automating'],
  },
]

/** The line under the three service cards. */
export const afterLaunch = 'After launch, a care plan keeps it running, or take the monthly tech team plan and keep building.'

/**
 * `id` is the stable handle for an entry — titles get reworded, ids do not.
 * `href` is optional: add it once a project has a public URL and the card
 * grows a link; leave it off and nothing renders.
 */
// Shakir, 18 Dec 2026: client work is shown by name. `href` only once the
// link is checked and loads; `status` says plainly whether it is live.
export const work = [
  {
    id: 'holytouch',
    title: 'Holytouch',
    status: 'In progress',
    year: '2026',
    role: 'Website',
    // Used in the FAQ, structured data and llms.txt: who the client is, in a phrase.
    who: 'a construction and design company in Kerala, India',
    summary: 'The website for a construction and design company in Kerala: who they are, what they build, and a quick way to get in touch.',
    stack: ['React', 'Vite', 'Tailwind'],
    metrics: [
      { k: 'Business', v: 'Construction and design' },
      { k: 'Where', v: 'Kerala, India' },
    ],
  },
  {
    id: 'safari-typing',
    title: 'Safari Typing Services',
    status: 'Live',
    year: '2026',
    role: 'Website',
    who: 'a typing and document services centre in Ajman, UAE',
    summary: 'The website for a typing and document services centre in the UAE, so customers can see every service and reach the office in one tap.',
    stack: [],
    href: 'https://safaritypingservices.com',
    metrics: [
      { k: 'Business', v: 'Document services' },
      { k: 'Where', v: 'Ajman, UAE' },
    ],
  },
  {
    id: 'sea-shark',
    title: 'Sea Shark Shipping',
    status: 'In progress',
    year: '2026',
    role: 'Website',
    who: 'a ship agency in Khorfakkan and Fujairah, UAE',
    summary: 'A new multi-page website for a ship agency on the UAE east coast: agency services, marine survey, their water barge and the ports they cover.',
    stack: ['React', 'Vite'],
    metrics: [
      { k: 'Business', v: 'Ship agency' },
      { k: 'Where', v: 'Khorfakkan and Fujairah, UAE' },
    ],
  },
]

/**
 * The problem section: ideas that never get built and problems that never get
 * solved. A visitor should recognise their own business in one of these three
 * before any service is named.
 */
export const problemIntro = {
  title: 'Ideas that never get built. Problems that never get solved.',
  intro: 'Every business has ideas it wants to bring to life and problems it needs to fix. What most lack is the technical team to deliver either.',
}

export const problems = [
  {
    title: 'The idea that stays an idea',
    body: 'A new app, a booking system, a stronger website. The business can see the opportunity, but without the right team it remains on paper.',
  },
  {
    title: 'The problem that keeps costing money',
    body: 'Enquiries answered too late, customers lost to faster competitors, processes that break as the business grows. Everyone knows the problem exists, but no one has the time or skills to solve it.',
  },
  {
    title: 'The work no one should be doing',
    body: 'Re-entering data between forms, spreadsheets and WhatsApp. Answering the same questions every day. Hours lost every week to tasks that could run on their own.',
  },
]

/**
 * The hero's image: a problem goes in on the left, a live solution comes out on
 * the right, and the centre card cycles through what gets built in between.
 * `solutions` are `enquiry` values from `services`, in the order they rotate.
 * The step numbers match the first and last steps of `process`.
 */
export const heroStage = {
  before: { step: '01', title: 'You name the problem', body: 'In plain words. We work out what would actually fix it.' },
  solutions: ['Website', 'App', 'AI tool'],
  after: { step: '04', title: 'It goes live', body: 'Fast on a phone, and kept current with a care plan if you want one.' },
}

/** One enquiry, followed end to end — what the assistant and automation do together. */
export const flow = [
  { step: '01', title: 'Enquiry arrives', body: 'By form, chat or WhatsApp, at any hour.' },
  { step: '02', title: 'Assistant answers', body: 'From your own documents, at any hour.' },
  { step: '03', title: 'Lead is logged', body: 'Into your CRM or spreadsheet, with what was asked.' },
  { step: '04', title: 'Follow-up goes out', body: 'On WhatsApp or email, at the right moment. Nobody has to remember.' },
  { step: '05', title: 'You get the report', body: 'Weekly: what came in, what was answered, what still needs a person.' },
]

/**
 * Who it is for: small businesses first, medium-sized second, open to anyone
 * (Shakir, 31 Dec 2026). Value for money, never "cheap". Said once, in one natural block, not as a list of
 * industries. The same line is used on LinkedIn, Instagram and in emails.
 */
export const audience = {
  title: "A full tech team's work, at a small business budget.",
  body: 'Most of what we build is for small and growing businesses: a shop’s first website, an app for a family business, a tool that saves the owner an hour a day. We start with the part that pays back first, so a small budget goes a long way. Bigger plans are welcome too, built in stages.',
}

export const process = [
  {
    step: '01',
    title: 'Learn how you work',
    body: 'A short conversation first. Then we look at how your business really runs: your tools, your customers\' questions and the jobs that eat your day. In person or online.',
  },
  {
    step: '02',
    title: 'Pick what to build first',
    body: 'The smallest thing that fixes the biggest problem. It is scoped and quoted before any work starts, which is why the date holds.',
  },
  {
    step: '03',
    title: 'Build it with you',
    body: 'Built on your real information, with working pieces shown as we go, so there are no surprises at the end. A site or app has to be fast on a mid-range phone over 4G before we call it done.',
  },
  {
    step: '04',
    title: 'Launch, then stay',
    body: 'We launch it, show your people how to use it and check it is working. Then, if you want, we stay on as your tech team to keep it current and build what comes next.',
  },
]

export const capabilities = [
  'React', 'Next.js', 'Node.js', 'Python', 'PostgreSQL', 'Firebase',
  'React Native', 'AI chat (LLM) integration',
]

export const studio = {
  lead: 'Your own tech team, without the hiring.',
  // The one line the Studio section shows under its headline.
  intro: 'We learn how your business runs, then design and build what it needs, all in-house. One team answers for the result.',
  // The section's centrepiece: what building a team yourself takes, crossed
  // out line by line, beside what working with us takes instead.
  hiring: {
    label: 'Building a tech team yourself',
    items: [
      'Write job posts for a developer and a designer',
      'Spend months interviewing',
      'Pay salaries before anything is built',
      'Buy laptops, software and desk space',
      'Manage the work yourself',
      'Start again when someone leaves',
    ],
    total: 'Months before anything ships',
  },
  instead: {
    label: 'Bringing in Orbelis',
    steps: [
      'Tell us how your business runs.',
      'We build what it needs, quoted before we start.',
      'We stay on to keep it working and growing.',
    ],
    total: 'Small sites live in two weeks',
  },
  // From the company profile's long description and story; keep them in step.
  body: [
    'Most businesses know what would help them grow. What they lack is a tech team to build it, and hiring one is out of reach for most. Orbelis works as that team. We don\'t start from a menu of services. We start by learning how your business actually runs: the tools you use, the questions your customers ask and where time and money are lost.',
    'Then we build what fits, whether that\'s a website, an app or an AI tool. We build it on your real information, show you working pieces early and change course as we learn. We don\'t treat a project as finished when it\'s handed over. It\'s finished when your business is using it, and we stay on to keep it working and improving.',
    'All design and building is done in-house, giving you a single point of accountability from start to finish. Every engagement is scoped and quoted before work begins, and ongoing support is available after launch to keep each solution secure, current and performing.',
    'Orbelis was established in 2026 to close a clear gap: growing businesses knew what would help them but lacked the technical team to deliver it. Agencies typically offered a single service, and building an in-house team was beyond the reach of most.',
  ],
  facts: [
    { k: 'We build', v: 'Websites, apps, AI tools' },
    { k: 'Founded', v: '2026' },
    { k: 'Clients in', v: 'India & the UAE' },
    { k: 'Typical website', v: '2 weeks' },
  ],
}

export const availability = {
  status: 'Available',
  detail: 'Taking on new projects',
}

/** Three things a buyer wants settled before reading further. Shown under the hero. */
export const assurances = [
  'Quoted to your requirements',
  'Small sites live in two weeks',
]

export const stats = [
  { value: '<1', suffix: 's', label: 'Website load target on a mid-range phone over 4G' },
  { value: 2, suffix: ' weeks', label: 'Typical website delivery, once scope is agreed' },
  { value: 0, suffix: '', label: 'Hand-offs to outside vendors on your project' },
  { value: 90, suffix: '+', label: 'Google speed score target on mobile' },
]

/**
 * The on-site assistant.
 *
 * This is the studio's own product running on the studio's own site, so it plays
 * by the same rules it is sold on: it answers from the content in this file and
 * nothing else, and it says so when a question falls outside that material.
 * The temptation to let it improvise is the temptation to ship a liar.
 */
export const assistant = {
  name: 'Orb',
  intro:
    "I'm Orb, the kind of assistant Orbelis builds into client sites. I answer from this site's own content: what gets built, how pricing works, process and timelines. Ask anything, or start here:",
  suggestions: [
    'What can you build for my business?',
    'How is a project priced?',
    'How long does a build take?',
    'Do you take small jobs?',
  ],
  // Shown when retrieval finds nothing confident enough to stand behind.
  fallback:
    "I don't have that on file. I only answer from this site's own content, so I won't guess. Ask directly:",
}

/** Project types offered in the enquiry form; mirrors the service list. */
export const projectTypes = ['Website', 'App', 'AI tool', 'Not sure yet']

/** A rough band, so a quote can be shaped to it. "Not sure yet" is the default. */
export const budgets = [
  'Under ₹50k',
  '₹50k — ₹1L',
  '₹1L — ₹2L',
  'Above ₹2L',
  'Not sure yet',
]

/**
 * Each answer is written to stand on its own: answer engines lift one Q&A out
 * of the page and quote it, so an answer that leans on the one above it gets
 * quoted wrong. The first sentence answers the question; the rest supports it.
 * The same list feeds the FAQPage structured data and llms.txt.
 */
/** "a, b and c" */
function listOf(items) {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`
}

export const faq = [
  {
    q: 'What is Orbelis?',
    a: 'Orbelis is your own tech team, without the hiring. We build websites, apps and AI tools. We learn how your business runs, build what it needs and stay on after launch, made for small and growing businesses. We are based in Edappal, Kerala, India, and work with clients in India and the UAE. Every project is scoped and quoted before work begins.',
  },
  {
    q: 'What do you build?',
    a: 'Websites, apps and AI tools. A website can be one page or a full site that takes bookings. An app can be a customer portal, an internal tool, a dashboard or a new product. An AI tool can be an assistant that answers customers from your own information, or an automation that takes repeat work off your hands. You describe what you need, and we suggest the smallest thing that solves it.',
  },
  {
    q: 'What does "your own tech team" mean?',
    a: 'It means we work the way an in-house team would. We learn how your business runs before suggesting anything, build in small steps you can see, and stay after launch to keep it working and build what comes next. You get the attention of an in-house team without having to hire one.',
  },
  {
    q: 'Do you take small jobs?',
    a: 'Yes. Small businesses are who we build for most. We start with the part that pays back first, so a small budget goes a long way, and every job is quoted to what it needs before work starts.',
  },
  {
    q: 'Do you build apps?',
    a: 'Yes. Web and mobile apps, customer portals, internal tools and dashboards. A build starts with a first version real people can use, and grows in agreed stages from there.',
  },
  {
    q: 'Which businesses has Orbelis worked with?',
    // Built from `work` so the answer always matches the Work section.
    a: `Orbelis has worked with ${listOf(work.map((w) => w.title))}. ${work
      .map((w) =>
        w.status === 'Live'
          ? `${w.title} is ${w.who}; we built their ${w.role.toLowerCase()}, and it is live.`
          : `${w.title} is ${w.who}; we are building their ${w.role.toLowerCase()} now.`,
      )
      .join(' ')}`,
  },
  {
    q: 'How is a project priced?',
    a: 'To your requirements. There is no fixed price list, because a five-page site and a booking system with an assistant are not the same job. Send a short brief and you get a quote before any work starts, based on the number of pages, whether the site takes bookings, and whether it needs an assistant or automation. Apps are quoted stage by stage.',
  },
  {
    q: 'How long does it take?',
    a: 'About two weeks for a landing page or a small site, from agreed scope to launch. Larger sites take three to four weeks. Apps are built in stages, with a date agreed for each. The schedule holds because scope is locked before work starts, not renegotiated halfway.',
  },
  {
    q: 'What can you automate?',
    a: 'The repetitive steps between your tools: following up an enquiry on WhatsApp or email, logging leads into a CRM or spreadsheet, sending reminders, moving invoices and approvals along, and compiling a weekly report. It starts with a short audit, and you are told plainly when something is not worth automating.',
  },
  {
    q: 'Do I have to change the tools I already use?',
    a: 'No. What we build works with the tools your team already uses: your forms, spreadsheets, CRM, WhatsApp and email. Nobody has to move to something new.',
  },
  {
    q: 'What is the AI assistant, in plain terms?',
    a: 'A chat window on your site that has read your own documents: prices, timings, policies, procedures. It answers from those rather than making things up, replies at any hour, and hands over to a person when a question is beyond it.',
  },
  {
    q: 'Can I edit the site myself afterwards?',
    a: 'Yes. Sites whose content changes often come with an editor your team can use without touching code. For simpler sites, content changes are part of the care plan.',
  },
  {
    q: 'Do I have to take the care plan?',
    a: 'No. The site is yours either way, and you can host it wherever you like. The care plan exists because sites age: content goes stale, software needs updating, the assistant needs new material. It is optional.',
  },
  {
    q: 'Can you stay on as our tech team every month?',
    a: 'Yes. The tech team plan is a monthly plan with a set amount of building time each month, a monthly check-in on what to build next, and the care plan included. It is quoted to your business, like every project, and you can stop it at any time.',
  },
  {
    q: 'Where are you based? Do you work outside Kerala?',
    a: 'We are based in Edappal, Kerala, and work with clients across India and in the UAE. In Kerala we can meet in person; everywhere else, calls and reviews happen online, so you do not need to be near Edappal to work with us.',
  },
  {
    q: 'Who does the work? Do you outsource it?',
    a: 'Everything is done in-house at Orbelis: design and build. Nothing is handed to an outside vendor you have never met, and one team answers for the result.',
  },
  {
    q: 'How do I contact Orbelis?',
    a: `Email ${brand.email}, call or WhatsApp ${brand.phone}, or use the enquiry form on this page. Tell us what you need, and we reply with what we would build, the price and a date.`,
  },
]
