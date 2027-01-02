// Keyword answers for the demo and the tests, so the whole flow runs with no
// API key. It is deliberately simple: it shows the shape of a good chat, not
// the real model's judgement.

const has = (t, ...words) => words.some((w) => t.includes(w))

function guessNeed(t) {
  if (has(t, 'website', 'site', 'landing', 'web page', 'online shop')) return 'website'
  if (has(t, 'app', 'billing', 'software', 'erp')) return 'app'
  if (has(t, 'ai', 'automation', 'chatbot', 'bot for')) return 'ai_tool'
  return ''
}

export function sampleBrain() {
  return async function answer({ messages }) {
    const theirs = messages.filter((m) => m.direction === 'in').map((m) => m.text || '')
    const last = (theirs.at(-1) || '').toLowerCase()
    const all = theirs.join(' \n').toLowerCase()
    const lead = { name: '', business: '', business_type: '', size: '', need: guessNeed(all), problem: '', timeline: '', budget: '', location: '' }

    const name = all.match(/(?:i am|i'm|my name is|this is)\s+([a-z]+)/)
    if (name && !['looking', 'interested', 'from', 'a', 'the'].includes(name[1])) lead.name = name[1][0].toUpperCase() + name[1].slice(1)
    const biz = all.match(/(?:i have|we have|i run|we run|own) an? ([a-z ]+?)(?:[.,!\n]| in | and |$)/)
    if (biz) lead.business_type = biz[1].trim()
    if (lead.need) lead.problem = theirs.find((t) => guessNeed(t.toLowerCase())) || ''

    const base = { used_only_orbelis_facts: true, needs_owner: false, handover_reason: '', lead }

    if (has(last, 'price', 'cost', 'how much', 'rate', 'charge')) {
      return { ...base, stage: 'talking', summary: 'Asked about price.', reply: "Every project is quoted to what the business needs, so there's no fixed price list. Tell us a little about the business and what you want built, and we'll come back with a clear quote." }
    }
    if (has(last, 'bot', 'real person', 'human')) {
      return { ...base, needs_owner: true, handover_reason: 'Asked if this is a bot.', stage: 'handed_over', summary: 'Asked for a person.', reply: "Yes, this is Orbelis's assistant. A person at Orbelis reads every chat and will reply here shortly." }
    }
    if (lead.need && lead.business_type) {
      return { ...base, needs_owner: true, handover_reason: 'Qualified: we know the business and the need.', stage: 'qualified', summary: `${lead.business_type}, wants ${lead.need.replace('_', ' ')}.`, reply: 'Thanks, that helps. A person at Orbelis will reply here with the next step and a quote. Is there a good time of day to reach you?' }
    }
    if (lead.need) {
      return { ...base, stage: 'talking', summary: `Wants ${lead.need.replace('_', ' ')}.`, reply: 'Happy to help with that. What does your business do, and roughly how big is it?' }
    }
    return { ...base, stage: 'new', summary: 'New enquiry.', reply: "Thanks for messaging Orbelis. We build websites, apps and AI tools for businesses. What would you like to build or fix?" }
  }
}
