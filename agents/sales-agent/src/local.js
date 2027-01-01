// Runs the agent on this computer: a SQLite file shaped like Cloudflare D1 and
// a small web server. `npm run demo` adds the WhatsApp simulator, so the whole
// thing can be tried with no Meta account, no number and no key.
import { createServer } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from './config.js'

const here = dirname(fileURLToPath(import.meta.url))

/** The few D1 calls the store uses, on top of node:sqlite. */
export function d1(file = ':memory:') {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true })
  const db = new DatabaseSync(file)
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;')
  db.exec(readFileSync(join(here, 'schema.sql'), 'utf8'))
  for (const col of ["source TEXT NOT NULL DEFAULT 'whatsapp'", "next_step TEXT NOT NULL DEFAULT ''", 'next_due TEXT']) {
    try { db.exec(`ALTER TABLE leads ADD COLUMN ${col}`) } catch { /* already there */ }
  }
  const wrap = (sql, args = []) => ({
    bind: (...a) => wrap(sql, a),
    async first() { return db.prepare(sql).get(...args) ?? null },
    async all() { return { results: db.prepare(sql).all(...args) } },
    async run() { const r = db.prepare(sql).run(...args); return { meta: { last_row_id: Number(r.lastInsertRowid), changes: r.changes } } },
  })
  return { prepare: (sql) => wrap(sql), raw: db }
}

/** Node's http request to a fetch Request, and the Response back. */
async function toRequest(req, port) {
  const chunks = []
  for await (const c of req) chunks.push(c)
  const body = chunks.length ? Buffer.concat(chunks) : undefined
  const headers = new Headers()
  for (const [k, v] of Object.entries(req.headers)) if (v != null) headers.set(k, Array.isArray(v) ? v.join(', ') : v)
  return new Request(`http://localhost:${port}${req.url}`, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : body })
}

export function serve({ env = process.env, port = Number(env.PORT || 3000), host = env.HOST || '127.0.0.1' } = {}) {
  const db = d1(env.AGENT_DB || join(here, '..', 'data', 'local.sqlite'))
  const { app, config } = build(env, {
    db,
    simulatorAllowed: true,
    localCodeLog: (code) => console.log(`\n  Sign-in code (local demo only): ${code}\n`),
  })
  const server = createServer(async (req, res) => {
    const pending = []
    const response = await app(await toRequest(req, port), { waitUntil: (p) => pending.push(p) })
    const headers = {}
    response.headers.forEach((v, k) => { headers[k] = k === 'set-cookie' ? response.headers.getSetCookie() : v })
    res.writeHead(response.status, headers)
    res.end(Buffer.from(await response.arrayBuffer()))
    await Promise.allSettled(pending)
  })
  server.listen(port, host, () => {
    console.log(`Orbelis sales agent on http://${host}:${port}`)
    console.log(`  Inbox:     http://${host}:${port}/inbox  (sign in with ${config.ownerPhone ? '+' + config.ownerPhone : 'OWNER_PHONE'})`)
    if (config.transportName === 'simulator') console.log(`  Simulator: http://${host}:${port}/simulator  (test mode: nothing goes to real WhatsApp)`)
  })
  return server
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.env.SIMULATOR === '1' && !process.env.SESSION_SECRET) process.env.SESSION_SECRET = crypto.randomUUID() + crypto.randomUUID()
  serve()
}
