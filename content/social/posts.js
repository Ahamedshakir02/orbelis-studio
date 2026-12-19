/**
 * The social content pack: every post's caption, hashtags and slides.
 *
 *   npm run social     renders the images and rewrites README.md from this file
 *
 * Wording follows the company profile (company-profile/orbelis-company-profile.md):
 * we speak as "we", never about who works here; no languages are named; we say
 * "clients in India and the UAE", never "worldwide"; "two weeks" is only ever
 * said about websites and landing pages; the call to action is
 * "Tell us what you need".
 *
 * Positioning (approved 16 Oct 2026, strategy/orbelis-forward-deployed-2026-10-16.md):
 * we work inside the client's business like their own tech team. We learn how
 * it runs, build what it needs on its real information and stay until it is
 * used. Say it in plain words ("your own tech team, without the hiring"); the
 * phrase "forward deployed" is kept for the LinkedIn About only, and we never
 * say "engineers".
 *
 * Slide types (see scripts/social.mjs):
 *   statement  kicker, title[], muted[], sub
 *   point      n, title, body
 *   list       kicker, title, items[[name, line]]
 *   stats      kicker, title, items[[figure, unit, label]]
 *   chips      kicker, title, chips[], sub
 *   work       kicker, title, items[[name, place, line]]
 *   cta        (contact slide, no fields)
 */

import { SITE_URL, SITE_HOST } from '../../src/data/domain.js'

export const start = '2026-10-19' // Monday of week 1

