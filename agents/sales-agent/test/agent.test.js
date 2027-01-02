// The whole flow, end to end: signed webhooks in, WhatsApp replies out (to a
// fake), the inbox API, and sign-in by one-time code. No network, no key.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { d1 } from '../src/local.js'
import { createStore } from '../src/store.js'
import { createAgent } from '../src/agent.js'
import { createApp } from '../src/app.js'
import { fakeWhatsApp, sign } from '../src/whatsapp.js'
import { sampleBrain } from '../src/sample-brain.js'
import { checkReply } from '../src/rules.js'
import { build } from '../src/config.js'
import { SIMULATOR_JS } from '../src/pages.js'
import { APP_JS as INBOX_JS, inboxPage } from '../src/inbox-ui.js'
import biz from '../config/orbelis.json' with { type: 'json' }

const SECRET = 'test-app-secret'
const OWNER = '919811111111'

function setup({ brain = sampleBrain(), mode = 'auto', replyDelayMs = 0, now, senders, extra = {} } = {}) {
  const db = d1()
  const clock = { t: now ?? Date.now() }
  const store = createStore(db, { now: () => new Date(clock.t) })
  const wa = fakeWhatsApp()
  const notes = []
  const codes = []
  const agent = createAgent({ biz, store, wa, brain, mode, replyDelayMs, notify: async (l, r) => notes.push(r), log: { error() {} } })
  const codeSenders = senders ?? { email: async (to, code) => codes.push({ via: 'email', to, code }) }
  const config = { mode, transportName: 'test', appSecret: SECRET, verifyToken: 'verify-me', phoneNumberId: 'PN1', sessionSecret: 's'.repeat(40), ownerEmails: ['owner@example.com', 'second@example.com'], ownerEmail: 'owner@example.com', secureCookies: false, ...extra }
  const app = createApp({ config, store, agent, codeSenders, log: { error() {} } })
  return { db, store, wa, agent, app, notes, codes, clock }
}

function payload(from, message, name = 'Test') {
  return JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: 'W', changes: [{ field: 'messages', value: { metadata: { phone_number_id: 'PN1' }, contacts: [{ wa_id: from, profile: { name } }], messages: [message] } }] }] })
}
let n = 0
const text = (from, body) => ({ from, id: `wamid.T${n++}`, timestamp: '1', type: 'text', text: { body } })

async function post(app, body, { inline = true } = {}) {
  const req = new Request('http://x/webhook', { method: 'POST', body, headers: { 'X-Hub-Signature-256': await sign(SECRET, body) } })
  return app(req, { inline })
}
const say = (ctx, from, body) => post(ctx.app, payload(from, text(from, body)))

const startLogin = (ctx, email) => ctx.app(new Request('http://x/login/start', { method: 'POST', body: new URLSearchParams({ email }) }))
async function signIn(ctx, email = ' Owner@Example.com ') {
  const start = await startLogin(ctx, email)
  const challenge = start.headers.get('set-cookie').split(';')[0]
  const code = ctx.codes.at(-1).code
  const done = await ctx.app(new Request('http://x/login/verify', { method: 'POST', headers: { Cookie: challenge }, body: new URLSearchParams({ code }) }))
  assert.equal(done.status, 303)
  return done.headers.getSetCookie().find((c) => c.startsWith('orbelis_inbox=')).split(';')[0]
}
const apiCall = (ctx, cookie, path, method = 'GET', body) =>
  ctx.app(new Request(`http://x${path}`, { method, headers: { Cookie: cookie, 'Content-Type': 'application/json', 'X-Orbelis': '1' }, body: body ? JSON.stringify(body) : undefined }))

// ---- Webhook ----

test('Meta can verify the webhook address, and unsigned posts are refused', async () => {
  const { app } = setup()
  const ok = await app(new Request('http://x/webhook?hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=42'))
  assert.equal(await ok.text(), '42')
  assert.equal((await app(new Request('http://x/webhook?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=42'))).status, 403)
  const bad = await app(new Request('http://x/webhook', { method: 'POST', body: '{}', headers: { 'X-Hub-Signature-256': 'sha256=00' } }), { inline: true })
  assert.equal(bad.status, 401)
})

