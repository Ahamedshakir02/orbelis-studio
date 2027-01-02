// Leads, chats and drafts in SQL. `db` is Cloudflare D1, or the local SQLite
// file wrapped to look like D1 (see local.js), so the same code runs in both.

const LEAD_FIELDS = ['name', 'business', 'business_type', 'size', 'need', 'problem', 'timeline', 'budget', 'location']
const EDITABLE = new Set([...LEAD_FIELDS, 'stage', 'notes', 'summary', 'ai_off', 'needs_owner', 'owner_reason', 'next_step', 'next_due', 'phone'])

// Columns added after the first version went online. D1 keeps old tables, so each is added
// if it is missing; "duplicate column" means it is already there.
const MIGRATIONS = [
  "ALTER TABLE leads ADD COLUMN source TEXT NOT NULL DEFAULT 'whatsapp'",
  "ALTER TABLE leads ADD COLUMN next_step TEXT NOT NULL DEFAULT ''",
  'ALTER TABLE leads ADD COLUMN next_due TEXT',
  "ALTER TABLE login_codes ADD COLUMN sent_to TEXT NOT NULL DEFAULT ''",
  'ALTER TABLE login_codes ADD COLUMN resends INTEGER NOT NULL DEFAULT 0',
]
import { createMoney } from './money.js'
import { createClients } from './clients.js'
import { createSiteCounts } from './site-counts.js'
import { createOAuthStore } from './connector.js'

export async function migrate(db) {
  for (const sql of MIGRATIONS) {
    try { await db.prepare(sql).run() } catch (e) { if (!/duplicate column/i.test(String(e && e.message))) throw e }
  }
}

/** Today's date in India, as YYYY-MM-DD. */
export function todayIn(now, offsetMinutes = 330) {
  return new Date(now.getTime() + offsetMinutes * 60_000).toISOString().slice(0, 10)
}

