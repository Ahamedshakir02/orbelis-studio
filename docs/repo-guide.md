# Orbelis: what is in the repo, and what each thing does

Written 5 Dec 2026 from the repository itself (main at commit 4531dd3, plus open PR #15) and the project's shared files. It says what each part is, what it does, how to run or use it, and whether it is live.

**Status words used below**

| Word | Meaning |
|---|---|
| **Live** | Running for real, and people can see or use it now |
| **Built, not switched on** | The code is finished and tested, but a setup step (an account, a key, a deploy) has not been done yet |
| **Waiting for your OK** | Sits in an open pull request; nothing happens until it is merged |
| **Pilot tool** | Runs on one computer for a demo or a pilot; not connected to any customer channel |
| **Unused** | Code kept on purpose but switched off |
| **Work in progress** | Half-finished, not in the repo |

## The short version

| Thing | Where | What it does | Status |
|---|---|---|---|
| The website | the repo's main folder (`src/`, `index.html`, ...) | orbelis.co: services, process, about, FAQ, enquiry form, WhatsApp button | **Live** |
| Quote helper demo page | `public/demo/quote-helper.html` | Hidden page that shows the 3D-printing quote helper as two phone chats | **Live** (hidden, not in search) |
| Company profile PDF | `public/orbelis-profile.pdf` | The brochure linked from the site footer | **Live** |
| Lead capture | `automation/lead-capture/` | Puts every website enquiry into the Leads sheet and sends an instant "we got it" email | **Built, not switched on** |
| Client site health check | `automation/site-health/` (PR #15) | Checks client sites every 3 hours, emails you if one goes down, monthly PDF per client | **Waiting for your OK** |
| Quote helper | `agents/quote-helper/` | Prices a 3D-print enquiry from the shop's own rates and drafts the reply | **Pilot tool** |
| Site chat assistant | `src/components/Assistant/`, `src/lib/assistant/` | The old on-site chat that answered from the site's own text | **Unused** (replaced by WhatsApp) |
| Brand kit | `brand/` | Logos, profile pictures, banners | **Done**, used on LinkedIn and Instagram |
| Social content pack | `content/social/` | The first 4 weeks of LinkedIn and Instagram posts, images and captions | **Done** (posting is by hand) |
| Scripts | `scripts/` | Make the PDF, logos, social images, share card, icons and the copy file | Tools you run when needed |
| Enquiry helper | project files only | Chat helper that drafts replies for a business; owner presses Send | **Pilot tool**, not in the repo |
| Smarter chatbot | project files only (`assistant-wip/`) | A Claude-powered version of the site assistant | **Work in progress**, parked |

## 1. The website

**What it is.** The Orbelis company site, live at https://orbelis.co (Cloudflare, since 19 Dec 2026; orbelis.vercel.app redirects there, set in `vercel.json`). Built with Vite and React 18, styled with Tailwind. Cloudflare builds it from the `main` branch.

**What it shows**, top to bottom: Hero ("Your ideas, built and launched."), Problems, Services (11 services, from apps and websites to ads and the care plan), Process, an automation example (Flow), who it is for (Audience), numbers (Stats), About, Questions (FAQ), and Contact with the enquiry form. A floating WhatsApp button and a phone-only "book a consultation" bar sit on top. The Work section is in the code but shows nothing, because `work` is empty until a client agrees in writing to be named.

**Other pages:** `/privacy`, `/terms` and a real 404 page.

**How to change the words.** Almost every word lives in one file, `src/data/site.js`. That one file feeds the page, the search data (JSON-LD and `llms.txt`), the company profile PDF and `site-content.md`. The web address lives in `src/data/domain.js`: it is set to orbelis.co (`DOMAIN_LIVE = true`); to move back to orbelis.vercel.app, flip that switch and remove the redirect in `vercel.json`.

**How to run it**

```bash
npm install
npm run dev       # opens at http://localhost:5173
npm run build     # makes the real site in dist/, with every page pre-rendered
npm run preview   # serves that build locally
```

**Settings** (all optional, set in Vercel; none are keys):

| Setting | What it does | Now |
|---|---|---|
| `VITE_FORM_ENDPOINT` | Where the enquiry form sends. Unset, the form opens a ready-made email instead | Not set yet, so enquiries arrive as emails |
| `VITE_ASSISTANT_ENDPOINT` | For the old chat assistant | Not used |
| `VITE_PLAUSIBLE_DOMAIN` | Cookie-free visitor counting | Not set |
| `VITE_GA_ID` | Google Analytics; also turns on the cookie banner | Not set, so no banner |

**Main folders inside the website**

| Folder or file | What it holds |
|---|---|
| `src/data/site.js` | All the copy: services, problems, FAQ, contact details, form options |
| `src/data/legal.js` | The privacy and terms text |
| `src/sections/` | One file per band of the home page |
| `src/components/` | Shared pieces: menu, enquiry form, WhatsApp button, theme switch, cookie banner, page layout |
| `src/lib/` | Helpers: search data (`seo.js`), `llms.txt`, analytics, scroll, the logo loader |
| `public/` | Files served as they are: icons, share image, robots.txt, the PDF, the demo page |
| `index.html`, `privacy.html`, `terms.html`, `404.html` | The four pages |
| `site-content.md` | Every word on the site in page order, for reading and editing. Rebuilt by `npm run content` |
| `vercel.json`, `wrangler.jsonc`, `.node-version` | Clean addresses (`/privacy` not `/privacy.html`) and the real 404. Vercel uses the first; Cloudflare uses the second, and builds on the Node version in the third |

**Status: Live.** Still open from the launch list: buy orbelis.co, have a lawyer read the legal text, and connect the enquiry form (see Lead capture).

## 2. Quote helper demo page

**Where:** `public/demo/quote-helper.html`, live at https://orbelis.co/demo/quote-helper.

**What it does.** A sales demo for the 3D-printing prospect. Two phones side by side: the customer asks for a price on Instagram or WhatsApp, and the owner's phone shows the drafted price and reply with Send, Change price and Skip. You can drop in an STL file. It uses the same price maths as the real quote helper.

**Status: Live, hidden.** It is marked `noindex`, so search engines skip it, and nothing on the site links to it. It is the one piece of client-specific work allowed in this repo.

## 3. Lead capture

**Where:** `automation/lead-capture/` (merged in PR #13 on 5 Dec 2026).

**What it does.** When someone sends the website's enquiry form:

1. A new row appears in the **Leads** tab of the "14 Orbelis social autopilot" Google Sheet.
2. The visitor gets an instant email that says, honestly, that it is automatic and that we will reply personally.
3. Optionally, you get a calendar invite for the lead.
4. Every morning at 9 AM it marks leads who wrote back as replied. If you switch follow-ups on, it saves day-3 and day-7 follow-up emails as Gmail **drafts**. It never sends a follow-up by itself.

It is a Google Apps Script (`Code.gs`), so it runs inside the Gmail account with no server and no bill.

**How to switch it on.** About 10 minutes, steps 1 to 7 in `automation/lead-capture/README.md`: make the script in orbelisstudio@gmail.com, add its settings, deploy it as a web app, then put its address in Vercel as `VITE_FORM_ENDPOINT` and send yourself a test.

**Tests:** `node --test automation/lead-capture/lead-capture.test.mjs` (6 pass, checked 5 Dec).

**Status: Built, not switched on.** Until it is, the form opens an email draft to orbelisstudio@gmail.com instead.

## 4. Client site health check

**Where:** `automation/site-health/` and `.github/workflows/site-health.yml`, in **PR #15** (open). The same code was first kept in the project files under `site-health/`.

**What it does.** Watches the live client sites (Holytouch, Safari Typing, Sea Shark, VFC; Mr Eggy paused until its address is known):

- Every 3 hours: is the home page up, and how many days the security certificate has left.
- Once a day: Google PageSpeed scores for phone and desktop.
- Emails **only you** when a site goes down, comes back, or its certificate is close to expiry.
- 1st of each month, 8 AM IST: an overview email with a one-page PDF per client, ready for you to forward.

Nothing in it can email a client. Its history is saved to a separate branch so it never starts a website rebuild. It runs on GitHub Actions, in Python.

**To switch it on:** merge PR #15, then add four GitHub secrets: a free PageSpeed key, a Gmail app password, the sending address and your own address (steps in its README).

**Why it exists:** proof of work to sell a monthly care plan.

**Status: Waiting for your OK** (merge PR #15), then the secrets.

## 5. Quote helper

**Where:** `agents/quote-helper/` (merged in PR #14).

**What it does.** For a 3D-printing shop that spends 10 to 15 minutes on each quote. Paste a customer's message, or drop their STL file, and it works out the price and the ready-by date from the shop's own rate sheet, then writes the reply in the customer's language (English, Malayalam or Manglish). The owner presses Send, Change price or Skip. It refuses to price anything while a rate it needs is missing, and every card shows how the price was worked out.

**How to run it** (Node 20 or newer, nothing to install):

```bash
cd agents/quote-helper
npm run demo          # owner page at http://localhost:3000 with made-up rates
npm run pilot:sample  # side-by-side report on 5 made-up enquiries
npm test              # 18 tests (all pass, checked 5 Dec)
```

For the real pilot: fill `config/rates.json` with the owner's rates on a call, put his last 5 enquiries in `pilot/enquiries.json`, then `npm run pilot`. His prices and his customers' messages are kept out of GitHub on purpose.

**Status: Pilot tool.** Not connected to Instagram or WhatsApp; Send copies the reply to paste. Connecting it is the paid build.

## 6. Site chat assistant (switched off)

**Where:** `src/components/Assistant/` and `src/lib/assistant/`.

**What it did.** A chat bubble on the site that answered visitors from the site's own text, with no AI service: it searched `site.js`, answered the key questions (price, availability, contact) in fixed words, and said "I don't know, talk to a person" when unsure.

**Status: Unused.** It was replaced by the WhatsApp button (decided 16 Oct 2026). The code is kept so it can come back. The hosted AI version (PR #4) was closed on purpose.

## 7. Brand kit and social content

**`brand/`**: logos on dark, light and clear backgrounds, profile pictures (including Instagram and the LinkedIn company page), the LinkedIn and X banners, a square post and a story. Made by `npm run brand` from the site's own wordmark and tagline. Not part of the live site.

**`content/social/`**: the first four weeks of posts from 19 Oct 2026. Every caption lives in `posts.js`; `npm run social` turns it into images, LinkedIn PDF carousels and a `README.md` posting calendar. Posting is done by hand. Later posts and posters live in the project files under `content/`.

## 8. Scripts

All run from the repo's main folder. The image and PDF ones use the Chrome or Edge already on the computer, so they are best run on your PC.

| Command | Script | What it makes |
|---|---|---|
| `npm run build` | `scripts/prerender.mjs` (runs after the build) | Pre-rendered pages, search data, `llms.txt` and `sitemap.xml`, so the site reads fully without JavaScript |
| `npm run brochure` | `scripts/brochure.mjs` | `public/orbelis-profile.pdf`, the company profile, from `site.js` |
| `npm run brand` | `scripts/brand.mjs` | The `brand/` folder |
| `npm run social` | `scripts/social.mjs` | The social pack images, PDFs and calendar. `-- --text` redoes captions only |
| `npm run content` | `scripts/content.mjs` | `site-content.md` |
| `npm run og` | `scripts/og.mjs` | `public/og.png`, the picture shown when the link is shared |
| `npm run icons` | `scripts/icons.mjs` | The tab and phone icons |
| (shared) | `scripts/render.mjs` | Finds Chrome and turns a page into a picture; used by the others |

Re-run `brochure`, `content` and `social` after any change to the words, so the PDF and posts do not fall behind the site.

## 9. Kept outside the repo (the project's shared files)

These live in the project's shared folder, not on GitHub. Client work gets its own repository, never this one.

| Folder | What it is | Status |
|---|---|---|
| `agents/enquiry-helper/` | The first Orbelis helper: a customer chats, it drafts a reply from the business's own facts, the owner presses Send, Edit or Skip. Never claims to be a person, hands over when unsure, answers urgent messages at once. Sample is a made-up dental clinic. Run: `npm install`, `npm run demo`, open localhost:3000 and /owner. 15 tests | **Pilot tool**, not in the repo |
| `agents/quote-helper/` | A copy of the quote helper, identical to the repo's today. Change the repo's copy, not this one | Copy only |
| `assistant-wip/` | A Claude-powered version of the site chat (server code for Cloudflare or Netlify). Needs an API key and some fixes listed in `NOTES.md` | **Work in progress**, parked since the WhatsApp switch |
| `site-health/` | First copy of the site health check, before PR #15 | Superseded by PR #15 |
| `tools/quote-generator/` | One offline HTML page that makes an Orbelis price quote PDF (5-page and 3-page website presets, INR or AED) | Ready to use; GST wording waits on your answer |
| `audits/` | Responsive check (12 Oct), QA reports (16 and 27 Oct) with screenshots | Done; all fixes merged |
| `clients/3d-printing-prospect/` | The quote-tool pitch, messages, build plan, demo videos | Outreach sent; waiting on the prospect |
| `clients/seashark-uae/` | Sea Shark website: audit, content plan, all design rounds, screenshots. Its code lives in its own repo, `sea-shark` | Separate project |
| `marketing/` | Launch plan, Instagram rhythm, social autopilot, clinic outreach kit | Plans and kits |
| `content/` | Weekly posts, company profile carousel, grid posters, reel | Made; posting by hand |
| `strategy/`, `plan/`, `rnd/`, `company-profile/` | Positioning, 1-year mission plan, co-founder plan, research, company profile | Reference |
| `whatsapp-agent/` | Plan for a WhatsApp sales agent | Deferred by you (17 Oct) |
| `documentation/` | How we keep the Drive changelog and decisions log | Rule in use |
| `orbelis-studio/` | An old snapshot of the website code | Stale, ignore |

## 10. Open pull requests and branches

- **PR #15**, client site health check: open, waiting for your OK.
- **PR #12** (home page changes), **#6** (WhatsApp swap) and **#4** (hosted assistant): closed without merging.
- About 30 old branches are still on GitHub (`claude/project-thread-*`, `demo/*`, `redesign-*` and others). Their work is merged or dropped; they can be deleted whenever you like.

## Never in the repo

Keys, passwords and app passwords live only in Vercel settings, GitHub secrets or Apps Script settings. A client's prices and his customers' messages stay on the pilot computer. Nothing named `VITE_` may ever hold a key, because visitors can read it.
