// Cloudflare Worker entry. D1 is bound as DB; secrets come from `wrangler secret put`.
import { build } from './config.js'

let built
export default {
  async fetch(request, env, ctx) {
    built ??= build(env, { db: env.DB })
    return built.app(request, ctx)
  },
}