export const linkedin = [
  {
    id: 'li-01-introducing-orbelis',
    day: 'Tue 20 Oct',
    format: 'Single image',
    slides: [
      { type: 'statement', kicker: 'Introducing Orbelis', title: ['Your ideas,'], muted: ['built and launched.'], sub: 'Your own tech team, without the hiring.' },
    ],
    caption: `Most businesses already know what would help them grow.

A booking system. A faster reply to every customer. A website that brings in enquiries instead of just sitting there.

What they usually don't have is a tech team to build it, and hiring one is out of reach for most.

That's the gap Orbelis fills. We work inside your business like your own tech team. We learn how you actually run, build what you need (websites, apps and AI tools) and stay until it's working.

We work with businesses in India and the UAE.

The first step is a message. Tell us what you want to build or what's holding the business back, and we'll come back with a clear recommendation.

Tell us what you need: ${SITE_HOST}`,
    tags: ['#Orbelis', '#SmallBusiness', '#Kerala', '#WebDevelopment', '#DigitalTransformation'],
  },
  {
    id: 'li-02-ideas-that-never-get-built',
    day: 'Thu 22 Oct',
    format: 'Carousel (upload the PDF as a document)',
    slides: [
      { type: 'statement', kicker: 'Why businesses get stuck', title: ['Ideas that never', 'get built.'], muted: ['Problems that never', 'get solved.'] },
      { type: 'point', n: '01', title: 'The idea that stays an idea.', body: 'A new app, a booking system, a stronger website. You can see the opportunity, but without the right team it stays on paper.' },
      { type: 'point', n: '02', title: 'The problem that keeps costing money.', body: 'Enquiries answered too late. Customers lost to faster competitors. Processes that break as the business grows.' },
      { type: 'point', n: '03', title: 'The work no one should be doing.', body: 'Re-entering data between forms, spreadsheets and WhatsApp. Answering the same questions every day. Hours lost every week.' },
      { type: 'statement', kicker: 'Why it happens', title: ['An in-house tech team', 'is out of budget.'], muted: ['And most agencies', 'do one thing.'], sub: 'So the owner ends up managing several vendors who rarely work together.' },
      { type: 'cta' },
    ],
    caption: `Every business we talk to has two lists.

Ideas it wants to bring to life. Problems it needs to fix.

Both lists tend to stay the same length for years. Rarely for lack of trying: the technical team to deliver either one just isn't there.

We've broken down the three shapes this takes in the slides.

The fix isn't another vendor. It's a tech team of your own that learns how the business runs and stays with it, without the cost of hiring one.

Which one sounds most like your business right now?`,
    tags: ['#SmallBusiness', '#BusinessGrowth', '#Entrepreneurship', '#Automation'],
  },
  {
    id: 'li-03-how-we-work',
    day: 'Tue 27 Oct',
    format: 'Carousel (upload the PDF as a document)',
    slides: [
      { type: 'statement', kicker: 'How we work', title: ['Like your own'], muted: ['tech team.'], sub: 'Close to the business, in small steps, and still there after launch.' },
      { type: 'point', n: '01', title: 'Learn how you work.', body: 'You tell us what you need. Then we look at how the business really runs: your tools, your customers’ questions and the jobs that eat your day.' },
      { type: 'point', n: '02', title: 'Pick what to build first.', body: 'The smallest thing that fixes the biggest problem, scoped and quoted before any work starts.' },
      { type: 'point', n: '03', title: 'Build it with you.', body: 'Built on your real information, with working pieces shown as we go, so there are no surprises at the end.' },
      { type: 'point', n: '04', title: 'Launch, then stay.', body: 'We launch it, show your people how to use it and check it’s working. Then we can stay on as your tech team.' },
      { type: 'cta' },
    ],
    caption: `Most businesses are asked to pick a package before anyone has looked at how they actually work.

We do it the other way round, the way your own tech team would:

1. Learn how you work: your tools, your customers' questions, the jobs that eat your day
2. Pick what to build first: the smallest thing that fixes the biggest problem, quoted before work starts
3. Build it with you: on your real information, with working pieces shown along the way
4. Launch, then stay: a project isn't finished when it's handed over, it's finished when your business is using it

Sometimes the honest answer is that you don't need anything from us. We'd rather say that than sell you something you won't use.

Tell us what you need: ${SITE_HOST}`,
    tags: ['#SmallBusiness', '#TechTeam', '#DigitalTransformation', '#Orbelis'],
  },
  {
    id: 'li-04-where-is-your-business',
    day: 'Thu 29 Oct',
    format: 'Carousel (upload the PDF as a document)',
    slides: [
      { type: 'statement', kicker: 'Four stages', title: ['Where is your', 'business right now?'], muted: ['The right first step', 'depends on it.'] },
      { type: 'point', n: '01', title: 'Just an idea', body: 'A one-page website to test it with real people. Then a first version of the app, built in stages.' },
      { type: 'point', n: '02', title: 'Launching', body: 'A website that says what you do, loads fast on a phone and makes it easy to get in touch.' },
      { type: 'point', n: '03', title: 'Running', body: 'AI tools that answer the usual questions, send the follow-ups and write the weekly report.' },
      { type: 'point', n: '04', title: 'Growing', body: 'An app of your own: a customer portal, an internal tool or a dashboard with your own numbers.' },
      { type: 'cta' },
    ],
    caption: `"We need a website."

A founder with an idea says it. So does a shop that has been open for ten years. They need very different things.

So before we talk about what to build, we ask where the business is today:

1. Just an idea: test it with one page
2. Launching: a website that is clear and quick
3. Running: AI tools that take the repeat work
4. Growing: an app built around how you work

Start with the smallest thing that helps. Build the next one when you need it.

Which stage are you at? Tell us what you need: ${SITE_HOST}`,
    tags: ['#SmallBusiness', '#Startups', '#WebDevelopment', '#AppDevelopment', '#AI'],
  },
  {
    id: 'li-05-websites-apps-ai-tools',
    day: 'Tue 3 Nov',
    format: 'Carousel (upload the PDF as a document)',
    slides: [
      { type: 'statement', kicker: 'What we build', title: ['Websites. Apps.'], muted: ['AI tools.'], sub: 'Three things, built around how your business works.' },
      { type: 'list', kicker: 'Websites', title: 'Your front door', items: [['One page or many', 'As big as the business needs, and no bigger'], ['Enquiry and booking forms', 'Customers reach you in a few taps'], ['Easy to update', 'Change your own content without touching code']] },
      { type: 'list', kicker: 'Apps', title: 'Your way of working', items: [['Customer portals', 'Orders, bookings and payments in one place'], ['Internal tools', 'Made for the job, not bent to fit it'], ['Dashboards', 'The few numbers that run the business']] },
      { type: 'list', kicker: 'AI tools', title: 'Your busywork, handled', items: [['An assistant', 'Answers customers from your own information'], ['Follow-ups', 'Sent on time, without anyone remembering'], ['Weekly reports', 'Written for you from your own data']] },
      { type: 'list', kicker: 'After launch', title: 'We stay', items: [['Care plan', 'Hosting, updates, content changes and a monthly report'], ['Monthly plan', 'Building time every month, and a check-in on what to build next']] },
      { type: 'cta' },
    ],
    caption: `We build three things.

Websites: your front door. Clear, quick on a phone, easy to get in touch.

Apps: your way of working, on a screen. Portals, internal tools and dashboards, built in stages.

AI tools: the busywork, handled. Questions answered, follow-ups sent, reports written.

Some businesses need one. Some end up with all three. You don't have to know which before you talk to us.

Big project or small, it gets the same care.

Tell us what you need: ${SITE_HOST}`,
    tags: ['#WebDevelopment', '#AppDevelopment', '#AI', '#Automation', '#Orbelis'],
  },
  {
    id: 'li-06-built-around-your-tools',
    day: 'Thu 5 Nov',
    format: 'Single image',
    slides: [
      { type: 'chips', kicker: 'How we build', title: 'Built around the tools you already use.', chips: ['WhatsApp', 'Spreadsheets', 'Your CRM', 'Email', 'Google Forms', 'Your website'], sub: 'We connect what you have instead of replacing it.' },
    ],
    caption: `New software usually comes with a hidden cost: everyone has to learn a new system, and half the team quietly goes back to the old way.

We start from the other end, the way your own tech team would: by learning how the business already runs. What does it use every day?

For most of the businesses we speak to, it's WhatsApp, a spreadsheet and email. So that's where we build.

An order that arrives on WhatsApp shows up in the sheet the team already checks. An invoice goes out when a job is marked done. The owner gets a short summary instead of chasing updates.

Nobody has to move to something new for it to work.

What's the one tool your business couldn't run without?`,
    tags: ['#Automation', '#WhatsAppBusiness', '#SmallBusiness', '#Productivity'],
  },
  {
    id: 'li-07-our-standards',
    day: 'Tue 10 Nov',
    format: 'Single image',
    slides: [
      { type: 'stats', kicker: 'Our standards', title: 'What we hold every website to.', items: [['<1', 's', 'target load time on a mid-range phone over 4G'], ['90', '+', 'target Google speed score on mobile'], ['2', ' wks', 'typical website delivery once scope is agreed'], ['0', '', 'hand-offs to outside vendors']] },
    ],
    caption: `A website can look great and still lose customers.

Most visitors arrive on a phone, often on mobile data. If the page takes more than a few seconds, many of them leave before they've seen a single word.

So we build every site to a speed target, not just a design:

- Under 1 second to load on a mid-range phone over 4G
- 90+ on Google's mobile speed score
- Most websites live in two weeks once the scope is agreed
- No hand-offs to outside vendors, from the first sketch to launch

Curious how your own site does? Run it through PageSpeed Insights (pagespeed.web.dev) and look at the mobile score.

If you don't like what you see, tell us what you need: ${SITE_HOST}`,
    tags: ['#WebDevelopment', '#WebPerformance', '#SmallBusiness', '#Orbelis'],
  },
]

