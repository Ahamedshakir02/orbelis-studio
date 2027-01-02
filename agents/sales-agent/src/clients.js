// Clients for the inbox. The first time Clients opens, it adds the three clients Shakir named,
// with only what we know for sure; anything not on record shows as a [bracket] to fill in.

export const CLIENT_STATUSES = ['', 'in_progress', 'live', 'paused', 'done']
const FIRST_CLIENTS = [
  { name: 'Safari Typing', status: 'live', website: 'safaritypingservices.com' },
  { name: 'Sea Shark', status: '', website: 'seasharkuae.com' },
  { name: 'Holytouch', status: 'in_progress', website: 'holytouch-website.vercel.app' },
]
const DATE = /^\d{4}-\d{2}-\d{2}$/

export function createClients(db, { now = () => new Date() } = {}) {
  const one = (sql, ...args) => db.prepare(sql).bind(...args).first()
  const all = async (sql, ...args) => (await db.prepare(sql).bind(...args).all()).results
  const run = (sql, ...args) => db.prepare(sql).bind(...args).run()
  const iso = () => now().toISOString()

  return {
    async clients() {
      if (!(await one("SELECT value FROM app_settings WHERE key = 'clients_added'"))) {
        for (const c of FIRST_CLIENTS) await run('INSERT OR IGNORE INTO clients (name, status, website, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', c.name, c.status, c.website, iso(), iso())
        await run("INSERT OR REPLACE INTO app_settings (key, value) VALUES ('clients_added', '1')")
      }
      const rows = await all('SELECT * FROM clients ORDER BY name COLLATE NOCASE')
      const invoices = await all('SELECT i.client_name, i.client_business, i.total, i.currency, COALESCE((SELECT SUM(amount) FROM payments p WHERE p.invoice_id = i.id), 0) AS paid FROM invoices i')
      const tasks = await all("SELECT client, COUNT(*) AS n FROM tasks WHERE done = 0 AND client <> '' GROUP BY client")
      return rows.map((c) => {
        const key = c.name.toLowerCase()
        const mine = invoices.filter((i) => [i.client_name, i.client_business].some((v) => (v || '').toLowerCase() === key))
        const owed = {}
        for (const i of mine) if (i.total > i.paid) owed[i.currency] = (owed[i.currency] || 0) + i.total - i.paid
        return { ...c, invoices: mine.length, owed, open_tasks: tasks.find((t) => t.client.toLowerCase() === key)?.n ?? 0 }
      })
    },
    async client(id) {
      return one('SELECT * FROM clients WHERE id = ?', id)
    },
    async addClient({ name, status = '', website = '' }) {
      const r = await run('INSERT INTO clients (name, status, website, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', name, status, website, iso(), iso())
      return this.client(r.meta.last_row_id)
    },
    async updateClient(id, patch) {
      const sets = []
      const args = []
      for (const [k, v] of Object.entries(patch)) { sets.push(`${k} = ?`); args.push(v) }
      if (sets.length) await run(`UPDATE clients SET ${sets.join(', ')}, updated_at = ? WHERE id = ?`, ...args, iso(), id)
      return this.client(id)
    },
  }
}

/** Checks a client edit from the inbox. Returns { patch } or { error }. */
export function cleanClient(body = {}) {
  const patch = {}
  for (const [k, max] of [['name', 120], ['website', 200], ['contact', 200], ['notes', 4000], ['next_step', 500]]) {
    if (typeof body[k] === 'string') patch[k] = body[k].trim().slice(0, max)
  }
  if ('name' in patch && !patch.name) return { error: 'Add a name.' }
  if (typeof body.status === 'string') {
    if (!CLIENT_STATUSES.includes(body.status)) return { error: 'Unknown status.' }
    patch.status = body.status
  }
  if ('next_due' in body) {
    if (body.next_due && !DATE.test(body.next_due)) return { error: 'That date does not look right.' }
    patch.next_due = body.next_due || null
  }
  return { patch }
}
