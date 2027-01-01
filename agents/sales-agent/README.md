# Orbelis sales agent and lead inbox

Someone messages the Orbelis WhatsApp number. The assistant answers within seconds, says plainly that it is Orbelis's assistant, and finds out what they need: the business, its size, website, app or AI tool, the problem behind it, when, and their name. Every chat becomes a lead in one private inbox, where Shakir reads the chats, replies, sends or skips held replies, and moves leads through the stages.

**Status (31 Dec 2026): built and tested with a WhatsApp simulator only.** No number is connected, nothing is deployed, and the real model has not answered a real chat yet (no API key here).

## Try it in two minutes (no account, no number, no key)

    npm install
    npm run demo

- **Simulator:** http://127.0.0.1:3000/simulator. Type as a customer; replies appear as they would on WhatsApp.
- **Inbox:** http://127.0.0.1:3000/inbox. Sign in with `9800000000`. The code is printed in the terminal (demo only).

The demo uses built-in sample answers. To use the real model, add `ANTHROPIC_API_KEY` before `npm run demo`.

## How it behaves

| Rule | How it holds (tests in `test/agent.test.js`) |
|---|---|
| Never claims to be a person | First reply always says it is Orbelis's assistant. A reply that says "I'm Priya", "we're real people" or signs with a name is replaced before it can go out. If asked "is this a bot?", it says yes and offers a person. |
| Orbelis wording only | Facts come from `config/orbelis.json` (websites, apps and AI tools; small businesses first; "A full tech team's work, at a small business budget."). |
| No prices, no SEO/GEO, no free-call push, no team talk, "we" not "I" | Checked in code. A reply that breaks one is held for Shakir, and the customer gets "a person at Orbelis will reply here shortly" instead. |
| Hands over when it should | Qualified leads, requests for a person or a call, complaints, anything it can't answer: the chat is flagged "Needs you" and Shakir gets one email. |
| Urgent problems | "Website is down", "hacked", "urgent": fixed reply at once with the phone number, before the model is even asked. |
| Never silent | Model error, voice note, photo: the customer still gets an honest reply and the chat goes to Shakir. |
| One reply per burst | Three quick messages get one answer, written after the last. Repeated webhooks are ignored. |
| Doesn't talk over Shakir | When he replies, the assistant waits 12 hours in that chat (or until he turns it back on). He can also switch it off per chat. |
| WhatsApp's 24-hour rule | Free replies are allowed only within 24 hours of the customer's last message. After that the inbox says so instead of failing. |
| Only customer-started chats | It never writes first and sends no marketing. |

`AGENT_MODE=drafts` makes every reply wait for Shakir; the default `auto` sends clean replies and holds the rest.

## Sign-in (no passwords)

Phone number, then a 6-digit one-time code. Only the one admin number (`OWNER_PHONE`) can get a code, and codes go only to the admin's own email (`OWNER_EMAIL`) or second phone (`OWNER_WHATSAPP`); any other number gets nothing. `OWNER_PHONE` may be the Orbelis number itself: a number can't send WhatsApp to itself, so codes then go straight to email. To get codes on WhatsApp too, set `OWNER_WHATSAPP` to a different phone (sent from the Orbelis number with an approved authentication template). Codes work once, end after 5 minutes, are stored hashed, and allow 5 wrong tries; code requests and wrong tries are limited. An unknown number sees exactly the same page and nothing is sent. Sessions last 12 hours in an HttpOnly, SameSite=Strict cookie.

## Where it runs

A Cloudflare Worker with a D1 database, on Orbelis's own Cloudflare account (the one orbelis.co is on), at a subdomain such as `admin.orbelis.co`. Meta's webhook points at `/webhook` on the same address. Free tier. Nothing here touches any other company's accounts.

## Settings

Set as Cloudflare secrets (`wrangler secret put NAME`), never in a file in the repo.

