import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readEnquiry } from '../src/reader.js'
import { priceEnquiry, addWorkingDays } from '../src/price.js'
import { draftReply } from '../src/draft.js'
import { missingRates, parseRateCommand, applyRateCommand } from '../src/rates.js'
import { quoteEnquiry } from '../src/quote.js'
import { measureStl } from '../src/stl.js'
import { runPilot, reportMarkdown, reportCsv } from '../src/pilot.js'

const load = (f) => JSON.parse(readFileSync(new URL(`../config/${f}`, import.meta.url)))
const sample = () => load('rates.sample.json')
const TODAY = new Date('2026-12-07T09:00:00') // a Monday

test('the reader finds size, quantity, material, deadline and language', () => {
  const a = readEnquiry('Chetta, 60 keychain venam, 5cm x 3cm x 4mm, black PLA il. 10 divasathinullil kittumo? Rate ethra aakum?', { today: TODAY })
  assert.deepEqual([a.L, a.W, a.H, a.qty, a.material, a.colour, a.deadlineDays, a.lang], [50, 30, 4, 60, 'PLA', 'black', 10, 'manglish'])
  const b = readEnquiry('Hi, need 4 phone mounts for my car dashboard, about 90 x 60 x 40 mm, ABS in black. I have the STL. Can you ship in 7 days?', { today: TODAY })
  assert.deepEqual([b.qty, b.item, b.material, b.deadlineDays, b.hasFile, b.lang], [4, 'phone mount', 'ABS', 7, true, 'en'])
  const c = readEnquiry('നമസ്കാരം, 30 കീചെയിൻ വേണം. 5cm x 3cm x 4mm, കറുപ്പ് PLA.', { today: TODAY })
  assert.deepEqual([c.qty, c.colour, c.lang, c.item], [30, 'black', 'ml', 'keychain'])
  const d = readEnquiry('custom name plate, around 30cm x 8cm. No file, can you design it? 2 pieces, any colour except red. Need by Friday', { today: TODAY })
  assert.deepEqual([d.L, d.W, d.H, d.qty, d.design, d.colour, d.deadlineDays], [300, 80, null, 2, 'new', 'any colour except red', 4])
})

test('it never prices from a rate sheet that is not filled in', () => {
  const blank = load('rates.template.json')
  const missing = missingRates(blank)
  assert.ok(missing.includes('Machine time per hour (Rs)'))
  assert.ok(missing.some((m) => m.startsWith('Price per kg for the default material')))
  const q = priceEnquiry(blank, { L: 50, W: 30, H: 4, qty: 60 }, { today: TODAY })
  assert.equal(q.status, 'needs_owner')
  assert.match(q.reasons[0], /rate sheet is not filled in/)
  assert.deepEqual(missingRates(sample()), [])
})

test('the sample keychain order matches the public demo, and the lines add up', () => {
  const q = priceEnquiry(sample(), { L: 50, W: 30, H: 4, qty: 60, material: 'PLA' }, { today: TODAY })
  assert.equal(q.status, 'priced')
  assert.equal(q.each, 25)
  assert.equal(q.total, 1500)
  assert.equal(q.each * q.qty, q.total)
  assert.equal(q.breakdown.reduce((s, l) => s + l.amount, 0), q.total)
  assert.equal(q.discountPct, 10)
})

test('every priced quote: per piece × quantity = total, and the breakdown adds up', () => {
  const r = sample()
  for (const qty of [1, 3, 24, 25, 99, 100, 250]) {
    for (const [L, W, H] of [[50, 30, 4], [90, 60, 40], [300, 80, 5], [12, 12, 12]]) {
      for (const material of ['PLA', 'PETG', 'TPU', 'Resin']) {
        const q = priceEnquiry(r, { L, W, H, qty, material, deadlineDays: qty > 50 ? 3 : undefined }, { today: TODAY })
        assert.equal(q.each * qty, q.total, `${qty} × ${L}x${W}x${H} ${material}`)
        assert.equal(q.breakdown.reduce((s, l) => s + l.amount, 0), q.total)
        assert.ok(q.total >= r.minimum_order)
      }
    }
  }
})

