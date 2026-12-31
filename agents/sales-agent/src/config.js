// Reads the settings (Cloudflare secrets/vars, or environment variables
// locally) and wires the parts together. Settings never live in the repo.
import Anthropic from '@anthropic-ai/sdk'
import { createStore } from './store.js'
import { createAgent } from './agent.js'
import { createApp } from './app.js'
import { claudeBrain } from './brain.js'
import { sampleBrain } from './sample-brain.js'
import { cloudApi, fakeWhatsApp, GRAPH_VERSION } from './whatsapp.js'
import { whatsappCodeSender, emailCodeSender, digits } from './auth.js'
import biz from '../config/orbelis.json' with { type: 'json' }

// The Orbelis number itself can never be where sign-in codes go: it cannot message itself.
const ORBELIS_NUMBER = '917510533289'

export function build(env, { db, simulatorAllowed = false, log = console, localCodeLog } = {}) {
  const real = Boolean(env.WA_TOKEN && env.WA_PHONE_NUMBER_ID)
  const simulator = !real && simulatorAllowed && env.SIMULATOR === '1' ? fakeWhatsApp() : null
  if (!real && !simulator) throw new Error('Set WA_TOKEN and WA_PHONE_NUMBER_ID, or run the local demo (npm run demo).')
  for (const k of ['SESSION_SECRET', ...(real ? ['WA_APP_SECRET', 'WA_VERIFY_TOKEN', 'OWNER_PHONE'] : [])]) {
    if (!env[k]) throw new Error(`Missing setting ${k}. See the README.`)
  }
  if (env.SESSION_SECRET.length < 32) throw new Error('SESSION_SECRET must be at least 32 random characters.')
  if (digits(env.OWNER_PHONE) === ORBELIS_NUMBER) throw new Error('OWNER_PHONE must be your own number, not the Orbelis number.')

  const version = env.WA_GRAPH_VERSION || GRAPH_VERSION
  const wa = real ? cloudApi({ token: env.WA_TOKEN, phoneNumberId: env.WA_PHONE_NUMBER_ID, version }) : simulator
  const keyed = Boolean(env.ANTHROPIC_API_KEY)
  const brain = env.AGENT_BRAIN === 'sample' || (!keyed && simulator)
    ? sampleBrain()
    : claudeBrain({ client: new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }), model: env.AGENT_MODEL || undefined })

  const config = {
    mode: env.AGENT_MODE || 'auto',
    transportName: wa.name,
    appSecret: env.WA_APP_SECRET || (simulator ? 'local-simulator-secret' : ''),
    verifyToken: env.WA_VERIFY_TOKEN || '',
    phoneNumberId: env.WA_PHONE_NUMBER_ID || 'SIMULATOR',
    sessionSecret: env.SESSION_SECRET,
    ownerPhone: digits(env.OWNER_PHONE || (simulator ? '919800000000' : '')),
    ownerEmail: env.OWNER_EMAIL || '',
    secureCookies: !simulator,
  }

  const mailFrom = env.MAIL_FROM || 'Orbelis inbox <inbox@mail.orbelis.co>'
  const codeSenders = {}
  if (real && env.WA_LOGIN_TEMPLATE) {
    codeSenders.whatsapp = whatsappCodeSender({ token: env.WA_TOKEN, phoneNumberId: env.WA_PHONE_NUMBER_ID, template: env.WA_LOGIN_TEMPLATE, language: env.WA_LOGIN_TEMPLATE_LANG || 'en', version })
  }
  if (env.RESEND_API_KEY && config.ownerEmail) codeSenders.email = emailCodeSender({ apiKey: env.RESEND_API_KEY, from: mailFrom })
  // Local demo only: with no way to send, the code is printed in the terminal that runs the demo.
  if (simulator && localCodeLog && !codeSenders.email) codeSenders.local = localCodeLog

  const inboxUrl = env.INBOX_URL || 'https://admin.orbelis.co/inbox'
  async function notify(lead, reason) {
    if (!env.RESEND_API_KEY || !config.ownerEmail) return
    const who = lead.name || lead.profile_name || lead.phone
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: mailFrom, to: [config.ownerEmail], subject: `WhatsApp: ${who} needs you`, text: `${reason}\n\nOpen the inbox: ${inboxUrl}` }),
    })
  }

  const store = createStore(db)
  const agent = createAgent({
    biz, store, wa, brain, notify, log,
    mode: config.mode,
    replyDelayMs: env.REPLY_DELAY_MS != null ? Number(env.REPLY_DELAY_MS) : 4000,
  })
  const app = createApp({ config, store, agent, simulator, codeSenders, log })
  return { app, store, agent, config, simulator }
}
