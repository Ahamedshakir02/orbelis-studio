// Printable quote and invoice. Shakir opens one from the inbox and presses "Download PDF":
// the browser's print window saves it as an A4 PDF, which he sends himself. Nothing here
// sends anything to a customer.

import biz from '../config/orbelis.json' with { type: 'json' }

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const FONT = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@300;400;500;600&family=Space+Grotesk:wght@400;500&display=swap">'
const money = (n, cur) => (cur === 'AED' ? 'AED ' : '₹') + Math.round(n || 0).toLocaleString(cur === 'AED' ? 'en-AE' : 'en-IN')
const nice = (d) => (d ? new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '')
const addDays = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 86_400_000).toISOString().slice(0, 10)

function fileName(kind, doc) {
  const who = (doc.client_business || doc.client_name || 'client').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return `Orbelis-${kind === 'quote' ? 'Quote' : 'Invoice'}-${doc.number}-${who}`
}

function shell(title, body) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>${esc(title)}</title>${FONT}<link rel="stylesheet" href="/print.css"></head>
<body><div class="bar no-print"><a href="/inbox#money">← Back to Money</a><button type="button" id="print" class="btn">Download PDF</button><span class="tip">In the print window choose “Save as PDF”.</span></div>
<main class="sheet">${body}</main><script src="/print.js" defer></script></body></html>`
}

const head = (label, doc, dateLabel, date) => `
<header class="top">
  <div><p class="mark">orbelis<span class="dot">.</span></p><p class="line">${esc(biz.main_line)}</p></div>
  <div class="meta"><p class="kind">${label}</p><p>${esc(doc.number)}</p><p>${dateLabel} ${esc(nice(date))}</p></div>
</header>
<section class="to"><p class="eyebrow">For</p><p class="client">${esc(doc.client_name || '[Client name]')}</p>${doc.client_business ? `<p>${esc(doc.client_business)}</p>` : ''}${doc.client_phone ? `<p>${esc(doc.client_phone)}</p>` : ''}</section>`

const foot = `<footer class="foot"><span>${esc(biz.name)}</span><span>${esc(biz.phone)} · WhatsApp</span><span>hello@${esc(biz.site)}</span><span>${esc(biz.site)}</span></footer>`

export function printPage(kind, doc) {
  if (kind === 'quote') {
    const adv = doc.advance_pct
    const advance = Math.round(doc.total * adv / 100)
    const validUntil = addDays(doc.quote_date, doc.valid_days)
    const terms = [
      adv === 100 ? 'Full payment in advance, to start.' : adv === 0 ? 'Full payment on delivery.' : `${adv}% advance to start, ${100 - adv}% on delivery.`,
      ...doc.terms.split('\n').map((t) => t.trim()).filter(Boolean),
      `This quote is valid for ${doc.valid_days} days, until ${nice(validUntil)}.`,
      doc.currency === 'AED' ? 'All prices are in UAE dirhams (AED).' : 'All prices are in Indian rupees (INR).',
    ]
    const body = `${head('Quotation', doc, 'Date', doc.quote_date)}
