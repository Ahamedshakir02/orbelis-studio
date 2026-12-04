// Reads a customer's enquiry: size, quantity, material, colour, deadline,
// whether design work is needed, and the language it was written in
// (English, Malayalam or Manglish).
//
// Plain rules, no guessing: whatever it cannot find is left empty, and the
// price maths then asks the customer for it instead of inventing it. The owner
// can also correct any field on the card before the price is worked out.

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const ITEMS = ['phone mount', 'phone stand', 'name plate', 'nameplate', 'gear cover', 'keychain', 'key chain', 'mount', 'clip', 'stand',
  'figurine', 'figure', 'bracket', 'cover', 'case', 'gear', 'holder', 'logo', 'trophy', 'lamp', 'knob', 'cap', 'part']
const MATERIALS = ['petg', 'pla', 'abs', 'tpu', 'resin', 'asa', 'nylon']
const COLOURS = ['black', 'white', 'gold', 'silver', 'red', 'blue', 'green', 'yellow', 'orange', 'grey', 'gray', 'pink', 'purple', 'transparent', 'clear']
const ML_COLOURS = { 'കറുപ്പ്': 'black', 'കറുത്ത': 'black', 'വെള്ള': 'white', 'ചുവപ്പ്': 'red', 'നീല': 'blue', 'പച്ച': 'green', 'മഞ്ഞ': 'yellow', 'സ്വർണ്ണ': 'gold' }
const MANGLISH = /\b(venam|venda|undo|ethra|cheyyamo|cheyyam|kittumo|kittum|chetta|chechi|ikka|divas\w*|dhivas\w*|aakum|aayi|ayakkam|ayakkatte|mathi|alle|enthanu|und|aano|parayamo|tharamo)\b/

/** Days from `today` until the next given weekday (a week ahead if it is today). */
function daysUntil(weekday, today) {
  return ((weekday - today.getDay() + 7) % 7) || 7
}

export function readEnquiry(text, { today = new Date() } = {}) {
  const raw = String(text ?? '')
  const t = ' ' + raw.toLowerCase().replace(/×/g, 'x') + ' '
  const out = {}

  // Size: "90 x 60 x 40 mm", "5cm x 3cm x 4mm", "30cm x 8cm"
  const m3 = t.match(/(\d+(?:\.\d+)?)\s*(mm|cm|in)?\s*[x*]\s*(\d+(?:\.\d+)?)\s*(mm|cm|in)?\s*(?:[x*]\s*(\d+(?:\.\d+)?)\s*(mm|cm|in)?)?/)
  let rest = t
  if (m3) {
    const unit = m3[6] || m3[4] || m3[2] || (/\bcm\b/.test(t) ? 'cm' : 'mm')
    const mm = (n, u) => Math.round(parseFloat(n) * { cm: 10, in: 25.4, mm: 1 }[u || unit] * 10) / 10
    out.L = mm(m3[1], m3[2])
    out.W = mm(m3[3], m3[4])
    out.H = m3[5] ? mm(m3[5], m3[6]) : null
    rest = t.replace(m3[0], ' ')
  }

  // Quantity: an explicit count word first, then "need 4", then "60 keychains".
  const q = rest.match(/(\d+)\s*(?:pcs|pieces?|nos|units|qty|numbers|ennam|enam)\b/) || rest.match(/(\d+)\s*(?:എണ്ണം|കീചെയിൻ|പീസ്)/) ||
    rest.match(/\b(?:need|want|order|make|print|send|venam)\s+(\d+)\b/) || rest.match(/\bqty\s*:?\s*(\d+)/) ||
    rest.match(/(\d+)\s+(?!mm\b|cm\b|in\b|days?\b|weeks?\b|divas|dhivas|hours?\b|hrs?\b|g\b|gm\b|kg\b|%|rs\b|rupees?\b|am\b|pm\b)[a-zഀ-ൿ]/)
  if (q && !/(?:within|in|by)\s+$/.test(rest.slice(0, rest.indexOf(q[0])))) out.qty = parseInt(q[1], 10)
  else if (/\b(a|one|oru)\s+(new\s+)?(one|piece|clip|part|name ?plate|plate|stand|knob|cap|holder|bracket)\b/.test(t)) out.qty = 1
  if (out.qty === 0) delete out.qty

  for (const k of MATERIALS) if (new RegExp(`\\b${k}\\b`).test(t)) { out.material = k === 'resin' ? 'Resin' : k.toUpperCase(); break }
  if (!out.material && /flexible|rubber/.test(t)) out.material = 'TPU'

  const neg = t.match(/except\s+(\w+)/)
  const found = COLOURS.filter((c) => new RegExp(`\\b${c}\\b`).test(t) && !(neg && neg[1] === c))
  for (const [k, v] of Object.entries(ML_COLOURS)) if (t.includes(k) && !found.includes(v)) found.push(v)
  if (/any colou?r/.test(t)) out.colour = neg ? `any colour except ${neg[1]}` : 'any colour'
  else if (found.length) out.colour = found.join(' and ')

  let d = t.match(/(?:within|in|by)\s+(\d+)\s*days?/) || t.match(/(\d+)\s*(?:divas|dhivas|days?\b|ദിവസ)/)
  if (d) out.deadlineDays = parseInt(d[1], 10)
  else if ((d = t.match(/(\d+)\s*weeks?/))) out.deadlineDays = parseInt(d[1], 10) * 7
  else if (/\b(two)\s+weeks?\b/.test(t)) out.deadlineDays = 14
  else if (/\b(one|a)\s+week\b/.test(t)) out.deadlineDays = 7
  else if (/tomorrow|naale|nale\b/.test(t)) out.deadlineDays = 1
  else {
    const wd = WEEKDAYS.findIndex((w) => t.includes(w))
    if (wd >= 0) out.deadlineDays = daysUntil(wd, today)
  }
  out.urgent = /\b(urgent|asap|rush|urgently|emergency)\b/.test(t)

  if (/no file|don'?t have (a |the |any )?(stl|file)|no stl|can you design|design it|make the design|design cheyy|need (a |the )?design/.test(t)) out.design = 'new'
  else if (/(edit|change|modify|fix|resize) (the|my|this) (file|design|model|stl)/.test(t)) out.design = 'fix'
  else out.design = 'none'
  out.hasFile = /\b(stl|3mf|obj|have the file|file und)\b/.test(t)
  out.photoOnly = /\b(photo|picture|pic|image|foto)\b/.test(t) && !m3

  let item = ITEMS.filter((w) => t.includes(w)).sort((a, b) => b.length - a.length)[0]
  if (!item && t.includes('കീചെയിൻ')) item = 'keychain'
  if (item) out.item = item === 'nameplate' ? 'name plate' : item === 'key chain' ? 'keychain' : item === 'figure' ? 'figurine' : item

  out.lang = /[ഀ-ൿ]/.test(raw) ? 'ml' : MANGLISH.test(t) ? 'manglish' : 'en'
  return out
}
