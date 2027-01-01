// Cloudflare Worker entry. D1 is bound as DB; secrets are set in the Worker's settings.
import { build } from './config.js'
import schema from './schema.sql'

let built
let tablesReady
// Creates any missing tables once per instance (every statement is CREATE ... IF NOT EXISTS).
async function ensureTables(db) {
  const statements = schema.replace(/--.*$/gm, '').split(';').map((s) => s.trim()).filter(Boolean)
  await db.batch(statements.map((s) => db.prepare(s)))
}

export default {
  async fetch(request, env, ctx) {
    tablesReady ??= ensureTables(env.DB).catch((e) => { tablesReady = null; throw e })
    await tablesReady
    built ??= build(env, { db: env.DB })
    return built.app(request, ctx)
  },
}
