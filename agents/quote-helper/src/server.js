// The owner's page for the pilot: paste an enquiry (or drop its STL), see the
// price worked out from the rate sheet and the reply ready, then Send, Change
// price or Skip. Rates change by typing, for example "PLA 1300".
//
// In the pilot nothing is connected to Instagram or WhatsApp: Send copies the
// reply for the owner to paste, and records what he approved. Connecting his
// accounts is the paid build.
import { createServer } from 'node:http'
import { readFileSync, writeFileSync, mkdirSync, renameSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { randomUUID, timingSafeEqual } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { loadRates, saveRates, missingRates, parseRateCommand, applyRateCommand, pricedMaterials } from './rates.js'
import { quoteEnquiry } from './quote.js'
import { measureStl } from './stl.js'
import { runPilot, reportCsv } from './pilot.js'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

export function createApp({ ratesFile, dataFile, ownerKey = '', persistRates = true }) {
  let rates = loadRates(ratesFile)
  let state = { enquiries: [] }
  if (dataFile && existsSync(dataFile)) state = JSON.parse(readFileSync(dataFile, 'utf8'))

  function save() {
    if (!dataFile) return
    mkdirSync(dirname(dataFile), { recursive: true })
    writeFileSync(`${dataFile}.tmp`, JSON.stringify(state, null, 2))
    renameSync(`${dataFile}.tmp`, dataFile)
  }

  function compute(e) {
    const r = quoteEnquiry(rates, { text: e.text, corrections: e.corrections, file: e.file, ownerTotal: e.ownerTotal, today: new Date(e.received) })
    e.fields = r.fields
    e.quote = r.quote
    e.reply = r.reply
    e.ms = r.ms
    return e
  }

  const find = (id) => {
    const e = state.enquiries.find((x) => x.id === id)
    if (!e) throw Object.assign(new Error('No such enquiry'), { status: 404 })
    return e
  }
  const pending = (e) => {
    if (e.status !== 'pending') throw Object.assign(new Error(`This enquiry is already ${e.status}. Refresh to see the latest.`), { status: 409 })
    return e
  }

  function view() {
    return {
      shop: rates.shop?.name || 'Your shop',
      missingRates: missingRates(rates),
      rates: {
        materials: pricedMaterials(rates).map((m) => ({ name: m, perKg: rates.materials[m].per_kg })),
        machinePerHour: rates.machine_per_hour, multiplier: rates.price_multiplier, setup: rates.setup_per_order,
        minimum: rates.minimum_order, rush: rates.rush_percent, courier: rates.courier_base, designNew: rates.design_new,
        printers: rates.printers, band: rates.pilot_band_percent ?? 15,
      },
      enquiries: [...state.enquiries].reverse(),
    }
  }

  const routes = {
    'GET /api/state': () => view(),

    'POST /api/enquiries': (body) => {
      const text = String(body.text ?? '').trim().slice(0, 3000)
      if (!text && !body.stlBase64) throw Object.assign(new Error('Paste the customer\'s message or add their STL file.'), { status: 400 })
      let file = null
      if (body.stlBase64) {
        try { file = { name: String(body.stlName || 'file.stl').slice(0, 120), ...measureStl(Buffer.from(body.stlBase64, 'base64')) } } catch (err) {
          throw Object.assign(new Error(err.message), { status: 400 })
        }
      }
      const received = /^\d{4}-\d{2}-\d{2}$/.test(body.received ?? '') ? `${body.received}T09:00:00` : new Date().toISOString()
      const ownerReal = Number(body.ownerReal)
      const e = compute({
        id: randomUUID(), received, createdAt: new Date().toISOString(),
        channel: ['Instagram', 'WhatsApp'].includes(body.channel) ? body.channel : 'Instagram',
        who: String(body.who ?? '').trim().slice(0, 60) || 'Customer',
        text, file, corrections: {}, ownerTotal: null, status: 'pending',
        ownerReal: Number.isFinite(ownerReal) && ownerReal > 0 ? Math.round(ownerReal) : null,
      })
      state.enquiries.push(e)
      save()
      return e
    },

    'POST /api/enquiries/:id/fields': (body, id) => {
      const e = pending(find(id))
      e.corrections = { ...e.corrections, ...(body.corrections ?? {}) }
      compute(e)
      save()
      return e
    },

    'POST /api/enquiries/:id/price': (body, id) => {
      const e = pending(find(id))
      if (e.quote.status !== 'priced') throw Object.assign(new Error('This one has no price yet. Use Edit to write the reply yourself.'), { status: 400 })
      const total = Number(String(body.total ?? '').replace(/[^\d.]/g, ''))
      if (!(total > 0)) throw Object.assign(new Error('Type the total price in rupees, for example 1400.'), { status: 400 })
      e.ownerTotal = Math.round(total)
      compute(e)
      save()
      return e
    },

    'POST /api/enquiries/:id/send': (body, id) => {
      const e = pending(find(id))
      const text = String(body.text ?? e.reply).trim()
      if (!text) throw Object.assign(new Error('The reply is empty.'), { status: 400 })
      const edited = text !== e.reply
      Object.assign(e, { status: edited ? 'edited-and-sent' : e.ownerTotal != null ? 'price-changed-and-sent' : 'sent', sentText: text, decidedAt: new Date().toISOString() })
      save()
      return e
    },

    'POST /api/enquiries/:id/skip': (_, id) => {
      const e = pending(find(id))
      Object.assign(e, { status: 'skipped', decidedAt: new Date().toISOString() })
      save()
      return e
    },

    'POST /api/command': (body) => {
      const cmd = parseRateCommand(rates, body.text)
      if (!cmd) throw Object.assign(new Error('Type a rate like "PLA 1300", "machine 40", "minimum 400", "rush 25" or "multiplier 2.2".'), { status: 400 })
      const message = applyRateCommand(rates, cmd)
      if (persistRates) saveRates(ratesFile, rates)
      // Cards still waiting are redone with the new rate; sent ones keep what was sent.
      for (const e of state.enquiries) if (e.status === 'pending') compute(e)
      save()
      return { message }
    },
  }

  function pilotCsv() {
    const enquiries = state.enquiries.map((e, i) => ({
      id: `E${i + 1}`, received: e.received.slice(0, 10), channel: e.channel, text: e.text, corrections: e.corrections, file: e.file, owner_total: e.ownerReal,
    }))
    return reportCsv(runPilot(rates, { enquiries }, { baseDir: '.' }))
  }

  function authorised(req, url) {
    if (!ownerKey) return true
    const given = Buffer.from(req.headers['x-owner-key'] || url.searchParams.get('key') || '')
    const want = Buffer.from(ownerKey)
    return given.length === want.length && timingSafeEqual(given, want)
  }

  return createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost')
    const send = (status, body, type = 'application/json; charset=utf-8') => {
      res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' })
      res.end(type.startsWith('application/json') ? JSON.stringify(body) : body)
    }
    try {
      if (!authorised(req, url)) return send(401, { error: 'This page needs the owner key.' })
      if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
        return send(200, readFileSync(join(ROOT, 'public', 'owner.html')), 'text/html; charset=utf-8')
      }
      if (req.method === 'GET' && url.pathname === '/api/pilot.csv') return send(200, pilotCsv(), 'text/csv; charset=utf-8')

      const parts = url.pathname.split('/')
      const key = parts[2] === 'enquiries' && parts[3] && parts[4] ? `${req.method} /api/enquiries/:id/${parts[4]}` : `${req.method} ${url.pathname}`
      const handler = routes[key]
      if (!handler) return send(404, { error: 'Not found' })

      let body = {}
      if (req.method === 'POST') {
        let raw = ''
        for await (const chunk of req) {
          raw += chunk
          if (raw.length > 30_000_000) return send(413, { error: 'That file is too big (limit about 20 MB).' })
        }
        try { body = raw ? JSON.parse(raw) : {} } catch { return send(400, { error: 'Bad request' }) }
      }
      send(200, handler(body, parts[3]))
    } catch (err) {
      send(err.status ?? 500, { error: err.status ? err.message : 'Something went wrong. Nothing was sent.' })
      if (!err.status) console.error(err)
    }
  })
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const ratesFile = process.env.QUOTE_RATES || 'config/rates.json'
  if (!existsSync(ratesFile)) {
    console.error(`No rate sheet at ${ratesFile}. Copy config/rates.template.json to config/rates.json and fill it in, or run "npm run demo" for sample rates.`)
    process.exit(1)
  }
  const port = Number(process.env.PORT || 3000)
  const host = process.env.HOST || '127.0.0.1'
  const dataFile = process.env.QUOTE_DATA || (ratesFile.includes('sample') ? 'data/demo.json' : 'data/pilot.json')
  // Sample rates changed in a demo stay in memory, so the sample file never drifts.
  createApp({ ratesFile, dataFile, ownerKey: process.env.OWNER_KEY || '', persistRates: !ratesFile.includes('sample') }).listen(port, host, () => {
    console.log(`Quote helper on http://${host === '0.0.0.0' ? 'localhost' : host}:${port} (rates: ${ratesFile})`)
  })
}
