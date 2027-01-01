// The inbox, login and simulator pages. Kept as strings in a module so the
// Worker can serve them with no asset setup. Customer text is always put on
// the page with textContent, never as HTML.

const FONT = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@300;400;500;600&display=swap">'
const HEAD = (title) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="robots" content="noindex, nofollow"><meta name="theme-color" content="#ffffff"><title>${title}</title>${FONT}<link rel="stylesheet" href="/inbox.css"></head>`
const MARK = '<span class="mark">orbelis<span class="dot">.</span></span>'

const clean = (t) => String(t ?? '').replace(/[<>&"]/g, '')

export function loginPage(step = 'phone', info = '', error = '', { whatsapp = true } = {}) {
  const notice = `${info ? `<p class="muted">${clean(info)}</p>` : ''}${error ? `<p class="error" role="alert">${clean(error)}</p>` : ''}`
  const body = step === 'code'
    ? `<h1>Enter your code</h1>${notice}
  <form method="post" action="/login/verify">
    <label for="code">6-digit code</label>
    <input id="code" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,7}" maxlength="7" required autofocus>
    <button type="submit" class="btn primary">Sign in</button>
  </form>
  <form method="post" action="/login/email" class="alt"><button type="submit" class="link">${whatsapp ? "Didn't get it on WhatsApp? Send it by email" : "Didn't get it? Send a new code by email"}</button></form>
  <p class="small"><a href="/login">Use a different number</a></p>`
    : `<h1>Sign in</h1><p class="muted">Leads and chats from the Orbelis WhatsApp number. Type your number and we'll send you a one-time code.</p>${notice}
  <form method="post" action="/login/start">
    <label for="phone">Your phone number</label>
    <input id="phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="+91" required autofocus>
    <button type="submit" name="via" value="email" class="btn primary">Email me the code</button>
    ${whatsapp
      ? '<button type="submit" name="via" value="whatsapp" class="btn">Send it on WhatsApp</button>'
      : '<button type="button" class="btn" disabled aria-describedby="wa-off">Send it on WhatsApp</button><p class="small muted" id="wa-off">WhatsApp codes are not connected yet.</p>'}
  </form>
  <p class="small muted">The code goes to the email address set up for this inbox.</p>`
  return `${HEAD('Sign in · Orbelis inbox')}<body class="login">
<main class="login-card">
  <p class="brand">${MARK} <span class="sub">inbox</span></p>
  ${body}
</main></body></html>`
}

export function inboxPage() {
  return `${HEAD('Orbelis inbox')}<body class="app">
<header class="top">
  <p class="brand">${MARK} <span class="sub">inbox</span></p>
  <p id="status" class="status" aria-live="polite"></p>
  <form method="post" action="/logout"><button class="link" type="submit">Sign out</button></form>
</header>
<div class="layout" id="layout">
  <section class="list" aria-label="Leads">
    <div class="search"><input id="q" type="search" placeholder="Search name, business, number" aria-label="Search leads"></div>
    <nav class="chips" id="chips" aria-label="Filter by stage"></nav>
    <ul id="leads" class="leads"></ul>
    <p id="empty" class="empty" hidden>No leads here yet. When someone messages the Orbelis number, they show up here.</p>
  </section>
  <section class="chat" aria-label="Chat" id="chat">
    <div class="placeholder" id="placeholder"><p>Pick a lead to see the chat.</p></div>
    <div class="thread" id="thread" hidden>
      <div class="chat-head">
        <button class="link back" id="back" type="button">← Leads</button>
        <div><p class="who" id="who"></p><p class="muted small" id="phone"></p></div>
        <button class="link" id="toggleCard" type="button">Lead details</button>
      </div>
      <div class="flag" id="flag" hidden><span id="flagText"></span><button class="link" id="done" type="button">Mark as handled</button></div>
      <ol class="messages" id="messages"></ol>
      <div class="draft" id="draft" hidden>
        <p class="label">Reply waiting for you</p>
        <ul class="reasons" id="reasons"></ul>
        <textarea id="draftText" rows="3" aria-label="Draft reply"></textarea>
        <div class="row"><button class="btn primary" id="draftSend" type="button">Send</button><button class="btn" id="draftSkip" type="button">Skip</button></div>
      </div>
      <form class="composer" id="composer">
        <textarea id="reply" rows="2" placeholder="Write a reply. It goes out on WhatsApp as Orbelis." aria-label="Your reply"></textarea>
        <button class="btn primary" type="submit">Send</button>
      </form>
      <p class="muted small hint" id="hint"></p>
    </div>
  </section>
  <aside class="card" id="card" aria-label="Lead details" hidden>
    <div class="card-head"><p class="label">Lead</p><button class="link" id="closeCard" type="button">Close</button></div>
    <p class="summary" id="summary"></p>
    <label>Stage<select id="stage"></select></label>
    <div id="fields"></div>
    <label>Your notes<textarea id="notes" rows="4" placeholder="Only you see these."></textarea></label>
    <div class="ai"><p class="label">Assistant in this chat</p><p class="muted small" id="aiState"></p><div class="row"><button class="btn" id="aiToggle" type="button"></button></div></div>
  </aside>
