// Everything that knows about the WhatsApp Cloud API (Meta, direct, no partner):
// checking that a webhook really came from Meta, reading it, and sending text.
// Uses only fetch and Web Crypto, so it runs on Cloudflare Workers and Node alike.

export const GRAPH_VERSION = 'v26.0'

const enc = new TextEncoder()

async function hmacHex(secret, body) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('HMAC', key, typeof body === 'string' ? enc.encode(body) : body)
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function safeEqual(a, b) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

/** Meta signs every webhook with the app secret (X-Hub-Signature-256: sha256=<hex>). */
export async function verifySignature(appSecret, rawBody, header) {
  if (!appSecret || !header?.startsWith('sha256=')) return false
  return safeEqual(await hmacHex(appSecret, rawBody), header.slice(7))
}

export async function sign(appSecret, rawBody) {
  return `sha256=${await hmacHex(appSecret, rawBody)}`
}

/**
 * Turns a webhook body into simple events:
 *   { type: 'message', from, name, id, kind, text, at }
 *   { type: 'echo', to, id, text, at }      (only if the number is ever connected through a partner that keeps the app)
 *   { type: 'status', id, status, error }
 * Group chats and anything we do not understand are skipped.
 */
export function readWebhook(body, { phoneNumberId } = {}) {
  const events = []
  for (const entry of body?.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const v = change.value ?? {}
      // One app can serve several numbers; only handle ours.
      if (phoneNumberId && v.metadata?.phone_number_id && v.metadata.phone_number_id !== phoneNumberId) continue
      const names = Object.fromEntries((v.contacts ?? []).map((c) => [c.wa_id, c.profile?.name ?? '']))
      if (change.field === 'messages') {
        for (const m of v.messages ?? []) {
          if (m.group_id || m.context?.group_id) continue
          const kind = m.type
          let text = ''
          if (kind === 'text') text = m.text?.body ?? ''
          else if (kind === 'button') text = m.button?.text ?? ''
          else if (kind === 'interactive') text = m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title ?? ''
          else if (['image', 'video', 'document'].includes(kind)) text = m[kind]?.caption ?? ''
          else if (kind === 'reaction' || kind === 'system' || kind === 'unsupported' || kind === 'request_welcome') {
            if (kind !== 'request_welcome') continue
          }
          events.push({ type: 'message', from: m.from, name: names[m.from] ?? '', id: m.id, kind, text: String(text).slice(0, 4000), at: m.timestamp })
        }
        for (const s of v.statuses ?? []) {
          events.push({ type: 'status', id: s.id, status: s.status, error: s.errors?.[0]?.title ?? s.errors?.[0]?.message ?? '' })
        }
      }
      if (change.field === 'smb_message_echoes') {
        for (const m of v.message_echoes ?? []) {
          events.push({ type: 'echo', to: m.to, id: m.id, text: m.text?.body ?? '', at: m.timestamp })
        }
      }
    }
  }
  return events
}

/** Sends through Meta's Graph API. */
export function cloudApi({ token, phoneNumberId, version = GRAPH_VERSION, fetchImpl = fetch }) {
  async function call(payload) {
    const res = await fetchImpl(`https://graph.facebook.com/${version}/${phoneNumberId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', ...payload }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      const err = new Error(data?.error?.message || `WhatsApp said ${res.status}`)
      err.code = data?.error?.code
      throw err
    }
    return data
  }
  return {
    name: 'whatsapp',
    async sendText(to, text) {
      const data = await call({ recipient_type: 'individual', to, type: 'text', text: { preview_url: false, body: text } })
      return { id: data.messages?.[0]?.id }
    },
    async markRead(messageId) {
      await call({ status: 'read', message_id: messageId }).catch(() => {})
    },
  }
}

/** For the demo and tests: "sends" by keeping the message, so nothing leaves this computer. */
/** Used online before Meta is connected: nothing can be sent, and the inbox says so. */
export function notConnected() {
  return {
    name: 'not_connected',
    async sendText() { throw new Error('WhatsApp is not connected yet (WA_TOKEN and WA_PHONE_NUMBER_ID are not set).') },
    async markRead() {},
  }
}

export function fakeWhatsApp() {
  const sent = []
  let n = 0
  return {
    name: 'simulator',
    sent,
    async sendText(to, text) {
      const id = `wamid.SIM${Date.now()}${n++}`
      sent.push({ id, to, text, at: new Date().toISOString() })
      return { id }
    },
    async markRead() {},
  }
}
