// Cloudflare Worker entry. D1 is bound as DB; secrets are set in the Worker's settings.
import { build } from './config.js'
import schema from './schema.js'
import { migrate } from './store.js'

let built
let ready
// Creates any missing tables once per instance (every statement is CREATE ... IF NOT EXISTS).
async function ensureTables(db) {
  const statements = schema.replace(/--.*$/gm, '').split(';').map((s) => s.trim()).filter(Boolean)
  await db.batch(statements.map((s) => db.prepare(s)))
  await migrate(db)
}

// Without a SESSION_SECRET secret, the Worker makes a random one once and keeps it in its own
// database, so nobody has to create or paste it. A SESSION_SECRET secret, if set, wins.
async function sessionSecret(env) {
  if (env.SESSION_SECRET) return env.SESSION_SECRET
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  const fresh = btoa(String.fromCharCode(...bytes)).replace(/[+/=]/g, (c) => ({ '+': '-', '/': '_', '=': '' })[c])
  await env.DB.prepare('INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)').bind('session_secret', fresh).run()
  return (await env.DB.prepare('SELECT value FROM app_settings WHERE key = ?').bind('session_secret').first()).value
}

async function setup(env) {
  await ensureTables(env.DB)
  return build({ ...env, SESSION_SECRET: await sessionSecret(env) }, { db: env.DB })
}

export default {
  async fetch(request, env, ctx) {
    try {
      ready ??= setup(env).catch((e) => { ready = null; throw e })
      built ??= await ready
      return await built.app(request, ctx)
    } catch (e) {
      // The reason is shown on /health only. It names a setting or a step, never a secret value.
      console.error('orbelis-sales-agent failed:', (e && e.stack) || e)
      const health = new URL(request.url).pathname === '/health'
      const body = { ok: false, ...(health ? { error: String((e && e.message) || e).slice(0, 300) } : {}) }
      return new Response(JSON.stringify(body), { status: 500, headers: { 'content-type': 'application/json' } })
    }
  },
}
