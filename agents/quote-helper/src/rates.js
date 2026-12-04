// The shop's rate sheet: loading it, checking it, and changing one rate from a
// chat command like "PLA 1300".
//
// The rule this file exists for: the helper never prices from a guess. Any
// number the owner has not filled in yet is reported in plain words, and the
// price maths refuses to run while one it needs is missing.
import { readFileSync, writeFileSync, renameSync } from 'node:fs'

// Every number the price maths needs, with the words the owner sees.
const NEEDED = [
  ['machine_per_hour', 'Machine time per hour (Rs)'],
  ['price_multiplier', 'Price multiplier on cost (for example 2 = double the cost)'],
  ['setup_per_order', 'Setup per order (Rs)'],
  ['finishing_per_piece', 'Finishing per piece (Rs)'],
  ['minimum_order', 'Minimum order (Rs)'],
  ['rush_percent', 'Rush charge (%)'],
  ['courier_base', 'Packing and courier, per order (Rs)'],
  ['courier_per_500g', 'Courier for each extra 500 g (Rs)'],
  ['design_fix', 'Fixing a customer file (Rs)'],
  ['design_new', 'New design from scratch (Rs)'],
  ['printers', 'Printers running'],
  ['print_hours_per_day', 'Print hours per day, per printer'],
]

const isNum = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0

export function loadRates(file) {
  return JSON.parse(readFileSync(file, 'utf8'))
}

export function saveRates(file, rates) {
  writeFileSync(`${file}.tmp`, JSON.stringify(rates, null, 2) + '\n')
  renameSync(`${file}.tmp`, file)
}

/** Materials the owner has given a price for. */
export function pricedMaterials(rates) {
  return Object.entries(rates.materials ?? {})
    .filter(([, m]) => isNum(m.per_kg) && m.per_kg > 0)
    .map(([name]) => name)
}

/** Finds a material by name, any case ("pla", "Resin"). */
export function findMaterial(rates, name) {
  if (!name) return null
  const key = Object.keys(rates.materials ?? {}).find((k) => k.toLowerCase() === String(name).toLowerCase())
  return key ? { name: key, ...rates.materials[key] } : null
}

/** Everything still to fill, in plain words. Empty when the sheet is ready. */
export function missingRates(rates) {
  const out = []
  if (!rates.shop?.name) out.push('Shop name')
  if (!rates.shop?.phone) out.push('Shop phone')
  for (const [key, label] of NEEDED) if (!isNum(rates[key])) out.push(label)
  if (isNum(rates.printers) && rates.printers < 1) out.push('Printers running (at least 1)')
  if (isNum(rates.price_multiplier) && rates.price_multiplier < 1) out.push('Price multiplier (at least 1, or every job loses money)')
  for (const tier of rates.bulk_discounts ?? []) {
    if (!isNum(tier.percent)) out.push(`Bulk discount from ${tier.from_qty} pieces (%)`)
  }
  if (pricedMaterials(rates).length === 0) out.push('Price per kg for at least one material')
  const def = findMaterial(rates, rates.default_material)
  if (!def || !isNum(def.per_kg) || def.per_kg <= 0) out.push(`Price per kg for the default material (${rates.default_material ?? 'not set'})`)
  return out
}

/**
 * Reads a rate change typed by the owner. Returns null when the text is not a
 * rate command, so it can be treated as something else.
 *   "PLA 1300"         material price per kg
 *   "machine 40"       machine time per hour
 *   "minimum 400", "setup 200", "rush 25", "courier 100", "multiplier 2.2"
 */
const COMMANDS = [
  [/^(?:machine|machine hour|hour|per hour)$/, 'machine_per_hour', 'Machine time per hour', 'rs'],
  [/^(?:multiplier|markup|price multiplier)$/, 'price_multiplier', 'Price multiplier', 'x'],
  [/^(?:setup)$/, 'setup_per_order', 'Setup per order', 'rs'],
  [/^(?:finishing|finish)$/, 'finishing_per_piece', 'Finishing per piece', 'rs'],
  [/^(?:minimum|min|minimum order)$/, 'minimum_order', 'Minimum order', 'rs'],
  [/^(?:rush)$/, 'rush_percent', 'Rush charge', '%'],
  [/^(?:courier|packing|shipping)$/, 'courier_base', 'Packing and courier', 'rs'],
  [/^(?:design)$/, 'design_new', 'New design from', 'rs'],
  [/^(?:fix|design fix)$/, 'design_fix', 'Fixing a customer file', 'rs'],
  [/^(?:printers)$/, 'printers', 'Printers running', ''],
]

export function parseRateCommand(rates, text) {
  const m = String(text ?? '').trim().match(/^([a-z][a-z ]*?)\s*[:=]?\s*(?:rs\.?\s*)?(\d+(?:\.\d+)?)\s*(?:%|\/kg|per kg|rs)?$/i)
  if (!m) return null
  const word = m[1].trim().toLowerCase()
  const value = parseFloat(m[2])
  const mat = findMaterial(rates, word)
  if (mat) return { kind: 'material', material: mat.name, value, label: `${mat.name} per kg`, unit: 'rs' }
  for (const [re, key, label, unit] of COMMANDS) if (re.test(word)) return { kind: 'rate', key, value, label, unit }
  return null
}

/** Applies a parsed command. Returns the plain-words confirmation. */
export function applyRateCommand(rates, cmd) {
  if (cmd.kind === 'material') rates.materials[cmd.material].per_kg = cmd.value
  else rates[cmd.key] = cmd.value
  const shown = cmd.unit === 'rs' ? `Rs ${cmd.value.toLocaleString('en-IN')}` : cmd.unit === '%' ? `${cmd.value}%` : cmd.unit === 'x' ? `${cmd.value}×` : String(cmd.value)
  return `Done. ${cmd.label} is now ${shown}. New quotes will use it.`
}
