// The web side: Meta's webhook, the login, the inbox and its API, and (locally
// only) the WhatsApp simulator. A fetch handler, so Cloudflare Workers and the
// local Node server (local.js) both run exactly this.
import { cleanHit } from './site-counts.js'
import { readWebhook, verifySignature, sign } from './whatsapp.js'
import { OwnerError } from './agent.js'
import { makeSession, sessionIdHash, same, sessionCookie, clearSession, challengeCookie, clearChallenge, challengeId, nextId, clearNext, randomCode, randomId, hashCode, CODE_MS, CODE_DIGITS, MAX_TRIES, MAX_CODES_PER_15_MIN, MAX_CODES_PER_IP, MAX_RESENDS, MAX_CODE_EMAILS_PER_DAY, MAX_CODE_EMAILS_PER_DAY_ALL, deviceCookie, knownDevice } from './auth.js'
import { STAGES } from './brain.js'
import { todayIn } from './store.js'
import { loginPage, INBOX_CSS, simulatorPage, SIMULATOR_JS } from './pages.js'
import { inboxPage, APP_CSS, APP_JS } from './inbox-ui.js'
import { cleanQuote, PACKAGES, BASE_TERMS, QUOTE_STATUSES } from './money.js'
import { printPage, PRINT_CSS, PRINT_JS } from './print.js'
import { cleanClient } from './clients.js'
import { createConnector } from './connector-routes.js'

// The login styles stay in pages.js; everything after its /* app */ mark is replaced by the new inbox.
const CSS = INBOX_CSS.split('/* app */')[0] + APP_CSS

const NEEDS = ['website', 'app', 'ai_tool', 'not_sure', 'other']
const DATE = /^\d{4}-\d{2}-\d{2}$/
const LOGIN_LIMIT = 10          // wrong codes from one address in 15 minutes
const LOGIN_WINDOW_MS = 15 * 60_000
const SENT = 'If that address is allowed, a code is on its way. It can take a minute, and may land in Spam.'

const html = (body, status = 200, headers = {}) => new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', ...SECURITY, ...headers } })
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...SECURITY } })
const asset = (body, type) => new Response(body, { headers: { 'Content-Type': type, 'Cache-Control': 'no-cache', ...SECURITY } })
const redirect = (to, headers = {}) => new Response(null, { status: 303, headers: { Location: to, ...headers } })

// Sent on every answer, whatever the route.
export const BASE_HEADERS = {
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
}
const SECURITY = {
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'",
}

