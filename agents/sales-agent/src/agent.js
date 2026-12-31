// What happens when WhatsApp tells us something, and when Shakir acts in the inbox.
//
// Order matters. The customer's message is saved first. A chat Shakir is
// handling is left to him. Urgent words get the fixed urgent reply before the
// model is called. Every failure still leaves the customer with an answer and
// the lead flagged for Shakir. Silence is the outcome this file rules out.
import { checkReply, isUrgent, withIntro } from './rules.js'

export const MODES = ['auto', 'drafts']
const DAY = 86_400_000

export class OwnerError extends Error {
  constructor(message, status = 400) { super(message); this.status = status }
}

export function createAgent({
  biz, store, wa, brain,
  mode = 'auto',
  replyDelayMs = 4000,        // wait for a burst of messages to finish before answering once
  pauseAfterOwnerMs = 12 * 3600_000,
  brainTimeoutMs = 50_000,
  notify = async () => {},
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  log = console,
}) {
  if (!MODES.includes(mode)) throw new Error(`Unknown mode "${mode}". Use one of: ${MODES.join(', ')}`)
  const fill = (t) => t.replaceAll('{phone}', biz.phone)

  async function sendOut(lead, text, { sender = 'assistant', kind = 'text' } = {}) {
    const msg = await store.addMessage(lead.id, { direction: 'out', sender, kind, text, status: 'sending' })
    try {
      const { id } = await wa.sendText(lead.id, text)
      await store.setMessageStatus(msg.id, { status: 'sent', waMessageId: id ?? null })
      return { ...msg, status: 'sent', wa_message_id: id }
    } catch (e) {
      log.error?.(`[agent] send to ${lead.id} failed: ${e.message}`)
      await store.setMessageStatus(msg.id, { status: 'failed', error: e.message })
      await handover(lead, `A message could not be sent: ${e.message}`)
      return { ...msg, status: 'failed', error: e.message }
    }
  }

  const sentBefore = (msgs) => msgs.some((m) => m.direction === 'out')

  /** Sends a fixed reply unless the very last thing we sent was the same kind of reply. */
  async function sendFixed(lead, msgs, kind, text) {
    // Saying "a person will reply shortly" twice in a row helps nobody.
    const lastOut = [...msgs].reverse().find((m) => m.direction === 'out')
    if (lastOut?.kind === kind) return null
    return sendOut(lead, withIntro(biz, fill(text), !sentBefore(msgs)), { kind })
  }

  async function handover(lead, reason) {
    const before = await store.lead(lead.id)
    await store.flag(lead.id, reason)
    // Tell Shakir once when a chat starts needing him, not on every message after.
    if (!before?.needs_owner) await notify(before ?? lead, reason).catch((e) => log.error?.(`[agent] notify failed: ${e.message}`))
  }

  function paused(lead) {
    if (lead.ai_off) return 'The assistant is switched off for this chat.'
    if (lead.ai_paused_until && lead.ai_paused_until > store.now()) return 'You replied in this chat recently, so the assistant is waiting for you.'
    return null
  }

  function withTimeout(promise, ms) {
    let timer
    return Promise.race([
      promise,
      new Promise((_, rej) => { timer = setTimeout(() => rej(new Error(`no answer in ${Math.round(ms / 1000)} seconds`)), ms) }),
    ]).finally(() => clearTimeout(timer))
  }

  async function onMessage(ev) {
    const [lead] = await store.ensureLead(ev.from, ev.name)
    const saved = await store.addMessage(lead.id, {
      waMessageId: ev.id, direction: 'in', sender: 'customer', kind: ev.kind === 'text' ? 'text' : ev.kind, text: ev.text, status: 'received',
    })
    if (!saved) return { skipped: 'duplicate' } // Meta sends webhooks more than once.

    const why = paused(lead)
    if (why) {
      await handover(lead, `New message. ${why}`)
      return { skipped: 'paused' }
    }

    // People often send three short messages in a row. Answer the burst once.
    if (replyDelayMs) await sleep(replyDelayMs)
    let msgs = await store.messages(lead.id)
    const lastIn = [...msgs].reverse().find((m) => m.direction === 'in')
    if (lastIn.id !== saved.id) return { skipped: 'newer message' }
    const fresh = await store.lead(lead.id)
    if (paused(fresh)) return { skipped: 'paused' }

    // Only the messages since our last reply count as "what they just said".
    const lastOutId = [...msgs].reverse().find((m) => m.direction === 'out')?.id ?? 0
    const justSaid = msgs.filter((m) => m.direction === 'in' && m.id > lastOutId).map((m) => m.text).join('\n')

    if (isUrgent(biz, justSaid)) {
      await sendFixed(fresh, msgs, 'urgent', biz.urgent_reply)
      await store.update(lead.id, { stage: fresh.stage === 'new' ? 'handed_over' : fresh.stage })
      await handover(fresh, 'Urgent: someone may have something broken right now. They have been told a person will reply.')
      return { urgent: true }
    }

    if (!justSaid.trim()) {
      // A voice note, photo or file with no words: the assistant cannot read it.
      await sendFixed(fresh, msgs, 'media', biz.media_reply)
      await handover(fresh, `They sent a ${ev.kind === 'audio' ? 'voice note' : ev.kind} the assistant cannot read. Open it on WhatsApp's side and reply.`)
      return { media: true }
    }

    let answer
    try {
      answer = await withTimeout(brain({ biz, messages: msgs }), brainTimeoutMs)
      if (typeof answer?.reply !== 'string' || typeof answer?.needs_owner !== 'boolean') throw new Error('the answer was not in the expected shape')
    } catch (e) {
      log.error?.(`[agent] answer failed for ${lead.id}: ${e.message}`)
      await sendFixed(fresh, msgs, 'holding', biz.holding_reply)
      await handover(fresh, `The assistant could not answer (${e.message}). Please reply yourself.`)
      return { failed: e.message }
    }

    await store.learn(lead.id, answer)
    const checked = checkReply(biz, justSaid, answer)
    msgs = await store.messages(lead.id)
    const first = !sentBefore(msgs)

    if (mode === 'drafts' || checked.flags.length) {
      // Held: Shakir decides. The customer hears from us now, not hours later.
      await store.addDraft(lead.id, { reply: checked.reply, reasons: checked.reasons.length ? checked.reasons : ['Drafts mode: every reply waits for you.'] })
      await sendFixed(fresh, msgs, 'holding', biz.holding_reply)
      await handover(fresh, checked.reasons[0] ?? 'A reply is waiting for you.')
      return { held: checked }
    }

    const sent = await sendOut(fresh, withIntro(biz, checked.reply, first))
    if (checked.needsOwner) await handover(fresh, checked.reasons[0] ?? 'This chat needs you.')
    return { sent, checked }
  }

  async function onEcho(ev) {
    // Shakir typed in the WhatsApp Business app (only possible with a partner that keeps the app connected).
    const [lead] = await store.ensureLead(ev.to)
    const saved = await store.addMessage(lead.id, { waMessageId: ev.id, direction: 'out', sender: 'owner', kind: 'from_app', text: ev.text, status: 'sent' })
    if (!saved) return
    await store.closeDraftsFor(lead.id, 'replaced')
    await store.update(lead.id, { ai_paused_until: new Date(Date.parse(store.now()) + pauseAfterOwnerMs).toISOString(), needs_owner: 0, owner_reason: '' })
  }

  async function handleEvents(events) {
    const results = []
    for (const ev of events) {
      try {
        if (ev.type === 'message') results.push(await onMessage(ev))
        else if (ev.type === 'status') await store.receipt(ev.id, ev.status, ev.error)
        else if (ev.type === 'echo') await onEcho(ev)
      } catch (e) {
        log.error?.(`[agent] event failed: ${e.stack || e.message}`)
      }
    }
    return results
  }

  // ---- What Shakir does in the inbox ----

  async function canReply(lead) {
    if (!lead) throw new OwnerError('No such lead.', 404)
    if (!lead.last_in_at || Date.parse(store.now()) - Date.parse(lead.last_in_at) > DAY) {
      throw new OwnerError("It's been more than 24 hours since they last wrote, so WhatsApp only allows an approved template message now. Call them, or wait for them to write again.", 409)
    }
  }

  async function ownerReply(leadId, text) {
    const lead = await store.lead(leadId)
    await canReply(lead)
    const body = String(text ?? '').trim().slice(0, 4000)
    if (!body) throw new OwnerError('The reply is empty.')
    await store.closeDraftsFor(leadId, 'replaced')
    const msg = await sendOut(lead, body, { sender: 'owner' })
    // Shakir is in the chat now: the assistant waits, so we don't talk over him.
    await store.update(leadId, {
      ai_paused_until: new Date(Date.parse(store.now()) + pauseAfterOwnerMs).toISOString(),
      needs_owner: msg.status === 'failed' ? 1 : 0,
      owner_reason: msg.status === 'failed' ? `A message could not be sent: ${msg.error}` : '',
      stage: lead.stage === 'new' || lead.stage === 'talking' || lead.stage === 'qualified' ? 'handed_over' : lead.stage,
    })
    return msg
  }

  async function draftAction(draftId, action, editedText) {
    const d = await store.draft(draftId)
    if (!d) throw new OwnerError('No such draft.', 404)
    if (d.status !== 'pending') throw new OwnerError(`This draft is already ${d.status}. Refresh to see the latest.`, 409)
    if (action === 'skip') {
      await store.closeDraft(draftId, 'skipped')
      return { skipped: true }
    }
    if (action !== 'send') throw new OwnerError('Action must be send or skip.')
    const lead = await store.lead(d.lead_id)
    await canReply(lead)
    const text = String(editedText ?? d.reply).trim()
    if (!text) throw new OwnerError('The reply is empty.')
    await store.closeDraft(draftId, 'sent')
    const msg = await sendOut(lead, text, { sender: 'owner', kind: 'approved' })
    if (msg.status !== 'failed') await store.update(lead.id, { needs_owner: 0, owner_reason: '' })
    return msg
  }

  return { handleEvents, ownerReply, draftAction }
}