test('a new enquiry gets an answer that says it is the assistant, and becomes a lead', async () => {
  const ctx = setup()
  await say(ctx, '919800000001', 'Hi, I need a website for my bakery')
  assert.equal(ctx.wa.sent.length, 1)
  assert.match(ctx.wa.sent[0].text, /Orbelis's assistant/)
  const lead = await ctx.store.lead('919800000001')
  assert.equal(lead.need, 'website')
  assert.equal(lead.profile_name, 'Test')
  assert.equal(lead.stage, 'talking')
})

test('the same webhook twice gets one reply', async () => {
  const ctx = setup()
  const body = payload('919800000002', text('919800000002', 'hello'))
  await post(ctx.app, body)
  await post(ctx.app, body)
  assert.equal(ctx.wa.sent.length, 1)
  assert.equal((await ctx.store.messages('919800000002')).filter((m) => m.direction === 'in').length, 1)
})

test('three quick messages get one reply, written after the last', async () => {
  const calls = []
  const brain = async ({ messages }) => { calls.push(messages.filter((m) => m.direction === 'in').length); return { reply: 'Thanks. What does the business do?', used_only_orbelis_facts: true, needs_owner: false, handover_reason: '', stage: 'talking', summary: '', lead: {} } }
  const ctx = setup({ brain, replyDelayMs: 40 })
  await Promise.all([say(ctx, '919800000003', 'hi'), say(ctx, '919800000003', 'i want an app'), say(ctx, '919800000003', 'for billing')])
  assert.equal(ctx.wa.sent.length, 1)
  assert.deepEqual(calls, [3])
})

test('a qualified lead is told a person will follow up, and Shakir is told once', async () => {
  const ctx = setup()
  await say(ctx, '919800000004', 'I have a bakery in Edappal and want a website')
  const lead = await ctx.store.lead('919800000004')
  assert.equal(lead.stage, 'qualified')
  assert.equal(lead.needs_owner, 1)
  assert.match(ctx.wa.sent[0].text, /person at Orbelis will reply/)
  await say(ctx, '919800000004', 'Evenings are best')
  assert.equal(ctx.notes.length, 1)
})

// ---- Rules in code ----

const answer = (reply, extra = {}) => async () => ({ reply, used_only_orbelis_facts: true, needs_owner: false, handover_reason: '', stage: 'talking', summary: '', lead: {}, ...extra })

for (const [name, reply, why] of [
  ['a price', 'A website like that is about Rs 25,000.', /price/],
  ['a price in words', 'Usually around 30k for that.', /price/],
  ['"I" instead of "we"', 'I can build that for you.', /"we"/],
  ['SEO', 'We will also do SEO for you.', /SEO/],
  ['a free consultation push', 'Book a free consultation with us!', /free consultation/],
  ['team talk', 'Our founder will call you.', /who works/],
  ['an outside link', 'See https://example.com for ideas.', /link/],
  ['someone else\'s number', 'Call 98470 12345 for details.', /phone number/],
]) {
  test(`a reply with ${name} is held for Shakir, and the customer still hears from us`, async () => {
    const ctx = setup({ brain: answer(reply) })
    await say(ctx, '919800000010', 'Tell me more')
    const { draft } = await (await apiCall(ctx, await signIn(ctx), '/api/leads/919800000010')).json()
    assert.equal(draft.reply, reply)
    assert.ok(draft.reasons.some((r) => why.test(r)), draft.reasons.join(' | '))
    assert.equal(ctx.wa.sent.length, 1)
    assert.match(ctx.wa.sent[0].text, /person at Orbelis will reply/)
    assert.doesNotMatch(ctx.wa.sent[0].text, /25,000|30k|SEO|founder|example\.com/)
    assert.equal((await ctx.store.lead('919800000010')).needs_owner, 1)
  })
}

test('a reply that claims to be a person never goes out as written', () => {
  for (const r of ["I'm Priya from Orbelis", 'We are real people, not a bot', 'This is not a bot.', 'Sure, will do\n- Rahul']) {
    const c = checkReply(biz, 'hi', { reply: r, needs_owner: false })
    assert.equal(c.reply, biz.handover_reply, r)
    assert.ok(c.needsOwner)
  }
  assert.equal(checkReply(biz, 'hi', { reply: 'Yes, this is Orbelis\'s assistant. A person reads every chat.', needs_owner: false }).flags.length, 0)
  assert.equal(checkReply(biz, 'hi', { reply: 'You can see our work on orbelis.co.', needs_owner: false }).flags.length, 0)
})

test('urgent words get the fixed urgent reply at once, without the model', async () => {
  let called = false
  const ctx = setup({ brain: async () => { called = true; return {} } })
  await say(ctx, '919800000011', 'Our website is down!!')
  assert.equal(called, false)
  assert.match(ctx.wa.sent[0].text, /flagged it right away/)
  assert.match(ctx.wa.sent[0].text, /\+91 75105 33289/)
  assert.equal((await ctx.store.lead('919800000011')).needs_owner, 1)
})

test('a voice note gets an honest reply and goes to Shakir', async () => {
  const ctx = setup()
  await post(ctx.app, payload('919800000012', { from: '919800000012', id: 'wamid.V1', timestamp: '1', type: 'audio', audio: { id: 'a' } }))
  assert.match(ctx.wa.sent[0].text, /can't open voice notes/)
  assert.match((await ctx.store.lead('919800000012')).owner_reason, /voice note/)
})

test('if the model fails, the customer gets the holding reply and Shakir is asked', async () => {
  const ctx = setup({ brain: async () => { throw new Error('overloaded') } })
  await say(ctx, '919800000013', 'hello')
  assert.match(ctx.wa.sent[0].text, /Orbelis's assistant[\s\S]*person at Orbelis will reply/)
  assert.match((await ctx.store.lead('919800000013')).owner_reason, /overloaded/)
})

test('a holding reply is not repeated message after message', async () => {
  const ctx = setup({ brain: async () => { throw new Error('down') } })
  await say(ctx, '919800000014', 'hello')
  await say(ctx, '919800000014', 'anyone there?')
  assert.equal(ctx.wa.sent.length, 1)
})

test('drafts mode holds every reply for Shakir', async () => {
  const ctx = setup({ mode: 'drafts' })
  await say(ctx, '919800000015', 'Need an app')
  assert.equal(ctx.wa.sent.length, 1)
  assert.match(ctx.wa.sent[0].text, /person at Orbelis will reply/)
  assert.ok(await ctx.store.pendingDraft('919800000015'))
})

test('a message that WhatsApp refuses shows as failed and flags the chat', async () => {
  const ctx = setup()
  ctx.wa.sendText = async () => { throw new Error('Recipient not on WhatsApp') }
  await say(ctx, '919800000016', 'hi')
  const [, out] = await ctx.store.messages('919800000016')
  assert.equal(out.status, 'failed')
  assert.match((await ctx.store.lead('919800000016')).owner_reason, /could not be sent/)
})

test('delivery ticks only move forward', async () => {
  const ctx = setup()
  await say(ctx, '919800000017', 'hi')
  const id = ctx.wa.sent[0].id
  const tick = (status) => post(ctx.app, JSON.stringify({ entry: [{ changes: [{ field: 'messages', value: { metadata: { phone_number_id: 'PN1' }, statuses: [{ id, status }] } }] }] }))
  await tick('read')
  await tick('delivered')
  assert.equal((await ctx.store.messages('919800000017')).at(-1).status, 'read')
})

test('messages for another number on the same Meta app are ignored', async () => {
  const ctx = setup()
  const body = JSON.stringify({ entry: [{ changes: [{ field: 'messages', value: { metadata: { phone_number_id: 'OTHER' }, contacts: [], messages: [text('919800000018', 'hi')] } }] }] })
  await post(ctx.app, body)
  assert.equal(ctx.wa.sent.length, 0)
})

// ---- Shakir in the inbox ----

test('the inbox needs sign-in, and changes need the inbox header', async () => {
  const ctx = setup()
  assert.equal((await ctx.app(new Request('http://x/api/leads'))).status, 401)
  assert.equal((await ctx.app(new Request('http://x/inbox'))).headers.get('location'), '/login')
  const cookie = await signIn(ctx)
  assert.equal((await apiCall(ctx, cookie, '/api/leads')).status, 200)
  const noHeader = await ctx.app(new Request('http://x/api/leads/919800000001', { method: 'PATCH', headers: { Cookie: cookie }, body: '{}' }))
  assert.equal(noHeader.status, 403)
})

test('Shakir replies from the inbox; the assistant then waits in that chat', async () => {
  const ctx = setup()
  await say(ctx, '919800000020', 'I need an app for my shop')
  const cookie = await signIn(ctx)
  const r = await apiCall(ctx, cookie, '/api/leads/919800000020/reply', 'POST', { text: 'Hi, Orbelis here. Can we call you at 5?' })
  assert.equal(r.status, 200)
  assert.equal(ctx.wa.sent.at(-1).text, 'Hi, Orbelis here. Can we call you at 5?')
  const before = ctx.wa.sent.length
  await say(ctx, '919800000020', 'Yes 5 is fine')
  assert.equal(ctx.wa.sent.length, before, 'assistant must not talk over Shakir')
  assert.equal((await ctx.store.lead('919800000020')).needs_owner, 1)
  // He turns it back on.
  await apiCall(ctx, cookie, '/api/leads/919800000020', 'PATCH', { resume_ai: true })
  await say(ctx, '919800000020', 'Also how much will it cost?')
  assert.equal(ctx.wa.sent.length, before + 1)
})

test('after 24 hours the inbox explains WhatsApp only allows a template', async () => {
  const ctx = setup()
  await say(ctx, '919800000021', 'hi')
  ctx.clock.t += 25 * 3600_000
  const cookie = await signIn(ctx)
  const r = await apiCall(ctx, cookie, '/api/leads/919800000021/reply', 'POST', { text: 'Hello again' })
  assert.equal(r.status, 409)
  assert.match((await r.json()).error, /24 hours/)
})

test('Shakir can send a held draft as is, edit it, or skip it', async () => {
  const ctx = setup({ brain: answer('Around Rs 20,000.') })
  await say(ctx, '919800000022', 'price?')
  const cookie = await signIn(ctx)
  const { draft } = await (await apiCall(ctx, cookie, '/api/leads/919800000022')).json()
  const sent = await apiCall(ctx, cookie, `/api/drafts/${draft.id}`, 'POST', { action: 'send', text: 'We quote every project to what you need. What does the business do?' })
  assert.equal(sent.status, 200)
  assert.equal(ctx.wa.sent.at(-1).text, 'We quote every project to what you need. What does the business do?')
  const again = await apiCall(ctx, cookie, `/api/drafts/${draft.id}`, 'POST', { action: 'send' })
  assert.equal(again.status, 409)
})

test('lead details and stage can be edited, and bad stages are refused', async () => {
  const ctx = setup()
  await say(ctx, '919800000023', 'hello')
  const cookie = await signIn(ctx)
  const ok = await apiCall(ctx, cookie, '/api/leads/919800000023', 'PATCH', { stage: 'won', business: 'Anu Bakes', notes: 'Wants it before Onam' })
  const { lead } = await ok.json()
  assert.equal(lead.stage, 'won')
  assert.equal(lead.business, 'Anu Bakes')
  assert.equal((await apiCall(ctx, cookie, '/api/leads/919800000023', 'PATCH', { stage: 'deleted' })).status, 400)
  // The assistant never moves a lead backwards.
  await ctx.store.learn('919800000023', { stage: 'talking' })
  assert.equal((await ctx.store.lead('919800000023')).stage, 'won')
})

test('customer text is never put on the page as HTML', () => {
  assert.doesNotMatch(INBOX_JS, /innerHTML|outerHTML|insertAdjacentHTML|document\.write/)
  assert.doesNotMatch(SIMULATOR_JS, /innerHTML|outerHTML|insertAdjacentHTML|document\.write/)
})

// ---- Sign-in by one-time code ----

test('sign-in: an allowed email gets a code at that address, and it works once', async () => {
  const ctx = setup()
  const cookie = await signIn(ctx)
  assert.match(cookie, /^orbelis_inbox=/)
  assert.deepEqual(ctx.codes.map((c) => [c.via, c.to]), [['email', 'owner@example.com']])
  // The second allowed address gets its own code, at its own address.
  await signIn(ctx, 'second@example.com')
  assert.equal(ctx.codes.at(-1).to, 'second@example.com')
  const page = await (await ctx.app(new Request('http://x/login'))).text()
  assert.match(page, /type="email"/)
  assert.match(page, /email you a one-time code/)
  assert.doesNotMatch(page, /WhatsApp|password"|owner@example\.com|second@example\.com/)
})

test('sign-in: any other address sees the same pages, gets nothing, and no code works', async () => {
  const ctx = setup()
  const r = await startLogin(ctx, 'someone@example.com')
  assert.equal(r.status, 303)
  assert.equal(r.headers.get('location'), '/login?step=code')
  assert.equal(ctx.codes.length, 0)
  const challenge = r.headers.get('set-cookie').split(';')[0]
  const strangerNew = await (await ctx.app(new Request('http://x/login/email', { method: 'POST', headers: { Cookie: challenge }, body: new URLSearchParams() }))).text()
  assert.equal(ctx.codes.length, 0)
  const strangerPage = await (await ctx.app(new Request('http://x/login?step=code', { headers: { Cookie: challenge } }))).text()
  const owner = await startLogin(ctx, 'owner@example.com')
  assert.equal(owner.headers.get('location'), '/login?step=code')
  const ownerCookie = owner.headers.get('set-cookie').split(';')[0]
  assert.equal(strangerPage, await (await ctx.app(new Request('http://x/login?step=code', { headers: { Cookie: ownerCookie } }))).text())
  assert.equal(strangerNew, await (await ctx.app(new Request('http://x/login/email', { method: 'POST', headers: { Cookie: ownerCookie }, body: new URLSearchParams() }))).text())
  assert.ok(ctx.codes.every((c) => c.to === 'owner@example.com'))
  const v = await ctx.app(new Request('http://x/login/verify', { method: 'POST', headers: { Cookie: challenge }, body: new URLSearchParams({ code: '123456' }) }))
  assert.equal(v.status, 401)
})

test('sign-in: a code cannot be used twice, and five wrong tries end it', async () => {
  const ctx = setup()
  const start = await startLogin(ctx, 'owner@example.com')
  const challenge = start.headers.get('set-cookie').split(';')[0]
  const code = ctx.codes.at(-1).code
  const wrong = code === '000000' ? '111111' : '000000'
  const verify = (c) => ctx.app(new Request('http://x/login/verify', { method: 'POST', headers: { Cookie: challenge }, body: new URLSearchParams({ code: c }) }))
  for (let i = 0; i < 5; i++) assert.equal((await verify(wrong)).status, 401)
  assert.equal((await verify(code)).status, 401, 'the right code must not work after 5 wrong tries')

  const ctx2 = setup()
  const s2 = await startLogin(ctx2, 'owner@example.com')
  const ch2 = s2.headers.get('set-cookie').split(';')[0]
  const c2 = ctx2.codes.at(-1).code
  const v = (c) => ctx2.app(new Request('http://x/login/verify', { method: 'POST', headers: { Cookie: ch2 }, body: new URLSearchParams({ code: c }) }))
  assert.equal((await v(c2)).status, 303)
  assert.equal((await v(c2)).status, 401)
})

test('sign-in: codes end after 5 minutes, and the page says so', async () => {
  const ctx = setup()
  const start = await startLogin(ctx, 'owner@example.com')
  const challenge = start.headers.get('set-cookie').split(';')[0]
  const page = await (await ctx.app(new Request('http://x/login?step=code', { headers: { Cookie: challenge } }))).text()
  assert.match(page, /ends after 5 minutes/)
  assert.match(page, /may land in Spam/)
  const code = ctx.codes.at(-1).code
  ctx.clock.t += 6 * 60_000
  const v = await ctx.app(new Request('http://x/login/verify', { method: 'POST', headers: { Cookie: challenge }, body: new URLSearchParams({ code }) }))
  assert.equal(v.status, 401)
})

test('sign-in: "Send a new code" goes to the same address and the old code stops working', async () => {
  const ctx = setup()
  const start = await startLogin(ctx, 'second@example.com')
  const challenge = start.headers.get('set-cookie').split(';')[0]
  await ctx.app(new Request('http://x/login/email', { method: 'POST', headers: { Cookie: challenge }, body: new URLSearchParams() }))
  assert.deepEqual(ctx.codes.map((c) => c.to), ['second@example.com', 'second@example.com'])
  const [first, second] = ctx.codes.map((c) => c.code)
  const old = await ctx.app(new Request('http://x/login/verify', { method: 'POST', headers: { Cookie: challenge }, body: new URLSearchParams({ code: first === second ? 'x' : first }) }))
  assert.equal(old.status, 401, 'the first code stops working once a new one is sent')
  const ok = await ctx.app(new Request('http://x/login/verify', { method: 'POST', headers: { Cookie: challenge }, body: new URLSearchParams({ code: second }) }))
  assert.equal(ok.status, 303)
})

test('sign-in: if the email fails to send, no code can work and the failure is logged', async () => {
  const errors = []
  const ctx = setup()
  const app = createApp({ config: { ownerEmails: ['owner@example.com'], sessionSecret: 's'.repeat(40), secureCookies: false }, store: ctx.store, agent: ctx.agent, codeSenders: { email: async () => { throw new Error('Resend 403') } }, log: { error: (m) => errors.push(m) } })
  const r = await app(new Request('http://x/login/start', { method: 'POST', body: new URLSearchParams({ email: 'owner@example.com' }) }))
  assert.equal(r.status, 303)
  assert.match(errors.join(' '), /code email failed: Resend 403/)
  const row = await ctx.db.prepare('SELECT real, channel, sent_to FROM login_codes').first()
  assert.deepEqual({ ...row }, { real: 0, channel: '', sent_to: '' })
})

test('sign-in: asking for codes again and again is limited', async () => {
  const ctx = setup()
  for (let i = 0; i < 6; i++) await startLogin(ctx, 'owner@example.com')
  assert.equal(ctx.codes.length, 3, 'three from one address')
  const fromIp = (ip) => ctx.app(new Request('http://x/login/start', { method: 'POST', headers: { 'CF-Connecting-IP': ip }, body: new URLSearchParams({ email: 'owner@example.com' }) }))
  for (let i = 0; i < 4; i++) await fromIp(`10.0.0.${i}`)
  assert.equal(ctx.codes.length, 4, 'four in 15 minutes for everyone together')
})

test('sign-in: a new code does not give more guesses, and only twice per sign-in', async () => {
  const ctx = setup()
  const start = await startLogin(ctx, 'owner@example.com')
  const challenge = start.headers.get('set-cookie').split(';')[0]
  const verify = (code) => ctx.app(new Request('http://x/login/verify', { method: 'POST', headers: { Cookie: challenge }, body: new URLSearchParams({ code }) }))
  const resend = () => ctx.app(new Request('http://x/login/email', { method: 'POST', headers: { Cookie: challenge }, body: new URLSearchParams() }))
  for (let i = 0; i < 3; i++) assert.equal((await verify('00000000')).status, 401)
  await resend(); await resend(); await resend()
  assert.equal(ctx.codes.length, 3, 'the first code and two new ones, not a third')
  assert.equal((await verify('00000000')).status, 401)
  assert.equal((await verify('00000000')).status, 401)
  // Five wrong tries in all: even the right code no longer works.
  assert.equal((await verify(ctx.codes.at(-1).code)).status, 401)
})

test('sign-in: 10 code emails a day per address, and filling one address never blocks the other', async () => {
  const ctx = setup()
  for (let i = 0; i < 30; i++) {
    await ctx.app(new Request('http://x/login/start', { method: 'POST', headers: { 'CF-Connecting-IP': `10.1.${i}.1` }, body: new URLSearchParams({ email: 'owner@example.com' }) }))
    ctx.clock.t += 16 * 60_000
  }
  assert.equal(ctx.codes.length, 10)
  // A stranger used up the first address; the second still gets its code and can sign in.
  const cookie = await signIn(ctx, 'second@example.com')
  assert.equal((await apiCall(ctx, cookie, '/api/home')).status, 200)
  assert.equal(ctx.codes.at(-1).to, 'second@example.com')
})

test('settings: the allowed sign-in emails come from OWNER_EMAIL; real mode needs every secret and a way to send codes', () => {
  const realEnv = { WA_TOKEN: 't', WA_PHONE_NUMBER_ID: 'p', WA_APP_SECRET: 'a', WA_VERIFY_TOKEN: 'v', SESSION_SECRET: 'x'.repeat(40) }
  assert.throws(() => build(realEnv, { db: d1() }), /RESEND_API_KEY and OWNER_EMAIL/)
  const two = build({ ...realEnv, RESEND_API_KEY: 'r', OWNER_EMAIL: 'Hello@Example.com, me@example.org;bad-address', ANTHROPIC_API_KEY: 'k' }, { db: d1() })
  assert.deepEqual(two.config.ownerEmails, ['hello@example.com', 'me@example.org'])
  assert.equal(two.config.ownerEmail, 'hello@example.com')
  assert.throws(() => build({ WA_TOKEN: 't', WA_PHONE_NUMBER_ID: 'p', SESSION_SECRET: 'x'.repeat(40) }, { db: d1() }), /Missing setting WA_APP_SECRET/)
  // Online before Meta is connected: it starts, says what is still to set (names only), and the webhook refuses posts.
  const waiting = build({ SESSION_SECRET: 'x'.repeat(40) }, { db: d1(), simulatorAllowed: false })
  assert.equal(waiting.config.transportName, 'not_connected')
  assert.ok(waiting.config.missing.includes('WA_TOKEN') && waiting.config.missing.includes('RESEND_API_KEY'))
  assert.equal(waiting.simulator, null)
})

test('the Worker uses the same database schema as schema.sql', async () => {
  const { readFileSync } = await import('node:fs')
  const { default: js } = await import('../src/schema.js')
  assert.equal(js, readFileSync(new URL('../src/schema.sql', import.meta.url), 'utf8'))
})

test('the sign-in email shows the code big, says when it ends, and links only to orbelis.co', async () => {
  const { codeEmail } = await import('../src/email.js')
  const m = codeEmail('482913')
  assert.equal(m.subject, '482 913 is your Orbelis inbox code')
  assert.match(m.html, /482 913/)
  assert.match(m.text, /482 913/)
  assert.match(m.text, /ends in 5 minutes/)
  const links = [...m.html.matchAll(/href="([^"]+)"/g)].map((x) => x[1])
  assert.deepEqual(links, ['https://orbelis.co'])
  assert.doesNotMatch(m.html, /<img/)
})

test('a lead added by hand shows in the list, takes a next step, and refuses WhatsApp replies', async () => {
  const ctx = setup()
  const cookie = await signIn(ctx)
  const bad = await apiCall(ctx, cookie, '/api/leads', 'POST', { name: '' })
  assert.equal(bad.status, 400)
  const r = await apiCall(ctx, cookie, '/api/leads', 'POST', { name: 'Walk-in bakery', contact: '+91 98 7654', need: 'website', source: 'manual', notes: 'Met at the shop' })
  assert.equal(r.status, 201)
  const { lead } = await r.json()
  assert.equal(lead.source, 'manual')
  assert.equal(lead.stage, 'new')
  const list = await (await apiCall(ctx, cookie, '/api/leads?stage=')).json()
  assert.ok(list.leads.some(l => l.id === lead.id))
  const p = await apiCall(ctx, cookie, `/api/leads/${lead.id}`, 'PATCH', { next_step: 'Send the quote', next_due: '2027-01-05', stage: 'quoted' })
  const updated = (await p.json()).lead
  assert.equal(updated.next_step, 'Send the quote')
  assert.equal(updated.stage, 'quoted')
  assert.equal((await apiCall(ctx, cookie, `/api/leads/${lead.id}`, 'PATCH', { next_due: 'soon' })).status, 400)
  const reply = await apiCall(ctx, cookie, `/api/leads/${lead.id}/reply`, 'POST', { text: 'Hello' })
  assert.equal(reply.status, 400)
  assert.equal(ctx.wa.sent.length, 0)
})

test('tasks can be added, ticked, listed per lead and deleted, and due ones show on Home', async () => {
  const ctx = setup()
  const cookie = await signIn(ctx)
  const { lead } = await (await apiCall(ctx, cookie, '/api/leads', 'POST', { name: 'Tailor shop' })).json()
  assert.equal((await apiCall(ctx, cookie, '/api/tasks', 'POST', { text: '' })).status, 400)
  assert.equal((await apiCall(ctx, cookie, '/api/tasks', 'POST', { text: 'x', lead_id: 'nosuchlead1' })).status, 404)
  const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10)
  const t1 = (await (await apiCall(ctx, cookie, '/api/tasks', 'POST', { text: 'Call them back', due_date: today, lead_id: lead.id })).json()).task
  await apiCall(ctx, cookie, '/api/tasks', 'POST', { text: 'Tidy the price list' })
  const forLead = await (await apiCall(ctx, cookie, `/api/tasks?view=all&lead=${lead.id}`)).json()
  assert.equal(forLead.tasks.length, 1)
  assert.equal(forLead.tasks[0].lead_name, 'Tailor shop')
  let home = await (await apiCall(ctx, cookie, '/api/home')).json()
  assert.equal(home.dueTasks.length, 1)
  assert.ok(home.fresh.some(l => l.id === lead.id))
  assert.equal(home.totalLeads, 1)
  await apiCall(ctx, cookie, `/api/tasks/${t1.id}`, 'PATCH', { done: true })
  home = await (await apiCall(ctx, cookie, '/api/home')).json()
  assert.equal(home.dueTasks.length, 0)
  assert.equal((await (await apiCall(ctx, cookie, '/api/tasks?view=done')).json()).tasks.length, 1)
  assert.equal((await apiCall(ctx, cookie, `/api/tasks/${t1.id}`, 'DELETE')).status, 200)
  assert.equal((await (await apiCall(ctx, cookie, '/api/tasks?view=all')).json()).tasks.length, 1)
})

test('the new inbox has no inline styles or scripts, so the page rules allow it', () => {
  const page = inboxPage()
  assert.doesNotMatch(page, / style=/)
  assert.doesNotMatch(page, /<script>/)
  assert.doesNotMatch(page, /onclick=/)
})

test('a quote saves with its total, moves the lead on, and becomes one invoice when accepted', async () => {
  const ctx = setup()
  const cookie = await signIn(ctx)
  const { lead } = await (await apiCall(ctx, cookie, '/api/leads', 'POST', { name: 'Bakery owner', business: 'Test Bakes' })).json()
  assert.equal((await apiCall(ctx, cookie, '/api/quotes', 'POST', { advance_pct: 120 })).status, 400)
  const body = { lead_id: lead.id, client_name: 'Bakery owner', client_business: 'Test Bakes', title: 'Website', items: [{ title: 'Site', amount: 20000 }, { title: 'Order button', amount: 4000 }, { title: '', amount: 0 }], extras: [{ title: 'Domain', pre: 'About', amount: 1000, suf: 'a year' }], currency: 'INR', valid_days: 14, advance_pct: 50, quote_date: '2027-01-02' }
  const q = (await (await apiCall(ctx, cookie, '/api/quotes', 'POST', body)).json()).quote
  assert.equal(q.number, 'Q-2027-001')
  assert.equal(q.total, 24000)
  assert.equal(q.items.length, 2)
  const q2 = (await (await apiCall(ctx, cookie, '/api/quotes', 'POST', { ...body, quote_date: '2027-01-03' })).json()).quote
  assert.equal(q2.number, 'Q-2027-002')
  await apiCall(ctx, cookie, `/api/quotes/${q2.id}`, 'DELETE')

  await apiCall(ctx, cookie, `/api/quotes/${q.id}/status`, 'POST', { status: 'sent' })
  assert.equal((await ctx.store.lead(lead.id)).stage, 'quoted')
  let money = await (await apiCall(ctx, cookie, '/api/money')).json()
  assert.deepEqual(money.summary.quotesOut.INR, { n: 1, amount: 24000 })

  const acc = await (await apiCall(ctx, cookie, `/api/quotes/${q.id}/status`, 'POST', { status: 'accepted' })).json()
  assert.ok(acc.invoiceId)
  await apiCall(ctx, cookie, `/api/quotes/${q.id}/status`, 'POST', { status: 'accepted' })
  assert.equal((await ctx.store.lead(lead.id)).stage, 'won')
  money = await (await apiCall(ctx, cookie, '/api/money')).json()
  assert.equal(money.invoices.length, 1)
  assert.equal(money.summary.owed.INR, 24000)
  assert.equal((await apiCall(ctx, cookie, `/api/quotes/${q.id}`, 'PUT', body)).status, 409)
  assert.equal((await apiCall(ctx, cookie, `/api/quotes/${q.id}`, 'DELETE')).status, 409)

  const inv = money.invoices[0].id
  assert.equal((await apiCall(ctx, cookie, `/api/invoices/${inv}/payments`, 'POST', { amount: 30000 })).status, 400)
  const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10)
  await apiCall(ctx, cookie, `/api/invoices/${inv}/payments`, 'POST', { amount: 12000, paid_on: today, note: 'UPI' })
  money = await (await apiCall(ctx, cookie, '/api/money')).json()
  assert.equal(money.summary.owed.INR, 12000)
  assert.equal(money.summary.received.INR, 12000)
  assert.equal(money.invoices[0].paid, 12000)
})

test('the quote and invoice print pages need sign-in and show the quote', async () => {
  const ctx = setup()
  const cookie = await signIn(ctx)
  const q = (await (await apiCall(ctx, cookie, '/api/quotes', 'POST', { client_name: 'A <b>client</b>', title: 'Website', items: [{ title: 'Site', amount: 15000 }], advance_pct: 50, quote_date: '2027-01-02' })).json()).quote
  const out = await ctx.app(new Request(`http://x/quotes/${q.id}/print`))
  assert.equal(out.status, 303)
  const page = await (await ctx.app(new Request(`http://x/quotes/${q.id}/print`, { headers: { Cookie: cookie } }))).text()
  assert.match(page, /Q-2027-001/)
  assert.match(page, /15,000/)
  assert.match(page, /50% advance to start, 50% on delivery/)
  assert.match(page, /A &lt;b&gt;client&lt;\/b&gt;/)
  assert.doesNotMatch(page, / style=|<script>/)
  assert.doesNotMatch(page, /SEO|GEO|free consultation/i)
})

test('clients start with the three named clients, with unknowns left empty, and show what they owe', async () => {
  const ctx = setup()
  const cookie = await signIn(ctx)
  let { clients } = await (await apiCall(ctx, cookie, '/api/clients')).json()
  assert.deepEqual(clients.map(c => c.name), ['Holytouch', 'Safari Typing', 'Sea Shark'])
  const sea = clients.find(c => c.name === 'Sea Shark')
  assert.equal(sea.status, '')
  assert.equal(sea.next_step, '')
  assert.deepEqual(sea.owed, {})
  assert.equal((await apiCall(ctx, cookie, `/api/clients/${sea.id}`, 'PATCH', { status: 'famous' })).status, 400)
  await apiCall(ctx, cookie, `/api/clients/${sea.id}`, 'PATCH', { status: 'in_progress', next_step: 'Send the design' })
  await apiCall(ctx, cookie, '/api/tasks', 'POST', { text: 'Ask for photos', client: 'Sea Shark' })
  const q = (await (await apiCall(ctx, cookie, '/api/quotes', 'POST', { client_name: 'Sea Shark', items: [{ title: 'Site', amount: 800 }], currency: 'AED' })).json()).quote
  await apiCall(ctx, cookie, `/api/quotes/${q.id}/status`, 'POST', { status: 'accepted' })
  clients = (await (await apiCall(ctx, cookie, '/api/clients')).json()).clients
  const after = clients.find(c => c.name === 'Sea Shark')
  assert.equal(after.status, 'in_progress')
  assert.deepEqual(after.owed, { AED: 800 })
  assert.equal(after.open_tasks, 1)
  assert.equal((await (await apiCall(ctx, cookie, '/api/tasks?view=open&client=Sea%20Shark')).json()).tasks.length, 1)
  // a deleted-and-renamed list is not refilled: the three are added only once
  await apiCall(ctx, cookie, `/api/clients/${sea.id}`, 'PATCH', { name: 'Sea Shark Shipping' })
  assert.equal((await (await apiCall(ctx, cookie, '/api/clients')).json()).clients.length, 3)
  assert.equal((await apiCall(ctx, cookie, '/api/clients', 'POST', { name: 'Holytouch' })).status, 409)
})

// ---- Website numbers ----

const UA = 'Mozilla/5.0 (Linux; Android 14) Chrome/131 Mobile Safari/537.36'
const beacon = (ctx, body, ua = UA) => ctx.app(new Request('http://x/c', { method: 'POST', headers: { 'Content-Type': 'text/plain', 'User-Agent': ua }, body: typeof body === 'string' ? body : JSON.stringify(body) }))

test('the site counter keeps daily totals only, for orbelis.co, and ignores bots and other sites', async () => {
  const ctx = setup()
  const r = await beacon(ctx, { k: 'view', h: 'orbelis.co', p: '/work.html?x=1', r: 'www.google.co.in' })
  assert.equal(r.status, 204)
  assert.equal(r.headers.get('access-control-allow-origin'), '*')
  await beacon(ctx, { k: 'view', h: 'www.orbelis.co', p: '/work', r: 'www.google.com' })
  await beacon(ctx, { k: 'view', h: 'orbelis.co', p: '/contact', r: 'orbelis.co' })
  await beacon(ctx, { k: 'view', h: 'orbelis.co', p: '/', r: '', u: 'Instagram' })
  await beacon(ctx, { k: 'tap', h: 'orbelis.co', p: '/contact', l: 'contact' })
  await beacon(ctx, { k: 'tap', h: 'orbelis.co', p: '/', l: '<script>' })
  // Ignored: a bot, another site, a bad path, junk.
  await beacon(ctx, { k: 'view', h: 'orbelis.co', p: '/' }, 'Googlebot/2.1')
  await beacon(ctx, { k: 'view', h: 'evil.example', p: '/' })
  await beacon(ctx, { k: 'view', h: 'orbelis.co', p: 'javascript:alert(1)' })
  await beacon(ctx, 'not json')
  // A test address is counted apart from the real site.
  await beacon(ctx, { k: 'view', h: '3b91032c-orbelis-studio.ahamedshakir02.workers.dev', p: '/' })

  const rows = await ctx.db.prepare('SELECT * FROM site_counts ORDER BY kind, path').all()
  assert.ok(rows.results.every((x) => Object.keys(x).join() === 'day,host,kind,path,source,label,n'), 'no visitor details are stored')
  const cookie = await signIn(ctx)
  const s = (await (await apiCall(ctx, cookie, '/api/site?days=7')).json()).site
  assert.deepEqual(s.total, { visits: 3, views: 4, taps: 2 })
  assert.deepEqual(s.sources, [{ name: 'google', n: 2 }, { name: 'instagram', n: 1 }])
  assert.deepEqual(s.pages[0], { name: '/work', n: 2 })
  assert.deepEqual(s.buttons.map((b) => b.name).sort(), ['contact', 'script'])
  assert.equal(s.byDay.length, 7)
  assert.equal(s.byDay.at(-1).visits, 3)
  const test = (await (await apiCall(ctx, cookie, '/api/site?days=7&test=1')).json()).site
  assert.equal(test.total.views, 1)
  // The numbers are private.
  assert.equal((await ctx.app(new Request('http://x/api/site'))).status, 401)
})

test('sign-in: a new code is a new email, not a repeat of the first', async () => {
  const { emailCodeSender } = await import('../src/auth.js')
  const keys = []
  const send = emailCodeSender({ apiKey: 'k', from: 'a@b.c', fetchImpl: async (_u, o) => { keys.push(o.headers['Idempotency-Key']); return { ok: true } } })
  await send('x@example.com', '111111', 'same-id')
  await new Promise((r) => setTimeout(r, 2))
  await send('x@example.com', '222222', 'same-id')
  assert.equal(keys.length, 2)
  assert.notEqual(keys[0], keys[1])
})

// ---- Claude connector ----
const CALLBACK = 'https://claude.ai/api/mcp/auth_callback'
async function pkcePair() {
  const { pkceChallenge } = await import('../src/connector.js')
  const verifier = 'v'.repeat(20) + Math.random().toString(36).slice(2).padEnd(30, 'x')
  return { verifier, challenge: await pkceChallenge(verifier) }
}
async function register(ctx, uris = [CALLBACK]) {
  return ctx.app(new Request('http://x/oauth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ client_name: 'Claude', redirect_uris: uris }) }))
}
const authorizeUrl = (clientId, challenge, state = 'st8') => `http://x/oauth/authorize?${new URLSearchParams({ response_type: 'code', client_id: clientId, redirect_uri: CALLBACK, code_challenge: challenge, code_challenge_method: 'S256', state })}`
const token = (ctx, fields) => ctx.app(new Request('http://x/oauth/token', { method: 'POST', body: new URLSearchParams(fields) }))
const rpc = (ctx, access, method, params = {}, id = 1) => ctx.app(new Request('http://x/mcp', { method: 'POST', headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id, method, params }) }))

async function connect(ctx) {
  const cookie = await signIn(ctx)
  const { client_id } = await (await register(ctx)).json()
  const { verifier, challenge } = await pkcePair()
  const auth = await ctx.app(new Request(authorizeUrl(client_id, challenge), { headers: { Cookie: cookie } }))
  assert.equal(auth.status, 303)
  const consentPath = auth.headers.get('location')
  assert.match(consentPath, /^\/oauth\/consent\?r=/)
  const page = await ctx.app(new Request(`http://x${consentPath}`, { headers: { Cookie: cookie } }))
  const html = await page.text()
  assert.match(html, /Connect Claude\?/)
  assert.match(page.headers.get('content-security-policy'), /form-action 'self' https:\/\/claude\.ai/)
  const r = new URL(consentPath, 'http://x').searchParams.get('r')
  const allow = await ctx.app(new Request('http://x/oauth/consent', { method: 'POST', headers: { Cookie: cookie }, body: new URLSearchParams({ r, choice: 'allow' }) }))
  assert.equal(allow.status, 303)
  const back = new URL(allow.headers.get('location'))
  assert.equal(`${back.origin}${back.pathname}`, CALLBACK)
  assert.equal(back.searchParams.get('state'), 'st8')
  return { cookie, client_id, verifier, code: back.searchParams.get('code') }
}

test('connector: Claude finds how to sign in, and /mcp refuses without a token', async () => {
  const ctx = setup()
  const meta = await (await ctx.app(new Request('http://x/.well-known/oauth-protected-resource'))).json()
  assert.equal(meta.resource, 'http://x/mcp')
  const as = await (await ctx.app(new Request('http://x/.well-known/oauth-authorization-server'))).json()
  assert.deepEqual(as.code_challenge_methods_supported, ['S256'])
  const r = await ctx.app(new Request('http://x/mcp', { method: 'POST', body: '{}' }))
  assert.equal(r.status, 401)
  assert.match(r.headers.get('www-authenticate'), /resource_metadata="http:\/\/x\/\.well-known\/oauth-protected-resource"/)
  const bad = await rpc(ctx, 'made-up-token', 'tools/list')
  assert.equal(bad.status, 401)
})

test('connector: only Claude callback addresses can register', async () => {
  const ctx = setup()
  assert.equal((await register(ctx, ['https://evil.example/cb'])).status, 400)
  assert.equal((await register(ctx, ['https://claude.ai.evil.example/api/mcp/auth_callback'])).status, 400)
  assert.equal((await register(ctx, [CALLBACK])).status, 201)
  assert.equal((await register(ctx, ['http://localhost:33418/callback'])).status, 201)
})

test('connector: signing in with the emailed code, Allow, then tools work', async () => {
  const ctx = setup()
  const { client_id, verifier, code } = await connect(ctx)
  // Wrong verifier fails, right one works once.
  assert.equal((await token(ctx, { grant_type: 'authorization_code', client_id, code, redirect_uri: CALLBACK, code_verifier: 'wrong'.repeat(10) })).status, 400)
  const t = await (await token(ctx, { grant_type: 'authorization_code', client_id, code, redirect_uri: CALLBACK, code_verifier: verifier })).json()
  assert.ok(t.access_token && t.refresh_token)
  assert.equal((await token(ctx, { grant_type: 'authorization_code', client_id, code, redirect_uri: CALLBACK, code_verifier: verifier })).status, 400)

  const init = await (await rpc(ctx, t.access_token, 'initialize', { protocolVersion: '2025-06-18' })).json()
  assert.equal(init.result.protocolVersion, '2025-06-18')
  const tools = (await (await rpc(ctx, t.access_token, 'tools/list')).json()).result.tools.map((x) => x.name)
  assert.ok(tools.includes('add_lead') && tools.includes('get_money') && tools.includes('website_numbers'))
  assert.ok(!tools.some((x) => /delete|remove|reply|send|draft|sign/i.test(x)), 'no deleting, sending or sign-in tools')

  const added = await (await rpc(ctx, t.access_token, 'tools/call', { name: 'add_lead', arguments: { name: 'Nila', need: 'website', contact: '98000' } })).json()
  assert.equal(added.result.isError, undefined)
  const list = await (await rpc(ctx, t.access_token, 'tools/call', { name: 'list_leads', arguments: { search: 'Nila' } })).json()
  assert.equal(list.result.structuredContent.leads.length, 1)
  const leadId = list.result.structuredContent.leads[0].id
  const upd = await (await rpc(ctx, t.access_token, 'tools/call', { name: 'update_lead', arguments: { lead_id: leadId, stage: 'not-a-stage' } })).json()
  assert.equal(upd.result.isError, true)
  const task = await (await rpc(ctx, t.access_token, 'tools/call', { name: 'add_task', arguments: { text: 'Call Nila', due_date: '2027-01-05', lead_id: leadId } })).json()
  assert.equal(task.result.structuredContent.task.text, 'Call Nila')

  // Refresh rotates: the old refresh token stops working.
  const t2 = await (await token(ctx, { grant_type: 'refresh_token', client_id, refresh_token: t.refresh_token })).json()
  assert.ok(t2.access_token)
  assert.equal((await token(ctx, { grant_type: 'refresh_token', client_id, refresh_token: t.refresh_token })).status, 400)
})

test('connector: a signed-out Allow goes through the emailed code first, and Disconnect cuts it off', async () => {
  const ctx = setup()
  const { client_id } = await (await register(ctx)).json()
  const { verifier, challenge } = await pkcePair()
  const auth = await ctx.app(new Request(authorizeUrl(client_id, challenge)))
  assert.equal(auth.headers.get('location'), '/login')
  const waiting = auth.headers.get('set-cookie').split(';')[0]
  assert.match(waiting, /^orbelis_connect=/)
  const start = await ctx.app(new Request('http://x/login/start', { method: 'POST', headers: { Cookie: waiting }, body: new URLSearchParams({ email: 'owner@example.com' }) }))
  const challengeC = start.headers.get('set-cookie').split(';')[0]
  const done = await ctx.app(new Request('http://x/login/verify', { method: 'POST', headers: { Cookie: `${waiting}; ${challengeC}` }, body: new URLSearchParams({ code: ctx.codes.at(-1).code }) }))
  assert.match(done.headers.get('location'), /^\/oauth\/consent\?r=/)
  const cookie = done.headers.getSetCookie().find((c) => c.startsWith('orbelis_inbox=')).split(';')[0]
  const r = new URL(done.headers.get('location'), 'http://x').searchParams.get('r')

  // Cancel sends Claude away with nothing.
  const cancel = await ctx.app(new Request('http://x/oauth/consent', { method: 'POST', headers: { Cookie: cookie }, body: new URLSearchParams({ r, choice: 'deny' }) }))
  assert.equal(new URL(cancel.headers.get('location')).searchParams.get('error'), 'access_denied')

  // Without the inbox sign-in, the Allow page does nothing.
  const { code } = await connect(ctx)
  const noCookie = await ctx.app(new Request('http://x/oauth/consent', { method: 'POST', body: new URLSearchParams({ r: 'x', choice: 'allow' }) }))
  assert.equal(noCookie.headers.get('location'), '/login')

  const c2 = (await ctx.store.oauthClient((await ctx.db.prepare('SELECT client_id FROM oauth_grants WHERE kind = ?').bind('code').first()).client_id)).id
  const t = await (await token(ctx, { grant_type: 'authorization_code', client_id: c2, code, redirect_uri: CALLBACK, code_verifier: verifier })).json()
  void t
  const status = await (await apiCall(ctx, cookie, '/api/connector')).json()
  assert.equal(typeof status.connected, 'boolean')
  await apiCall(ctx, cookie, '/api/connector/disconnect', 'POST', {})
  assert.equal((await (await apiCall(ctx, cookie, '/api/connector')).json()).connected, false)
})

// ---- Security ----
test('security: signing out ends the session for real, and "everywhere" ends them all', async () => {
  const ctx = setup()
  const a = await signIn(ctx)
  const b = await signIn(ctx)
  assert.equal((await apiCall(ctx, a, '/api/home')).status, 200)
  await ctx.app(new Request('http://x/logout', { method: 'POST', headers: { Cookie: a } }))
  assert.equal((await apiCall(ctx, a, '/api/home')).status, 401, 'the old cookie no longer works')
  assert.equal((await apiCall(ctx, b, '/api/home')).status, 200, 'the other device stays in')
  // A stranger cannot end every session.
  await ctx.app(new Request('http://x/logout/everywhere', { method: 'POST' }))
  assert.equal((await apiCall(ctx, b, '/api/home')).status, 200)
  await ctx.app(new Request('http://x/logout/everywhere', { method: 'POST', headers: { Cookie: b } }))
  assert.equal((await apiCall(ctx, b, '/api/home')).status, 401)
  // A made-up or old-style cookie never works.
  assert.equal((await apiCall(ctx, 'orbelis_inbox=99999999999999.abc', '/api/home')).status, 401)
})

test('security: every answer says no indexing and HTTPS only; pages also block framing', async () => {
  const ctx = setup()
  for (const path of ['/login', '/health', '/robots.txt', '/api/home', '/inbox']) {
    const r = await ctx.app(new Request(`http://x${path}`))
    assert.equal(r.headers.get('x-robots-tag'), 'noindex, nofollow', path)
    assert.match(r.headers.get('strict-transport-security'), /max-age=31536000/, path)
  }
  const login = await ctx.app(new Request('http://x/login'))
  assert.match(login.headers.get('content-security-policy'), /frame-ancestors 'none'/)
  assert.match(await (await ctx.app(new Request('http://x/robots.txt'))).text(), /Disallow: \//)
})

test('security: sign-in codes are 8 digits', async () => {
  const ctx = setup()
  await startLogin(ctx, 'owner@example.com')
  assert.match(ctx.codes.at(-1).code, /^\d{8}$/)
})

test('security: fake counter beacons cannot use up the database', async () => {
  const { createSiteCounts, MAX_HITS_PER_DAY, MAX_ROWS_PER_DAY } = await import('../src/site-counts.js')
  const db = d1()
  const { readFileSync } = await import('node:fs')
  for (const s of readFileSync(new URL('../src/schema.sql', import.meta.url), 'utf8').replace(/--.*$/gm, '').split(';').map((x) => x.trim()).filter(Boolean)) await db.prepare(s).run()
  const counts = createSiteCounts(db, { now: () => new Date('2027-01-02T06:00:00Z') })
  let counted = 0
  for (let i = 0; i < MAX_HITS_PER_DAY + 200; i++) if (await counts.countHit({ host: 'orbelis.co', kind: 'view', path: `/fake-${i}`, source: `spam${i}.example`, label: '' })) counted++
  assert.equal(counted, MAX_HITS_PER_DAY)
  const rows = (await db.prepare('SELECT COUNT(*) AS n FROM site_counts').first()).n
  assert.ok(rows <= MAX_ROWS_PER_DAY + 1, `rows ${rows}`)
})

test('security: reusing an old refresh token cuts the connector off', async () => {
  const ctx = setup()
  const { client_id, verifier, code } = await connect(ctx)
  const t = await (await token(ctx, { grant_type: 'authorization_code', client_id, code, redirect_uri: CALLBACK, code_verifier: verifier })).json()
  const t2 = await (await token(ctx, { grant_type: 'refresh_token', client_id, refresh_token: t.refresh_token })).json()
  assert.equal((await token(ctx, { grant_type: 'refresh_token', client_id, refresh_token: t.refresh_token })).status, 400)
  assert.equal((await rpc(ctx, t2.access_token, 'tools/list')).status, 401, 'the newer token stops too')
  assert.equal((await token(ctx, { grant_type: 'refresh_token', client_id, refresh_token: t2.refresh_token })).status, 400)
})

test('security: a signed-in download has the business data and none of the sign-in secrets', async () => {
  const ctx = setup()
  await say(ctx, '919800000099', 'Hi, I need a website')
  assert.equal((await ctx.app(new Request('http://x/export'))).status, 303, 'signed out goes to the sign-in page')
  const cookie = await signIn(ctx)
  const r = await ctx.app(new Request('http://x/export', { headers: { Cookie: cookie } }))
  assert.match(r.headers.get('content-disposition'), /attachment; filename="orbelis-inbox-/)
  const data = await r.json()
  assert.equal(data.leads.length, 1)
  for (const k of ['login_codes', 'sessions', 'app_settings', 'oauth_grants']) assert.equal(data[k], undefined, k)
})

test('sign-in: a browser that signed in before still gets a code after a stranger uses up both addresses', async () => {
  const ctx = setup()
  // Shakir signed in once on this browser, so it carries the device mark.
  const start = await ctx.app(new Request('http://x/login/start', { method: 'POST', headers: { 'CF-Connecting-IP': '1.1.1.1' }, body: new URLSearchParams({ email: 'owner@example.com' }) }))
  const challenge = start.headers.get('set-cookie').split(';')[0]
  const done = await ctx.app(new Request('http://x/login/verify', { method: 'POST', headers: { Cookie: challenge, 'CF-Connecting-IP': '1.1.1.1' }, body: new URLSearchParams({ code: ctx.codes.at(-1).code }) }))
  const device = done.headers.getSetCookie().find((c) => c.startsWith('orbelis_device=')).split(';')[0]
  ctx.clock.t += 20 * 60_000
  // A stranger fills both addresses' limits from many addresses.
  for (const email of ['owner@example.com', 'second@example.com']) for (let i = 0; i < 12; i++) {
    await ctx.app(new Request('http://x/login/start', { method: 'POST', headers: { 'CF-Connecting-IP': `10.9.${i}.${email.length}` }, body: new URLSearchParams({ email }) }))
  }
  const before = ctx.codes.length
  await ctx.app(new Request('http://x/login/start', { method: 'POST', headers: { 'CF-Connecting-IP': '1.1.1.2' }, body: new URLSearchParams({ email: 'owner@example.com' }) }))
  assert.equal(ctx.codes.length, before, 'a new browser is blocked')
  await ctx.app(new Request('http://x/login/start', { method: 'POST', headers: { Cookie: device, 'CF-Connecting-IP': '1.1.1.3' }, body: new URLSearchParams({ email: 'owner@example.com' }) }))
  assert.equal(ctx.codes.length, before + 1, 'the known browser still gets its code')
  // A made-up device mark does nothing.
  await ctx.app(new Request('http://x/login/start', { method: 'POST', headers: { Cookie: 'orbelis_device=abc.def', 'CF-Connecting-IP': '1.1.1.4' }, body: new URLSearchParams({ email: 'owner@example.com' }) }))
  assert.equal(ctx.codes.length, before + 1)
})
