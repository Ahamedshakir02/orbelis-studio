// The free pilot: the shop's last 5 real enquiries, run through the helper and
// set next to the price the owner actually gave. Writes pilot/report.md and
// pilot/report.csv.
//
//   npm run pilot                      uses pilot/enquiries.json
//   npm run pilot -- some/other.json
//
// Each enquiry is priced as of the day it came in, so ready-by dates are
// judged against the same calendar the owner had.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve, join } from 'node:path'
import { loadRates, missingRates } from './rates.js'
import { quoteEnquiry } from './quote.js'
import { measureStl } from './stl.js'
import { rs } from './draft.js'

const median = (xs) => {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b)
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2
}

export function runPilot(rates, pilot, { baseDir = '.' } = {}) {
  const band = rates.pilot_band_percent ?? 15
  const rows = pilot.enquiries.map((e) => {
    let file = e.file ?? null
    let fileError = null
    if (!file && e.stl) {
      try { file = measureStl(readFileSync(join(baseDir, 'files', e.stl))) } catch (err) { fileError = err.message }
    }
    const today = e.received ? new Date(`${e.received}T09:00:00`) : new Date()
    const r = quoteEnquiry(rates, { text: e.text, corrections: e.corrections, file, today })
    const ours = r.quote.status === 'priced' ? r.quote.total : null
    const theirs = typeof e.owner_total === 'number' ? e.owner_total : null
    const diffPct = ours != null && theirs ? Math.round(((ours - theirs) / theirs) * 1000) / 10 : null
    return {
      id: e.id, channel: e.channel ?? '', received: e.received ?? '', text: e.text,
      status: r.quote.status, ours, theirs, diffPct,
      within: diffPct == null ? null : Math.abs(diffPct) <= band,
      reasons: [...(fileError ? [`STL could not be read: ${fileError}`] : []), ...r.quote.reasons, ...r.quote.missing.map((m) => `Asks the customer for ${m}`)],
      reply: r.reply, ms: r.ms, ownerMinutes: e.owner_minutes ?? pilot.owner_minutes_per_quote ?? null,
      ready: r.quote.ready ?? null, ordered: e.ordered,
    }
  })

  const compared = rows.filter((r) => r.within != null)
  const ratios = compared.map((r) => r.theirs / r.ours)
  const mid = median(ratios)
  const summary = {
    band,
    total: rows.length,
    priced: rows.filter((r) => r.status === 'priced').length,
    asked: rows.filter((r) => r.status === 'needs_details').length,
    toOwner: rows.filter((r) => r.status === 'needs_owner').length,
    compared: compared.length,
    within: compared.filter((r) => r.within).length,
    medianAbsDiff: median(compared.map((r) => Math.abs(r.diffPct))),
    // A starting point for tuning, not an answer: the multiplier only scales
    // material and machine time, not setup, courier or design.
    suggestedMultiplier: mid && Math.abs(mid - 1) > 0.05 ? Math.round(rates.price_multiplier * mid * 100) / 100 : null,
    ownerMinutes: rows.reduce((s, r) => s + (r.ownerMinutes ?? 0), 0),
    helperSeconds: rows.reduce((s, r) => s + r.ms, 0) / 1000,
  }
  return { rows, summary }
}

const cell = (s) => String(s ?? '').replace(/\|/g, '/').replace(/\n/g, ' ')

export function reportMarkdown(rates, { rows, summary: s }) {
  const out = [`# Quote pilot: ${rates.shop.name}`, '',
    `${s.total} past enquiries. ${s.priced} priced, ${s.asked} needed a question back to the customer, ${s.toOwner} left for the owner.`,
    s.compared
      ? `Of the ${s.compared} that both sides priced, **${s.within} came within ${s.band}%** of the owner's own price (typical gap ${s.medianAbsDiff}%).`
      : 'No enquiry had both an owner price and a helper price to compare.',
    s.suggestedMultiplier ? `To match the owner's prices more closely, try a price multiplier of about **${s.suggestedMultiplier}** (now ${rates.price_multiplier}), then run the pilot again.` : '',
    s.ownerMinutes ? `Time: about ${s.ownerMinutes} minutes of the owner's time by hand; the helper drafted all ${s.total} in ${s.helperSeconds < 1 ? 'under a second' : `${s.helperSeconds.toFixed(1)} seconds`}, plus a few seconds each for him to check and tap Send.` : '',
    '', '| # | Came in | Helper | Owner | Gap | Within band | Notes |', '|---|---|---|---|---|---|---|']
  for (const r of rows) {
    out.push(`| ${cell(r.id)} | ${cell(r.received)} ${cell(r.channel)} | ${r.ours != null ? rs(r.ours) : r.status === 'needs_details' ? 'asks for details' : 'to owner'} | ${r.theirs != null ? rs(r.theirs) : '-'} | ${r.diffPct != null ? `${r.diffPct > 0 ? '+' : ''}${r.diffPct}%` : '-'} | ${r.within == null ? '-' : r.within ? 'yes' : 'no'} | ${cell(r.reasons.join(' '))} |`)
  }
  out.push('', '## The replies the helper drafted', '')
  for (const r of rows) {
    out.push(`### ${r.id}`, '', `Customer: ${r.text}`, '', '```', r.reply, '```', '')
  }
  return out.filter((l, i, a) => !(l === '' && a[i - 1] === '')).join('\n')
}

export function reportCsv({ rows }) {
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const head = ['id', 'received', 'channel', 'enquiry', 'helper_status', 'helper_total', 'owner_total', 'gap_percent', 'within_band', 'ready_by', 'notes', 'reply']
  return [head.join(','), ...rows.map((r) => [r.id, r.received, r.channel, r.text, r.status, r.ours, r.theirs, r.diffPct, r.within, r.ready, r.reasons.join(' '), r.reply].map(q).join(','))].join('\n') + '\n'
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const ratesFile = process.env.QUOTE_RATES || 'config/rates.json'
  const pilotFile = resolve(process.argv[2] || 'pilot/enquiries.json')
  let rates
  try { rates = loadRates(ratesFile) } catch {
    console.error(`No rate sheet at ${ratesFile}. Copy config/rates.template.json to config/rates.json and fill it in.`)
    process.exit(1)
  }
  const missing = missingRates(rates)
  if (missing.length) {
    console.error(`The rate sheet still needs: ${missing.join(', ')}.`)
    process.exit(1)
  }
  const pilot = JSON.parse(readFileSync(pilotFile, 'utf8'))
  const result = runPilot(rates, pilot, { baseDir: dirname(pilotFile) })
  const outDir = dirname(pilotFile)
  writeFileSync(join(outDir, 'report.md'), reportMarkdown(rates, result))
  writeFileSync(join(outDir, 'report.csv'), reportCsv(result))
  const s = result.summary
  console.log(`${s.within} of ${s.compared} within ${s.band}% of the owner's price. Report: ${join(outDir, 'report.md')}`)
}