test('bulk discount, minimum order and rush follow the sheet', () => {
  const r = sample()
  assert.equal(priceEnquiry(r, { L: 50, W: 30, H: 4, qty: 24 }, { today: TODAY }).discountPct, 0)
  assert.equal(priceEnquiry(r, { L: 50, W: 30, H: 4, qty: 100 }, { today: TODAY }).discountPct, 20)
  const tiny = priceEnquiry(r, { L: 10, W: 10, H: 2, qty: 1 }, { today: TODAY })
  assert.ok(tiny.breakdown.some((l) => l.label === 'Raised to the minimum order'))
  const calm = priceEnquiry(r, { L: 90, W: 60, H: 40, qty: 4 }, { today: TODAY })
  const rushed = priceEnquiry(r, { L: 90, W: 60, H: 40, qty: 4, deadlineDays: 2 }, { today: TODAY })
  assert.equal(calm.rush, false)
  assert.equal(rushed.rush, true)
  assert.ok(rushed.total > calm.total)
  assert.ok(rushed.ready <= calm.ready)
})

test('ready dates skip the days the shop is closed', () => {
  const sat = new Date('2026-12-05T09:00:00')
  assert.equal(addWorkingDays(sat, 1, ['sunday']).getDay(), 1)
  assert.throws(() => addWorkingDays(sat, 1, ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']))
})

test('a material with no rate goes to the owner instead of being guessed', () => {
  const r = sample()
  r.materials.TPU.per_kg = null
  const q = priceEnquiry(r, { L: 50, W: 30, H: 4, qty: 10, material: 'TPU' }, { today: TODAY })
  assert.equal(q.status, 'needs_owner')
  assert.match(q.reasons[0], /no rate for TPU/)
  const unknown = priceEnquiry(r, { L: 50, W: 30, H: 4, qty: 10, material: 'NYLON' }, { today: TODAY })
  assert.equal(unknown.status, 'needs_owner')
})

test('missing size or quantity: a question back to the customer, in their language', () => {
  const r = sample()
  for (const [text, lang, re] of [
    ['Hi, a plastic clip on my mixer broke. Can you print a new one? I can send a photo.', 'en', /photo with a ruler/],
    ['Chetta keychain venam, rate ethra aakum?', 'manglish', /size \(length, width, height\) um ethra ennam venam/],
    ['നമസ്കാരം, കീചെയിൻ വേണം', 'ml', /എത്ര എണ്ണം/],
  ]) {
    const out = quoteEnquiry(r, { text, today: TODAY })
    assert.equal(out.quote.status, 'needs_details')
    assert.equal(out.fields.lang, lang)
    assert.match(out.reply, re)
    assert.doesNotMatch(out.reply, /Rs\s?\d/)
  }
})

test('the reply shows exactly the worked-out price, or the owner\'s, evened out per piece', () => {
  const r = sample()
  const out = quoteEnquiry(r, { text: 'need 60 keychains, 5cm x 3cm x 4mm, black PLA', today: TODAY })
  assert.match(out.reply, /Rs 25 per piece, Rs 1,500 total/)
  const mine = quoteEnquiry(r, { text: 'need 60 keychains, 5cm x 3cm x 4mm, black PLA', ownerTotal: 1400, today: TODAY })
  // 1400 / 60 = 23.33, so Rs 23 a piece and Rs 1,380 total: never a total that doesn't divide.
  assert.match(mine.reply, /Rs 23 per piece, Rs 1,380 total/)
})

test('replies speak as the shop and never as a named person', () => {
  const r = sample()
  r.shop.sign_off = '- Sample Print Shop'
  const PERSON = [/\b(i am|i['’]m|im)\s+(a\s+)?(real\s+)?(person|human)\b/i, /\b(my name is|this is [A-Z][a-z]+)\b/, /\bnot a bot\b/i]
  const texts = [
    'need 60 keychains, 5cm x 3cm x 4mm, black PLA',
    'Chetta, 60 keychain venam, 5cm x 3cm x 4mm, black PLA il',
    'നമസ്കാരം, 30 കീചെയിൻ വേണം. 5cm x 3cm x 4mm, കറുപ്പ് PLA.',
    'name plate 30cm x 8cm, no file, can you design it? 2 pieces',
    'clip broke, can you print a new one?',
  ]
  for (const text of texts) {
    const { reply } = quoteEnquiry(r, { text, today: TODAY })
    for (const re of PERSON) assert.doesNotMatch(reply, re, reply)
    assert.match(reply, /Sample Print Shop$/)
  }
})

test('rates change by typing, like "PLA 1300"', () => {
  const r = sample()
  const before = priceEnquiry(r, { L: 50, W: 30, H: 4, qty: 60, material: 'PLA' }, { today: TODAY }).total
  const cmd = parseRateCommand(r, 'PLA 1300')
  assert.deepEqual([cmd.kind, cmd.material, cmd.value], ['material', 'PLA', 1300])
  assert.equal(applyRateCommand(r, cmd), 'Done. PLA per kg is now Rs 1,300. New quotes will use it.')
  assert.ok(priceEnquiry(r, { L: 50, W: 30, H: 4, qty: 60, material: 'PLA' }, { today: TODAY }).total >= before)
  assert.equal(parseRateCommand(r, 'multiplier 2.2').key, 'price_multiplier')
  assert.equal(parseRateCommand(r, 'resin 4000').material, 'Resin')
  assert.equal(parseRateCommand(r, 'rush 25%').key, 'rush_percent')
  assert.equal(parseRateCommand(r, 'hello there'), null)
  assert.equal(parseRateCommand(r, 'banana 40'), null)
})

function cubeTriangles(s) {
  const v = [[0, 0, 0], [s, 0, 0], [s, s, 0], [0, s, 0], [0, 0, s], [s, 0, s], [s, s, s], [0, s, s]]
  const f = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]]
  return f.map((t) => t.map((i) => v[i]))
}

test('an STL file is measured: size and solid volume', () => {
  const tris = cubeTriangles(20)
  const bin = Buffer.alloc(84 + tris.length * 50)
  bin.write('solid but actually binary', 0)
  bin.writeUInt32LE(tris.length, 80)
  tris.forEach((t, i) => t.forEach((p, k) => p.forEach((n, j) => bin.writeFloatLE(n, 84 + i * 50 + 12 + k * 12 + j * 4))))
  const m = measureStl(bin)
  assert.deepEqual([m.L, m.W, m.H, m.volumeCm3, m.triangles], [20, 20, 20, 8, 12])
  const ascii = 'solid cube\n' + tris.map((t) => `facet normal 0 0 0\nouter loop\n${t.map((p) => `vertex ${p.join(' ')}`).join('\n')}\nendloop\nendfacet`).join('\n') + '\nendsolid cube\n'
  assert.equal(measureStl(Buffer.from(ascii)).volumeCm3, 8)
  assert.throws(() => measureStl(Buffer.from('not a model at all, just some words that are long enough to pass the size check......')))
  assert.match(measureStl(Buffer.from(ascii.replaceAll(/vertex (\S+) (\S+) (\S+)/g, (_, a, b, c) => `vertex ${a / 100} ${b / 100} ${c / 100}`))).warnings[0], /under 2 mm/)
})

test('a measured file prices from its real volume, not the box', () => {
  const r = sample()
  const box = priceEnquiry(r, { qty: 10 }, { file: { L: 20, W: 20, H: 20, volumeCm3: 8 }, today: TODAY })
  const hollow = priceEnquiry(r, { qty: 10 }, { file: { L: 20, W: 20, H: 20, volumeCm3: 1 }, today: TODAY })
  assert.equal(box.measured, true)
  assert.ok(hollow.total < box.total)
})

test('the pilot report compares against the owner\'s real prices and suggests a tune', () => {
  const r = sample()
  const pilot = JSON.parse(readFileSync(new URL('../pilot/enquiries.example.json', import.meta.url)))
  const res = runPilot(r, pilot)
  assert.equal(res.summary.total, 5)
  assert.equal(res.summary.asked, 1)
  assert.equal(res.summary.compared, 4)
  const md = reportMarkdown(r, res)
  assert.match(md, /came within 15%/)
  assert.match(reportCsv(res).split('\n')[0], /^id,received,channel,enquiry/)
  // An owner who charges about 30% more than the helper: the report says so.
  const dearer = { enquiries: res.rows.filter((x) => x.ours).map((x, i) => ({ id: `D${i}`, received: '2026-11-20', text: x.text, owner_total: Math.round(x.ours * 1.3) })) }
  const tuned = runPilot(r, dearer)
  assert.equal(tuned.summary.within, 0)
  assert.equal(tuned.summary.suggestedMultiplier, 2.6)
})
