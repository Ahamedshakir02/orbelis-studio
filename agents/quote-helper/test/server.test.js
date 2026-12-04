import { test } from 'node:test'
import assert from 'node:assert/strict'
import { copyFileSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApp } from '../src/server.js'

async function start(opts = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'qh-'))
  const ratesFile = join(dir, 'rates.json')
  copyFileSync(new URL('../config/rates.sample.json', import.meta.url), ratesFile)
  const server = createApp({ ratesFile, dataFile: join(dir, 'data.json'), ...opts })
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
  const base = `http://127.0.0.1:${server.address().port}`
  const call = async (path, body, headers = {}) => {
    const res = await fetch(base + path, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined })
    return { status: res.status, body: res.headers.get('content-type').includes('json') ? await res.json() : await res.text() }
  }
  return { server, call, ratesFile, dir }
}

test('owner flow: add, change price, send; a decided card cannot be sent twice', async (t) => {
  const { server, call } = await start()
  t.after(() => server.close())
  const add = await call('/api/enquiries', { text: 'need 60 keychains, 5cm x 3cm x 4mm, black PLA', channel: 'WhatsApp', received: '2026-12-07', ownerReal: 1600 })
  assert.equal(add.status, 200)
  assert.equal(add.body.quote.total, 1500)
  const id = add.body.id
  const priced = await call(`/api/enquiries/${id}/price`, { total: '1,400' })
  assert.match(priced.body.reply, /Rs 1,380 total/)
  const sent = await call(`/api/enquiries/${id}/send`, {})
  assert.equal(sent.body.status, 'price-changed-and-sent')
  assert.equal((await call(`/api/enquiries/${id}/send`, {})).status, 409)
  assert.equal((await call(`/api/enquiries/${id}/skip`, {})).status, 409)
  const csv = await call('/api/pilot.csv')
  assert.match(csv.body, /"E1","2026-12-07","WhatsApp"/)
})

test('a rate change redoes waiting cards, keeps sent ones, and is saved', async (t) => {
  const { server, call, ratesFile } = await start()
  t.after(() => server.close())
  const a = (await call('/api/enquiries', { text: 'need 60 keychains, 5cm x 3cm x 4mm, black PLA' })).body
  const b = (await call('/api/enquiries', { text: 'need 100 keychains, 5cm x 3cm x 4mm, black PLA' })).body
  await call(`/api/enquiries/${a.id}/send`, {})
  const r = await call('/api/command', { text: 'PLA 2400' })
  assert.match(r.body.message, /PLA per kg is now Rs 2,400/)
  const s = (await call('/api/state')).body
  assert.equal(s.enquiries.find((e) => e.id === a.id).quote.total, a.quote.total)
  assert.ok(s.enquiries.find((e) => e.id === b.id).quote.total > b.quote.total)
  assert.equal(JSON.parse(readFileSync(ratesFile, 'utf8')).materials.PLA.per_kg, 2400)
  assert.equal((await call('/api/command', { text: 'make it cheaper' })).status, 400)
})

test('owner corrections redo the price; empty and bad input is refused', async (t) => {
  const { server, call } = await start()
  t.after(() => server.close())
  const e = (await call('/api/enquiries', { text: 'keychain venam, ethra aakum?' })).body
  assert.equal(e.quote.status, 'needs_details')
  const fixed = (await call(`/api/enquiries/${e.id}/fields`, { corrections: { L: '50', W: '30', H: '4', qty: '60', material: 'PLA' } })).body
  assert.equal(fixed.quote.status, 'priced')
  assert.equal(fixed.fields.lang, 'manglish')
  assert.equal((await call('/api/enquiries', { text: '   ' })).status, 400)
  assert.equal((await call('/api/enquiries', { text: 'x', stlBase64: Buffer.from('nope').toString('base64') })).status, 400)
  assert.equal((await call(`/api/enquiries/${e.id}/price`, { total: 'abc' })).status, 400)
  assert.equal((await call('/api/enquiries/nope/send', {})).status, 404)
})

test('with an owner key set, the page and the API need it', async (t) => {
  const { server, call } = await start({ ownerKey: 'k3y' })
  t.after(() => server.close())
  assert.equal((await call('/api/state')).status, 401)
  assert.equal((await call('/api/state', null, { 'x-owner-key': 'wrong' })).status, 401)
  assert.equal((await call('/api/state', null, { 'x-owner-key': 'k3y' })).status, 200)
  assert.equal((await call('/?key=k3y')).status, 200)
})