export const instagram = [
  {
    id: 'ig-01-your-ideas-built-and-launched',
    day: 'Mon 19 Oct',
    format: 'Single image',
    slides: [
      { type: 'statement', kicker: 'Orbelis', title: ['Your ideas,'], muted: ['built and launched.'], sub: 'Your own tech team, without the hiring.' },
    ],
    caption: `Hello, we're Orbelis 👋

Your own tech team, without the hiring. We learn how your business runs, build what it needs and stay until it works.

Websites, apps and AI tools, for businesses in India and the UAE.

First step? Tell us what you need. Link in bio.`,
    tags: ['#orbelis', '#kerala', '#edappal', '#malappuram', '#keralabusiness', '#smallbusinessindia', '#uaebusiness', '#webdevelopment', '#appdevelopment', '#aitools'],
  },
  {
    id: 'ig-02-what-we-build',
    day: 'Fri 23 Oct',
    format: 'Carousel, 5 slides',
    slides: [
      { type: 'statement', kicker: 'What we build', title: ['Websites. Apps.'], muted: ['AI tools.'], sub: 'Which one would help you most? Swipe →' },
      { type: 'list', kicker: 'Websites', title: 'Your front door', items: [['One page or many', 'As big as you need it'], ['Fast on a phone', 'Where most people will see it'], ['Forms that reach you', 'Enquiries and bookings in a few taps']] },
      { type: 'list', kicker: 'Apps', title: 'Made for how you work', items: [['Customer portals', 'Orders, bookings and payments'], ['Internal tools', 'One place instead of five sheets'], ['Dashboards', 'Your numbers at a glance']] },
      { type: 'list', kicker: 'AI tools', title: 'Busywork, handled', items: [['An assistant', 'Answers customers at any hour'], ['Follow-ups', 'Sent on time, every time'], ['Weekly reports', 'Written for you']] },
      { type: 'cta' },
    ],
    caption: `Three things we build 🛠️

🌐 Websites: your front door
📱 Apps: made for how you work
🤖 AI tools: the busywork, handled

One page or a full app, it gets the same care.

Save this for when you need it 📌 Or tell us what you need now. Link in bio.`,
    tags: ['#orbelis', '#webdevelopment', '#appdevelopment', '#aitools', '#automation', '#keralabusiness', '#uaebusiness', '#smallbusinessindia'],
  },
  {
    id: 'ig-03-for-shops-and-local-businesses',
    day: 'Mon 26 Oct',
    format: 'Carousel, 6 slides',
    slides: [
      { type: 'statement', kicker: 'For shops and local businesses', title: ['Less running around.'], muted: ['More time for', 'customers.'], sub: 'Retail, restaurants, salons, showrooms and services.' },
      { type: 'point', n: '01', title: 'A website or online store', body: 'Your products, prices and timings online, fast on a phone, with one tap to call or message.' },
      { type: 'point', n: '02', title: 'Orders on WhatsApp, handled', body: 'Orders and enquiries that come in on WhatsApp, answered and kept track of, not lost in the chat.' },
      { type: 'point', n: '03', title: 'Answers after closing time', body: 'An AI assistant that knows your timings, prices and stock rules, and replies while the shutters are down.' },
      { type: 'point', n: '04', title: 'One screen for the day', body: 'A small app that shows today’s orders, bookings and what still needs doing.' },
      { type: 'cta' },
    ],
    caption: `Open the shop. Answer the phone. Reply on WhatsApp. Find that order from Tuesday. 🏪

Here's what could take some of that off your hands:

1️⃣ A website or online store that works on a phone
2️⃣ WhatsApp orders that don't get lost in the chat
3️⃣ An AI assistant that answers after closing time
4️⃣ A small app that shows the whole day on one screen

You don't need all four. Start with the one that hurts most.

Tell us what you need. Link in bio.`,
    tags: ['#orbelis', '#localbusiness', '#keralabusiness', '#edappal', '#malappuram', '#whatsappbusiness', '#onlinestore', '#smallbusinessindia'],
  },
  {
    id: 'ig-04-you-dont-need-to-know',
    day: 'Fri 30 Oct',
    format: 'Single image',
    slides: [
      { type: 'statement', kicker: 'Not sure where to start?', title: ['You don’t need to know', 'which service you need.'], muted: ['That’s our job.'], sub: 'Tell us the problem. We’ll tell you what would fix it.' },
    ],
    caption: `Website? App? AI tool? 🤔

You don't have to figure that out before talking to us.

Tell us what you want to build or what's holding the business back, and we'll come back with:

✅ What we'd build
✅ What it would cost
✅ What isn't worth doing

Link in bio, or WhatsApp us on +91 75105 33289.`,
    tags: ['#orbelis', '#smallbusiness', '#keralabusiness', '#uaebusiness', '#entrepreneur', '#businessgrowth'],
  },
  {
    id: 'ig-05-for-clinics',
    day: 'Mon 2 Nov',
    format: 'Carousel, 5 slides',
    slides: [
      { type: 'statement', kicker: 'For clinics and healthcare', title: ['Fewer missed calls.'], muted: ['More booked', 'appointments.'] },
      { type: 'point', n: '01', title: 'Questions answered at any hour', body: 'Timings, fees, doctors and directions, answered from your own information, even after the front desk closes.' },
      { type: 'point', n: '02', title: 'Appointments without phone tag', body: 'Patients request a slot in a few taps. Your team confirms it instead of calling back three times.' },
      { type: 'point', n: '03', title: 'A website patients can use', body: 'Doctors, timings and directions, easy to read on a phone, with one tap to call or book.' },
      { type: 'cta' },
    ],
    caption: `For clinics, the phone never stops ringing, and the same questions come in all day 📞

What are your timings? What's the consultation fee? Is the doctor in today?

We help clinics:
🩺 Answer patients' questions at any hour
📅 Take appointment requests without phone tag
📱 Put doctors, timings and directions on one clear website

Swipe to see how, and tell us what you need via the link in bio.`,
    tags: ['#orbelis', '#clinic', '#healthcare', '#dentalclinic', '#keralabusiness', '#uaebusiness', '#aitools'],
  },
  {
    id: 'ig-06-what-we-stand-for',
    day: 'Fri 6 Nov',
    format: 'Carousel, 6 slides',
    slides: [
      { type: 'statement', kicker: 'Our values', title: ['Four words'], muted: ['we work by.'] },
      { type: 'point', n: '01', title: 'Curiosity', body: 'We start with the problem, not the package. Sometimes the answer is an app, sometimes a page, sometimes nothing at all.' },
      { type: 'point', n: '02', title: 'Craft', body: 'Shaped to how your business already runs, fast and clean, never from a template.' },
      { type: 'point', n: '03', title: 'Ownership', body: 'A project isn’t done when it’s handed over. It’s done when your business is using it, and we stay until it is.' },
      { type: 'point', n: '04', title: 'Honesty', body: 'Quotes before work, real timelines, and a plain "this isn’t worth building" when that’s the truth.' },
      { type: 'cta' },
    ],
    caption: `Curiosity. Craft. Ownership. Honesty. ✨

Four words, and what each one means in practice when you work with us. Swipe through 👉`,
    tags: ['#orbelis', '#values', '#design', '#webdevelopment', '#keralabusiness', '#smallbusinessindia'],
  },
  {
    id: 'ig-07-admission-season-sorted',
    day: 'Mon 9 Nov',
    format: 'Carousel, 5 slides',
    slides: [
      { type: 'statement', kicker: 'For schools, colleges and institutes', title: ['Admission season,'], muted: ['sorted.'] },
      { type: 'point', n: '01', title: 'Every enquiry answered', body: 'Eligibility, fees, courses and deadlines answered straight away, from your own prospectus.' },
      { type: 'point', n: '02', title: 'Logged in one place', body: 'Every enquiry kept in one list, so no student who asked is forgotten when follow-up time comes.' },
      { type: 'point', n: '03', title: 'Follow-ups that go out', body: 'A reminder before the last date, and a message when a form is half done. Sent without anyone chasing.' },
      { type: 'cta' },
    ],
    caption: `Admission season = the same questions, hundreds of times 🎓

Eligibility? Fees? Last date? Hostel?

We build AI tools and websites that help schools, colleges and institutes:
📚 Answer enquiries the moment they arrive
🗂️ Keep every enquiry in one list
⏰ Send the reminder before the last date

Your office gets its day back. Students get a quick answer.

Get ready before the rush. Tell us what you need. Link in bio.`,
    tags: ['#orbelis', '#admissions', '#education', '#college', '#school', '#institute', '#keralaeducation', '#edtech'],
  },
  {
    id: 'ig-08-from-idea-to-launch',
    day: 'Fri 13 Nov',
    format: 'Carousel, 5 slides',
    slides: [
      { type: 'statement', kicker: 'For founders and startups', title: ['Got an idea?'], muted: ['Let’s build it.'] },
      { type: 'point', n: '01', title: 'Test it with one page', body: 'A website that explains the idea and lets people say "I want this". Most small sites go live in two weeks.' },
      { type: 'point', n: '02', title: 'Build a first version', body: 'An app real people can use, built in stages with a date for each one.' },
      { type: 'point', n: '03', title: 'Launch, then keep going', body: 'See what people use, fix what they don’t, and build the next piece. We stay on after launch.' },
      { type: 'cta' },
    ],
    caption: `It's in your notes app. You've told two friends. You still think about it on the drive home 💡

Here's how an idea gets out of your head:

1. Test it with one page (a small site takes about two weeks)
2. Build a first version people can use
3. Launch it, learn from it, build the next piece

Small steps. A date for each one. A quote before any work starts.

Got an idea you keep coming back to? Tell us what you need. Link in bio 🚀`,
    tags: ['#orbelis', '#startup', '#founder', '#mvp', '#startupindia', '#appdevelopment', '#webdevelopment', '#entrepreneur'],
  },
]

