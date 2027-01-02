import { CODE_MS } from './auth.js'
// The inbox, login and simulator pages. Kept as strings in a module so the
// Worker can serve them with no asset setup. Customer text is always put on
// the page with textContent, never as HTML.

const FONT = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@300;400;500;600&display=swap">'
const HEAD = (title) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="robots" content="noindex, nofollow"><meta name="theme-color" content="#ffffff"><title>${title}</title>${FONT}<link rel="stylesheet" href="/inbox.css"></head>`
const MARK = '<span class="mark">orbelis<span class="dot">.</span></span>'

const clean = (t) => String(t ?? '').replace(/[<>&"]/g, '')

export function loginPage(step = 'start', info = '', error = '') {
  const notice = `${info ? `<p class="login-note">${clean(info)}</p>` : ''}${error ? `<p class="error" role="alert">${clean(error)}</p>` : ''}`
  const side = step === 'code'
    ? `<p class="d login-big">Check your email<span class="dot">.</span></p><p class="login-lead">The code works once and ends after ${CODE_MS / 60_000} minutes.</p>`
    : '<p class="d login-big">Leads, chats and money, in one place<span class="dot">.</span></p><p class="login-lead">The private inbox for Orbelis.</p>'
  const form = step === 'code'
    ? `<h1 class="d">Enter your code</h1>${notice}
  <form method="post" action="/login/verify">
    <label for="code">8-digit code</label>
    <input id="code" class="code-input" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{8,9}" maxlength="9" required autofocus>
    <button type="submit" class="btn primary">Sign in</button>
  </form>
  <div class="login-links">
    <form method="post" action="/login/email"><button type="submit" class="link">Send a new code</button></form>
    <a href="/login">Use a different email</a>
  </div>
  <p class="login-help">No code after a minute? Look in Spam or Promotions, and check you typed the email address set up for this inbox. A code only goes to that address.</p>`
    : `<h1 class="d">Sign in</h1>${notice}
  <form method="post" action="/login/start">
    <label for="email">Your email</label>
    <input id="email" name="email" type="email" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false" required autofocus>
    <button type="submit" class="btn primary">Email me the code</button>
  </form>
  <p class="login-note">We'll email you a one-time code. No password needed.</p>`
  return `${HEAD('Sign in · Orbelis inbox')}<body class="login">
<main class="login-wrap">
  <section class="login-side">
    <p class="d login-mark">orbelis<span class="dot">.</span> <span class="sub">inbox</span></p>
    ${side}
  </section>
  <section class="login-card">
    ${form}
  </section>
</main></body></html>`
}

/** The Claude connector's consent and error pages, in the same layout as the sign-in page. */
export function connectPage(title, body) {
  return `${HEAD(`${title} · Orbelis inbox`)}<body class="login">
<main class="login-wrap">
  <section class="login-side">
    <p class="d login-mark">orbelis<span class="dot">.</span> <span class="sub">inbox</span></p>
    <p class="d login-big">Connect Claude<span class="dot">.</span></p><p class="login-lead">Use your inbox from a Claude chat.</p>
  </section>
  <section class="login-card">
    ${body}
  </section>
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
body.login{background:var(--cobalt);min-height:100%}
.login-wrap{min-height:100vh;display:grid;grid-template-columns:minmax(0,1.15fr) minmax(360px,1fr)}
.login-side{position:relative;overflow:hidden;color:#fff;padding:48px 56px;display:flex;flex-direction:column;justify-content:space-between;gap:40px}
.login-side:after{content:"";position:absolute;width:340px;height:340px;border-radius:50%;background:var(--sun);right:-120px;bottom:-120px}
.login-side > *{position:relative;z-index:1}
.login-mark{margin:0;font-size:34px}.login-mark .sub{font-family:Manrope,sans-serif;font-size:16px;letter-spacing:0;color:rgba(255,255,255,.75);margin-left:4px}
.login-big{font-size:clamp(40px,5.4vw,76px);line-height:1.02;margin:0;max-width:11ch}
.login-lead{margin:14px 0 0;font-size:18px;color:rgba(255,255,255,.85);max-width:30ch}
.login-card{background:#fff;border-radius:32px 0 0 32px;padding:56px;display:flex;flex-direction:column;justify-content:center}
.login-card > *{width:100%;max-width:400px}
.login-card h1{font-size:40px;margin:0 0 6px}
.login-card form{margin-top:8px}.login-card label{font-size:14px;margin-top:18px}
.login-card input{font-size:18px;padding:14px 16px;border-radius:14px;margin-top:6px}
.login-card .code-input{font-family:'Space Grotesk',Manrope,sans-serif;font-size:30px;letter-spacing:.3em;text-align:center}
.login-card .btn{margin-top:16px;width:100%;padding:14px 18px;font-size:16px}
.login-note{color:var(--muted);font-size:14px;margin:16px 0 0}
.login-help{margin-top:18px;font-size:13px;line-height:1.5;color:#5b6070}.login-links{display:flex;flex-wrap:wrap;gap:6px 20px;align-items:center;margin-top:14px;font-size:14px}.login-links form{margin:0}.login-links a,.login-links .link{color:var(--cobalt);font-size:14px}
@media (max-width:820px){
  .login-wrap{display:flex;flex-direction:column}
  .login-side{padding:28px 22px 56px;gap:28px}.login-side:after{width:170px;height:170px;right:-60px;top:-60px;bottom:auto}
  .login-mark{font-size:28px}.login-big{font-size:40px}.login-lead{font-size:16px}
  .login-card{flex:1;border-radius:28px 28px 0 0;margin-top:-28px;padding:30px 22px 40px;justify-content:flex-start}
  .login-card h1{font-size:32px}
}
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