</div>
<script src="/inbox.js" defer></script>
</body></html>`
}

export const INBOX_CSS = `
:root{--ink:#14161f;--muted:#5d6170;--line:#e7e8ee;--soft:#f5f6fa;--cobalt:#2a45ff;--cobalt-soft:#eef0ff;--sun:#ffc933;--sun-soft:#fff6db;--red:#c4302b;--radius:16px;font-family:Manrope,system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--ink);background:#fff}
*{box-sizing:border-box}[hidden]{display:none!important}html,body{margin:0;height:100%}body{font-weight:400;font-size:15px;line-height:1.5;-webkit-font-smoothing:antialiased}
h1{font-weight:500;font-size:28px;margin:8px 0 4px;letter-spacing:-.01em}
.mark{font-weight:600;font-size:20px;letter-spacing:-.02em}.mark .dot{color:var(--sun)}.brand{margin:0;display:flex;align-items:baseline;gap:8px}.sub{color:var(--muted);font-weight:400}
.muted{color:var(--muted)}.small{font-size:13px}.label{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);margin:0 0 6px}
.btn{font:inherit;font-weight:500;border:1px solid var(--line);background:#fff;color:var(--ink);border-radius:999px;padding:9px 18px;cursor:pointer}
.btn:hover{border-color:#cfd2dc}.btn.primary{background:var(--cobalt);border-color:var(--cobalt);color:#fff}.btn.primary:hover{background:#1f37e0}.btn:disabled{opacity:.5;cursor:default}
.link{font:inherit;background:none;border:0;color:var(--cobalt);cursor:pointer;padding:4px 0;white-space:nowrap}
input,textarea,select{font:inherit;color:inherit;width:100%;border:1px solid var(--line);border-radius:12px;padding:10px 12px;background:#fff}
input:focus,textarea:focus,select:focus,.btn:focus-visible,.link:focus-visible{outline:2px solid var(--cobalt);outline-offset:1px}
textarea{resize:vertical}label{display:block;font-size:13px;color:var(--muted);margin:12px 0 0}label>input,label>textarea,label>select{margin-top:4px;color:var(--ink);font-size:15px}
.error{color:var(--red);margin:8px 0 0}
/* login */
body.login{display:grid;place-items:center;background:radial-gradient(1200px 600px at 80% -10%,var(--cobalt-soft),#fff 60%)}
.login-card{width:min(400px,92vw);padding:36px;border:1px solid var(--line);border-radius:24px;background:#fff}.login-card form{margin-top:18px}.login-card .alt{margin-top:10px}.login-card a{color:var(--cobalt)}.login-card .btn{margin-top:16px;width:100%}
/* app */
body.app{display:flex;flex-direction:column;height:100dvh}
.top{display:flex;align-items:center;gap:16px;padding:14px 20px;border-bottom:1px solid var(--line)}.top form{margin-left:auto}.status{margin:0;color:var(--muted);font-size:13px}
.layout{flex:1;display:grid;grid-template-columns:340px 1fr 320px;min-height:0}
.list{border-right:1px solid var(--line);display:flex;flex-direction:column;min-height:0}.search{padding:14px 14px 6px}
.chips{display:flex;gap:6px;flex-wrap:wrap;padding:6px 14px 12px}.chip{font:inherit;font-size:13px;border:1px solid var(--line);background:#fff;border-radius:999px;padding:4px 11px;cursor:pointer;color:var(--ink)}
.chip[aria-pressed=true]{background:var(--ink);border-color:var(--ink);color:#fff}.chip .n{color:var(--muted);margin-left:4px}.chip[aria-pressed=true] .n{color:#c9cbd6}
.leads{list-style:none;margin:0;padding:0;overflow:auto;flex:1}.leads li button{all:unset;box-sizing:border-box;display:grid;grid-template-columns:1fr auto;gap:2px 10px;width:100%;padding:12px 16px;border-bottom:1px solid var(--line);cursor:pointer}
.leads li button:hover{background:var(--soft)}.leads li button[aria-current=true]{background:var(--cobalt-soft)}
.lead-name{font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lead-time{font-size:12px;color:var(--muted)}.lead-sub{grid-column:1/3;font-size:13px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tags{grid-column:1/3;display:flex;gap:6px;margin-top:4px}.tag{font-size:11px;border-radius:999px;padding:1px 8px;background:var(--soft);color:var(--muted)}.tag.need{background:var(--sun-soft);color:#7a5a00}.tag.stage{background:var(--cobalt-soft);color:var(--cobalt)}
.needs-dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--sun);margin-right:6px;box-shadow:0 0 0 3px var(--sun-soft)}
.empty{padding:20px;color:var(--muted)}
.chat{display:flex;flex-direction:column;min-height:0;background:var(--soft)}.placeholder{flex:1;display:grid;place-items:center;color:var(--muted)}
.thread{display:flex;flex-direction:column;min-height:0;flex:1}.chat-head{display:flex;align-items:center;gap:14px;padding:12px 20px;background:#fff;border-bottom:1px solid var(--line)}.chat-head .who{margin:0;font-weight:500}.chat-head p{margin:0}
.chat-head #toggleCard{margin-left:auto;display:none}.back{display:none}
.flag{display:flex;gap:12px;align-items:center;justify-content:space-between;background:var(--sun-soft);padding:10px 20px;font-size:14px;border-bottom:1px solid #f3e2a8}
.messages{list-style:none;margin:0;padding:20px;overflow:auto;flex:1;display:flex;flex-direction:column;gap:8px}
.msg{max-width:min(560px,82%);padding:9px 13px;border-radius:14px;white-space:pre-wrap;word-wrap:break-word;background:#fff;border:1px solid var(--line)}
.msg.out{align-self:flex-end;background:var(--cobalt);border-color:var(--cobalt);color:#fff}.msg.out.owner{background:#14161f;border-color:#14161f}
.msg .meta{display:block;font-size:11px;margin-top:4px;opacity:.7}.msg.failed{background:#fff;color:var(--red);border-color:var(--red)}.msg .note{font-style:italic;opacity:.8}
.draft{background:#fff;border-top:1px solid var(--line);padding:14px 20px}.reasons{margin:0 0 10px;padding-left:18px;color:var(--muted);font-size:13px}.row{display:flex;gap:8px;margin-top:8px}
.composer{display:flex;gap:10px;padding:12px 20px;background:#fff;border-top:1px solid var(--line);align-items:flex-end}.composer textarea{flex:1}
.hint{padding:0 20px 12px;margin:0;background:#fff}
.card{border-left:1px solid var(--line);padding:16px 20px;overflow:auto}.card-head{display:flex;justify-content:space-between;align-items:center}.card-head .link{display:none}.summary{margin:4px 0 0;font-size:15px}.ai{margin-top:18px;padding-top:14px;border-top:1px solid var(--line)}
@media (max-width:1100px){.layout{grid-template-columns:300px 1fr}.card{position:fixed;inset:0 0 0 auto;width:min(380px,100vw);background:#fff;z-index:5;box-shadow:-20px 0 40px rgba(20,22,31,.08)}.card-head .link,.chat-head #toggleCard{display:inline}}
@media (max-width:720px){.layout{grid-template-columns:1fr}.chat{display:none}.layout.open .list{display:none}.layout.open .chat{display:flex}.back{display:inline}.top{padding:12px 14px}.top .status{display:none}.top .status.warn{display:block;position:absolute;top:44px;left:14px;font-size:11px}.top{position:relative;padding-bottom:22px}.messages{padding:14px}.composer,.draft,.chat-head{padding-left:14px;padding-right:14px}.card{width:100vw}}
@media (min-width:1101px){.card[hidden]{display:block!important}}
`

export const INBOX_JS = `
const $ = (id) => document.getElementById(id)
const STAGES = [['needs_you','Needs you'],['','All'],['new','New'],['talking','Talking'],['qualified','Qualified'],['handed_over','With you'],['won','Won'],['lost','Lost'],['not_a_lead','Not a lead']]
const NEED = { website: 'Website', app: 'App', ai_tool: 'AI tool', not_sure: 'Not sure', other: 'Other' }
const FIELDS = [['name','Name'],['business','Business'],['business_type','Type of business'],['size','Size'],['need','Wants'],['problem','The problem'],['timeline','When'],['budget','Budget they mentioned'],['location','Where']]
const state = { stage: 'needs_you', q: '', leads: [], current: null, detail: null, typing: false }

async function api(path, opts = {}) {
  const res = await fetch(path, { ...opts, headers: { 'Content-Type': 'application/json', 'X-Orbelis': '1', ...(opts.headers || {}) } })
  if (res.status === 401) { location.href = '/login'; throw new Error('signed out') }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Something went wrong.')
  return data
}
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e }
function when(iso) {
  if (!iso) return ''
  const d = new Date(iso), now = new Date()
  return d.toDateString() === now.toDateString() ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString([], { day: 'numeric', month: 'short' })
}
const title = (l) => l.name || l.profile_name || l.phone
function status(text) { $('status').textContent = text; if (text) setTimeout(() => { if ($('status').textContent === text) $('status').textContent = '' }, 4000) }

function renderChips(counts) {
  const nav = $('chips'); nav.replaceChildren()
  for (const [key, label] of STAGES) {
    const b = el('button', 'chip', label); b.type = 'button'; b.setAttribute('aria-pressed', String(state.stage === key))
    const n = key === '' ? Object.entries(counts).filter(([k]) => k !== 'needs_you').reduce((a, [, v]) => a + v, 0) : counts[key]
    if (n) b.append(el('span', 'n', String(n)))
    b.onclick = () => { state.stage = key; loadLeads() }
    nav.append(b)
  }
}
function renderLeads() {
  const ul = $('leads'); ul.replaceChildren()
  $('empty').hidden = state.leads.length > 0
  for (const l of state.leads) {
    const li = el('li'), b = el('button'); b.type = 'button'
    if (state.current === l.id) b.setAttribute('aria-current', 'true')
    const name = el('span', 'lead-name'); if (l.needs_owner) name.append(el('span', 'needs-dot')); name.append(title(l) + (l.business ? ' · ' + l.business : ''))
    b.append(name, el('span', 'lead-time', when(l.last_message_at)))
    b.append(el('span', 'lead-sub', l.needs_owner ? l.owner_reason : (l.summary || l.last_text || '')))
    const tags = el('span', 'tags')
    if (l.need && NEED[l.need]) tags.append(el('span', 'tag need', NEED[l.need]))
    tags.append(el('span', 'tag stage', (STAGES.find((s) => s[0] === l.stage) || [,l.stage])[1]))
    if (l.drafts_waiting) tags.append(el('span', 'tag', 'Reply waiting'))
    b.append(tags)
    b.onclick = () => openLead(l.id)
    li.append(b); ul.append(li)
  }
}
async function loadLeads() {
  try {
    const data = await api('/api/leads?stage=' + encodeURIComponent(state.stage) + '&q=' + encodeURIComponent(state.q))
    state.leads = data.leads; renderChips(data.counts); renderLeads()
    if (data.transport === 'simulator') { $('status').textContent = 'Test mode: nothing is sent on real WhatsApp.'; $('status').classList.add('warn') }
    else if (data.transport === 'not_connected') { $('status').textContent = 'WhatsApp is not connected yet. Nothing can come in or go out.'; $('status').classList.add('warn') }
  } catch (e) { status(e.message) }
}

function renderThread() {
  const { lead, messages, draft } = state.detail
  $('placeholder').hidden = true; $('thread').hidden = false
  $('who').textContent = title(lead) + (lead.business ? ' · ' + lead.business : '')
  $('phone').textContent = lead.phone + (lead.profile_name && lead.profile_name !== lead.name ? ' · WhatsApp name: ' + lead.profile_name : '')
  $('flag').hidden = !lead.needs_owner; $('flagText').textContent = lead.owner_reason || 'This chat needs you.'
  const ol = $('messages'); const atBottom = ol.scrollHeight - ol.scrollTop - ol.clientHeight < 60; ol.replaceChildren()
  for (const m of messages) {
    const li = el('li', 'msg ' + m.direction + (m.sender === 'owner' ? ' owner' : '') + (m.status === 'failed' ? ' failed' : ''))
    if (m.text) li.append(m.text); else li.append(el('span', 'note', m.kind === 'audio' ? 'Voice note (open it in WhatsApp Manager)' : 'A ' + m.kind + ' with no text'))
    const who = m.direction === 'in' ? '' : m.sender === 'owner' ? 'You · ' : 'Assistant · '
    const tick = m.direction === 'out' ? ' · ' + ({ sending: 'sending', sent: 'sent', delivered: 'delivered', read: 'read', failed: 'not sent: ' + m.error }[m.status] || m.status) : ''
    li.append(el('span', 'meta', who + when(m.created_at) + tick))
    ol.append(li)
  }
  if (atBottom || !state.scrolled) { ol.scrollTop = ol.scrollHeight; state.scrolled = true }
  $('draft').hidden = !draft
  if (draft) {
    $('reasons').replaceChildren(...draft.reasons.map((r) => el('li', '', r)))
    if (!state.typing || $('draftText').dataset.id !== String(draft.id)) { $('draftText').value = draft.reply; $('draftText').dataset.id = draft.id }
  }
  const lastIn = lead.last_in_at ? Date.now() - Date.parse(lead.last_in_at) : Infinity
  const closed = lastIn > 86400000
  $('reply').disabled = closed; $('composer').querySelector('button').disabled = closed
  $('hint').textContent = closed ? 'More than 24 hours since they last wrote. WhatsApp only allows a template message now, so call them or wait for them to write.' : 'You can reply for ' + Math.max(1, Math.floor((86400000 - lastIn) / 3600000)) + ' more hours. Replying pauses the assistant in this chat for 12 hours.'
  renderCard(lead)
}
function renderCard(lead) {
  const sel = $('stage'); if (!sel.options.length) for (const [k, label] of STAGES.slice(2)) sel.append(new Option(label, k))
  sel.value = lead.stage
  $('summary').textContent = lead.summary || ''
  const box = $('fields')
  if (!box.children.length) for (const [k, label] of FIELDS) {
    const lab = el('label', '', label)
    const inp = k === 'need' ? document.createElement('select') : document.createElement('input')
    if (k === 'need') for (const [v, t] of [['', '—'], ...Object.entries(NEED)]) inp.append(new Option(t, v))
    inp.id = 'f_' + k; inp.onchange = () => save({ [k]: inp.value }); lab.append(inp); box.append(lab)
  }
  for (const [k] of FIELDS) { const i = $('f_' + k); if (document.activeElement !== i) i.value = lead[k] || '' }
  if (document.activeElement !== $('notes')) $('notes').value = lead.notes || ''
  const paused = lead.ai_paused_until && Date.parse(lead.ai_paused_until) > Date.now()
  $('aiState').textContent = lead.ai_off ? 'Off. Only you reply in this chat.' : paused ? 'Waiting, because you replied. Back on at ' + new Date(lead.ai_paused_until).toLocaleString([], { hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'short' }) + '.' : 'On. It answers new messages and finds out what they need.'
  $('aiToggle').textContent = lead.ai_off || paused ? 'Turn the assistant back on' : 'Turn it off for this chat'
  $('aiToggle').onclick = () => save(lead.ai_off || paused ? { resume_ai: true } : { ai_off: true })
}
async function openLead(id) {
  state.current = id; state.scrolled = false; $('layout').classList.add('open'); renderLeads()
  await refreshLead()
}
async function refreshLead() {
  if (!state.current) return
  try { state.detail = await api('/api/leads/' + state.current); renderThread() } catch (e) { status(e.message) }
}
async function save(patch) {
  try { const { lead } = await api('/api/leads/' + state.current, { method: 'PATCH', body: JSON.stringify(patch) }); state.detail.lead = lead; renderThread(); loadLeads(); status('Saved') } catch (e) { status(e.message) }
}

$('composer').onsubmit = async (e) => {
  e.preventDefault(); const text = $('reply').value.trim(); if (!text) return
  const btn = e.submitter || $('composer').querySelector('button'); btn.disabled = true
  try { await api('/api/leads/' + state.current + '/reply', { method: 'POST', body: JSON.stringify({ text }) }); $('reply').value = ''; await refreshLead(); loadLeads() } catch (err) { status(err.message) } finally { btn.disabled = false }
}
$('reply').addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) $('composer').requestSubmit() })
async function draftAct(action) {
  const d = state.detail.draft; if (!d) return
  try { await api('/api/drafts/' + d.id, { method: 'POST', body: JSON.stringify({ action, text: $('draftText').value }) }); state.typing = false; await refreshLead(); loadLeads() } catch (e) { status(e.message) }
}
$('draftSend').onclick = () => draftAct('send'); $('draftSkip').onclick = () => draftAct('skip')
$('draftText').oninput = () => { state.typing = true }
$('stage').onchange = () => save({ stage: $('stage').value })
$('notes').onchange = () => save({ notes: $('notes').value })
$('done').onclick = () => save({ done: true })
$('back').onclick = () => { $('layout').classList.remove('open'); state.current = null; renderLeads() }
$('toggleCard').onclick = () => { $('card').hidden = false }
$('closeCard').onclick = () => { $('card').hidden = true }
let t; $('q').oninput = () => { clearTimeout(t); t = setTimeout(() => { state.q = $('q').value.trim(); loadLeads() }, 250) }

loadLeads()
setInterval(() => { if (document.visibilityState === 'visible') { loadLeads(); refreshLead() } }, 8000)
`

export function simulatorPage() {
  return `${HEAD('WhatsApp simulator · Orbelis')}<body class="app">
<header class="top"><p class="brand">${MARK} <span class="sub">WhatsApp simulator</span></p><p class="status">Pretend to be a customer. Nothing leaves this computer. <a href="/inbox" target="_blank" rel="noopener">Open the inbox</a></p></header>
<div class="layout" style="grid-template-columns:340px 1fr">
  <section class="list" style="padding:16px">
    <label>Customer's number<input id="from" value="919800000001"></label>
    <label>Their WhatsApp name<input id="name" value="Anu"></label>
    <p class="muted small">Change the number to start a new customer.</p>
    <button class="btn" id="voice" type="button">Send a voice note</button>
  </section>
  <section class="chat"><ol class="messages" id="sim"></ol>
    <form class="composer" id="simForm"><textarea id="simText" rows="2" placeholder="Type as the customer"></textarea><button class="btn primary">Send</button></form></section>
</div><script src="/simulator.js" defer></script></body></html>`
}

export const SIMULATOR_JS = `
const $ = (id) => document.getElementById(id)
const mine = []
async function send(kind, text) {
  const from = $('from').value.trim()
  mine.push({ from, text: kind === 'text' ? text : '(voice note)', at: new Date().toISOString(), dir: 'in' })
  render()
  await fetch('/simulator/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ from, name: $('name').value, text, kind }) })
}
async function render() {
  const from = $('from').value.trim()
  const { sent } = await (await fetch('/simulator/outbox?to=' + from)).json()
  const all = [...mine.filter((m) => m.from === from), ...sent.map((s) => ({ text: s.text, at: s.at, dir: 'out' }))].sort((a, b) => a.at.localeCompare(b.at))
  const ol = $('sim'); ol.replaceChildren()
  for (const m of all) { const li = document.createElement('li'); li.className = 'msg ' + (m.dir === 'in' ? 'out owner' : 'in'); li.textContent = m.text; ol.append(li) }
  ol.scrollTop = ol.scrollHeight
}
$('simForm').onsubmit = (e) => { e.preventDefault(); const t = $('simText').value.trim(); if (!t) return; $('simText').value = ''; send('text', t) }
$('simText').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('simForm').requestSubmit() } })
$('voice').onclick = () => send('audio', '')
$('from').onchange = render
setInterval(render, 1500); render()
`
