// One enquiry in, one card out: what was read, the price worked out from the
// rate sheet, and the reply ready for the owner to Send, Change price or Skip.
import { readEnquiry } from './reader.js'
import { priceEnquiry } from './price.js'
import { draftReply } from './draft.js'

// Fields the owner may correct on the card before the price is redone.
export const EDITABLE = ['L', 'W', 'H', 'qty', 'material', 'colour', 'item', 'deadlineDays', 'urgent', 'design', 'lang']

export function cleanCorrections(input = {}) {
  const out = {}
  for (const k of EDITABLE) {
    if (!(k in input) || input[k] === '' || input[k] == null) continue
    const v = input[k]
    if (['L', 'W', 'H', 'qty', 'deadlineDays'].includes(k)) {
      const n = Number(v)
      if (Number.isFinite(n) && n > 0) out[k] = k === 'qty' || k === 'deadlineDays' ? Math.round(n) : n
    } else if (k === 'urgent') out[k] = v === true || v === 'true'
    else if (k === 'design') { if (['none', 'fix', 'new'].includes(v)) out[k] = v }
    else if (k === 'lang') { if (['en', 'ml', 'manglish'].includes(v)) out[k] = v }
    else out[k] = String(v).slice(0, 60)
  }
  return out
}

export function quoteEnquiry(rates, { text, corrections = {}, file = null, ownerTotal = null, today = new Date() }) {
  const started = process.hrtime.bigint()
  const fields = { ...readEnquiry(text, { today }), ...cleanCorrections(corrections) }
  if (file) fields.hasFile = true
  const quote = priceEnquiry(rates, fields, { file, today })
  const reply = draftReply(rates, fields, quote, { ownerTotal: quote.status === 'priced' ? ownerTotal : null })
  const ms = Number(process.hrtime.bigint() - started) / 1e6
  return { fields, quote, reply, ms }
}