export function createStore(db, { now = () => new Date() } = {}) {
  const iso = () => now().toISOString()
  const one = (sql, ...args) => db.prepare(sql).bind(...args).first()
  const all = async (sql, ...args) => (await db.prepare(sql).bind(...args).all()).results
  const run = (sql, ...args) => db.prepare(sql).bind(...args).run()

  return {
    ...createMoney(db, { now, today: () => todayIn(now()) }),
    ...createClients(db, { now }),
    ...createSiteCounts(db, { now }),
    ...createOAuthStore(db, { now }),
    now: iso,

    async lead(id) {
      return one('SELECT * FROM leads WHERE id = ?', id)
    },

    /** Finds or creates the lead for a WhatsApp ID. Returns [lead, isNew]. */
    async ensureLead(id, profileName = '') {
      const found = await one('SELECT * FROM leads WHERE id = ?', id)
      if (found) {
        if (profileName && profileName !== found.profile_name) {
          await run('UPDATE leads SET profile_name = ?, updated_at = ? WHERE id = ?', profileName, iso(), id)
          found.profile_name = profileName
        }
        return [found, false]
      }
      const t = iso()
      await run('INSERT INTO leads (id, phone, profile_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', id, `+${id}`, profileName, t, t)
      return [await one('SELECT * FROM leads WHERE id = ?', id), true]
    },

    /** Merges what the assistant learned. Never wipes a field Shakir or an earlier turn filled. */
    async learn(id, { lead = {}, stage, summary } = {}) {
      const sets = []
      const args = []
      for (const k of LEAD_FIELDS) {
        const v = String(lead[k] ?? '').trim().slice(0, 500)
        if (v) { sets.push(`${k} = ?`); args.push(v) }
      }
      const current = await one('SELECT stage FROM leads WHERE id = ?', id)
      // The assistant can move a lead forward, never back, and never past handed_over.
      const order = ['new', 'talking', 'qualified', 'handed_over']
      if (stage && order.includes(stage) && order.includes(current?.stage) && order.indexOf(stage) > order.indexOf(current.stage)) {
        sets.push('stage = ?'); args.push(stage)
      }
      if (stage === 'not_a_lead' && current?.stage === 'new') { sets.push('stage = ?'); args.push(stage) }
      if (summary) { sets.push('summary = ?'); args.push(String(summary).slice(0, 300)) }
      if (!sets.length) return
      await run(`UPDATE leads SET ${sets.join(', ')}, updated_at = ? WHERE id = ?`, ...args, iso(), id)
    },

    async update(id, patch) {
      const sets = []
      const args = []
      for (const [k, v] of Object.entries(patch)) {
        if (!EDITABLE.has(k) && k !== 'ai_paused_until') continue
        sets.push(`${k} = ?`)
        args.push(typeof v === 'boolean' ? Number(v) : v)
      }
      if (!sets.length) return this.lead(id)
      await run(`UPDATE leads SET ${sets.join(', ')}, updated_at = ? WHERE id = ?`, ...args, iso(), id)
      return this.lead(id)
    },

    async flag(id, reason) {
      await run('UPDATE leads SET needs_owner = 1, owner_reason = ?, updated_at = ? WHERE id = ?', String(reason).slice(0, 500), iso(), id)
    },

    /** Saves a message. Returns null if this WhatsApp message was already saved (webhooks repeat). */
    async addMessage(leadId, { waMessageId = null, direction, sender, kind = 'text', text = '', status = '' }) {
      const t = iso()
      try {
        const r = await run(
          'INSERT INTO messages (lead_id, wa_message_id, direction, sender, kind, text, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          leadId, waMessageId, direction, sender, kind, text, status, t,
        )
        const touch = direction === 'in' ? ', last_in_at = ?' : ''
        await run(`UPDATE leads SET last_message_at = ?${touch}, updated_at = ? WHERE id = ?`, t, ...(direction === 'in' ? [t] : []), t, leadId)
        return { id: r.meta.last_row_id, lead_id: leadId, wa_message_id: waMessageId, direction, sender, kind, text, status, created_at: t }
      } catch (e) {
        if (/UNIQUE/i.test(e.message)) return null
        throw e
      }
    },

    async setMessageStatus(id, { status, waMessageId, error = '' }) {
      if (waMessageId) await run('UPDATE messages SET status = ?, wa_message_id = ?, error = ? WHERE id = ?', status, waMessageId, error, id)
      else await run('UPDATE messages SET status = ?, error = ? WHERE id = ?', status, error, id)
    },

    /** Delivery receipts from WhatsApp. Status only moves forward. */
    async receipt(waMessageId, status, error = '') {
      const rank = { sending: 0, sent: 1, delivered: 2, read: 3 }
      const m = await one('SELECT id, status FROM messages WHERE wa_message_id = ?', waMessageId)
      if (!m) return
      if (status === 'failed' || (rank[status] ?? -1) > (rank[m.status] ?? -1)) {
        await run('UPDATE messages SET status = ?, error = ? WHERE id = ?', status, error, m.id)
      }
    },

    async messages(leadId) {
      return all('SELECT * FROM messages WHERE lead_id = ? ORDER BY id', leadId)
    },

    async pendingDraft(leadId) {
      return one("SELECT * FROM drafts WHERE lead_id = ? AND status = 'pending' ORDER BY id DESC", leadId)
    },

    async addDraft(leadId, { reply, reasons }) {
      await run("UPDATE drafts SET status = 'replaced', decided_at = ? WHERE lead_id = ? AND status = 'pending'", iso(), leadId)
      const r = await run('INSERT INTO drafts (lead_id, reply, reasons, created_at) VALUES (?, ?, ?, ?)', leadId, reply, JSON.stringify(reasons ?? []), iso())
      return r.meta.last_row_id
    },

    async draft(id) {
      return one('SELECT * FROM drafts WHERE id = ?', id)
    },

    async closeDraft(id, status) {
      await run('UPDATE drafts SET status = ?, decided_at = ? WHERE id = ?', status, iso(), id)
    },

    async closeDraftsFor(leadId, status) {
      await run("UPDATE drafts SET status = ?, decided_at = ? WHERE lead_id = ? AND status = 'pending'", status, iso(), leadId)
    },

    /** The inbox list: newest activity first, with the last message and whether a draft is waiting. */
    async leads({ stage, q } = {}) {
      const where = []
      const args = []
      if (stage === 'needs_you') where.push('l.needs_owner = 1')
      else if (stage) { where.push('l.stage = ?'); args.push(stage) }
      if (q) {
        where.push('(l.name LIKE ? OR l.profile_name LIKE ? OR l.business LIKE ? OR l.phone LIKE ? OR l.problem LIKE ? OR l.summary LIKE ?)')
        args.push(...Array(6).fill(`%${q}%`))
      }
      return all(
        `SELECT l.*,
          (SELECT text FROM messages m WHERE m.lead_id = l.id ORDER BY m.id DESC LIMIT 1) AS last_text,
          (SELECT direction FROM messages m WHERE m.lead_id = l.id ORDER BY m.id DESC LIMIT 1) AS last_direction,
          (SELECT COUNT(*) FROM drafts d WHERE d.lead_id = l.id AND d.status = 'pending') AS drafts_waiting
         FROM leads l ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
         ORDER BY l.needs_owner DESC, l.last_message_at DESC LIMIT 500`,
        ...args,
      )
    },

    /** A lead Shakir adds himself: a phone call, a referral, a walk-in. */
    async createLead({ name, phone = '', contact = '', need = '', source = 'manual', notes = '', business = '' }) {
      const t = iso()
      const id = 'm' + now().getTime().toString(36) + Math.floor(Math.random() * 1e6).toString(36)
      await run('INSERT INTO leads (id, phone, name, business, need, notes, source, stage, created_at, updated_at, last_message_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        id, String(phone || contact).slice(0, 120), String(name).slice(0, 200), String(business).slice(0, 200), need, String(notes).slice(0, 4000), source, 'new', t, t, t)
      return this.lead(id)
    },

    async tasks({ view = 'open', leadId, client } = {}) {
      const where = []
      const args = []
      if (view === 'open') where.push('t.done = 0')
      if (view === 'done') where.push('t.done = 1')
      if (leadId) { where.push('t.lead_id = ?'); args.push(leadId) }
      if (client) { where.push('t.client = ? COLLATE NOCASE'); args.push(client) }
      return all(
        `SELECT t.*, COALESCE(NULLIF(l.name, ''), NULLIF(l.profile_name, ''), l.phone) AS lead_name
         FROM tasks t LEFT JOIN leads l ON l.id = t.lead_id ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
         ORDER BY t.done, CASE WHEN t.due_date IS NULL OR t.due_date = '' THEN 1 ELSE 0 END, t.due_date, t.id DESC LIMIT 500`,
        ...args,
      )
    },

    async task(id) {
      return one('SELECT * FROM tasks WHERE id = ?', id)
    },

    async addTask({ text, dueDate = null, leadId = null, client = '' }) {
      const r = await run('INSERT INTO tasks (lead_id, client, text, due_date, created_at) VALUES (?, ?, ?, ?, ?)', leadId || null, String(client).slice(0, 200), String(text).slice(0, 500), dueDate || null, iso())
      return this.task(r.meta.last_row_id)
    },

    async updateTask(id, patch) {
      const sets = []
      const args = []
      if (typeof patch.text === 'string') { sets.push('text = ?'); args.push(patch.text.slice(0, 500)) }
      if ('due_date' in patch) { sets.push('due_date = ?'); args.push(patch.due_date || null) }
      if (typeof patch.done === 'boolean') { sets.push('done = ?', 'done_at = ?'); args.push(Number(patch.done), patch.done ? iso() : null) }
      if (sets.length) await run(`UPDATE tasks SET ${sets.join(', ')} WHERE id = ?`, ...args, id)
      return this.task(id)
    },

    async deleteTask(id) {
      await run('DELETE FROM tasks WHERE id = ?', id)
    },

    /** Everything Home shows: today at a glance, and what needs Shakir. */
    async home(today) {
      const startOfDay = new Date(Date.parse(today + 'T00:00:00+05:30')).toISOString()
      const waiting = await all(`SELECT id, name, profile_name, phone, owner_reason, last_message_at FROM leads WHERE needs_owner = 1 ORDER BY last_message_at DESC LIMIT 10`)
      const fresh = await all(`SELECT id, name, profile_name, phone, source, need, created_at FROM leads WHERE stage = 'new' AND needs_owner = 0 AND created_at >= ? ORDER BY created_at DESC LIMIT 10`, new Date(Date.parse(startOfDay) - 6 * 86_400_000).toISOString())
      const dueTasks = await all(`SELECT t.*, COALESCE(NULLIF(l.name, ''), NULLIF(l.profile_name, ''), l.phone) AS lead_name FROM tasks t LEFT JOIN leads l ON l.id = t.lead_id WHERE t.done = 0 AND t.due_date IS NOT NULL AND t.due_date <> '' AND t.due_date <= ? ORDER BY t.due_date LIMIT 10`, today)
      const followUps = await all(`SELECT id, name, profile_name, phone, next_step, next_due FROM leads WHERE next_due IS NOT NULL AND next_due <> '' AND next_due <= ? AND stage NOT IN ('won', 'lost', 'not_a_lead') ORDER BY next_due LIMIT 10`, today)
      const newToday = await one('SELECT COUNT(*) AS n FROM leads WHERE created_at >= ?', startOfDay)
      const total = await one("SELECT COUNT(*) AS n FROM leads WHERE stage <> 'not_a_lead'")
      return { waiting, fresh, dueTasks, followUps, newToday: newToday?.n ?? 0, totalLeads: total?.n ?? 0, stages: await this.counts() }
    },

    async counts() {
      const rows = await all('SELECT stage, COUNT(*) AS n FROM leads GROUP BY stage')
      const needs = await one('SELECT COUNT(*) AS n FROM leads WHERE needs_owner = 1')
      return { ...Object.fromEntries(rows.map((r) => [r.stage, r.n])), needs_you: needs?.n ?? 0 }
    },

    async addLoginCode({ id, codeHash, real, channel, sentTo = '', ip, expiresAt }) {
      await run('INSERT INTO login_codes (id, code_hash, real, channel, sent_to, ip, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', id, codeHash, real ? 1 : 0, channel, sentTo, ip, iso(), expiresAt)
      await run('DELETE FROM login_codes WHERE expires_at < ?', new Date(now().getTime() - 86_400_000).toISOString())
    },
    async loginCode(id) {
      return one('SELECT * FROM login_codes WHERE id = ?', id)
    },
    async updateLoginCode(id, patch) {
      const keys = Object.keys(patch).filter((k) => ['tries', 'used', 'channel', 'code_hash', 'expires_at', 'resends'].includes(k))
      if (keys.length) await run(`UPDATE login_codes SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, ...keys.map((k) => patch[k]), id)
    },
    /** How many codes were asked for since a time: for the owner (real ones) and from one address. */
    /** Code emails sent in the last 24 hours, first codes and new codes together. */
    /** Code emails in the last 24 hours to one address, or to every address when `to` is left out. */
    async codeEmailsToday(to) {
      const since = new Date(now().getTime() - 86_400_000).toISOString()
      const r = to === undefined
        ? await one('SELECT COALESCE(SUM(1 + resends), 0) AS n FROM login_codes WHERE real = 1 AND created_at > ?', since)
        : await one('SELECT COALESCE(SUM(1 + resends), 0) AS n FROM login_codes WHERE real = 1 AND sent_to = ? AND created_at > ?', to, since)
      return r?.n ?? 0
    },
    async addSession({ idHash, expiresAt }) {
      await run('INSERT INTO sessions (id_hash, created_at, expires_at) VALUES (?, ?, ?)', idHash, iso(), expiresAt)
      await run('DELETE FROM sessions WHERE expires_at < ?', iso())
    },
    async sessionAlive(idHash) {
      return Boolean(idHash && (await one('SELECT 1 AS ok FROM sessions WHERE id_hash = ? AND expires_at > ?', idHash, iso())))
    },
    async endSession(idHash) { await run('DELETE FROM sessions WHERE id_hash = ?', idHash) },
    async endAllSessions() { await run('DELETE FROM sessions') },
    /** A full copy of the business data, for Shakir to keep. Sign-in codes, sessions, keys and tokens are left out. */
    async exportAll() {
      const out = {}
      for (const t of ['leads', 'messages', 'drafts', 'tasks', 'quotes', 'invoices', 'payments', 'clients', 'site_counts']) out[t] = await all(`SELECT * FROM ${t}`)
      return out
    },
    async codeRequests(sinceIso, ip, to = '') {
      const real = await one('SELECT COUNT(*) AS n FROM login_codes WHERE real = 1 AND sent_to = ? AND created_at > ?', to, sinceIso)
      const realFromIp = await one('SELECT COUNT(*) AS n FROM login_codes WHERE real = 1 AND ip = ? AND created_at > ?', ip, sinceIso)
      const fromIp = await one('SELECT COUNT(*) AS n FROM login_codes WHERE ip = ? AND created_at > ?', ip, sinceIso)
      return { real: real?.n ?? 0, realFromIp: realFromIp?.n ?? 0, fromIp: fromIp?.n ?? 0 }
    },

    async loginAttempts(ip, sinceIso) {
      const r = await one('SELECT COUNT(*) AS n FROM login_attempts WHERE ip = ? AND at > ?', ip, sinceIso)
      return r?.n ?? 0
    },
    async recordFailedLogin(ip) {
      await run('INSERT INTO login_attempts (ip, at) VALUES (?, ?)', ip, iso())
      await run('DELETE FROM login_attempts WHERE at < ?', new Date(now().getTime() - 86_400_000).toISOString())
    },
  }
}
