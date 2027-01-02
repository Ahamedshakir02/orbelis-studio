// The Claude connector for the Orbelis inbox: an MCP server at /mcp, with its own small OAuth 2.1
// server (PKCE, dynamic client registration), so Shakir can add it in Claude as a custom connector.
//
// Who can connect: only someone who is signed in to the inbox with an emailed code, and who then
// presses Allow on the consent page. Nothing else opens it: no shared key, no open access.
// Codes and tokens are random, single purpose, short lived, and stored only as keyed hashes.
//
// What it can do: read everything in the inbox, and add or change leads, tasks, clients, quotes and
// invoices. It cannot delete anything, send any WhatsApp message or email, or change who can sign in.
// Every tool goes through the inbox's own API handler, so the same checks apply as in the browser.
import { keyedHash, randomId } from './auth.js'

export const MCP_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26']
export const ACCESS_MS = 60 * 60_000
export const REFRESH_MS = 30 * 24 * 3600_000
const CODE_MS = 5 * 60_000
const REQUEST_MS = 15 * 60_000

const enc = new TextEncoder()
const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/[+/=]/g, (c) => ({ '+': '-', '/': '_', '=': '' })[c])
export const newToken = () => b64url(crypto.getRandomValues(new Uint8Array(32)))
export const pkceChallenge = async (verifier) => b64url(await crypto.subtle.digest('SHA-256', enc.encode(verifier)))

/** Claude's own callback pages, and a program on this computer (Claude Code). Nothing else. */
export function allowedRedirect(uri) {
  let u
  try { u = new URL(String(uri)) } catch { return false }
  if (u.hash || u.username || u.password) return false
  if (u.protocol === 'https:' && ['claude.ai', 'claude.com'].includes(u.hostname) && !u.port && u.pathname === '/api/mcp/auth_callback') return true
  if (u.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)) return true
  return false
}

export function createOAuthStore(db, { now = () => new Date() } = {}) {
  const iso = (plus = 0) => new Date(now().getTime() + plus).toISOString()
  const one = (sql, ...args) => db.prepare(sql).bind(...args).first()
  const run = (sql, ...args) => db.prepare(sql).bind(...args).run()
  return {
    async addOAuthClient({ name, redirectUris }) {
      const id = `orb_${randomId()}`
      await run('INSERT INTO oauth_clients (id, name, redirect_uris, created_at) VALUES (?, ?, ?, ?)', id, String(name).slice(0, 100), JSON.stringify(redirectUris), iso())
      return id
    },
    /** Clients registered in the last day that never connected are cleared first, so strangers cannot fill the table. */
    async oauthClientCount() {
      await run('DELETE FROM oauth_clients WHERE created_at < ? AND id NOT IN (SELECT DISTINCT client_id FROM oauth_grants)', iso(-86_400_000))
      return (await one('SELECT COUNT(*) AS n FROM oauth_clients'))?.n ?? 0
    },
    async usedGrant(hash, clientId) {
      return Boolean(await one('SELECT 1 AS x FROM oauth_grants WHERE hash = ? AND client_id = ? AND used = 1', hash, clientId))
    },
    async oauthClient(id) {
      const c = await one('SELECT * FROM oauth_clients WHERE id = ?', String(id))
      return c && { ...c, redirect_uris: JSON.parse(c.redirect_uris) }
    },
    async addOAuthRequest({ clientId, redirectUri, state, codeChallenge }) {
      const id = randomId()
      await run('DELETE FROM oauth_requests WHERE expires_at < ?', iso())
      await run('INSERT INTO oauth_requests (id, client_id, redirect_uri, state, code_challenge, expires_at) VALUES (?, ?, ?, ?, ?, ?)', id, clientId, redirectUri, state, codeChallenge, iso(REQUEST_MS))
      return id
    },
    async oauthRequest(id) {
      const r = await one('SELECT * FROM oauth_requests WHERE id = ?', String(id))
      return r && r.expires_at > iso() ? r : null
    },
    async dropOAuthRequest(id) {
      await run('DELETE FROM oauth_requests WHERE id = ?', String(id))
    },
    async addGrant({ hash, kind, clientId, redirectUri = '', codeChallenge = '', ms }) {
      await run('INSERT INTO oauth_grants (hash, kind, client_id, redirect_uri, code_challenge, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', hash, kind, clientId, redirectUri, codeChallenge, iso(ms), iso())
    },
    async grant(hash, kind) {
      const g = await one('SELECT * FROM oauth_grants WHERE hash = ? AND kind = ?', hash, kind)
      return g && !g.used && g.expires_at > iso() ? g : null
    },
    /** Marks a code or refresh token used. True only for the first caller, so a replay gets nothing. */
    async useGrant(hash) {
      const r = await run('UPDATE oauth_grants SET used = 1 WHERE hash = ? AND used = 0', hash)
      return (r.meta?.changes ?? r.changes ?? 0) > 0
    },
    async dropClientGrants(clientId) {
      await run('DELETE FROM oauth_grants WHERE client_id = ?', clientId)
    },
    async disconnectAll() {
      await run('DELETE FROM oauth_grants')
      await run('DELETE FROM oauth_requests')
    },
    async connectorStatus() {
      const r = await one("SELECT COUNT(*) AS n FROM oauth_grants WHERE kind = 'refresh' AND used = 0 AND expires_at > ?", iso())
      return { connected: (r?.n ?? 0) > 0 }
    },
  }
}

