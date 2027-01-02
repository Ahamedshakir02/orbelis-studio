import { codeEmail } from './email.js'
// Sign-in for the inbox: phone number, then a one-time code. No passwords.
//
// The code goes to Shakir's WhatsApp (an approved authentication template from
// the Orbelis number), or by email if WhatsApp is not set up, fails, or he asks
// for it. Only the one owner number can ever get a code. Every answer looks the
// same whether or not the number is known, codes are single use, last 5
// minutes, are stored hashed, and allow 5 wrong tries.
const enc = new TextEncoder()
const SESSION_COOKIE = 'orbelis_inbox'
const CHALLENGE_COOKIE = 'orbelis_signin'
export const SESSION_MS = 12 * 3600_000
export const CODE_MS = 5 * 60_000
export const MAX_TRIES = 5
export const MAX_CODES_PER_15_MIN = 4   // real code emails to one allowed address
export const MAX_CODES_PER_IP = 3        // real code emails asked for from one address
export const MAX_RESENDS = 2             // "Send a new code" on one sign-in
export const MAX_CODE_EMAILS_PER_DAY = 10 // to one allowed address; so a stranger who fills one address's limit never blocks the other

function b64url(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/[+/=]/g, (c) => ({ '+': '-', '/': '_', '=': '' })[c])
}

async function hmac(secret, text) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return b64url(await crypto.subtle.sign('HMAC', key, enc.encode(text)))
}

export function same(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false
  let x = 0
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return x === 0
}

export const digits = (s) => String(s ?? '').replace(/\D/g, '')

/** Indian numbers typed without the country code still match. */
export function samePhone(owner, typed) {
  const a = digits(owner)
  let b = digits(typed)
  if (!a || b.length < 10) return false
  if (b.length === 10 && a.length === 12 && a.startsWith('91')) b = `91${b}`
  return same(a, b)
}

export function randomCode() {
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000
  return String(n).padStart(6, '0')
}

export function randomId() {
  return b64url(crypto.getRandomValues(new Uint8Array(18)))
}

export const hashCode = (secret, id, code) => hmac(secret, `code:${id}:${code}`)

export function maskPhone(p) {
  const d = digits(p)
  return d ? `+${d.slice(0, 2)} ••••• ${d.slice(-3)}` : ''
}
export function maskEmail(e) {
  const [u, h] = String(e ?? '').split('@')
  return h ? `${u.slice(0, 2)}•••@${h}` : ''
}

// ---- Session (after a correct code) ----

export async function makeSession(secret, now = Date.now()) {
  const exp = String(now + SESSION_MS)
  return `${exp}.${await hmac(secret, `session:${exp}`)}`
}

function readCookie(header, name) {
  return (header ?? '').split(/;\s*/).find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1) ?? ''
}

export async function validSession(secret, cookieHeader, now = Date.now()) {
  const [exp, sig] = readCookie(cookieHeader, SESSION_COOKIE).split('.')
  if (!secret || !exp || !sig || !(Number(exp) > now)) return false
  return same(await hmac(secret, `session:${exp}`), sig)
}

const attrs = (secure, maxAge) => `Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure ? '; Secure' : ''}`
export const sessionCookie = (v, { secure = true } = {}) => `${SESSION_COOKIE}=${v}; ${attrs(secure, SESSION_MS / 1000)}`
export const clearSession = ({ secure = true } = {}) => `${SESSION_COOKIE}=; ${attrs(secure, 0)}`
export const challengeCookie = (id, { secure = true } = {}) => `${CHALLENGE_COOKIE}=${id}; ${attrs(secure, CODE_MS / 1000)}`
export const clearChallenge = ({ secure = true } = {}) => `${CHALLENGE_COOKIE}=; ${attrs(secure, 0)}`
export const challengeId = (cookieHeader) => readCookie(cookieHeader, CHALLENGE_COOKIE)

// ---- Sending the code ----

/** WhatsApp: an approved "authentication" template with a copy-code button. Meta fixes the wording. */
export function whatsappCodeSender({ token, phoneNumberId, template, language = 'en', version, fetchImpl = fetch }) {
  return async function send(to, code) {
    const res = await fetchImpl(`https://graph.facebook.com/${version}/${phoneNumberId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp', to: digits(to), type: 'template',
        template: {
          name: template, language: { code: language },
          components: [
            { type: 'body', parameters: [{ type: 'text', text: code }] },
            { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: code }] },
          ],
        },
      }),
    })
    if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.error?.message || `WhatsApp said ${res.status}`)
  }
}

/** Email through Resend, the same service BeatBook uses (from an address on mail.orbelis.co). */
export function emailCodeSender({ apiKey, from, fetchImpl = fetch }) {
  return async function send(to, code, id) {
    const res = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': `signin-${id}-${Date.now()}` },
      body: JSON.stringify({
        from, to: [to],
        ...codeEmail(code, { minutes: CODE_MS / 60_000 }),
      }),
    })
    if (!res.ok) throw new Error(`Email failed (${res.status})`)
  }
}
