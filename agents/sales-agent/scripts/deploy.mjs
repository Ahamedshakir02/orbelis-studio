#!/usr/bin/env node
// Puts the agent online on Cloudflare (free workers.dev address) in one go.
// Run it where wrangler is signed in to the Orbelis Cloudflare account
// (`npx wrangler login`, or CLOUDFLARE_API_TOKEN with Workers Scripts Edit + D1 Edit):
//
//   OWNER_PHONE=+91XXXXXXXXXX OWNER_EMAIL=you@example.com npm run deploy
//
// It creates the database if it is missing, sets up its tables, uploads the
// Worker, makes a random SESSION_SECRET the first time, and saves OWNER_PHONE /
// OWNER_EMAIL as secrets if you pass them. It never prints a secret, and it
// never changes DNS or any other Worker. Meta, Resend and Claude keys are
// pasted by hand into the Worker's settings (see the README).
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'

const NAME = 'orbelis-sales-agent'
const CONFIG = 'wrangler.deploy.jsonc'
const wrangler = (args, opts = {}) => execFileSync('npx', ['--yes', 'wrangler@4', ...args], { encoding: 'utf8', stdio: ['pipe', 'pipe', 'inherit'], ...opts })

function databaseId() {
  const find = () => JSON.parse(wrangler(['d1', 'list', '--json'])).find((d) => d.name === NAME)
  let db = find()
  if (!db) { console.log(`Creating database ${NAME}...`); wrangler(['d1', 'create', NAME]); db = find() }
  if (!db) throw new Error('The database was not created. Check that wrangler is signed in to the Orbelis account.')
  return db.uuid
}

const id = databaseId()
writeFileSync(CONFIG, readFileSync('wrangler.jsonc', 'utf8').replace('REPLACE_AFTER_wrangler_d1_create', id))
console.log('Setting up tables (safe to run again)...')
wrangler(['d1', 'execute', NAME, '--remote', '--file', 'src/schema.sql', '-c', CONFIG, '-y'])

console.log('Uploading the Worker...')
const out = wrangler(['deploy', '-c', CONFIG])
const url = out.match(/https:\/\/[a-z0-9.-]+\.workers\.dev/)?.[0]
if (url) wrangler(['deploy', '-c', CONFIG, '--var', `INBOX_URL:${url}/inbox`])

const have = new Set(JSON.parse(wrangler(['secret', 'list', '-c', CONFIG, '--format', 'json'])).map((s) => s.name))
const put = (key, value) => { wrangler(['secret', 'put', key, '-c', CONFIG], { input: value }); console.log(`Saved secret ${key}`) }
if (!have.has('SESSION_SECRET')) put('SESSION_SECRET', randomBytes(32).toString('base64url'))
for (const key of ['OWNER_PHONE', 'OWNER_EMAIL']) if (process.env[key]) put(key, process.env[key])

console.log(`\nOnline: ${url ?? '(see the wrangler output above)'}`)
console.log(`Check:  ${url ?? ''}/health  lists, by name, the settings still to add.`)