// ---- Tools ----
const str = (description, extra = {}) => ({ type: 'string', description, ...extra })
const num = (description) => ({ type: 'integer', description })
const date = (description) => str(`${description} As YYYY-MM-DD.`, { pattern: '^\\d{4}-\\d{2}-\\d{2}$' })
const obj = (properties, required = []) => ({ type: 'object', properties, required, additionalProperties: false })
const STAGES = ['new', 'talking', 'qualified', 'handed_over', 'quoted', 'won', 'lost', 'not_a_lead']
const LEAD_TEXT = ['name', 'business', 'business_type', 'size', 'need', 'problem', 'timeline', 'budget', 'location', 'notes', 'summary', 'next_step']
const item = obj({ title: str('What it is.'), desc: str('A short description.'), amount: num('Price in whole rupees (or dirhams).') }, ['title'])
const quoteFields = {
  lead_id: str('The lead this quote is for, if any.'),
  client_name: str('Who the quote is for.'),
  client_business: str('Their business.'),
  client_phone: str('Their phone number.'),
  title: str('Title of the quote, such as "5-page website".'),
  intro: str('An opening line.'),
  items: { type: 'array', items: item, description: 'The priced lines. The total is their sum.' },
  extras: { type: 'array', items: obj({ title: str('Optional extra.'), desc: str('Description.'), pre: str('Text before the price, such as "from".'), amount: num('Price.'), suf: str('Text after the price, such as "a month".') }, ['title']), description: 'Optional add-ons, not in the total.' },
  terms: str('Terms and conditions.'),
  currency: str('INR or AED.', { enum: ['INR', 'AED'] }),
  valid_days: num('How many days the quote stays valid (1 to 365). Default 14.'),
  advance_pct: num('Advance to pay before work starts, in per cent. Default 50.'),
  quote_date: date('Date on the quote.'),
}
const pick = (a, keys) => Object.fromEntries(keys.filter((k) => a[k] !== undefined).map((k) => [k, a[k]]))
const q = (params) => {
  const s = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== '' && v !== null).map(([k, v]) => [k, String(v)])).toString()
  return s ? `?${s}` : ''
}
const id = (v) => encodeURIComponent(String(v ?? ''))
const READ = { readOnlyHint: true, destructiveHint: false, openWorldHint: false }
const WRITE = { readOnlyHint: false, destructiveHint: false, openWorldHint: false }

