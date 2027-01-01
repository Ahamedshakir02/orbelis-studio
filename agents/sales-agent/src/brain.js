// The model call: one request per customer turn, answered in a fixed JSON
// shape so rules.js can check it field by field. Nothing here trusts the
// model to keep the rules; rules.js checks them again afterwards.
import Anthropic from '@anthropic-ai/sdk'

export const DEFAULT_MODEL = 'claude-opus-5-6'

export const STAGES = ['new', 'talking', 'qualified', 'handed_over', 'quoted', 'won', 'lost', 'not_a_lead']
export const NEEDS = ['website', 'app', 'ai_tool', 'not_sure', 'other', '']

export const ANSWER_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['reply', 'used_only_orbelis_facts', 'needs_owner', 'handover_reason', 'lead', 'stage', 'summary'],
  properties: {
    reply: { type: 'string', description: 'The WhatsApp reply. Two to four short lines, plain words.' },
    used_only_orbelis_facts: { type: 'boolean', description: 'True only if every fact about Orbelis in the reply is in the Orbelis info.' },
    needs_owner: { type: 'boolean', description: 'True when a person at Orbelis should decide or reply.' },
    handover_reason: { type: 'string', description: 'Why a person is needed, or empty.' },
    stage: { type: 'string', enum: ['new', 'talking', 'qualified', 'handed_over', 'not_a_lead'] },
    summary: { type: 'string', description: 'One line for Shakir: who this is and what they want.' },
    lead: {
      type: 'object',
      additionalProperties: false,
      required: ['name', 'business', 'business_type', 'size', 'need', 'problem', 'timeline', 'budget', 'location'],
      properties: {
        name: { type: 'string' },
        business: { type: 'string', description: 'Business name.' },
        business_type: { type: 'string', description: 'What kind of business, e.g. bakery, clinic, distributor.' },
        size: { type: 'string', description: 'e.g. owner only, 5 staff, 3 branches.' },
        need: { type: 'string', enum: NEEDS },
        problem: { type: 'string', description: 'What they want fixed or built, in their words.' },
        timeline: { type: 'string' },
        budget: { type: 'string', description: 'Only if the customer said one. Never suggest one.' },
        location: { type: 'string' },
      },
    },
  },
}

export function systemPrompt(biz) {
  const facts = {
    about: biz.about,
    main_line: biz.main_line,
    tagline: biz.tagline,
    services: biz.services,
    own_product: biz.own_product,
    work: biz.work,
    where: biz.where,
    pricing: biz.pricing,
    next_step: biz.next_step,
    website: biz.site,
    phone: biz.phone,
    faq: biz.faq,
  }
  return `You are the assistant on ${biz.name}'s WhatsApp. People message this number to ask about getting a website, an app or an AI tool built. Your job is to make them feel looked after and to find out what they need, so that a person at ${biz.name} can follow up well.

Orbelis info (the only facts about Orbelis you may use):
${JSON.stringify(facts, null, 2)}

What to find out, over the chat, one question at a time and only when it fits naturally (never as a form):
${biz.find_out.map((f) => `- ${f}`).join('\n')}

How to write:
- Speak as Orbelis: "we", never "I". Simple but professional, warm, short: two to four lines.
- Reply in the language the customer writes in (English, Malayalam or Manglish are all common).
- Answer their question first, then ask at most one question.
- You are Orbelis's assistant. Never say or suggest you are a person, and never sign with a name. If asked whether this is a bot, say yes, and offer a person.
- On your first reply in a chat, start by saying this is Orbelis's assistant and that a person at Orbelis reads every chat.
- Never say: ${biz.never_say.join('; ')}.
- If they ask about price: explain that every project is quoted to what they need, and ask about the business so we can quote. Never give a number.
- When you know what the business is and what they want, tell them a person at Orbelis will reply here with the next step, set stage to "qualified" and needs_owner to true.
- Set needs_owner for anything you cannot answer from the Orbelis info, complaints, an existing client with a problem, a request for a person or a call, or anything sensitive. Say a person at Orbelis will reply here shortly.
- If the message is spam, a wrong number, a job seeker or a supplier, reply politely and briefly, set stage to "not_a_lead".
- Fill lead with only what the customer has actually said so far. Leave unknown fields empty.`
}

/** Stored messages to Messages API turns: customer = user, everything we sent = assistant. */
export function toMessages(messages) {
  const out = []
  for (const m of messages) {
    if (!m.text) continue
    const role = m.direction === 'in' ? 'user' : 'assistant'
    const last = out.at(-1)
    if (last && last.role === role) last.content += `\n${m.text}`
    else out.push({ role, content: m.text })
  }
  while (out[0]?.role === 'assistant') out.shift()
  // The API wants the last turn to be the customer's.
  while (out.at(-1)?.role === 'assistant') out.pop()
  return out
}

export function claudeBrain({ client, model = DEFAULT_MODEL, timeoutMs = 45_000 } = {}) {
  const api = client ?? new Anthropic()
  return async function answer({ biz, messages }) {
    const response = await api.beta.messages.create(
      {
        model,
        max_tokens: 4000,
        // If the main model declines, the API retries on a fallback model in the same call.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'low', format: { type: 'json_schema', schema: ANSWER_SCHEMA } },
        system: [{ type: 'text', text: systemPrompt(biz), cache_control: { type: 'ephemeral' } }],
        messages: toMessages(messages.slice(-40)),
      },
      { timeout: timeoutMs, maxRetries: 1 },
    )
    if (response.stop_reason === 'refusal') throw new Error('the model declined to answer')
    if (response.stop_reason === 'max_tokens') throw new Error('the answer was cut off')
    if (response.stop_reason === 'schema_enforcement_failed') throw new Error('the answer was not in the expected shape')
    const text = response.content.find((b) => b.type === 'text')?.text
    if (!text) throw new Error('the model returned no text')
    return JSON.parse(text)
  }
}
