// Writes the reply to the customer in the language they wrote in: English,
// Malayalam or Manglish. Fixed wording with the numbers filled in, so a draft
// can never show a price other than the one worked out (or typed by the owner).
//
// The replies speak as the shop ("we"). They never give a person's name and
// never claim to be a person.

const ML_MONTHS = ['ജനുവരി', 'ഫെബ്രുവരി', 'മാർച്ച്', 'ഏപ്രിൽ', 'മേയ്', 'ജൂൺ', 'ജൂലൈ', 'ഓഗസ്റ്റ്', 'സെപ്റ്റംബർ', 'ഒക്ടോബർ', 'നവംബർ', 'ഡിസംബർ']
const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export const rs = (n) => 'Rs ' + Math.round(n).toLocaleString('en-IN')

/** The per-piece and total price to show: the owner's own total if given, evened out per piece. */
export function shownPrice(quote, ownerTotal) {
  const each = Math.round((ownerTotal ?? quote.total) / quote.qty)
  return { each, total: each * quote.qty }
}

function plural(item, qty) {
  const name = item || 'part'
  return qty > 1 && !/s$/.test(name) ? `${name}s` : name
}

function withSignOff(text, rates) {
  const s = rates.shop?.sign_off?.trim()
  return s ? `${text}\n\n${s}` : text
}

function askForDetails(fields, quote) {
  const size = quote.missing.includes('size')
  const qty = quote.missing.includes('quantity')
  const lang = fields.lang
  if (lang === 'ml') {
    return 'നമസ്കാരം! സഹായിക്കാം.\n\nകൃത്യമായ വിലയും തീയതിയും പറയാൻ, ' +
      (size ? 'ഏകദേശ വലിപ്പം (നീളം, വീതി, ഉയരം)' : '') + (size && qty ? ', ' : '') + (qty ? 'എത്ര എണ്ണം വേണം' : '') +
      ' എന്നൊന്ന് അറിയിക്കാമോ?' + (fields.hasFile ? '' : ' STL ഫയൽ ഉണ്ടെങ്കിൽ അതും അയക്കൂ.')
  }
  if (lang === 'manglish') {
    return 'Hi! Help cheyyam.\n\nCorrect rate um date um parayan, ' +
      (size ? 'size (length, width, height)' : '') + (size && qty ? ' um ' : '') + (qty ? 'ethra ennam venam ennum' : '') +
      ' onnu parayamo?' + (fields.hasFile ? '' : ' STL file undengil athum ayakkoo.')
  }
  const sizeAsk = fields.photoOnly ? 'a photo with a ruler next to it, or the rough size (length, width, height)' : 'the rough size (length, width, height)'
  return 'Hi! Happy to help with this.\n\nTo give you an exact price and date, could you send ' +
    (size ? sizeAsk : '') + (size && qty ? ' and ' : '') + (qty ? 'how many you need' : '') + '?' +
    (fields.hasFile ? '' : ' If you have a 3D file (STL), send that too.')
}

/** A short holding reply for enquiries the owner answers himself. */
function holding(lang) {
  if (lang === 'ml') return 'നമസ്കാരം! മെസ്സേജിന് നന്ദി. വിവരങ്ങൾ നോക്കി ഉടൻ മറുപടി തരാം.'
  if (lang === 'manglish') return 'Hi! Message-nu nanni. Details nokkittu udane reply tharam.'
  return 'Hi! Thanks for your message. We\'re checking the details and will reply shortly.'
}

export function draftReply(rates, fields, quote, { ownerTotal } = {}) {
  const lang = fields.lang ?? 'en'
  if (quote.status === 'needs_details') return withSignOff(askForDetails(fields, quote), rates)
  if (quote.status !== 'priced') return withSignOff(holding(lang), rates)

  const { each, total } = shownPrice(quote, ownerTotal)
  const spec = `${quote.qty} × ${plural(fields.item, quote.qty)} (${quote.L} × ${quote.W} × ${quote.H} mm)${fields.colour ? `, ${fields.colour}` : ''}, ${quote.material}`
  const [y, m, d] = quote.ready.split('-').map(Number)
  const firm = quote.measured || fields.hasFile
  const adv = rates.advance_percent

  if (lang === 'ml') {
    const L = ['നമസ്കാരം! അന്വേഷിച്ചതിന് നന്ദി.', '', `${spec}:`,
      `• ഒന്നിന് ${rs(each)}, ആകെ ${rs(total)} (പാക്കിംഗും കൊറിയറും ഉൾപ്പെടെ)`,
      `• ${ML_MONTHS[m - 1]} ${d}-നുള്ളിൽ എത്തിക്കാം${quote.rush ? ' (അർജന്റ് ഓർഡർ)' : ''}`]
    if (fields.design === 'new') L.push('• ഡിസൈനും ചെയ്തു തരാം. ഒന്ന് സംസാരിച്ച ശേഷം ഉറപ്പിക്കാം')
    L.push('', firm ? `ഫയൽ പരിശോധിച്ച ശേഷം ഫൈനൽ വില ഉറപ്പിക്കാം. തുടങ്ങാൻ ${adv}% അഡ്വാൻസ് അയച്ചാൽ മതി.` : 'ഇതൊരു ഏകദേശ വിലയാണ്. STL ഫയൽ ഉണ്ടെങ്കിൽ അയക്കൂ, കൃത്യമായ വില പറയാം.')
    return withSignOff(L.join('\n'), rates)
  }
  const date = `${d} ${EN_MONTHS[m - 1]}`
  if (lang === 'manglish') {
    const L = ['Hi! Enquiry-kku nanni.', '', `${spec}:`,
      `• Onninu ${rs(each)}, total ${rs(total)} (packing um courier um ulpede)`,
      `• ${date}-nu munne ethikkam${quote.rush ? ' (urgent order)' : ''}`]
    if (fields.design === 'new') L.push('• Design um cheythu tharam. Onnu samsarichittu confirm cheyyam')
    L.push('', firm ? `File check cheythittu final rate parayam. Start cheyyan ${adv}% advance ayachal mathi.` : 'Ithu oru estimate aanu. STL file undengil ayakkoo, exact rate parayam.')
    return withSignOff(L.join('\n'), rates)
  }
  const L = ['Hi! Thanks for the enquiry.', '', `${spec}:`,
    `• ${rs(each)} per piece, ${rs(total)} total including packing and courier`,
    `• Delivered by ${date}${quote.rush ? ' (rush order)' : ''}`]
  if (fields.design === 'new') L.push('• Includes the design. We\'ll confirm after a quick chat about what you want')
  L.push('', firm ? `Final price after we check your file. To start, please confirm and pay a ${adv}% advance.` : 'This is an estimate. Send the STL file if you have it and we\'ll confirm the exact price.')
  return withSignOff(L.join('\n'), rates)
}