| Name | What it is |
|---|---|
| `WA_TOKEN` | Permanent token of a system user in Orbelis's Meta Business portfolio |
| `WA_PHONE_NUMBER_ID` | From WhatsApp Manager, for the number |
| `WA_APP_SECRET` | The Meta app's secret, to check webhooks really come from Meta |
| `WA_VERIFY_TOKEN` | Any long random text; typed again in the Meta app's webhook settings |
| `WA_LOGIN_TEMPLATE` | Name of the approved authentication template, e.g. `orbelis_login_code` |
| `ANTHROPIC_API_KEY` | For the assistant's replies (`claude-opus-5-6` by default, `AGENT_MODEL` to change) |
| `SESSION_SECRET` | 32+ random characters |
| `OWNER_PHONE` | The number typed on the sign-in page (may be the Orbelis number) |
| `OWNER_EMAIL` | Where sign-in codes and "needs you" emails go |
| `OWNER_WHATSAPP` | Optional second phone for WhatsApp codes; must not be the Orbelis number |
| `WA_BUSINESS_PHONE` | The Orbelis WhatsApp number, so `OWNER_WHATSAPP` can be checked against it |
| `RESEND_API_KEY`, `MAIL_FROM` | Email through Resend from `mail.orbelis.co` (already verified for BeatBook) |

## Going live, in order (each step waits for Shakir's yes)

1. **Put it online (free workers.dev address, no DNS change).** Done 1 Jan 2027: the Cloudflare Worker `orbelis-sales-agent` builds from this folder on every push to its production branch (Workers Builds, root `agents/sales-agent`, build `npm ci`, deploy `npx wrangler deploy`), with its own D1 database `orbelis-sales-agent`. Switch the production branch to `main` once this is merged. To deploy by hand instead: `OWNER_PHONE=... OWNER_EMAIL=... npm run deploy` where wrangler is signed in to the Orbelis Cloudflare account. It creates the D1 database and tables, uploads the Worker and makes `SESSION_SECRET`. Until Meta is connected it runs in waiting mode: sign-in and the inbox work, nothing can be sent, and `/health` lists what is still to set.
2. **Sign-in email.** In Resend make a send-only key and paste it as the secret `RESEND_API_KEY` (Cloudflare > Workers > orbelis-sales-agent > Settings > Variables and Secrets).
3. **Meta test number.** Orbelis's own Meta Business portfolio, then a Business-type developer app with WhatsApp added. From WhatsApp > API Setup copy the temporary access token (`WA_TOKEN`) and the test number's Phone number ID (`WA_PHONE_NUMBER_ID`); from App settings > Basic copy the App secret (`WA_APP_SECRET`). Make up a long random `WA_VERIFY_TOKEN`. Paste all four as secrets. Then in WhatsApp > Configuration set the callback URL to `<address>/webhook` with the same verify token, and subscribe to the `messages` field. Add up to 5 of your own numbers as test recipients and message the test number.
4. **Claude key.** `ANTHROPIC_API_KEY` with a monthly spending limit. Without it every message gets the holding reply and is flagged for Shakir.
5. Later: a permanent system-user token instead of the temporary one, the authentication template if a second phone should get WhatsApp codes, and the `admin.orbelis.co` route.
6. Only after the test number works and Shakir says yes: move +91 75105 33289 (see the plan doc for what is lost and how).

## Files

    config/orbelis.json   what the assistant may say, its fixed replies, what it must never say
    src/agent.js          what happens on each message and each inbox action
    src/rules.js          the rules, as code
    src/brain.js          the model call (structured JSON answer)
    src/sample-brain.js   keyword answers for the demo and tests
    src/whatsapp.js       Meta Cloud API: webhook signature, reading, sending
    src/auth.js           sign-in by one-time code
    src/store.js          leads, messages, drafts, codes (D1 or local SQLite)
    src/app.js            web routes: webhook, sign-in, inbox API, simulator
    src/pages.js          the inbox, sign-in and simulator pages
    src/worker.js         Cloudflare entry;  src/local.js  local server
    src/schema.sql        the database (src/schema.js is the same SQL for the Worker)
    test/agent.test.js    38 tests
    scripts/deploy.mjs    one-command deploy to Cloudflare
