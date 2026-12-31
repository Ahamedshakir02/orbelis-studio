/**
 * Every word on the new Daylight site, in one place.
 *
 * Copy rules (Shakir, Dec 2026): "Your own tech team, without the hiring" stays
 * as the line; websites, apps and AI tools; small businesses first, medium second, open
 * to anyone (Shakir, 31 Dec), value for money, never "cheap"; never
 * write SEO or GEO; the free consultation is not highlighted; the location
 * only appears in the footer, the About page and Contact; client names
 * Holytouch, Safari Typing and Sea Shark may be shown, VFC and FIRAI may not.
 * No promise we can't keep (no "same day reply").
 */
import { brand } from '../data/site.js'

export const WA = `https://wa.me/${brand.whatsapp}`
export const waText = (text) => `${WA}?text=${encodeURIComponent(text)}`
export const WA_HELLO = waText("Hi Orbelis, I'd like to talk about a project.")
export const EMAIL = brand.email
export const PHONE = brand.phone

export const NAV = [
  { label: 'Work', href: '/work', key: 'work' },
  { label: 'BeatBook', href: '/beatbook', key: 'beatbook' },
  { label: 'Services', href: '/services', key: 'services' },
  { label: 'About', href: '/about', key: 'about' },
]

export { socials as SOCIAL } from '../data/site.js'

/* ---------- Home ---------- */

export const PROBLEMS = [
  {
    id: 'web', q: 'People can’t find us online', tag: 'Website', tone: 'cobalt',
    t: 'A website that wins the enquiry.',
    d: 'Designed for your business, not from a template. Fast on a phone, clear about what you do, and one tap away from WhatsApp.',
    pts: ['Small sites live in two weeks', 'Enquiry and booking forms', 'Easy for your team to update'],
    cta: 'Start with a website',
  },
  {
    id: 'app', q: 'Work runs on notebooks and WhatsApp', tag: 'App', tone: 'sun',
    t: 'An app built around how you already work.',
    d: 'Billing, stock, staff, bookings or dues, in one place your people actually use. Like BeatBook, the app we built for distributors.',
    pts: ['Phone, tablet and computer', 'Works even when the network drops', 'Built in stages, each with a date'],
    cta: 'Start with an app',
  },
  {
    id: 'ai', q: 'Same questions all day', tag: 'AI tool', tone: 'ink',
    t: 'An AI tool that takes the repeat work.',
    d: 'It answers from your own prices and documents, drafts replies you approve, and follows up so nobody has to remember.',
    pts: ['Answers only from your information', 'You approve before anything is sent', 'Works with WhatsApp, email and sheets'],
    cta: 'Start with an AI tool',
  },
  {
    id: 'idk', q: 'Something else', tag: 'Not sure', tone: 'mist',
    t: 'Tell us the problem. We’ll find the fix.',
    d: 'Describe it in plain words. We’ll tell you what would actually fix it, what it costs, or that nothing needs building at all.',
    pts: ['Scoped and quoted before work starts', 'In person in Kerala, or online', 'No jargon, no pressure'],
    cta: 'Tell us the problem',
  },
]

export const OPTIONS = [
  { k: 'Option 1', t: 'Hire a tech team', ours: false, rows: ['Salaries every month, busy or not', 'Months to find the right people', 'You manage them yourself'] },
  { k: 'Option 2', t: 'Use an agency', ours: false, rows: ['One service: a site, or an app, or ads', 'Hands it over and moves on', 'Every change is a new quote'] },
  { k: 'Orbelis', t: 'Your own tech team', ours: true, rows: ['Websites, apps and AI tools, one team', 'Learns how your business really runs', 'Stays after launch, on a monthly plan'] },
]

export const STEPS = [
  { t: 'We learn how you work', d: 'A short conversation, then a look at your tools, your customers’ questions and the jobs that eat your day.' },
  { t: 'We build the smallest thing that fixes the biggest problem', d: 'Scoped and quoted before work starts, built on your real information, shown to you as we go.' },
  { t: 'We launch, then stay', d: 'We train your people and keep it running. On the monthly plan we keep building what comes next.' },
]

export const FAQS = [
  { q: 'Do you only make websites?', a: 'No. Websites are one part. We also build apps, like BeatBook, and AI tools that take repeat work off your hands. We start from the problem, then pick what fixes it.' },
  { q: 'We’re a small business. Is this for us?', a: 'Yes, small businesses are who we build for most. We start with what pays back first, so a small budget goes a long way.' },
  { q: 'How much does it cost?', a: 'Every project is scoped and quoted before we start, so you know the price and the date up front.' },
  { q: 'What happens after launch?', a: 'We stay. A care plan keeps it running, or the monthly tech team plan keeps building what comes next.' },
]

/* ---------- Clients and BeatBook ---------- */

export const CLIENTS = [
  { n: 'Holytouch', d: 'Construction and design company', w: 'Kerala, India · Website', st: 'In progress', img: '/img/ht-desk.webp', imgAlt: 'Holytouch construction website home page' },
  { n: 'Safari Typing Services', d: 'Typing and document services centre', w: 'Ajman, UAE · Website', st: 'Live', url: 'https://safaritypingservices.com/', host: 'safaritypingservices.com', img: '/img/st-desk.webp', imgAlt: 'Safari Typing Services home page' },
  { n: 'Sea Shark Shipping', d: 'Ship agency and water barge', w: 'Khorfakkan and Fujairah, UAE · Website', st: 'In progress', img: '/img/ss-agency.webp', imgAlt: 'Sea Shark Shipping ship agency page' },
]

