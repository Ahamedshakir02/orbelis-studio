// The price maths. Plain formulas from the shop's own rate sheet, so every
// rupee can be traced to a line the owner can check and change.
//
// Same formula as the public demo, so the demo and the real helper agree:
//   grams     = solid volume × (shell share + infill share) × material density
//   per piece = (material + machine time) × multiplier + finishing
//   subtotal  = pieces × per piece × (1 − bulk discount) + setup + design,
//               never below the minimum order
//   total     = (subtotal × rush, if the deadline needs it) + courier,
//               evened out to a whole rupee per piece
import { missingRates, findMaterial } from './rates.js'

const DAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

/** Adds working days, skipping the shop's closed days. */
export function addWorkingDays(from, days, closedDays = ['sunday']) {
  const closed = new Set(closedDays.map((d) => DAY_NAMES.indexOf(String(d).toLowerCase())))
  if (closed.size >= 7) throw new Error('The shop cannot be closed every day of the week.')
  const d = new Date(from)
  let left = Math.max(1, Math.ceil(days))
  while (left > 0) {
    d.setDate(d.getDate() + 1)
    if (!closed.has(d.getDay())) left--
  }
  return d
}

/**
 * Prices one enquiry.
 *   fields: what the reader found, possibly corrected by the owner
 *   file:   an STL measurement, when the customer sent one
 * Returns status "priced", "needs_details" (ask the customer) or
 * "needs_owner" (the owner must answer; the reason says why).
 */
export function priceEnquiry(rates, fields, { file = null, today = new Date() } = {}) {
  const notReady = missingRates(rates)
  if (notReady.length) {
    return { status: 'needs_owner', reasons: [`The rate sheet is not filled in yet: ${notReady.join(', ')}.`], missing: [] }
  }

  const L = file?.L ?? fields.L
  const W = file?.W ?? fields.W
  // A flat item with no thickness given (a name plate, a logo) is assumed 5 mm thick, and the card says so.
  const assumedHeight = !file && fields.L && fields.W && !fields.H
  const H = file?.H ?? fields.H ?? (assumedHeight ? 5 : null)

  const missing = []
  if (!(L > 0 && W > 0 && H > 0)) missing.push('size')
  if (!(fields.qty > 0)) missing.push('quantity')
  if (missing.length) return { status: 'needs_details', missing, reasons: [] }

  const materialName = fields.material || rates.default_material
  const mat = findMaterial(rates, materialName)
  if (!mat || !(mat.per_kg > 0)) {
    return { status: 'needs_owner', missing: [], reasons: [`There is no rate for ${materialName} on your sheet yet. Add one by typing "${materialName} <price per kg>", or reply yourself.`] }
  }

  const qty = fields.qty
  const flat = H < 0.2 * Math.min(L, W)
  // Without a file, the solid part of the box is a rule of thumb: flat items
  // fill most of their box, other shapes about a third.
  const volumeCm3 = file?.volumeCm3 > 0 ? file.volumeCm3 : (L * W * H / 1000) * (flat ? 0.7 : 0.3)
  const grams = volumeCm3 * (0.32 + 0.68 * rates.infill) * mat.density
  const hoursEach = grams / (rates.grams_per_hour * mat.speed_factor) + 0.05

  const materialCost = (grams / 1000) * mat.per_kg
  const machineCost = hoursEach * rates.machine_per_hour
  const pieceCost = (materialCost + machineCost) * rates.price_multiplier + rates.finishing_per_piece
  const tier = [...(rates.bulk_discounts ?? [])].sort((a, b) => b.from_qty - a.from_qty).find((t) => qty >= t.from_qty)
  const discountPct = tier?.percent ?? 0
  const designFee = fields.design === 'new' ? rates.design_new : fields.design === 'fix' ? rates.design_fix : 0
  const courier = rates.courier_base + Math.floor((grams * qty) / 500) * rates.courier_per_500g

  const designDays = fields.design === 'new' ? 2 : fields.design === 'fix' ? 1 : 0
  const printDays = (hoursEach * qty) / (rates.printers * rates.print_hours_per_day)
  const workDays = Math.ceil(printDays + rates.days_before_dispatch + designDays)
  const deadline = fields.deadlineDays
  const rush = Boolean(fields.urgent) || (deadline != null && deadline < workDays + rates.delivery_days)
  const piecesValue = pieceCost * qty * (1 - discountPct / 100)
  const beforeMinimum = piecesValue + rates.setup_per_order + designFee
  const subtotal = Math.max(beforeMinimum, rates.minimum_order)
  const rushAmount = rush ? subtotal * (rates.rush_percent / 100) : 0
  // A whole-rupee price per piece, and the total built from it, so
  // per piece × quantity always equals the total the customer sees.
  const each = Math.round((subtotal + rushAmount + courier) / qty)
  const total = each * qty
  const ready = addWorkingDays(today, (rush ? Math.max(1, Math.ceil(workDays * 0.6)) : workDays) + rates.delivery_days, rates.shop.closed_days)
  const lateForDeadline = deadline != null && Math.round((ready - today) / 86_400_000) > deadline

  const r = Math.round
  const breakdown = [
    [`Material: ${qty} × ${r(grams)} g at Rs ${mat.per_kg.toLocaleString('en-IN')}/kg`, r(materialCost * qty)],
    [`Machine time: ${qty} × ${hoursEach.toFixed(2)} h at Rs ${rates.machine_per_hour}/h`, r(machineCost * qty)],
    [`Multiplier ×${rates.price_multiplier} on material and machine`, r((materialCost + machineCost) * (rates.price_multiplier - 1) * qty)],
    [`Finishing: ${qty} × Rs ${rates.finishing_per_piece}`, r(rates.finishing_per_piece * qty)],
    ...(discountPct ? [[`Bulk discount ${discountPct}% (from ${tier.from_qty} pieces)`, -r(pieceCost * qty * discountPct / 100)]] : []),
    [`Setup`, rates.setup_per_order],
    ...(designFee ? [[fields.design === 'new' ? 'New design' : 'Fixing the file', designFee]] : []),
    ...(subtotal > beforeMinimum ? [[`Raised to the minimum order`, r(subtotal - beforeMinimum)]] : []),
    ...(rush ? [[`Rush ${rates.rush_percent}%`, r(rushAmount)]] : []),
    [`Packing and courier (${r(grams * qty)} g)`, courier],
  ].map(([label, amount]) => ({ label, amount }))
  // The last line absorbs the rounding, so the lines always add up to the total.
  const shown = breakdown.reduce((s, l) => s + l.amount, 0)
  if (shown !== total) breakdown.push({ label: `Rounding to Rs ${each} a piece`, amount: total - shown })

  const reasons = []
  if (fields.design === 'new') reasons.push('Design job: the design fee is a starting price. Check it before sending.')
  if (assumedHeight) reasons.push('No thickness was given, so 5 mm was assumed.')
  if (!file && fields.hasFile) reasons.push('The customer has a file but has not sent it yet. The price is an estimate from the box size.')
  if (lateForDeadline) reasons.push(`Even as a rush job this is ready after the ${deadline}-day deadline the customer asked for.`)
  if (file?.warnings?.length) reasons.push(...file.warnings)

  return {
    status: 'priced',
    missing: [],
    reasons,
    L, W, H, qty,
    material: mat.name,
    grams: grams * qty,
    hours: hoursEach * qty,
    each, total, rush, discountPct, lateForDeadline,
    ready: ready.toISOString().slice(0, 10),
    measured: Boolean(file),
    breakdown,
  }
}