export const stories = [
  {
    id: 'story-01-tell-us-what-you-need',
    day: 'Mon 19 Oct, and again any quiet day',
    format: 'Story',
    note: `Add a Link sticker over the button area, pointing to ${SITE_HOST}.`,
    slide: { type: 'cta' },
  },
  {
    id: 'story-02-which-stage-are-you-at',
    day: 'Thu 29 Oct (with the LinkedIn stages post)',
    format: 'Story',
    note: 'Add a Poll sticker in the empty space with four options: Just an idea / Launching / Running / Growing.',
    slide: { type: 'statement', kicker: 'Quick question', title: ['Which stage is', 'your business at?'], muted: ['Vote below ↓'] },
  },
  {
    id: 'story-03-your-own-tech-team',
    day: 'Tue 27 Oct (with the LinkedIn how-we-work post)',
    format: 'Story',
    note: `Add a Link sticker pointing to ${SITE_HOST}, or a Question sticker: "What would you build if you had a tech team?"`,
    slide: { type: 'statement', kicker: 'Orbelis', title: ['Your own tech team,'], muted: ['without the hiring.'], sub: 'We learn how you run, build what you need and stay until it works.' },
  },
]

export const instagramProfile = {
  name: 'Orbelis',
  username: '@orbelis.co',
  category: 'Software company',
  bio: [
    'Your own tech team, without the hiring.',
    'Websites, apps and AI tools.',
    'Big project or small, it gets the same care.',
  ],
  link: SITE_URL,
  contact: ['Email: hello@orbelis.co', 'Phone / WhatsApp: +91 75105 33289'],
  highlights: ['About', 'Services', 'Work', 'Contact'],
}