<h1 class="title">${esc(doc.title || 'Quotation')}</h1>
${doc.intro ? `<p class="intro">${esc(doc.intro)}</p>` : ''}
<table class="items"><thead><tr><th>What we will do</th><th class="amt">Price</th></tr></thead><tbody>
${doc.items.map((x) => `<tr><td><p class="it">${esc(x.title)}</p>${x.desc ? `<p class="desc">${esc(x.desc)}</p>` : ''}</td><td class="amt">${money(x.amount, doc.currency)}</td></tr>`).join('')}
</tbody><tfoot><tr><td>Total</td><td class="amt">${money(doc.total, doc.currency)}</td></tr>
${adv > 0 && adv < 100 ? `<tr class="sub"><td>Advance to start (${adv}%)</td><td class="amt">${money(advance, doc.currency)}</td></tr><tr class="sub"><td>On delivery</td><td class="amt">${money(doc.total - advance, doc.currency)}</td></tr>` : ''}
</tfoot></table>
${doc.extras.length ? `<section class="extras"><p class="eyebrow">Not included in the total</p>${doc.extras.map((x) => `<div class="ex"><div><p class="it">${esc(x.title)}</p>${x.desc ? `<p class="desc">${esc(x.desc)}</p>` : ''}</div><p class="amt">${esc(x.pre ? x.pre + ' ' : '')}${money(x.amount, doc.currency)}${esc(x.suf ? ' ' + x.suf : '')}</p></div>`).join('')}</section>` : ''}
<section class="terms"><p class="eyebrow">Terms</p><ul>${terms.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></section>
<section class="next"><p class="eyebrow">Next step</p><p>Reply “yes” on WhatsApp or email, and pay the advance to begin.</p></section>
${foot}`
    return shell(fileName('quote', doc), body)
  }
  const left = doc.total - doc.paid
  const body = `${head('Invoice', doc, 'Issued', doc.issue_date)}
<h1 class="title">${esc(doc.title || 'Invoice')}</h1>
${doc.quote ? `<p class="intro">For quotation ${esc(doc.quote.number)}.</p>` : ''}
<table class="items"><thead><tr><th>Item</th><th class="amt">Amount</th></tr></thead><tbody>
${(doc.quote?.items?.length ? doc.quote.items : [{ title: doc.title, amount: doc.total }]).map((x) => `<tr><td><p class="it">${esc(x.title)}</p></td><td class="amt">${money(x.amount, doc.currency)}</td></tr>`).join('')}
</tbody><tfoot><tr><td>Total</td><td class="amt">${money(doc.total, doc.currency)}</td></tr>
${doc.payments.map((p) => `<tr class="sub"><td>Received ${esc(nice(p.paid_on))}${p.note ? ' · ' + esc(p.note) : ''}</td><td class="amt">− ${money(p.amount, doc.currency)}</td></tr>`).join('')}
<tr class="due"><td>${left > 0 ? 'Still to pay' : 'Paid in full'}</td><td class="amt">${money(Math.max(left, 0), doc.currency)}</td></tr></tfoot></table>
${left > 0 && doc.due_date ? `<section class="next"><p class="eyebrow">Please pay by</p><p>${esc(nice(doc.due_date))}</p></section>` : ''}
<section class="terms"><p class="eyebrow">Note</p><ul><li>${doc.currency === 'AED' ? 'All amounts are in UAE dirhams (AED).' : 'All amounts are in Indian rupees (INR).'}</li></ul></section>
${foot}`
  return shell(fileName('invoice', doc), body)
}

export const PRINT_JS = `document.getElementById('print').addEventListener('click', function () { window.print() })`

export const PRINT_CSS = `
:root{--ink:#14161f;--muted:#5d6170;--line:#e7e8ee;--cobalt:#2a45ff;--sun:#ffc933;--soft:#f5f6fa}
*{box-sizing:border-box}body{margin:0;background:var(--soft);font-family:Manrope,system-ui,sans-serif;color:var(--ink);font-size:13px;line-height:1.5;-webkit-font-smoothing:antialiased}
p{margin:0}.bar{position:sticky;top:0;display:flex;gap:16px;align-items:center;padding:12px 20px;background:#fff;border-bottom:1px solid var(--line);font-size:14px;flex-wrap:wrap}
.bar a{color:var(--cobalt);text-decoration:none}.btn{font:inherit;font-weight:500;border:0;background:var(--cobalt);color:#fff;border-radius:999px;padding:9px 18px;cursor:pointer}.tip{color:var(--muted);font-size:13px}
.sheet{width:210mm;min-height:297mm;margin:24px auto;background:#fff;padding:18mm 18mm 14mm;display:flex;flex-direction:column;gap:16px;box-shadow:0 4px 30px rgba(20,22,31,.08)}
.top{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid var(--cobalt);padding-bottom:14px}
.mark{font-family:'Space Grotesk',Manrope,sans-serif;font-weight:500;font-size:34px;letter-spacing:-.04em;line-height:1}.dot{color:var(--sun)}.line{color:var(--muted);margin-top:6px}
.meta{text-align:right;color:var(--muted)}.kind{font-family:'Space Grotesk',sans-serif;font-size:20px;color:var(--cobalt);letter-spacing:-.02em}
.eyebrow{font-size:10px;font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);margin-bottom:4px}.client{font-weight:600;font-size:15px}
.title{font-family:'Space Grotesk',sans-serif;font-weight:500;font-size:26px;letter-spacing:-.03em;margin:4px 0 0}.intro{color:#3a3e4c;max-width:150mm}
.items{width:100%;border-collapse:collapse}.items th{text-align:left;font-size:10px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);font-weight:600;padding:8px 0;border-bottom:1px solid var(--line)}
.items td{padding:10px 0;border-bottom:1px solid var(--line);vertical-align:top}.amt{text-align:right;white-space:nowrap;padding-left:16px}.it{font-weight:600}.desc{color:var(--muted);margin-top:2px;max-width:130mm}
.items tfoot td{border-bottom:0;padding:8px 0}.items tfoot tr:first-child td{font-family:'Space Grotesk',sans-serif;font-size:18px;padding-top:12px}.items tfoot .sub td{color:var(--muted);padding:2px 0}
.items tfoot .due td{font-family:'Space Grotesk',sans-serif;font-size:18px;color:var(--cobalt);border-top:1px solid var(--line);padding-top:10px}
.extras{background:var(--soft);border-radius:12px;padding:12px 14px}.ex{display:flex;justify-content:space-between;gap:16px;padding:6px 0}.ex + .ex{border-top:1px solid var(--line)}
.terms ul{margin:0;padding-left:18px}.terms li{margin:2px 0}.next p:last-child{font-weight:500}
.foot{margin-top:auto;display:flex;gap:18px;flex-wrap:wrap;color:var(--muted);font-size:11px;border-top:1px solid var(--line);padding-top:10px}
@media (max-width:820px){.sheet{width:auto;min-height:0;margin:12px;padding:20px}}
@page{size:A4;margin:0}
@media print{body{background:#fff;font-size:11.5px;line-height:1.45}.no-print{display:none!important}.sheet{margin:0;box-shadow:none;width:210mm;min-height:0;padding:13mm 15mm 10mm;gap:11px}.items td{padding:6px 0}.title{font-size:22px}.mark{font-size:30px}.extras{padding:8px 12px}.ex{padding:4px 0}.items tfoot tr:first-child td,.items tfoot .due td{font-size:16px}.top{padding-bottom:10px}}
`
