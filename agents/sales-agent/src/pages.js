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
