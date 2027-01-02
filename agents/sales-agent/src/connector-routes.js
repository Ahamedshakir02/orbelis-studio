// HTTP side of the Claude connector: OAuth discovery, registration, the consent page, tokens, and /mcp.
// See connector.js for who can connect and what the tools may do.
import { keyedHash, nextCookie } from './auth.js'
import { connectPage } from './pages.js'
import { TOOLS, INSTRUCTIONS, MCP_VERSIONS, ACCESS_MS, REFRESH_MS, allowedRedirect, newToken, pkceChallenge } from './connector.js'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, mcp-protocol-version, mcp-session-id',
  'Access-Control-Expose-Headers': 'www-authenticate, mcp-session-id',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}
const j = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...CORS, ...extra } })
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const CODE_MS = 5 * 60_000

export function createConnector({ config, store, api, signedIn, secure, log = console }) {
  const hash = (kind, token) => keyedHash(config.sessionSecret, `oauth:${kind}:${token}`)
  const regByIp = new Map()

  const origin = (req) => new URL(req.url).origin
  const metadataUrl = (req) => `${origin(req)}/.well-known/oauth-protected-resource`

  function page(title, body, { formTo = '' } = {}) {
    const formAction = ["'self'", formTo].filter(Boolean).join(' ')
    return new Response(connectPage(title, body), {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': `default-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; frame-ancestors 'none'; form-action ${formAction}; base-uri 'none'`,
      },
    })
  }
  const problem = (msg) => page('Cannot connect', `<h1 class="d">Can't connect</h1><p class="login-note">${esc(msg)}</p><p class="login-note">Start again from Claude's connector settings.</p>`)

  function consent(r) {
    const to = new URL(r.redirect_uri)
    return page('Connect Claude', `<h1 class="d">Connect Claude?</h1>
  <p class="login-note">Claude will be able to read your leads, chats, tasks, clients, quotes, invoices and website numbers, and add or change them.</p>
  <p class="login-note">It can't delete anything, send a WhatsApp message or an email, or change who can sign in.</p>
  <p class="login-note">It goes back to <strong>${esc(to.host)}</strong>. You can disconnect it at any time from the inbox.</p>
  <form method="post" action="/oauth/consent"><input type="hidden" name="r" value="${esc(r.id)}"><input type="hidden" name="choice" value="allow"><button type="submit" class="btn primary">Allow</button></form>
  <div class="login-links"><form method="post" action="/oauth/consent"><input type="hidden" name="r" value="${esc(r.id)}"><input type="hidden" name="choice" value="deny"><button type="submit" class="link">Cancel</button></form></div>`, { formTo: to.origin })
  }

  const back = (r, params) => {
    const u = new URL(r.redirect_uri)
    for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v)
    if (r.state) u.searchParams.set('state', r.state)
    return new Response(null, { status: 303, headers: { Location: u.toString(), 'Cache-Control': 'no-store' } })
  }

  async function issue(clientId) {
    const access = newToken()
    const refresh = newToken()
    await store.addGrant({ hash: await hash('access', access), kind: 'access', clientId, ms: ACCESS_MS })
    await store.addGrant({ hash: await hash('refresh', refresh), kind: 'refresh', clientId, ms: REFRESH_MS })
    return j({ access_token: access, token_type: 'Bearer', expires_in: ACCESS_MS / 1000, refresh_token: refresh, scope: 'inbox' })
  }

  async function form(req) {
    const type = req.headers.get('Content-Type') || ''
    if (type.includes('application/json')) return new Map(Object.entries(await req.json().catch(() => ({}))).map(([k, v]) => [k, String(v)]))
    return new Map([...(await req.formData().catch(() => new FormData())).entries()].map(([k, v]) => [k, String(v)]))
  }

  async function mcp(req) {
    const challenge = { 'WWW-Authenticate': `Bearer resource_metadata="${metadataUrl(req)}"` }
    if (req.method === 'GET') return j({ error: 'Use POST.' }, 405, { Allow: 'POST, OPTIONS' })
    if (req.method !== 'POST') return j({ error: 'POST only.' }, 405, { Allow: 'POST, OPTIONS' })
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim()
    if (!token) return j({ error: 'Sign in first.' }, 401, challenge)
    if (!(await store.grant(await hash('access', token), 'access'))) {
      return j({ error: 'Sign in again.' }, 401, { 'WWW-Authenticate': `Bearer error="invalid_token", resource_metadata="${metadataUrl(req)}"` })
    }
    let body
    try { body = await req.json() } catch { return j({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400) }
    const list = Array.isArray(body) ? body : [body]
    const answers = []
    for (const m of list) { const a = await rpc(m, req); if (a) answers.push(a) }
    if (!answers.length) return new Response(null, { status: 202, headers: CORS })
    return j(Array.isArray(body) ? answers : answers[0])
  }

  async function rpc(m, req) {
    const ok = (result) => ({ jsonrpc: '2.0', id: m.id, result })
    const fail = (code, message) => ({ jsonrpc: '2.0', id: m?.id ?? null, error: { code, message } })
    if (!m || m.jsonrpc !== '2.0' || typeof m.method !== 'string') return fail(-32600, 'Invalid request')
    if (m.id === undefined || m.id === null) return null
    if (m.method === 'initialize') {
      const asked = String(m.params?.protocolVersion ?? '')
      return ok({ protocolVersion: MCP_VERSIONS.includes(asked) ? asked : MCP_VERSIONS[0], capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'orbelis-inbox', title: 'Orbelis inbox', version: '1.0.0' }, instructions: INSTRUCTIONS })
    }
    if (m.method === 'ping') return ok({})
    if (m.method === 'tools/list') return ok({ tools: TOOLS.map(({ route: _r, ...t }) => t) })
    if (m.method === 'tools/call') {
      const tool = TOOLS.find((t) => t.name === m.params?.name)
      if (!tool) return fail(-32602, `Unknown tool: ${m.params?.name}`)
      const args = m.params?.arguments && typeof m.params.arguments === 'object' ? m.params.arguments : {}
      const [method, path, data] = tool.route(args)
      const url = new URL(path, origin(req))
      const inner = new Request(url, { method, headers: { 'X-Orbelis': '1', 'Content-Type': 'application/json' }, body: method === 'GET' ? undefined : JSON.stringify(data ?? {}) })
      let res
      try { res = await api(inner, url.pathname) } catch (e) { log.error?.(`[connector] ${tool.name}: ${e.message}`); return ok({ content: [{ type: 'text', text: e.status ? e.message : 'Something went wrong. Try again.' }], isError: true }) }
      const out = await res.json().catch(() => ({}))
      if (res.status >= 400) return ok({ content: [{ type: 'text', text: out.error || `Failed (${res.status}).` }], isError: true })
      return ok({ content: [{ type: 'text', text: JSON.stringify(out) }], structuredContent: out })
    }
    return fail(-32601, `Method not found: ${m.method}`)
  }

  /** Answers the connector's paths, or returns null for anything else. */
  return async function route(req, path) {
    if (req.method === 'OPTIONS' && (path === '/mcp' || path.startsWith('/oauth/') || path.startsWith('/.well-known/'))) return new Response(null, { status: 204, headers: CORS })
    const base = origin(req)

    if (path === '/.well-known/oauth-protected-resource' || path === '/.well-known/oauth-protected-resource/mcp') {
      return j({ resource: `${base}/mcp`, authorization_servers: [base], bearer_methods_supported: ['header'], resource_name: 'Orbelis inbox', scopes_supported: ['inbox'] })
    }
    if (path === '/.well-known/oauth-authorization-server' || path === '/.well-known/openid-configuration') {
      return j({
        issuer: base, authorization_endpoint: `${base}/oauth/authorize`, token_endpoint: `${base}/oauth/token`, registration_endpoint: `${base}/oauth/register`,
        response_types_supported: ['code'], grant_types_supported: ['authorization_code', 'refresh_token'], code_challenge_methods_supported: ['S256'],
        token_endpoint_auth_methods_supported: ['none'], scopes_supported: ['inbox'],
      })
    }
    if (path === '/mcp') return mcp(req)

    if (path === '/oauth/register' && req.method === 'POST') {
      const ip = req.headers.get('CF-Connecting-IP') || 'local'
      const hour = Math.floor(Date.now() / 3600_000)
      const key = `${ip}:${hour}`
      regByIp.set(key, (regByIp.get(key) || 0) + 1)
      if (regByIp.size > 5000) regByIp.clear()
      if (regByIp.get(key) > 20) return j({ error: 'slow_down', error_description: 'Too many registrations. Try again later.' }, 429)
      const body = await req.json().catch(() => ({}))
      const uris = Array.isArray(body.redirect_uris) ? body.redirect_uris.map(String).slice(0, 5) : []
      if (!uris.length || !uris.every(allowedRedirect)) return j({ error: 'invalid_redirect_uri', error_description: 'Only Claude can connect to this inbox.' }, 400)
      const name = String(body.client_name ?? 'Claude').slice(0, 100)
      if ((await store.oauthClientCount()) >= 50) return j({ error: 'slow_down', error_description: 'Too many connections waiting. Try again later.' }, 429)
      const clientId = await store.addOAuthClient({ name, redirectUris: uris })
      return j({ client_id: clientId, client_name: name, redirect_uris: uris, token_endpoint_auth_method: 'none', grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], client_id_issued_at: Math.floor(Date.now() / 1000) }, 201)
    }

    if (path === '/oauth/authorize' && req.method === 'GET') {
      const p = new URL(req.url).searchParams
      const client = await store.oauthClient(p.get('client_id') || '')
      if (!client) return problem('This connection request is not known here.')
      const redirectUri = p.get('redirect_uri') || (client.redirect_uris.length === 1 ? client.redirect_uris[0] : '')
      if (!client.redirect_uris.includes(redirectUri)) return problem('This connection request goes somewhere it should not.')
      const r = { redirect_uri: redirectUri, state: p.get('state') || '' }
      if (p.get('response_type') !== 'code') return back(r, { error: 'unsupported_response_type' })
      if (p.get('code_challenge_method') !== 'S256' || !/^[A-Za-z0-9_-]{43,128}$/.test(p.get('code_challenge') || '')) return back(r, { error: 'invalid_request', error_description: 'PKCE with S256 is required.' })
      const id = await store.addOAuthRequest({ clientId: client.id, redirectUri, state: r.state.slice(0, 500), codeChallenge: p.get('code_challenge') })
      if (await signedIn(req)) return new Response(null, { status: 303, headers: { Location: `/oauth/consent?r=${id}` } })
      return new Response(null, { status: 303, headers: { Location: '/login', 'Set-Cookie': nextCookie(id, { secure }) } })
    }

    if (path === '/oauth/consent') {
      if (!(await signedIn(req))) return new Response(null, { status: 303, headers: { Location: '/login' } })
      if (req.method === 'GET') {
        const r = await store.oauthRequest(new URL(req.url).searchParams.get('r') || '')
        return r ? consent(r) : problem('This connection request has ended. Start again from Claude.')
      }
      if (req.method !== 'POST') return j({ error: 'Not found.' }, 404)
      const f = await req.formData().catch(() => new FormData())
      const r = await store.oauthRequest(String(f.get('r') || ''))
      if (!r) return problem('This connection request has ended. Start again from Claude.')
      await store.dropOAuthRequest(r.id)
      if (f.get('choice') !== 'allow') return back(r, { error: 'access_denied' })
      const code = newToken()
      await store.addGrant({ hash: await hash('code', code), kind: 'code', clientId: r.client_id, redirectUri: r.redirect_uri, codeChallenge: r.code_challenge, ms: CODE_MS })
      return back(r, { code })
    }

    if (path === '/oauth/token' && req.method === 'POST') {
      const f = await form(req)
      const clientId = f.get('client_id') || ''
      const client = await store.oauthClient(clientId)
      if (!client) return j({ error: 'invalid_client' }, 401)
      if (f.get('grant_type') === 'authorization_code') {
        const h = await hash('code', f.get('code') || '')
        const g = await store.grant(h, 'code')
        if (!g || g.client_id !== client.id || g.redirect_uri !== f.get('redirect_uri')) return j({ error: 'invalid_grant' }, 400)
        if ((await pkceChallenge(f.get('code_verifier') || '')) !== g.code_challenge) return j({ error: 'invalid_grant', error_description: 'PKCE check failed.' }, 400)
        if (!(await store.useGrant(h))) return j({ error: 'invalid_grant' }, 400)
        return issue(client.id)
      }
      if (f.get('grant_type') === 'refresh_token') {
        const h = await hash('refresh', f.get('refresh_token') || '')
        const g = await store.grant(h, 'refresh')
        if (!g || g.client_id !== client.id || !(await store.useGrant(h))) {
          // A refresh token that was already used means a copy is loose somewhere: cut that connection off.
          if (await store.usedGrant(h, client.id)) await store.dropClientGrants(client.id)
          return j({ error: 'invalid_grant' }, 400)
        }
        return issue(client.id)
      }
      return j({ error: 'unsupported_grant_type' }, 400)
    }
    return null
  }
}
