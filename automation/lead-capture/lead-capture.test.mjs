// Runs the pure helpers in Code.gs under Node: node --test automation/lead-capture/lead-capture.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const ctx = {}
vm.createContext(ctx)
vm.runInContext(readFileSync(new URL('./Code.gs', import.meta.url), 'utf8'), ctx)

const good = {
  name: 'asha menon', email: 'Asha@Example.com', business: 'Clinic',
  projectType: 'Website or landing page', budget: 'Not sure yet', blocker: '',
  message: 'We need a booking page for the clinic.',
}

test('accepts a normal enquiry and normalises it', () => {
  const { lead } = ctx.parseEnquiry(JSON.stringify(good))
  assert.equal(lead.email, 'asha@example.com')
  assert.equal(lead.project, 'Website or landing page')
})

test('rejects bad input and flags the honeypot', () => {
  assert.equal(ctx.parseEnquiry('not json').error, 'bad json')
  assert.equal(ctx.parseEnquiry(JSON.stringify({ ...good, email: 'nope' })).error, 'email')
  assert.equal(ctx.parseEnquiry(JSON.stringify({ ...good, message: 'hi' })).error, 'message')
  assert.equal(ctx.parseEnquiry(JSON.stringify({ ...good, company: 'x' })).spam, true)
})

test('neutralises formulas and caps length', () => {
  assert.equal(ctx.clean('=HYPERLINK("x")', 100), '\'=HYPERLINK("x")')
  assert.equal(ctx.clean('a'.repeat(10), 4), 'aaaa…')
})

test('follow-up windows', () => {
  assert.equal(ctx.followUpDue(2, false, false), null)
  assert.equal(ctx.followUpDue(3, false, false), 'day3')
  assert.equal(ctx.followUpDue(4, true, false), null)
  assert.equal(ctx.followUpDue(7, true, false), 'day7')
  assert.equal(ctx.followUpDue(8, false, false), 'day7')
  assert.equal(ctx.followUpDue(7, true, true), null)
  assert.equal(ctx.followUpDue(20, false, false), null)
})

test('hand-set statuses stop the robot', () => {
  assert.equal(ctx.isStopped(' Won '), true)
  assert.equal(ctx.isStopped('New'), false)
})

test('auto-reply is honest and promises no price or date', () => {
  const { lead } = ctx.parseEnquiry(JSON.stringify(good))
  const text = ctx.autoReplyText(lead)
  assert.match(text, /^Hi Asha,/)
  assert.match(text, /automatic message/)
  assert.match(text, /Orbelis/)
  assert.doesNotMatch(text, /₹|Rs\.?\s?\d|\bprice\b|\bwithin \d|\btoday\b|\btomorrow\b|\bhours?\b/i)
  for (const kind of ['day3', 'day7']) {
    assert.doesNotMatch(ctx.followUpText(kind, lead), /₹|Rs\.?\s?\d|\bprice\b/i)
  }
})
