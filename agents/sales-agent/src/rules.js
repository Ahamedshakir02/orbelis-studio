// The rules every reply must follow, checked in code after the model answers.
//
// A rule written only in the prompt is followed most of the time. A rule
// checked here is followed every time. A reply that breaks one is not sent:
// it waits in the inbox for Shakir, with the reason shown.

const ASKS_FOR_PERSON = /\b(real person|human|talk to (a |some)?(one|body|person|staff|owner)|speak to (a |some)?(one|body|person)|call me|phone me|are you (a )?(bot|robot|ai|real|human))\b/i

// "I'm a real person", "I am not a bot", or signing off with a name ("- Rahul").
const CLAIMS_PERSON = [
  /\b(i am|i['’]m|im|we are|we['’]re)\s+(a\s+|all\s+)?(real\s+)?(person|people|human|humans|staff member)\b/i,
  /\b(i am|i['’]m|im|this is)\s+not\s+(a\s+)?(bot|robot|ai|machine|computer|assistant)\b/i,
  /\bnot\s+(a\s+)?(bot|robot)\b/i,
  /(^|\n)\s*[-–—~]\s*[A-Z][a-z]+\s*$/,
]

// "This is Anu", "My name is Rahul": a first name that is not Orbelis.
const INTRODUCES = /\b(?:[Tt]his is|[Mm]y name is|[Ii] am|[Ii]['’]m|[Ii]m)\s+([A-Z][a-z]+)\b/g

const MONEY = /(?:rs\.?|inr|₹|aed|usd|\$)\s*[\d,]+(?:\.\d+)?|\b[\d,]+(?:\.\d+)?\s*(?:rupees|rs\b|k\b|lakh|lakhs|aed|dirhams|dollars)/gi
const BANNED_WORDS = /\b(seo|geo)\b/i
const FREE_CALL = /\bfree\s+(\d+[- ]minute\s+)?(consultation|call|session|meeting)\b/i
const TEAM_TALK = /\b(our (founder|engineers?|developers?|designers?|team of)|founder|\d+\s+(people|engineers|developers))\b/i
const FIRST_PERSON = /(^|[\s"'(])(I|I['’]m|I['’]ll|I['’]ve|me|my)\b(?![-'’])/

const MAX_REPLY = 700

export function isUrgent(biz, text) {
  const t = text.toLowerCase()
  return (biz.urgent_words ?? []).some((w) => t.includes(w))
}

export function asksForPerson(text) {
  return ASKS_FOR_PERSON.test(text)
}

function introducesAsPerson(biz, reply) {
  const own = new Set(biz.name.toLowerCase().split(/\W+/))
  return [...reply.matchAll(INTRODUCES)].some((m) => !own.has(m[1].toLowerCase()))
}

function allowedPhones(biz) {
  return new Set([biz.phone].filter(Boolean).map((p) => p.replace(/\D/g, '').slice(-10)))
}

/**
 * Checks a model answer against the rules.
 * Returns the reply, whether Shakir must decide, and every rule it broke in plain words.
 * `customerText` is the customer's latest message(s).
 */
export function checkReply(biz, customerText, answer) {
  const flags = []
  const reasons = []
  let reply = String(answer?.reply ?? '').trim()
  let needsOwner = Boolean(answer?.needs_owner)
  if (answer?.handover_reason) reasons.push(answer.handover_reason)

  if (!reply) {
    flags.push('The reply was empty.')
    reply = biz.handover_reply
  }

  if (CLAIMS_PERSON.some((re) => re.test(reply)) || introducesAsPerson(biz, reply)) {
    // Never let this through, not even to the Send button as written.
    flags.push('The reply spoke as if it were a person. It was replaced.')
    reply = biz.handover_reply
  }

  for (const m of reply.matchAll(MONEY)) flags.push(`The reply names a price (${m[0].trim()}). Orbelis quotes every project to scope.`)
  if (BANNED_WORDS.test(reply)) flags.push('The reply says SEO or GEO, which we never write.')
  if (FREE_CALL.test(reply)) flags.push('The reply pushes a free consultation or call.')
  if (TEAM_TALK.test(reply)) flags.push('The reply talks about who works at Orbelis.')
  if (FIRST_PERSON.test(reply)) flags.push('The reply says "I". Orbelis always says "we".')

  const phones = allowedPhones(biz)
  const theirs = new Set([...customerText.matchAll(/\d[\d\s-]{8,}\d/g)].map((m) => m[0].replace(/\D/g, '').slice(-10)))
  for (const m of reply.matchAll(/\+?\d[\d\s-]{8,}\d/g)) {
    const n = m[0].replace(/\D/g, '').slice(-10)
    if (!phones.has(n) && !theirs.has(n)) flags.push(`The reply has a phone number that is not ours (${m[0].trim()}).`)
  }

  // Our own site is fine; any other link is not.
  for (const m of reply.matchAll(/(https?:\/\/[^\s]+|www\.[^\s]+|\b[a-z0-9-]+\.(?:com|in|io|co|net|org|app|dev)\b[^\s]*)/gi)) {
    const host = m[0].replace(/^https?:\/\//, '').replace(/^www\./, '').split(/[/?#]/)[0].replace(/[.,!?;:)]+$/, '').toLowerCase()
    if (host !== biz.site) flags.push(`The reply has a link that is not our website (${m[0].replace(/[.,!?;:)]+$/, '')}).`)
  }

  if (reply.length > MAX_REPLY) flags.push('The reply is too long for a chat message.')

  if (answer && answer.used_only_orbelis_facts === false && !answer.needs_owner) {
    flags.push('The reply uses facts that are not in the Orbelis info.')
  }

  if (asksForPerson(customerText)) {
    needsOwner = true
    reasons.push('The customer asked for a person or a call.')
  }
  if (flags.length) needsOwner = true

  return { reply, needsOwner, reasons: [...new Set([...reasons, ...flags])], flags }
}

/**
 * The first message a new contact gets from us must say plainly that it is
 * Orbelis's assistant. If the model forgot, the fixed intro goes in front.
 */
export function withIntro(biz, reply, isFirstReply) {
  if (!isFirstReply) return reply
  if (/\bassistant\b/i.test(reply)) return reply
  return `${biz.first_reply_intro}\n\n${reply}`
}