export function createApp({ config, store, agent, simulator = null, codeSenders = {}, log = console }) {
  const secure = config.secureCookies !== false
  // One clock for sign-in: the store's (the real time online, a test clock in tests).
  const nowMs = () => (store.now ? Date.parse(store.now()) : Date.now())

  async function signedIn(req) {
    return store.sessionAlive(await sessionIdHash(config.sessionSecret, req.headers.get('Cookie'), nowMs()))
  }
  async function startSession(headers) {
    const s = await makeSession(config.sessionSecret, nowMs())
    await store.addSession(s)
    headers.append('Set-Cookie', sessionCookie(s.value, { secure }))
  }

  async function webhook(req, ctx) {
    const url = new URL(req.url)
    if (req.method === 'GET') {
      // Meta checks the address once when it is added in the app settings.
      if (url.searchParams.get('hub.mode') === 'subscribe' && config.verifyToken && url.searchParams.get('hub.verify_token') === config.verifyToken) {
        return new Response(url.searchParams.get('hub.challenge') ?? '', { status: 200 })
      }
      return new Response('Forbidden', { status: 403 })
    }
    const raw = await req.text()
    if (!(await verifySignature(config.appSecret, raw, req.headers.get('X-Hub-Signature-256')))) {
      return new Response('Bad signature', { status: 401 })
    }
    let body
    try { body = JSON.parse(raw) } catch { return new Response('Bad JSON', { status: 400 }) }
    const events = readWebhook(body, { phoneNumberId: config.phoneNumberId })
    // Answer Meta at once (it retries slow webhooks); do the work in the background.
    const work = agent.handleEvents(events).catch((e) => log.error?.(`[webhook] ${e.stack || e.message}`))
    if (ctx?.waitUntil) ctx.waitUntil(work)
    else if (ctx?.inline) await work
    return new Response('OK', { status: 200 })
  }

  const ipOf = (req) => req.headers.get('CF-Connecting-IP') || req.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() || 'local'

  const page = (step, info = '', error = '') => loginPage(step, info, error)
  const cleanEmail = (v) => String(v ?? '').trim().toLowerCase().slice(0, 200)

  /** Emails a code to an allowed address. Returns true when the mail service accepted it. */
  async function deliver(to, code, id) {
    if (codeSenders.email) {
      try { await codeSenders.email(to, code, id); return true } catch (e) { log.error?.(`[login] code email failed: ${e.message}`) }
      return false
    }
    if (codeSenders.local) { codeSenders.local(code); return true }
    log.error?.('[login] no way to send a sign-in code is set up')
    return false
  }

  async function login(req, path) {
    const ip = ipOf(req)
    const since = new Date(nowMs() - LOGIN_WINDOW_MS).toISOString()
    const step = new URL(req.url).searchParams.get('step')
    if (req.method === 'GET') {
      return html(page(step === 'code' && challengeId(req.headers.get('Cookie')) ? 'code' : 'start', step === 'code' ? SENT : ''))
    }
    if ((await store.loginAttempts(ip, since)) >= LOGIN_LIMIT) return html(page('start', '', 'Too many wrong tries. Wait 15 minutes and try again.'), 429)
    const form = await req.formData()

    if (path === '/login' || path === '/login/start') {
      const email = cleanEmail(form.get('email'))
      const counts = await store.codeRequests(since, ip, email)
      if (counts.fromIp >= MAX_CODES_PER_15_MIN * 2) return html(page('start', '', 'Too many codes asked for. Wait 15 minutes and try again.'), 429)
      const allowed = (config.ownerEmails || []).includes(email)
      const known = await knownDevice(config.sessionSecret, req.headers.get('Cookie'))
      // A device that signed in before skips the per-address limits; everyone keeps the per-IP and overall limits.
      const real = allowed && counts.realFromIp < MAX_CODES_PER_IP && (await store.codeEmailsToday()) < MAX_CODE_EMAILS_PER_DAY_ALL &&
        (known || (counts.real < MAX_CODES_PER_15_MIN && (await store.codeEmailsToday(email)) < MAX_CODE_EMAILS_PER_DAY))
      if (allowed && !real) log.error?.('[login] code not sent: too many codes asked for (15-minute or daily limit)')
      const id = randomId()
      const code = randomCode()
      // Any other address gets the same page and a code that can never work, so the page never says which addresses are allowed.
      const sent = real ? await deliver(email, code, id) : false
      await store.addLoginCode({ id, codeHash: await hashCode(config.sessionSecret, id, sent ? code : randomCode() + randomId()), real: sent, channel: sent ? 'email' : '', sentTo: sent ? email : '', ip, expiresAt: new Date(nowMs() + CODE_MS).toISOString() })
      return redirect('/login?step=code', { 'Set-Cookie': challengeCookie(id, { secure }) })
    }

    const id = challengeId(req.headers.get('Cookie'))
    const c = id ? await store.loginCode(id) : null
    if (path === '/login/email') {
      const counts = await store.codeRequests(since, ip, c?.sent_to || '')
      // A new code replaces the old one, but the wrong tries so far still count, so asking again never gives more guesses.
      if (c && c.real && !c.used && c.sent_to && c.tries < MAX_TRIES && (c.resends ?? 0) < MAX_RESENDS && counts.real < MAX_CODES_PER_15_MIN + 2 && (await store.codeEmailsToday(c.sent_to)) < MAX_CODE_EMAILS_PER_DAY) {
        const code = randomCode()
        await store.updateLoginCode(id, { resends: (c.resends ?? 0) + 1 })
        if (await deliver(c.sent_to, code, id)) await store.updateLoginCode(id, { code_hash: await hashCode(config.sessionSecret, id, code), expires_at: new Date(nowMs() + CODE_MS).toISOString() })
      }
      return html(page('code', 'If that address is allowed, a new code is on its way.'))
    }

    if (path === '/login/verify') {
      const typed = String(form.get('code') ?? '').replace(/\D/g, '')
      if (!c || c.used || c.expires_at < new Date(nowMs()).toISOString() || c.tries >= MAX_TRIES) {
        return html(page('start', '', 'That code has ended. Ask for a new one.'), 401, { 'Set-Cookie': clearChallenge({ secure }) })
      }
      const ok = c.real && typed.length === CODE_DIGITS && same(await hashCode(config.sessionSecret, id, typed), c.code_hash)
      if (!ok) {
        await store.updateLoginCode(id, { tries: c.tries + 1 })
        await store.recordFailedLogin(ip)
        const left = MAX_TRIES - c.tries - 1
        return html(page(left > 0 ? 'code' : 'start', '', left > 0 ? `That code is not right. ${left} ${left === 1 ? 'try' : 'tries'} left.` : 'Too many wrong tries for this code. Ask for a new one.'), 401)
      }
      await store.updateLoginCode(id, { used: 1 })
      // Signing in to connect Claude: go on to the Allow page for that request.
      const waiting = nextId(req.headers.get('Cookie'))
      const request = waiting ? await store.oauthRequest(waiting) : null
      const headers = new Headers({ Location: request ? `/oauth/consent?r=${request.id}` : '/inbox' })
      if (waiting) headers.append('Set-Cookie', clearNext({ secure }))
      await startSession(headers)
      headers.append('Set-Cookie', clearChallenge({ secure }))
      if (!(await knownDevice(config.sessionSecret, req.headers.get('Cookie')))) headers.append('Set-Cookie', await deviceCookie(config.sessionSecret, { secure }))
      return new Response(null, { status: 303, headers })
    }
    return json({ error: 'Not found.' }, 404)
  }

  async function api(req, path) {
    if (req.method !== 'GET' && req.headers.get('X-Orbelis') !== '1') return json({ error: 'Missing request header.' }, 403)
    const body = req.method === 'GET' ? {} : await req.json().catch(() => ({}))
    let m
    if (path === '/api/leads' && req.method === 'GET') {
      const url = new URL(req.url)
      return json({ leads: await store.leads({ stage: url.searchParams.get('stage') || '', q: url.searchParams.get('q')?.slice(0, 80) || '' }), counts: await store.counts(), mode: config.mode, transport: config.transportName })
    }
    if (path === '/api/home' && req.method === 'GET') {
      const today = todayIn(new Date())
      return json({ today, ...(await store.home(today)), transport: config.transportName })
    }
    if (path === '/api/leads' && req.method === 'POST') {
      const name = String(body.name ?? '').trim()
      if (!name) return json({ error: 'Add a name.' }, 400)
      const source = body.source === 'website' ? 'website' : 'manual'
      const lead = await store.createLead({ name, phone: String(body.contact ?? '').trim(), need: NEEDS.includes(body.need) ? body.need : '', notes: String(body.notes ?? ''), business: String(body.business ?? ''), source })
      return json({ lead }, 201)
    }
    if (path === '/api/money' && req.method === 'GET') {
      const today = todayIn(new Date())
      return json({ today, summary: await store.moneySummary(today), invoices: await store.invoices(), quotes: await store.quotes() })
    }
    if (path === '/api/quote-packages' && req.method === 'GET') return json({ packages: PACKAGES, terms: BASE_TERMS })
    if (path === '/api/quotes' && req.method === 'POST') {
      const { quote, error } = cleanQuote(body)
      if (error) return json({ error }, 400)
      if (quote.lead_id && !(await store.lead(quote.lead_id))) return json({ error: 'No such lead.' }, 404)
      return json({ quote: await store.addQuote(quote) }, 201)
    }
    if ((m = path.match(/^\/api\/quotes\/(\d+)$/))) {
      const q = await store.quote(Number(m[1]))
      if (!q) return json({ error: 'No such quote.' }, 404)
      if (req.method === 'GET') return json({ quote: q })
      if (req.method === 'PUT') {
        if (q.status === 'accepted') return json({ error: 'This quote is accepted and has an invoice, so it can no longer be changed. Make a new quote instead.' }, 409)
        const { quote, error } = cleanQuote(body)
        if (error) return json({ error }, 400)
        if (quote.lead_id && !(await store.lead(quote.lead_id))) return json({ error: 'No such lead.' }, 404)
        return json({ quote: await store.updateQuote(q.id, quote) })
      }
      if (req.method === 'DELETE') {
        if (q.status === 'accepted') return json({ error: 'This quote has an invoice, so it stays.' }, 409)
        await store.deleteQuote(q.id); return json({ ok: true })
      }
    }
    if ((m = path.match(/^\/api\/quotes\/(\d+)\/status$/)) && req.method === 'POST') {
      const q = await store.quote(Number(m[1]))
      if (!q) return json({ error: 'No such quote.' }, 404)
      if (!QUOTE_STATUSES.includes(body.status)) return json({ error: 'Unknown status.' }, 400)
      if (q.status === 'accepted' && body.status !== 'accepted') return json({ error: 'This quote already has an invoice.' }, 409)
      if (body.status === 'accepted' && q.total <= 0) return json({ error: 'Add a price before marking it accepted.' }, 400)
      return json(await store.setQuoteStatus(q.id, body.status))
    }
    if ((m = path.match(/^\/api\/invoices\/(\d+)$/))) {
      const inv = await store.invoice(Number(m[1]))
      if (!inv) return json({ error: 'No such invoice.' }, 404)
      if (req.method === 'GET') return json({ invoice: inv })
      if (req.method === 'PATCH') {
        if (body.due_date && !DATE.test(body.due_date)) return json({ error: 'That date does not look right.' }, 400)
        return json({ invoice: await store.updateInvoice(inv.id, body) })
      }
    }
    if ((m = path.match(/^\/api\/invoices\/(\d+)\/payments$/)) && req.method === 'POST') {
      const inv = await store.invoice(Number(m[1]))
      if (!inv) return json({ error: 'No such invoice.' }, 404)
      const amount = Math.round(Number(body.amount))
      if (!(amount > 0)) return json({ error: 'Type the amount received.' }, 400)
      if (amount > inv.total - inv.paid) return json({ error: 'That is more than is still owed on this invoice.' }, 400)
      const paidOn = body.paid_on || todayIn(new Date())
      if (!DATE.test(paidOn)) return json({ error: 'That date does not look right.' }, 400)
      return json({ invoice: await store.addPayment(inv.id, { amount, paid_on: paidOn, note: body.note }) }, 201)
    }
    if ((m = path.match(/^\/api\/invoices\/(\d+)\/payments\/(\d+)$/)) && req.method === 'DELETE') {
      if (!(await store.invoice(Number(m[1])))) return json({ error: 'No such invoice.' }, 404)
      return json({ invoice: await store.deletePayment(Number(m[1]), Number(m[2])) })
    }
    if (path === '/api/site' && req.method === 'GET') {
      const q = new URL(req.url).searchParams
      return json({ site: await store.siteSummary({ days: q.get('days') || 30, host: q.get('test') === '1' ? 'preview' : 'orbelis.co' }) })
    }
    if (path === '/api/connector' && req.method === 'GET') return json(await store.connectorStatus())
    if (path === '/api/connector/disconnect' && req.method === 'POST') { await store.disconnectAll(); return json({ connected: false }) }
    if (path === '/api/clients' && req.method === 'GET') return json({ clients: await store.clients() })
    if (path === '/api/clients' && req.method === 'POST') {
      const { patch, error } = cleanClient(body)
      if (error) return json({ error }, 400)
      if (!patch.name) return json({ error: 'Add a name.' }, 400)
      try { return json({ client: await store.addClient(patch) }, 201) } catch { return json({ error: 'There is already a client with that name.' }, 409) }
    }
    if ((m = path.match(/^\/api\/clients\/(\d+)$/)) && req.method === 'PATCH') {
      const c = await store.client(Number(m[1]))
      if (!c) return json({ error: 'No such client.' }, 404)
      const { patch, error } = cleanClient(body)
      if (error) return json({ error }, 400)
      try { return json({ client: await store.updateClient(c.id, patch) }) } catch { return json({ error: 'There is already a client with that name.' }, 409) }
    }
    if (path === '/api/tasks' && req.method === 'GET') {
      const url = new URL(req.url)
      return json({ tasks: await store.tasks({ view: url.searchParams.get('view') || 'open', leadId: url.searchParams.get('lead') || '', client: url.searchParams.get('client')?.slice(0, 200) || '' }), today: todayIn(new Date()) })
    }
    if (path === '/api/tasks' && req.method === 'POST') {
      const text = String(body.text ?? '').trim()
      if (!text) return json({ error: 'Write the task.' }, 400)
      if (body.due_date && !DATE.test(body.due_date)) return json({ error: 'That date does not look right.' }, 400)
      if (body.lead_id && !(await store.lead(String(body.lead_id)))) return json({ error: 'No such lead.' }, 404)
      return json({ task: await store.addTask({ text, dueDate: body.due_date || null, leadId: body.lead_id ? String(body.lead_id) : null, client: String(body.client ?? '') }) }, 201)
    }
    if ((m = path.match(/^\/api\/tasks\/(\d+)$/))) {
      const task = await store.task(Number(m[1]))
      if (!task) return json({ error: 'No such task.' }, 404)
      if (req.method === 'PATCH') {
        if (body.due_date && !DATE.test(body.due_date)) return json({ error: 'That date does not look right.' }, 400)
        return json({ task: await store.updateTask(task.id, body) })
      }
      if (req.method === 'DELETE') { await store.deleteTask(task.id); return json({ ok: true }) }
    }
    if ((m = path.match(/^\/api\/leads\/([a-z0-9]{6,24})$/))) {
      const lead = await store.lead(m[1])
      if (!lead) return json({ error: 'No such lead.' }, 404)
      if (req.method === 'GET') {
        const draft = await store.pendingDraft(lead.id)
        return json({ lead, messages: await store.messages(lead.id), draft: draft ? { ...draft, reasons: JSON.parse(draft.reasons) } : null })
      }
      if (req.method === 'PATCH') {
        const patch = {}
        for (const k of ['name', 'business', 'business_type', 'size', 'need', 'problem', 'timeline', 'budget', 'location', 'notes', 'summary', 'next_step']) {
          if (typeof body[k] === 'string') patch[k] = body[k].slice(0, k === 'notes' ? 4000 : 500)
        }
        if (typeof body.stage === 'string') {
          if (!STAGES.includes(body.stage)) return json({ error: 'Unknown stage.' }, 400)
          patch.stage = body.stage
        }
        if ('next_due' in body) {
          if (body.next_due && !DATE.test(body.next_due)) return json({ error: 'That date does not look right.' }, 400)
          patch.next_due = body.next_due || null
        }
        if (typeof body.phone === 'string' && lead.source !== 'whatsapp') patch.phone = body.phone.slice(0, 120)
        if (typeof body.ai_off === 'boolean') patch.ai_off = body.ai_off
        if (body.resume_ai === true) { patch.ai_paused_until = null; patch.ai_off = false }
        if (body.done === true) { patch.needs_owner = false; patch.owner_reason = '' }
        return json({ lead: await store.update(lead.id, patch) })
      }
    }
    if ((m = path.match(/^\/api\/leads\/([a-z0-9]{6,24})\/reply$/)) && req.method === 'POST') {
      const lead = await store.lead(m[1])
      if (lead && lead.source !== 'whatsapp') return json({ error: 'This lead did not come from WhatsApp, so reply by phone or email.' }, 400)
      return json({ message: await agent.ownerReply(m[1], body.text) })
    }
    if ((m = path.match(/^\/api\/drafts\/(\d+)$/)) && req.method === 'POST') {
      return json({ result: await agent.draftAction(Number(m[1]), body.action, body.text) })
    }
    return json({ error: 'Not found.' }, 404)
  }

  async function sim(req, path, ctx) {
    if (path === '/simulator') return html(simulatorPage())
    if (path === '/simulator.js') return asset(SIMULATOR_JS, 'text/javascript')
    if (path === '/simulator/outbox') {
      const to = new URL(req.url).searchParams.get('to')
      return json({ sent: simulator.sent.filter((s) => !to || s.to === to) })
    }
    if (path === '/simulator/send' && req.method === 'POST') {
      // Builds the same webhook Meta would send, signs it, and feeds it in.
      const { from, name, text, kind = 'text' } = await req.json()
      if (!/^\d{8,15}$/.test(String(from))) return json({ error: 'Use digits with the country code, like 919800000001.' }, 400)
      const id = `wamid.IN${Date.now()}${Math.floor(Math.random() * 1000)}`
      const message = kind === 'text' ? { from, id, timestamp: String(Math.floor(Date.now() / 1000)), type: 'text', text: { body: String(text).slice(0, 2000) } }
        : { from, id, timestamp: String(Math.floor(Date.now() / 1000)), type: 'audio', audio: { id: 'sim-audio', mime_type: 'audio/ogg' } }
      const payload = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: 'SIM', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', metadata: { phone_number_id: config.phoneNumberId }, contacts: [{ wa_id: from, profile: { name: name || '' } }], messages: [message] } }] }] })
      const signed = new Request(new URL('/webhook', req.url), { method: 'POST', body: payload, headers: { 'X-Hub-Signature-256': await sign(config.appSecret, payload) } })
      const res = await webhook(signed, ctx)
      return json({ ok: res.status === 200 })
    }
    return null
  }

  // Beacons from orbelis.co: one page view or one WhatsApp tap. Open to anyone (the site sends them),
  // always answers 204, and keeps only daily totals. Nothing that identifies the visitor is stored.
  const hitsByIp = new Map()
  async function countHit(req) {
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Cache-Control': 'no-store' }
    const done = () => new Response(null, { status: 204, headers: cors })
    if (req.method !== 'POST') return done()
    const ip = req.headers.get('cf-connecting-ip') || ''
    const minute = Math.floor(Date.now() / 60000)
    const seen = hitsByIp.get(ip)
    if (seen && seen.minute === minute && seen.n >= 30) return done()
    hitsByIp.set(ip, { minute, n: seen && seen.minute === minute ? seen.n + 1 : 1 })
    if (hitsByIp.size > 5000) hitsByIp.clear()
    const raw = await req.text().catch(() => '')
    if (raw.length > 1000) return done()
    let body
    try { body = JSON.parse(raw) } catch { return done() }
    const hit = cleanHit(body, { userAgent: req.headers.get('user-agent') || '' })
    if (hit) await store.countHit(hit)
    return done()
  }

  const connector = createConnector({ config, store, api, signedIn, secure, log })

  return async function fetch(req, ctx) {
    const res = await handle(req, ctx)
    const headers = new Headers(res.headers)
    for (const [k, v] of Object.entries(BASE_HEADERS)) if (!headers.has(k)) headers.set(k, v)
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers })
  }

  async function handle(req, ctx) {
    const url = new URL(req.url)
    const path = url.pathname.replace(/\/+$/, '') || '/'
    try {
      if (path === '/webhook') return await webhook(req, ctx)
      if (path === '/c') return await countHit(req)
      if (path === '/health') return json({ ok: true, whatsapp: config.waiting ? 'not connected yet' : config.transportName, still_to_set: config.missing ?? [] })
      if (simulator && path.startsWith('/simulator')) {
        const r = await sim(req, path, ctx)
        if (r) return r
      }
      if (path === '/login' || path.startsWith('/login/')) return await login(req, path)
      if (path === '/robots.txt') return new Response('User-agent: *\nDisallow: /\n', { headers: { 'Content-Type': 'text/plain' } })
      if ((path === '/logout' || path === '/logout/everywhere') && req.method === 'POST') {
        const h = await sessionIdHash(config.sessionSecret, req.headers.get('Cookie'))
        // Only a signed-in page can end every session, so a stranger cannot sign Shakir out.
        if (path === '/logout/everywhere' && (await store.sessionAlive(h))) await store.endAllSessions()
        else if (h) await store.endSession(h)
        return redirect('/login', { 'Set-Cookie': clearSession({ secure }) })
      }
      if (path === '/inbox.css') return asset(CSS, 'text/css')
      if (path === '/mcp' || path.startsWith('/oauth/') || path.startsWith('/.well-known/')) {
        const r = await connector(req, path)
        if (r) return r
      }

      if (!(await signedIn(req))) {
        if (path.startsWith('/api/')) return json({ error: 'Please sign in again.' }, 401)
        return redirect('/login')
      }
      if (path === '/' || path === '/inbox') return html(inboxPage())
      if (path === '/inbox.js') return asset(APP_JS, 'text/javascript')
      if (path === '/print.css') return asset(PRINT_CSS, 'text/css')
      if (path === '/print.js') return asset(PRINT_JS, 'text/javascript')
      const pm = path.match(/^\/(quotes|invoices)\/(\d+)\/print$/)
      if (pm) {
        const doc = pm[1] === 'quotes' ? await store.quote(Number(pm[2])) : await store.invoice(Number(pm[2]))
        if (!doc) return html('<!DOCTYPE html><p>Not found.</p>', 404)
        return html(printPage(pm[1] === 'quotes' ? 'quote' : 'invoice', doc))
      }
      if (path === '/export' && req.method === 'GET') {
        const day = todayIn(new Date())
        return new Response(JSON.stringify({ exported_at: new Date().toISOString(), ...(await store.exportAll()) }, null, 1), { headers: { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="orbelis-inbox-${day}.json"`, 'Cache-Control': 'no-store', ...SECURITY } })
      }
      if (path.startsWith('/api/')) return await api(req, path)
      return json({ error: 'Not found.' }, 404)
    } catch (e) {
      if (e instanceof OwnerError) return json({ error: e.message }, e.status)
      log.error?.(`[app] ${req.method} ${path}: ${e.stack || e.message}`)
      return json({ error: 'Something went wrong. Try again.' }, 500)
    }
  }
}
