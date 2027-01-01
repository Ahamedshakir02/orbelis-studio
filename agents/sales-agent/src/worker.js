// Cloudflare Worker entry. D1 is bound as DB; secrets are set in the Worker's settings.
import { build } from './config.js'
import schema from './schema.sql'

let built
let ready
// Creates any missing tables once per instance (every statement is CREATE ... IF NOT EXISTS).
async function ensureTables(db) {
  const statements = schema.replace(/--.*$/gm, '').split(';').map((s) => s.trim()).filter(Boolean)
  await db.batch(statements.map((s) => db.prepare(s)))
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
    ready ??= setup(env).catch((e) => { ready = null; throw e })
    built ??= await ready
    return built.app(request, ctx)
  },
}