export const TOOLS = [
  { name: 'get_today', title: 'Today at a glance', description: 'What needs Shakir today: leads waiting for a reply, new leads, tasks and follow-ups that are due, and how many leads are at each stage.', inputSchema: obj({}), annotations: READ, route: () => ['GET', '/api/home'] },
  { name: 'list_leads', title: 'List leads', description: `Leads, newest activity first. Stages: ${STAGES.join(', ')}.`, inputSchema: obj({ stage: str('Only this stage.', { enum: STAGES }), search: str('Words to look for in the name, business, phone or notes.') }), annotations: READ, route: (a) => ['GET', `/api/leads${q({ stage: a.stage, q: a.search })}`] },
  { name: 'get_lead', title: 'Read a lead', description: 'One lead in full: details, stage, notes, next step and the whole chat.', inputSchema: obj({ lead_id: str('The lead id from list_leads.') }, ['lead_id']), annotations: READ, route: (a) => ['GET', `/api/leads/${id(a.lead_id)}`] },
  { name: 'add_lead', title: 'Add a lead', description: 'Add a lead that came by phone, referral, in person or from orbelis.co.', inputSchema: obj({ name: str('Their name.'), contact: str('Phone number or email.'), business: str('Their business.'), need: str('What they want.', { enum: ['website', 'app', 'ai_tool', 'not_sure', 'other'] }), notes: str('Anything else worth keeping.'), source: str('Where they came from.', { enum: ['manual', 'website'] }) }, ['name']), annotations: WRITE, route: (a) => ['POST', '/api/leads', pick(a, ['name', 'contact', 'business', 'need', 'notes', 'source'])] },
  { name: 'update_lead', title: 'Update a lead', description: 'Change a lead\'s details, stage, notes or next step. Only the fields given change.', inputSchema: obj({ lead_id: str('The lead id.'), stage: str('New stage.', { enum: STAGES }), next_due: date('When the next step is due. Empty clears it.'), phone: str('Phone or email (not for WhatsApp leads).'), done: { type: 'boolean', description: 'true marks "needs you" as dealt with.' }, ...Object.fromEntries(LEAD_TEXT.map((k) => [k, str(k.replace('_', ' '))])) }, ['lead_id']), annotations: WRITE, route: (a) => ['PATCH', `/api/leads/${id(a.lead_id)}`, pick(a, [...LEAD_TEXT, 'stage', 'next_due', 'phone', 'done'])] },
  { name: 'list_tasks', title: 'List tasks', description: 'Shakir\'s to-dos, earliest due first.', inputSchema: obj({ view: str('open (default), done or all.', { enum: ['open', 'done', 'all'] }), lead_id: str('Only tasks for this lead.'), client: str('Only tasks for this client name.') }), annotations: READ, route: (a) => ['GET', `/api/tasks${q({ view: a.view, lead: a.lead_id, client: a.client })}`] },
  { name: 'add_task', title: 'Add a task', description: 'Add a to-do, on its own or for a lead or client.', inputSchema: obj({ text: str('What to do.'), due_date: date('When it is due.'), lead_id: str('The lead it is for.'), client: str('The client name it is for.') }, ['text']), annotations: WRITE, route: (a) => ['POST', '/api/tasks', pick(a, ['text', 'due_date', 'lead_id', 'client'])] },
  { name: 'update_task', title: 'Update a task', description: 'Change a task\'s text or date, or tick it done (or not done).', inputSchema: obj({ task_id: num('The task id.'), text: str('New text.'), due_date: date('New due date. Empty clears it.'), done: { type: 'boolean', description: 'true when it is done.' } }, ['task_id']), annotations: WRITE, route: (a) => ['PATCH', `/api/tasks/${id(a.task_id)}`, pick(a, ['text', 'due_date', 'done'])] },
  { name: 'list_clients', title: 'List clients', description: 'Clients with their status, what they owe, next step and open tasks.', inputSchema: obj({}), annotations: READ, route: () => ['GET', '/api/clients'] },
  { name: 'add_client', title: 'Add a client', description: 'Add a client.', inputSchema: obj({ name: str('Client name.'), status: str('Status.', { enum: ['', 'in_progress', 'live', 'paused', 'done'] }), website: str('Their website.'), contact: str('Contact details.'), notes: str('Notes.'), next_step: str('Next step.'), next_due: date('When the next step is due.') }, ['name']), annotations: WRITE, route: (a) => ['POST', '/api/clients', pick(a, ['name', 'status', 'website', 'contact', 'notes', 'next_step', 'next_due'])] },
  { name: 'update_client', title: 'Update a client', description: 'Change a client\'s details. Only the fields given change.', inputSchema: obj({ client_id: num('The client id from list_clients.'), name: str('Name.'), status: str('Status.', { enum: ['', 'in_progress', 'live', 'paused', 'done'] }), website: str('Website.'), contact: str('Contact.'), notes: str('Notes.'), next_step: str('Next step.'), next_due: date('Due date. Empty clears it.') }, ['client_id']), annotations: WRITE, route: (a) => ['PATCH', `/api/clients/${id(a.client_id)}`, pick(a, ['name', 'status', 'website', 'contact', 'notes', 'next_step', 'next_due'])] },
  { name: 'get_money', title: 'Money overview', description: 'This month\'s money in, who owes what, invoices and all quotes.', inputSchema: obj({}), annotations: READ, route: () => ['GET', '/api/money'] },
  { name: 'get_quote', title: 'Read a quote', description: 'One quote in full.', inputSchema: obj({ quote_id: num('The quote id.') }, ['quote_id']), annotations: READ, route: (a) => ['GET', `/api/quotes/${id(a.quote_id)}`] },
  { name: 'quote_packages', title: 'Quote starting points', description: 'The ready-made packages and standard terms to start a quote from.', inputSchema: obj({}), annotations: READ, route: () => ['GET', '/api/quote-packages'] },
  { name: 'add_quote', title: 'Make a quote', description: 'Make a new draft quote. It is not sent to anyone: Shakir downloads and sends it himself.', inputSchema: obj(quoteFields), annotations: WRITE, route: (a) => ['POST', '/api/quotes', pick(a, Object.keys(quoteFields))] },
  { name: 'update_quote', title: 'Change a quote', description: 'Replace a quote\'s contents. Give every field you want to keep. An accepted quote cannot be changed.', inputSchema: obj({ quote_id: num('The quote id.'), ...quoteFields }, ['quote_id']), annotations: WRITE, route: (a) => ['PUT', `/api/quotes/${id(a.quote_id)}`, pick(a, Object.keys(quoteFields))] },
  { name: 'set_quote_status', title: 'Mark a quote', description: 'Mark a quote draft, sent, accepted or declined. Accepted makes an invoice from it. This only records the status; nothing is sent.', inputSchema: obj({ quote_id: num('The quote id.'), status: str('New status.', { enum: ['draft', 'sent', 'accepted', 'declined'] }) }, ['quote_id', 'status']), annotations: WRITE, route: (a) => ['POST', `/api/quotes/${id(a.quote_id)}/status`, { status: a.status }] },
  { name: 'get_invoice', title: 'Read an invoice', description: 'One invoice with its payments.', inputSchema: obj({ invoice_id: num('The invoice id.') }, ['invoice_id']), annotations: READ, route: (a) => ['GET', `/api/invoices/${id(a.invoice_id)}`] },
  { name: 'update_invoice', title: 'Change an invoice due date', description: 'Set when an invoice is due.', inputSchema: obj({ invoice_id: num('The invoice id.'), due_date: date('Due date.') }, ['invoice_id', 'due_date']), annotations: WRITE, route: (a) => ['PATCH', `/api/invoices/${id(a.invoice_id)}`, { due_date: a.due_date }] },
  { name: 'record_payment', title: 'Record a payment', description: 'Record money received against an invoice. It cannot be more than is still owed.', inputSchema: obj({ invoice_id: num('The invoice id.'), amount: num('Amount received, whole rupees (or dirhams).'), paid_on: date('When it was paid. Default today.'), note: str('For example "UPI" or "bank transfer".') }, ['invoice_id', 'amount']), annotations: WRITE, route: (a) => ['POST', `/api/invoices/${id(a.invoice_id)}/payments`, pick(a, ['amount', 'paid_on', 'note'])] },
  { name: 'website_numbers', title: 'Website numbers', description: 'Visits, WhatsApp taps, pages and where visitors came from on orbelis.co. Daily totals only.', inputSchema: obj({ days: num('7, 30 (default) or 90.'), previews: { type: 'boolean', description: 'true for test and preview addresses instead of the real site.' } }), annotations: READ, route: (a) => ['GET', `/api/site${q({ days: a.days, test: a.previews ? 1 : '' })}`] },
]

export const INSTRUCTIONS = [
  'Orbelis\'s private inbox: leads, tasks, clients, quotes, invoices and orbelis.co\'s visit numbers. Money is in whole rupees unless a quote says AED.',
  'This connector never sends anything to a customer: no WhatsApp message and no email. Quotes are made here and Shakir sends them himself.',
  'Nothing can be deleted through it. Before marking a quote accepted or recording a payment, say what will be recorded and get a clear yes.',
].join(' ')