export const FILM = [
  { f: '01-route', t: '7:30 am · staff', s: 'The route opens: shops in order, and what each one owes.' },
  { f: '03-items', t: 'At the shop', s: 'Tap the items. The bill adds itself up.' },
  { f: '05-saved', t: 'No signal, no problem', s: 'Saved on the phone, sent on WhatsApp.' },
  { f: '20-board', t: 'Same day · owner', s: 'Every shop and every rupee, live.' },
  { f: '22-owes', t: 'Dues', s: 'Who owes, and a reminder in one tap.' },
]

export const DAY = [
  { f: '01-route', t: 'Morning', d: 'Staff open today’s route: shops in order, and what each one owes.' },
  { f: '03-items', t: 'At the shop', d: 'Tap the items, take cash or UPI. No bill book, no adding up.' },
  { f: '05-saved', t: 'No signal?', d: 'The bill saves on the phone and sends itself later.' },
  { f: '22-owes', t: 'Evening', d: 'The owner sees who owes, and sends a reminder in one tap.' },
]

export const BB_FEATURES = [
  { t: 'Works offline', d: 'Bills save on the phone and send when the signal is back.', tone: 'cobalt' },
  { t: 'WhatsApp', d: 'Bills and dues reminders go out on WhatsApp.', tone: 'ink' },
  { t: 'Two languages', d: 'English and Malayalam on every screen.', tone: 'sun' },
  { t: 'Owner view', d: 'Sales, cash, UPI and who owes, the same day.', tone: 'mist' },
]

export const BB_WHO = ['Staff on routes', 'Shops on credit', 'Cash and UPI', 'Owner far from the road']
export const BB_TRY = waText("Hi Orbelis, I'd like to try BeatBook on one of my delivery routes.")

/* ---------- Services ---------- */

export const SERVICES = [
  { n: 'Websites', tone: 'cobalt', d: 'From one page to a full site that takes bookings. Fast on any phone, clear about what you do.', pts: ['Designed for your business, not a template', 'Enquiry, booking and WhatsApp built in', 'Small sites live in two weeks'], eg: 'Example: Sea Shark Shipping' },
  { n: 'Apps', tone: 'sun', d: 'Web and mobile apps built around how your business already works.', pts: ['Logins, payments and links to your tools', 'Dashboards from your own numbers', 'Built in stages, each with a date'], eg: 'Example: BeatBook' },
  { n: 'AI tools', tone: 'ink', d: 'Tools that take repeat work off your hands: answers, follow-ups and reports.', pts: ['Answers only from your own information', 'You approve before anything is sent', 'Works with WhatsApp, email and sheets'], eg: 'Example: a quote helper that drafts prices for the owner to approve' },
]

export const PRICING = [
  { t: 'We scope it with you', d: 'What it must do, who uses it, and what can wait.' },
  { t: 'You get one clear quote', d: 'A fixed price and a date, before any work starts.' },
  { t: 'Big jobs come in stages', d: 'Each stage has its own price, so you never pay for guesses.' },
]

export const PROMISES = ['A clear quote and a date before work starts', 'Your real words, photos and prices, not filler', 'Fast on a phone, with WhatsApp built in', 'We stay after launch to keep it running']

/* ---------- About ---------- */

export const BELIEFS = [
  { t: 'The problem first, not the package', d: 'Sometimes the answer is an app, sometimes one page. Sometimes nothing needs building, and we’ll say so.', tone: 'cobalt' },
  { t: 'Made for small budgets', d: 'The part that pays back first comes first. Bigger plans come in stages, each with its own price.', tone: 'sun' },
  { t: 'We own the result', d: 'Done when your business is using it, not when it’s handed over.', tone: 'ink' },
]

export const WHERE = [
  { k: 'Based in', v: 'Edappal, Kerala' },
  { k: 'Clients in', v: 'India and the UAE' },
  { k: 'Meet us', v: 'In person in Kerala, or online' },
]

export const HOW_WE_WORK = [
  { t: 'Plain words', d: 'No jargon in calls, quotes or the finished product.' },
  { t: 'You see it as it’s built', d: 'Every stage is shown to you before we move on.' },
  { t: 'Your information, kept safe', d: 'We only use what you give us, for the job you gave us.' },
  { t: 'We stay', d: 'The same team keeps it running after launch.' },
]

/* ---------- Contact ---------- */

export const NEEDS = ['A website', 'An app', 'An AI tool', 'Not sure yet']

export const NEXT = [
  { t: 'We read it and ask a few questions', d: 'On WhatsApp or a short call, in plain words.' },
  { t: 'You get a clear plan and quote', d: 'What we’d build first, the price and the date.' },
  { t: 'We start when you say yes', d: 'Not before. No pressure either way.' },
]

/* Page titles and descriptions, used by the HTML files and the prerender. */
export const PAGES = {
  home: { path: '/', title: 'Orbelis | Your own tech team, without the hiring' },
  work: { path: '/work', title: 'Work | Orbelis' },
  beatbook: { path: '/beatbook', title: 'BeatBook | Billing and dues for distributors, by Orbelis' },
  services: { path: '/services', title: 'Services | Websites, apps and AI tools | Orbelis' },
  about: { path: '/about', title: 'About | Orbelis' },
  contact: { path: '/contact', title: 'Contact | Orbelis' },
}
