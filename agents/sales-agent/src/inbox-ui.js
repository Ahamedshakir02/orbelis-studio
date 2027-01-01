// The private inbox: Home, Leads and Tasks, in the Bold Orbelis look (big cobalt areas,
// large Space Grotesk type, the yellow dot). Money, Quote maker, Clients, Website numbers
// and BeatBook are in the menu and say they come next. No inline styles: the page's
// Content-Security-Policy allows only /inbox.css.
//
// The client script below is a plain string. It uses no backticks and no backslashes,
// so nothing in it is changed by this file's template literals.

const FONT = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@300;400;500;600&family=Space+Grotesk:wght@400;500&display=swap">'
const ICONS = {
  home: 'M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z',
  leads: 'M4 5h16v11H8l-4 4zM8 9h8M8 12h5',
  tasks: 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2',
  money: 'M3 7h18v10H3zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5M6 12h.01M18 12h.01',
  quote: 'M7 3h8l4 4v14H7zM15 3v4h4M10 12h6M10 16h6',
  clients: 'M4 7h16v12H4zM9 7V5h6v2M4 12h16',
  web: 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  beat: 'M5 20V10M12 20V4M19 20v-7',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
}
const icon = (k, size = 20) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[k]}"></path></svg>`

const SECTIONS = [
  ['Today', [['home', 'Home'], ['leads', 'Leads'], ['tasks', 'Tasks']]],
  ['Business', [['money', 'Money'], ['quote', 'Quote maker'], ['clients', 'Clients']]],
  ['Numbers', [['web', 'Website numbers'], ['beat', 'BeatBook']]],
]
const navButton = ([id, label]) => `<button type="button" class="nav" data-go="${id}">${icon(id)}<span>${label}</span>${id === 'leads' ? '<span class="badge" id="navBadge" hidden></span>' : ''}${['home', 'leads', 'tasks'].includes(id) ? '' : '<span class="soon">Soon</span>'}</button>`

export function inboxPage() {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="robots" content="noindex, nofollow"><meta name="theme-color" content="#2a45ff"><title>Orbelis inbox</title>${FONT}<link rel="stylesheet" href="/inbox.css"></head>
<body class="app">
<nav class="rail" aria-label="Sections">
  <p class="rail-brand"><span class="d">orbelis<span class="dot">.</span></span> <span class="sub">inbox</span></p>
  ${SECTIONS.map(([label, items]) => `<p class="navsub">${label}</p>${items.map(navButton).join('')}`).join('')}
  <form method="post" action="/logout" class="rail-foot"><span>Signed in with an emailed code.</span><button class="link light" type="submit">Sign out</button></form>
</nav>

<main class="main">
  <header class="topbar">
    <span class="d phone-brand">orbelis<span class="dot">.</span></span>
    <p id="status" class="status" aria-live="polite"></p>
    <form method="post" action="/logout" class="phone-only"><button class="link" type="submit">Sign out</button></form>
  </header>

  <section class="view" id="v-home" hidden>
    <div class="hero sunny">
      <p class="hero-date" id="homeDate"></p>
      <h1 class="d hero-title" id="homeTitle">Loading…</h1>
      <div class="stats">
        <button type="button" class="stat white" data-go="leads" data-stage="needs_you"><span>Waiting for you</span><b class="d" id="sWaiting">0</b></button>
        <button type="button" class="stat" data-go="leads" data-stage=""><span>New leads today</span><b class="d" id="sNew">0</b></button>
        <button type="button" class="stat" data-go="tasks"><span>Tasks due</span><b class="d" id="sTasks">0</b></button>
        <button type="button" class="stat" data-go="leads" data-stage=""><span>Leads in total</span><b class="d" id="sTotal">0</b></button>
      </div>
    </div>
    <div class="cols">
      <div class="card grow3">
        <p class="lbl pad">Needs you</p>
        <ul class="needs" id="needs"></ul>
        <div class="empty-state" id="needsEmpty" hidden><p class="d">All clear.</p><p class="muted">Nothing is waiting on you. New WhatsApp chats, follow-ups and tasks that are due show up here.</p><button type="button" class="btn primary" data-go="leads" data-add="1">+ Add a lead</button></div>
      </div>
      <div class="grow2 stack">
        <div class="card padded"><p class="lbl">Leads by stage</p><div id="stageBars"></div></div>
        <div class="card padded sun-card" id="waCard" hidden><p class="strong">WhatsApp isn't connected yet</p><p class="small">Leads you add yourself and your tasks work now. WhatsApp chats join them once Meta is set up.</p></div>
      </div>
    </div>
  </section>

  <section class="view" id="v-leads" hidden>
    <div class="head"><h1 class="d h1">Leads</h1><button type="button" class="btn primary" id="addLeadBtn">+ Add a lead</button></div>
    <form class="card padded grid-form" id="addLead" hidden>
      <label>Name<input name="name" required maxlength="200" placeholder="Who is it?"></label>
      <label>Phone or email<input name="contact" maxlength="120" placeholder="+91"></label>
      <label>Business<input name="business" maxlength="200" placeholder="What do they do?"></label>
      <label>What they need<select name="need"><option value="">Not sure yet</option><option value="website">Website</option><option value="app">App</option><option value="ai_tool">AI tool</option><option value="other">Other</option></select></label>
      <label>Came from<select name="source"><option value="manual">Phone call, referral or in person</option><option value="website">orbelis.co</option></select></label>
      <label class="wide">Notes<textarea name="notes" rows="2" maxlength="4000" placeholder="Only you see these."></textarea></label>
      <div class="row"><button class="btn primary" type="submit">Save lead</button><button class="btn" type="button" id="addLeadCancel">Cancel</button></div>
    </form>
    <div class="search"><input id="q" type="search" placeholder="Search name, business, number" aria-label="Search leads"></div>
    <nav class="chips" id="chips" aria-label="Filter by stage"></nav>
    <div class="split" id="split">
      <div class="list card">
        <ul id="leads" class="leads"></ul>
        <div class="empty-state small-empty" id="empty" hidden><p class="strong" id="emptyTitle">No leads yet.</p><p class="muted" id="emptyText">Add one yourself, or they arrive when someone messages the Orbelis number.</p></div>
      </div>
      <div class="detail">
        <div class="card placeholder" id="placeholder"><p class="muted">Pick a lead to see the chat, details and next step.</p></div>
        <div class="thread" id="thread" hidden>
          <button class="btn back" id="back" type="button">← All leads</button>
          <div class="lead-head">
            <span class="avatar" id="avatar"></span>
            <div class="lead-who"><p class="d" id="who"></p><p class="small" id="phone"></p></div>
            <label class="stage-pick"><span class="sr">Stage</span><select id="stage"></select></label>
          </div>
          <div class="flag" id="flag" hidden><span id="flagText"></span><button class="link" id="done" type="button">Mark as handled</button></div>
          <div class="cols">
            <div class="card chat grow3">
              <p class="lbl pad">Chat</p>
              <ol class="messages" id="messages"></ol>
              <div class="draft" id="draft" hidden>
                <p class="strong">Held for you</p>
                <ul class="reasons" id="reasons"></ul>
                <textarea id="draftText" rows="3" aria-label="Draft reply"></textarea>
                <div class="row"><button class="btn primary" id="draftSend" type="button">Send</button><button class="btn" id="draftSkip" type="button">Skip</button></div>
              </div>
              <form class="composer" id="composer">
                <textarea id="reply" rows="2" placeholder="Reply as Orbelis. It goes out on WhatsApp." aria-label="Your reply"></textarea>
                <button class="btn primary" type="submit">Send</button>
              </form>
              <p class="small muted hint" id="hint"></p>
            </div>
            <div class="grow2 stack">
              <div class="card padded next-card">
                <p class="lbl blue-lbl">Next step</p>
                <label><span class="sr">Next step</span><input id="nextStep" maxlength="500" placeholder="What happens next?"></label>
                <label>By<input id="nextDue" type="date"></label>
              </div>
              <div class="card padded">
                <p class="lbl">Tasks</p>
                <ul class="tasklist" id="leadTasks"></ul>
                <form class="inline-add" id="leadTaskForm"><input id="leadTaskText" maxlength="500" placeholder="Add a task for this lead" aria-label="New task"><input id="leadTaskDue" type="date" aria-label="Due date"><button class="btn" type="submit">Add</button></form>
              </div>
              <div class="card padded">
                <p class="lbl">Details</p>
                <p class="summary" id="summary"></p>
                <div id="fields"></div>
                <label>Your notes<textarea id="notes" rows="3" placeholder="Only you see these."></textarea></label>
              </div>
              <div class="card padded" id="aiBox"><p class="lbl">Assistant in this chat</p><p class="small muted" id="aiState"></p><button class="btn" id="aiToggle" type="button"></button></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>

  <section class="view" id="v-tasks" hidden>
    <div class="head"><h1 class="d h1">Tasks</h1></div>
    <form class="card padded task-add" id="taskForm">
      <input id="taskText" maxlength="500" placeholder="What needs doing?" aria-label="New task" required>
      <input id="taskDue" type="date" aria-label="Due date">
      <select id="taskFor" aria-label="For"><option value="">Not for a lead</option></select>
      <button class="btn primary" type="submit">+ Add</button>
    </form>
    <nav class="chips" id="taskChips" aria-label="Show"></nav>
    <div id="taskGroups" class="stack"></div>
    <div class="card empty-state" id="tasksEmpty" hidden><p class="d">Nothing here.</p><p class="muted" id="tasksEmptyText">Add a task above. Give it a date and it shows on Home when it's due.</p></div>
  </section>

  <section class="view" id="v-soon" hidden>
    <div class="head"><h1 class="d h1" id="soonTitle"></h1></div>
    <div class="hero"><p class="d hero-title small-title">Coming next</p><p id="soonText"></p></div>
  </section>
</main>

<nav class="bottom" aria-label="Sections">
  ${[['home', 'Home'], ['leads', 'Leads'], ['tasks', 'Tasks'], ['money', 'Money']].map(([id, label]) => `<button type="button" class="bnav" data-go="${id}">${icon(id, 22)}<span>${label}</span>${id === 'leads' ? '<span class="badge" id="bBadge" hidden></span>' : ''}</button>`).join('')}
  <button type="button" class="bnav" id="moreBtn" data-more="1">${icon('more', 22)}<span>More</span></button>
</nav>
<div class="sheet" id="sheet" hidden>
  <div class="sheet-card" role="dialog" aria-label="More sections">
    <p class="lbl">More</p>
    <div class="sheet-grid">${[['quote', 'Quote maker'], ['clients', 'Clients'], ['web', 'Website numbers'], ['beat', 'BeatBook']].map(([id, label]) => `<button type="button" class="sheet-item" data-go="${id}">${icon(id, 24)}<span>${label}</span></button>`).join('')}</div>
  </div>
</div>
<script src="/inbox.js" defer></script>
</body></html>`
}

export const APP_CSS = `
/* app */
html:has(body.app){background:var(--soft)}body.app{display:flex;height:auto;min-height:100dvh;background:var(--soft)}
.d{font-family:'Space Grotesk',Manrope,sans-serif;letter-spacing:-.03em;font-weight:500}.dot{color:var(--sun)}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.strong{font-weight:600;margin:0}.lbl{margin:0 0 10px;font-size:12px;font-weight:600;color:var(--muted);letter-spacing:.08em;text-transform:uppercase}.lbl.pad{margin:16px 18px 6px}.blue-lbl{color:var(--cobalt)}
.rail{width:248px;flex:0 0 auto;display:flex;flex-direction:column;gap:2px;padding:26px 14px;background:var(--cobalt);color:#fff;position:sticky;top:0;height:100dvh}
.rail-brand{margin:0 0 14px;padding:0 14px;display:flex;align-items:baseline;gap:8px}.rail-brand .d{font-size:28px}.rail-brand .sub{color:rgba(255,255,255,.7);font-size:14px}
.navsub{color:rgba(255,255,255,.65);font-size:11px;letter-spacing:.08em;text-transform:uppercase;padding:14px 14px 6px;margin:0}
.nav{font:inherit;border:0;background:none;color:rgba(255,255,255,.85);border-radius:14px;min-height:44px;padding:0 14px;display:flex;align-items:center;gap:12px;cursor:pointer;font-weight:500;width:100%;text-align:left}
.nav span:first-of-type{flex:1}.nav:hover{background:rgba(255,255,255,.12)}.nav.on{background:#fff;color:var(--cobalt)}
.nav .soon{font-size:11px;opacity:.7;flex:0}.badge{background:var(--sun);color:var(--ink);border-radius:999px;font-size:12px;font-weight:600;padding:1px 8px}
.rail-foot{margin-top:auto;padding:16px 14px 0;border-top:1px solid rgba(255,255,255,.25);font-size:13px;color:rgba(255,255,255,.8);display:flex;flex-direction:column;align-items:flex-start;gap:4px}.link.light{color:#fff;text-decoration:underline;padding:0}
.main{flex:1;min-width:0;padding:22px 36px 56px;display:flex;flex-direction:column;gap:18px}
.topbar{display:flex;align-items:center;gap:12px;min-height:24px}.phone-brand{display:none;font-size:24px}.status{margin:0;font-size:13px;color:var(--muted)}.status.warn{background:var(--sun-soft);color:#5a4500;border:1px solid #f4dd9a;border-radius:12px;padding:6px 12px}.phone-only{display:none}
.view{display:flex;flex-direction:column;gap:16px}.head{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.h1{margin:0;font-size:44px;flex:1;line-height:1.05}
.card{background:#fff;border:1px solid var(--line);border-radius:22px;min-width:0}.card.padded{padding:18px}
.cols{display:flex;gap:16px;flex-wrap:wrap;align-items:flex-start}.grow3{flex:3 1 340px}.grow2{flex:2 1 260px;min-width:0}.stack{display:flex;flex-direction:column;gap:14px}
.hero{background:var(--cobalt);color:#fff;border-radius:28px;padding:30px;position:relative;overflow:hidden}.hero > *{position:relative;z-index:1}
.hero.sunny:after{content:"";position:absolute;right:-70px;top:-70px;width:200px;height:200px;border-radius:50%;background:var(--sun)}
.hero-date{margin:0;font-size:14px;opacity:.85}.hero-title{margin:6px 0 24px;font-size:46px;line-height:1.05;max-width:min(620px,78%)}.hero-title.small-title{font-size:34px;margin:0 0 8px}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px}
.stat{font:inherit;text-align:left;border:1px solid rgba(255,255,255,.3);cursor:pointer;background:rgba(255,255,255,.12);color:#fff;border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:4px}.stat span{font-size:13px;opacity:.85}.stat b{font-size:40px;font-weight:500}
.stat.white{background:#fff;color:var(--ink);border-color:#fff}.stat.white b{color:var(--cobalt)}.stat:hover{background:rgba(255,255,255,.2)}.stat.white:hover{background:#fff}
.needs{list-style:none;margin:0;padding:0}.needs button{all:unset;box-sizing:border-box;display:flex;gap:12px;align-items:flex-start;width:100%;padding:14px 18px;border-top:1px solid #eef0f4;cursor:pointer}.needs button:hover{background:var(--soft)}
.needs .pin{width:10px;height:10px;border-radius:50%;margin-top:7px;flex:0 0 auto;background:var(--cobalt)}.needs .pin.sun{background:var(--sun)}.needs .pin.red{background:var(--red)}.needs .pin.grey{background:#8a8e9c}
.needs .txt{flex:1;min-width:0}.needs .t{display:block;font-weight:600}.needs .w{display:block;color:var(--muted);font-size:14px;margin-top:2px}.needs .cta{color:var(--cobalt);font-size:14px;font-weight:600}
.empty-state{padding:26px 22px;display:flex;flex-direction:column;align-items:flex-start;gap:6px}.empty-state p{margin:0}.empty-state .d{font-size:28px}.empty-state .btn{margin-top:8px}.small-empty{padding:22px 18px}
.bar{display:flex;align-items:center;gap:10px;padding:5px 0;font-size:14px}.bar .k{width:70px;color:var(--muted)}.bar .track{flex:1;height:10px;background:#f0f1f6;border-radius:99px;overflow:hidden}.bar .fill{display:block;height:100%;border-radius:99px;background:var(--cobalt)}.bar .n{width:22px;text-align:right}
.sun-card{background:var(--sun-soft);border-color:#f4dd9a}.sun-card .small{color:#5a4500;margin:4px 0 0}
.grid-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:4px 12px}.grid-form .wide{grid-column:1/-1}.grid-form .row{grid-column:1/-1}
.search input{border-radius:999px;padding:10px 16px}
.chips{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding:0}.chips::-webkit-scrollbar{display:none}
.chip{font:inherit;font-size:14px;border:1px solid var(--line);background:#fff;color:var(--ink);border-radius:999px;min-height:40px;padding:0 14px;cursor:pointer;white-space:nowrap}.chip[aria-pressed=true]{background:var(--ink);color:#fff;border-color:var(--ink)}.chip .n{color:var(--muted);margin-left:6px}.chip[aria-pressed=true] .n{color:#c9cbd6}
.split{display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap}.list{flex:1 1 300px;overflow:hidden}.detail{flex:2 1 460px;min-width:0}
.thread .cols > .chat{flex:1.3 1 340px}.thread .cols > .stack{flex:1 1 280px}
@media (min-width:1100px){.split.open .list{flex:0 0 300px}}
.leads{list-style:none;margin:0;padding:0}.leads li button{all:unset;box-sizing:border-box;display:flex;gap:12px;width:100%;padding:14px 16px;border-bottom:1px solid #eef0f4;cursor:pointer}
.leads li button:hover{background:var(--soft)}.leads li button[aria-current=true]{background:var(--cobalt-soft)}
.avatar{width:42px;height:42px;border-radius:50%;background:var(--cobalt-soft);color:var(--cobalt);display:grid;place-items:center;font-weight:600;flex:0 0 auto}.avatar.hot{background:var(--cobalt);color:#fff}
.lead-body{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.lead-top{display:flex;gap:8px;align-items:baseline}
.lead-name{font-weight:600;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lead-time{font-size:12px;color:var(--muted)}.lead-sub{font-size:14px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tags{display:flex;gap:6px;margin-top:6px;flex-wrap:wrap}.tag{font-size:12px;border-radius:999px;padding:2px 10px;background:var(--soft);color:var(--muted)}.tag.need{background:var(--sun-soft);color:#5a4500}.tag.stage{background:var(--cobalt-soft);color:var(--cobalt)}.tag.won{background:var(--ink);color:#fff}.tag.wait{background:#ffe9e7;color:var(--red)}
.placeholder{padding:40px 24px;text-align:center}
.thread{display:flex;flex-direction:column;gap:14px}.back{display:none;align-self:flex-start}
.lead-head{background:var(--cobalt);color:#fff;border-radius:26px;padding:20px 22px;display:flex;gap:14px;align-items:center;flex-wrap:wrap}.lead-head .avatar{width:52px;height:52px;background:#fff;color:var(--cobalt);font-size:20px}
.lead-who{flex:1;min-width:160px}.lead-who p{margin:0}.lead-who .d{font-size:26px}.lead-who .small{opacity:.85}
.stage-pick select{background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.35);color:#fff;border-radius:999px;padding:10px 16px;margin:0;width:auto}.stage-pick option{color:var(--ink)}
.flag{display:flex;gap:12px;align-items:center;justify-content:space-between;background:var(--sun-soft);border:1px solid #f4dd9a;border-radius:16px;padding:10px 16px;font-size:14px}
.chat{display:flex;flex-direction:column;overflow:hidden}.messages{list-style:none;margin:0;padding:6px 16px 14px;display:flex;flex-direction:column;gap:8px;max-height:60vh;overflow:auto}
.msg{max-width:85%;padding:10px 14px;border-radius:18px;white-space:pre-wrap;word-wrap:break-word;background:var(--soft);font-size:14px;align-self:flex-start}
.msg.out{align-self:flex-end;background:var(--cobalt-soft)}.msg.out.owner{background:var(--cobalt);color:#fff}.msg .meta{display:block;font-size:11px;margin-top:4px;opacity:.7}.msg.failed{background:#fff;color:var(--red);border:1px solid var(--red)}.msg .note{font-style:italic;opacity:.8}
.no-chat{margin:6px 16px 14px;color:var(--muted);font-size:14px}
.draft{background:var(--sun-soft);margin:0 16px 12px;border-radius:18px;padding:12px 14px}.reasons{margin:6px 0 10px;padding-left:18px;color:#5a4500;font-size:13px}.draft textarea{background:#fff}
.row{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap}
.composer{display:flex;gap:8px;padding:12px 16px;border-top:1px solid #eef0f4;align-items:flex-end}.composer textarea{flex:1;border-radius:18px}.hint{padding:0 16px 14px;margin:0}
.next-card{background:var(--cobalt-soft);border-color:#d9defe}.next-card label{margin-top:8px}
.summary{margin:0 0 4px;font-size:15px}
.tasklist{list-style:none;margin:0;padding:0}.task{display:flex;gap:12px;align-items:center;padding:12px 18px;border-top:1px solid #eef0f4}.tasklist .task{padding:10px 0}
.tick{width:24px;height:24px;border-radius:8px;border:2px solid #c9ccd8;background:#fff;flex:0 0 auto;display:grid;place-items:center;cursor:pointer;padding:0;color:#fff}.tick.done{background:var(--cobalt);border-color:var(--cobalt)}
.task .text{flex:1;font-size:15px;min-width:0;overflow-wrap:anywhere;word-break:normal}.task.is-done .text{text-decoration:line-through;color:#8a8e9c}.task .for{display:block;font-size:12px;color:var(--muted)}
.due{font-size:12px;border-radius:999px;padding:3px 10px;white-space:nowrap;background:var(--soft);color:var(--muted)}.due.today{background:var(--cobalt-soft);color:var(--cobalt)}.due.late{background:#ffe9e7;color:var(--red)}.due.ok{background:#e8f6ee;color:#1d6b3a}
.x{font:inherit;border:0;background:none;color:#8a8e9c;cursor:pointer;font-size:18px;padding:4px 6px;border-radius:8px}.x:hover{color:var(--red);background:var(--soft)}
.inline-add{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}.inline-add input:first-child{flex:1 1 160px}.inline-add input[type=date]{flex:0 1 150px}
.task-add{display:flex;gap:10px;flex-wrap:wrap;align-items:center}.task-add #taskText{flex:3 1 240px}.task-add #taskDue{flex:1 1 150px}.task-add #taskFor{flex:1 1 180px}
.group-head{margin:16px 18px 6px;display:flex;gap:8px;align-items:center}.group-head .pin{width:8px;height:8px;border-radius:50%;background:var(--cobalt)}
.bottom{display:none}.sheet{position:fixed;inset:0;background:rgba(20,22,31,.45);z-index:30;display:flex;align-items:flex-end}
.sheet-card{background:#fff;width:100%;border-radius:26px 26px 0 0;padding:18px 16px 28px}.sheet-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.sheet-item{font:inherit;text-align:left;border:1px solid var(--line);background:var(--soft);border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:10px;cursor:pointer;color:var(--ink);font-weight:600}.sheet-item svg{color:var(--cobalt)}
@media (max-width:760px){
  .rail{display:none}.main{padding:14px 14px 96px}.phone-brand,.phone-only{display:block}.topbar .status{flex:1}
  .bottom{display:flex;position:fixed;left:0;right:0;bottom:0;background:#fff;border-top:1px solid var(--line);z-index:20;padding:0 6px env(safe-area-inset-bottom)}
  .bnav{font:inherit;border:0;background:none;color:var(--muted);display:flex;flex-direction:column;align-items:center;gap:3px;font-size:11px;font-weight:500;cursor:pointer;min-height:58px;justify-content:center;position:relative;flex:1}
  .bnav.on{color:var(--cobalt)}.bnav .badge{position:absolute;top:6px;left:calc(50% + 6px);font-size:10px;padding:1px 6px}
  .split.open .list,.split:not(.open) .detail{display:none}.back{display:inline-flex}
  .h1{font-size:34px}.hero{padding:24px 20px}.hero-title{font-size:32px;max-width:none;padding-right:40px}.hero.sunny:after{width:110px;height:110px;right:-45px;top:-45px}.stat b{font-size:32px}
  .messages{max-height:none}
  .reading .head,.reading .search,.reading .chips,.reading #addLead{display:none}.status{font-size:12px}
}
@media (min-width:761px){.sheet{display:none!important}}
`

export const APP_JS = `
var $ = function (id) { return document.getElementById(id) }
var STAGES = [['needs_you','Needs you'],['','All'],['new','New'],['talking','Talking'],['qualified','Qualified'],['handed_over','With you'],['quoted','Quoted'],['won','Won'],['lost','Lost'],['not_a_lead','Not a lead']]
var STAGE_LABEL = {}; STAGES.forEach(function (s) { STAGE_LABEL[s[0]] = s[1] })
var NEED = { website: 'Website', app: 'App', ai_tool: 'AI tool', not_sure: 'Not sure', other: 'Other' }
var SOURCE = { whatsapp: 'WhatsApp', manual: 'Added by you', website: 'orbelis.co' }
var FIELDS = [['name','Name'],['business','Business'],['business_type','Type of business'],['size','Size'],['need','Wants'],['problem','The problem'],['timeline','When'],['budget','Budget they mentioned'],['location','Where']]
var SOON = {
  money: ['Money', 'Quotes, invoices, who owes you and what came in this month. It shares its quotes with the quote maker.'],
  quote: ['Quote maker', 'Make a quote from your price list and download it as a PDF. It lands in Money, and becomes an invoice once it is accepted.'],
  clients: ['Clients', 'Safari Typing, Sea Shark and Holytouch, with what each owes, their open tasks and the next step.'],
  web: ['Website numbers', 'Visits and enquiries from orbelis.co. This needs your OK to switch on free analytics for the site.'],
  beat: ['BeatBook', 'Businesses, plans, shops and bills, read only. This needs a read-only link to BeatBook, which you approve first.'],
}
var state = { view: 'home', stage: 'needs_you', q: '', leads: [], current: null, detail: null, typing: false, taskView: 'open', today: '', transport: '' }

function api(path, opts) {
  opts = opts || {}
  var headers = { 'Content-Type': 'application/json', 'X-Orbelis': '1' }
  return fetch(path, { method: opts.method || 'GET', body: opts.body, headers: headers }).then(function (res) {
    if (res.status === 401) { location.href = '/login'; throw new Error('signed out') }
    return res.json().catch(function () { return {} }).then(function (data) { if (!res.ok) throw new Error(data.error || 'Something went wrong.'); return data })
  })
}
function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e }
function when(iso) {
  if (!iso) return ''
  var d = new Date(iso), now = new Date()
  return d.toDateString() === now.toDateString() ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString([], { day: 'numeric', month: 'short' })
}
function title(l) { return l.name || l.profile_name || l.phone || 'No name' }
function initial(l) { return (title(l).replace(/[^A-Za-z0-9]/g, '')[0] || '?').toUpperCase() }
function status(text) { var s = $('status'); s.classList.remove('warn'); s.textContent = text; if (text) setTimeout(function () { if (s.textContent === text) showTransport() }, 4000) }
function showTransport() {
  var s = $('status')
  if (state.transport === 'simulator') { s.textContent = 'Test mode: nothing is sent on real WhatsApp.'; s.classList.add('warn') }
  else if (state.transport === 'not_connected') { s.textContent = 'WhatsApp is not connected yet.'; s.classList.add('warn') }
  else { s.textContent = ''; s.classList.remove('warn') }
}
function dueLabel(date) {
  if (!date) return ['No date', '']
  var t = state.today
  if (date < t) return ['Late, ' + shortDate(date), 'late']
  if (date === t) return ['Today', 'today']
  var tomorrow = new Date(Date.parse(t + 'T12:00:00Z') + 86400000).toISOString().slice(0, 10)
  if (date === tomorrow) return ['Tomorrow', '']
  return [shortDate(date), '']
}
function shortDate(date) { return new Date(date + 'T12:00:00Z').toLocaleDateString([], { day: 'numeric', month: 'short' }) }

// ---- navigation
function go(view, opts) {
  opts = opts || {}
  state.view = view
  $('sheet').hidden = true
  var soon = !!SOON[view]
  ;['home', 'leads', 'tasks', 'soon'].forEach(function (v) { $('v-' + v).hidden = soon ? v !== 'soon' : v !== view })
  document.querySelectorAll('[data-go]').forEach(function (b) { if (b.classList.contains('nav') || b.classList.contains('bnav')) b.classList.toggle('on', b.dataset.go === view) })
  $('moreBtn').classList.toggle('on', ['quote', 'clients', 'web', 'beat'].indexOf(view) >= 0)
  if (soon) { $('soonTitle').textContent = SOON[view][0]; $('soonText').textContent = SOON[view][1] }
  if (view === 'home') loadHome()
  if (view === 'leads') { if (!opts.lead) { state.current = null; $('split').classList.remove('open'); $('v-leads').classList.remove('reading'); $('placeholder').hidden = false; $('thread').hidden = true } if (opts.stage != null) state.stage = opts.stage; if (opts.add) $('addLead').hidden = false; loadLeads(); if (opts.lead) openLead(opts.lead) }
  if (view === 'tasks') loadTasks()
  var hash = '#' + view + (view === 'leads' && state.current ? '/' + state.current : '')
  if (location.hash !== hash) history.replaceState(null, '', hash)
  window.scrollTo(0, 0)
}
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-go]')
  if (b) { go(b.dataset.go, { stage: b.dataset.stage, add: b.dataset.add }); return }
  if (e.target.closest('[data-more]')) { $('sheet').hidden = false; return }
  if (e.target === $('sheet')) $('sheet').hidden = true
})

// ---- home
function loadHome() {
  api('/api/home').then(function (d) {
    state.today = d.today; state.transport = d.transport; showTransport()
    var h = new Date().getHours()
    var hello = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
    var n = d.waiting.length
    $('homeDate').textContent = new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })
    $('homeTitle').textContent = hello + ', Shakir. ' + (n === 0 ? 'Nobody is waiting on you.' : n === 1 ? 'One person is waiting on you.' : n + ' people are waiting on you.')
    $('sWaiting').textContent = n; $('sNew').textContent = d.newToday; $('sTasks').textContent = d.dueTasks.length; $('sTotal').textContent = d.totalLeads
    badge(n)
    var ul = $('needs'); ul.replaceChildren()
    function item(pin, t, w, cta, fn) {
      var li = el('li'), b = el('button'); b.type = 'button'
      b.append(el('span', 'pin ' + pin)); var tx = el('span', 'txt'); tx.append(el('span', 't', t), el('span', 'w', w)); b.append(tx, el('span', 'cta', cta))
      b.onclick = fn; li.append(b); ul.append(li)
    }
    d.waiting.forEach(function (l) { item('', title(l) + ' is waiting for you', l.owner_reason || 'The assistant needs you in this chat.', 'Reply', function () { go('leads', { stage: 'needs_you', lead: l.id }) }) })
    d.followUps.forEach(function (l) { var x = dueLabel(l.next_due); item(x[1] === 'late' ? 'red' : 'grey', 'Next step for ' + title(l), (l.next_step || 'Follow up') + ' · ' + x[0], 'Open', function () { go('leads', { stage: '', lead: l.id }) }) })
    d.dueTasks.forEach(function (t) { var x = dueLabel(t.due_date); item(x[1] === 'late' ? 'red' : 'grey', t.text, (t.lead_name || t.client || 'Task') + ' · ' + x[0], 'Tasks', function () { go('tasks') }) })
    d.fresh.forEach(function (l) { item('sun', title(l) + ' is a new lead', (SOURCE[l.source] || 'New') + (l.need && NEED[l.need] ? ' · wants ' + NEED[l.need].toLowerCase() : '') + ' · ' + when(l.created_at), 'Open', function () { go('leads', { stage: '', lead: l.id }) }) })
    $('needsEmpty').hidden = ul.children.length > 0
    var bars = $('stageBars'); bars.replaceChildren()
    var keys = ['new', 'talking', 'qualified', 'handed_over', 'quoted', 'won', 'lost']
    var max = Math.max(1, Math.max.apply(null, keys.map(function (k) { return d.stages[k] || 0 })))
    var colors = { new: '#2a45ff', talking: '#ffc933', qualified: '#7f8cff', handed_over: '#5d6170', quoted: '#3fa46a', won: '#14161f', lost: '#c9ccd8' }
    keys.forEach(function (k) {
      var row = el('div', 'bar'); var tr = el('span', 'track'); var f = el('span', 'fill'); f.style.width = Math.round((d.stages[k] || 0) / max * 100) + '%'; f.style.background = colors[k]; tr.append(f)
      row.append(el('span', 'k', STAGE_LABEL[k]), tr, el('span', 'n d', String(d.stages[k] || 0))); bars.append(row)
    })
    $('waCard').hidden = d.transport !== 'not_connected'
  }).catch(function (e) { status(e.message) })
}
function badge(n) { ['navBadge', 'bBadge'].forEach(function (id) { var b = $(id); b.hidden = !n; b.textContent = n }) }

// ---- leads
function renderChips(counts) {
  var nav = $('chips'); nav.replaceChildren()
  STAGES.forEach(function (s) {
    var key = s[0], b = el('button', 'chip', s[1]); b.type = 'button'; b.setAttribute('aria-pressed', String(state.stage === key))
    var n = key === '' ? Object.keys(counts).filter(function (k) { return k !== 'needs_you' }).reduce(function (a, k) { return a + counts[k] }, 0) : counts[key]
    if (n) b.append(el('span', 'n', String(n)))
    if (!n && ['qualified', 'handed_over', 'not_a_lead'].indexOf(key) >= 0 && state.stage !== key) return
    b.onclick = function () { state.stage = key; loadLeads() }
    nav.append(b)
  })
  badge(counts.needs_you || 0)
}
function renderLeads() {
  var ul = $('leads'); ul.replaceChildren()
  $('empty').hidden = state.leads.length > 0
  if (!state.leads.length) {
    $('emptyTitle').textContent = state.q ? 'Nothing matches that search.' : state.stage === 'needs_you' ? 'Nobody needs you right now.' : 'No leads here yet.'
    $('emptyText').textContent = state.stage === 'needs_you' ? 'When the assistant holds a reply or a chat needs you, it shows here.' : 'Add one yourself, or they arrive when someone messages the Orbelis number.'
  }
  state.leads.forEach(function (l) {
    var li = el('li'), b = el('button'); b.type = 'button'
    if (state.current === l.id) b.setAttribute('aria-current', 'true')
    b.append(el('span', 'avatar' + (l.needs_owner ? ' hot' : ''), initial(l)))
    var body = el('span', 'lead-body'), top = el('span', 'lead-top')
    top.append(el('span', 'lead-name', title(l) + (l.business ? ' · ' + l.business : '')), el('span', 'lead-time', when(l.last_message_at)))
    body.append(top, el('span', 'lead-sub', l.needs_owner ? l.owner_reason : (l.summary || l.last_text || l.notes || '')))
    var tags = el('span', 'tags')
    tags.append(el('span', 'tag ' + (l.stage === 'won' ? 'won' : 'stage'), STAGE_LABEL[l.stage] || l.stage))
    if (l.need && NEED[l.need]) tags.append(el('span', 'tag need', NEED[l.need]))
    tags.append(el('span', 'tag', SOURCE[l.source] || 'WhatsApp'))
    if (l.drafts_waiting) tags.append(el('span', 'tag wait', 'Reply held'))
    body.append(tags); b.append(body)
    b.onclick = function () { openLead(l.id) }
    li.append(b); ul.append(li)
  })
}
function loadLeads() {
  return api('/api/leads?stage=' + encodeURIComponent(state.stage) + '&q=' + encodeURIComponent(state.q)).then(function (data) {
    state.leads = data.leads; state.transport = data.transport; renderChips(data.counts); renderLeads(); if (!$('status').textContent || $('status').classList.contains('warn')) showTransport()
  }).catch(function (e) { status(e.message) })
}
function renderThread() {
  var lead = state.detail.lead, messages = state.detail.messages, draft = state.detail.draft
  var wa = (lead.source || 'whatsapp') === 'whatsapp'
  $('placeholder').hidden = true; $('thread').hidden = false
  $('avatar').textContent = initial(lead)
  $('who').textContent = title(lead) + (lead.business ? ' · ' + lead.business : '')
  $('phone').textContent = (lead.phone || 'No contact yet') + ' · ' + (SOURCE[lead.source] || 'WhatsApp') + (lead.name && lead.profile_name && lead.profile_name !== lead.name ? ' · Name on WhatsApp: ' + lead.profile_name : '')
  $('flag').hidden = !lead.needs_owner; $('flagText').textContent = lead.owner_reason || 'This chat needs you.'
  var ol = $('messages'); var atBottom = ol.scrollHeight - ol.scrollTop - ol.clientHeight < 60; ol.replaceChildren()
  var old = document.querySelector('.no-chat'); if (old) old.remove()
  messages.forEach(function (m) {
    var li = el('li', 'msg ' + m.direction + (m.sender === 'owner' ? ' owner' : '') + (m.status === 'failed' ? ' failed' : ''))
    if (m.text) li.append(m.text); else li.append(el('span', 'note', m.kind === 'audio' ? 'Voice note (open it in WhatsApp Manager)' : 'A ' + m.kind + ' with no text'))
    var who = m.direction === 'in' ? 'Them · ' : m.sender === 'owner' ? 'You · ' : 'Orbelis assistant · '
    var tick = m.direction === 'out' ? ' · ' + ({ sending: 'sending', sent: 'sent', delivered: 'delivered', read: 'read', failed: 'not sent: ' + m.error }[m.status] || m.status) : ''
    li.append(el('span', 'meta', who + when(m.created_at) + tick)); ol.append(li)
  })
  if (!messages.length) ol.after(el('p', 'no-chat', wa ? 'No messages yet.' : 'You added this lead. Talk to them by phone or email, and keep notes and the next step here.'))
  if (atBottom || !state.scrolled) { ol.scrollTop = ol.scrollHeight; state.scrolled = true }
  $('draft').hidden = !draft
  if (draft) {
    $('reasons').replaceChildren.apply($('reasons'), draft.reasons.map(function (r) { return el('li', '', r) }))
    if (!state.typing || $('draftText').dataset.id !== String(draft.id)) { $('draftText').value = draft.reply; $('draftText').dataset.id = draft.id }
  }
  $('composer').hidden = !wa; $('aiBox').hidden = !wa
  if (wa) {
    var lastIn = lead.last_in_at ? Date.now() - Date.parse(lead.last_in_at) : Infinity
    var closed = lastIn > 86400000
    $('reply').disabled = closed; $('composer').querySelector('button').disabled = closed
    $('hint').textContent = closed ? 'More than 24 hours since they last wrote. WhatsApp only allows a template message now, so call them or wait for them to write.' : 'You can reply for ' + Math.max(1, Math.floor((86400000 - lastIn) / 3600000)) + ' more hours. Replying pauses the assistant in this chat for 12 hours.'
  } else $('hint').textContent = ''
  renderCard(lead)
}
function renderCard(lead) {
  var sel = $('stage'); if (!sel.options.length) STAGES.slice(2).forEach(function (s) { sel.append(new Option(s[1], s[0])) })
  sel.value = lead.stage
  $('summary').textContent = lead.summary || ''
  var box = $('fields')
  if (!box.children.length) FIELDS.forEach(function (f) {
    var k = f[0], lab = el('label', '', f[1])
    var inp = k === 'need' ? document.createElement('select') : document.createElement('input')
    if (k === 'need') [['', '—']].concat(Object.keys(NEED).map(function (v) { return [v, NEED[v]] })).forEach(function (o) { inp.append(new Option(o[1], o[0])) })
    inp.id = 'f_' + k; inp.onchange = function () { var p = {}; p[k] = inp.value; save(p) }; lab.append(inp); box.append(lab)
  })
  FIELDS.forEach(function (f) { var i = $('f_' + f[0]); if (document.activeElement !== i) i.value = lead[f[0]] || '' })
  if (document.activeElement !== $('notes')) $('notes').value = lead.notes || ''
  if (document.activeElement !== $('nextStep')) $('nextStep').value = lead.next_step || ''
  if (document.activeElement !== $('nextDue')) $('nextDue').value = lead.next_due || ''
  var paused = lead.ai_paused_until && Date.parse(lead.ai_paused_until) > Date.now()
  $('aiState').textContent = lead.ai_off ? 'Off. Only you reply in this chat.' : paused ? 'Waiting, because you replied. Back on at ' + new Date(lead.ai_paused_until).toLocaleString([], { hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'short' }) + '.' : 'On. It answers new messages and finds out what they need.'
  $('aiToggle').textContent = lead.ai_off || paused ? 'Turn the assistant back on' : 'Turn it off for this chat'
  $('aiToggle').onclick = function () { save(lead.ai_off || paused ? { resume_ai: true } : { ai_off: true }) }
}
function openLead(id) {
  state.current = id; state.scrolled = false; $('split').classList.add('open'); $('v-leads').classList.add('reading'); renderLeads()
  history.replaceState(null, '', '#leads/' + id)
  refreshLead(); loadLeadTasks()
}
function refreshLead() {
  if (!state.current) return
  return api('/api/leads/' + state.current).then(function (d) { state.detail = d; renderThread() }).catch(function (e) { status(e.message) })
}
function save(patch) {
  return api('/api/leads/' + state.current, { method: 'PATCH', body: JSON.stringify(patch) }).then(function (r) { state.detail.lead = r.lead; renderThread(); loadLeads(); status('Saved') }).catch(function (e) { status(e.message) })
}
$('composer').onsubmit = function (e) {
  e.preventDefault(); var text = $('reply').value.trim(); if (!text) return
  var btn = $('composer').querySelector('button'); btn.disabled = true
  api('/api/leads/' + state.current + '/reply', { method: 'POST', body: JSON.stringify({ text: text }) }).then(function () { $('reply').value = ''; return refreshLead() }).then(loadLeads).catch(function (err) { status(err.message) }).then(function () { btn.disabled = false })
}
function draftAct(action) {
  var d = state.detail.draft; if (!d) return
  api('/api/drafts/' + d.id, { method: 'POST', body: JSON.stringify({ action: action, text: $('draftText').value }) }).then(function () { state.typing = false; return refreshLead() }).then(loadLeads).catch(function (e) { status(e.message) })
}
$('draftSend').onclick = function () { draftAct('send') }; $('draftSkip').onclick = function () { draftAct('skip') }
$('draftText').oninput = function () { state.typing = true }
$('stage').onchange = function () { save({ stage: $('stage').value }) }
$('notes').onchange = function () { save({ notes: $('notes').value }) }
$('nextStep').onchange = function () { save({ next_step: $('nextStep').value }) }
$('nextDue').onchange = function () { save({ next_due: $('nextDue').value }) }
$('done').onclick = function () { save({ done: true }) }
$('back').onclick = function () { $('split').classList.remove('open'); $('v-leads').classList.remove('reading'); state.current = null; renderLeads(); history.replaceState(null, '', '#leads') }
var qt; $('q').oninput = function () { clearTimeout(qt); qt = setTimeout(function () { state.q = $('q').value.trim(); loadLeads() }, 250) }
$('addLeadBtn').onclick = function () { $('addLead').hidden = !$('addLead').hidden; if (!$('addLead').hidden) $('addLead').elements.name.focus() }
$('addLeadCancel').onclick = function () { $('addLead').hidden = true }
$('addLead').onsubmit = function (e) {
  e.preventDefault(); var f = e.target, data = {}
  ;['name', 'contact', 'business', 'need', 'source', 'notes'].forEach(function (k) { data[k] = f.elements[k].value })
  api('/api/leads', { method: 'POST', body: JSON.stringify(data) }).then(function (r) { f.reset(); f.hidden = true; state.stage = ''; return loadLeads().then(function () { openLead(r.lead.id); status('Lead added') }) }).catch(function (err) { status(err.message) })
}

// ---- tasks
function taskRow(t, showFor) {
  var li = el('li', 'task' + (t.done ? ' is-done' : ''))
  var tick = el('button', 'tick' + (t.done ? ' done' : '')); tick.type = 'button'; tick.setAttribute('aria-label', t.done ? 'Mark not done' : 'Mark done'); tick.textContent = t.done ? '✓' : ''
  tick.onclick = function () { api('/api/tasks/' + t.id, { method: 'PATCH', body: JSON.stringify({ done: !t.done }) }).then(refreshTasks).catch(function (e) { status(e.message) }) }
  var text = el('span', 'text', t.text)
  if (showFor && (t.lead_name || t.client)) text.append(el('span', 'for', t.lead_name || t.client))
  var x = t.done ? ['Done', 'ok'] : dueLabel(t.due_date)
  var del = el('button', 'x', '×'); del.type = 'button'; del.setAttribute('aria-label', 'Delete task')
  del.onclick = function () { api('/api/tasks/' + t.id, { method: 'DELETE' }).then(refreshTasks).catch(function (e) { status(e.message) }) }
  li.append(tick, text, el('span', 'due ' + x[1], x[0]), del)
  return li
}
function refreshTasks() { if (state.view === 'tasks') loadTasks(); if (state.current) loadLeadTasks() }
function loadTasks() {
  var chips = $('taskChips'); chips.replaceChildren()
  ;[['open', 'To do'], ['done', 'Done'], ['all', 'All']].forEach(function (c) { var b = el('button', 'chip', c[1]); b.type = 'button'; b.setAttribute('aria-pressed', String(state.taskView === c[0])); b.onclick = function () { state.taskView = c[0]; loadTasks() }; chips.append(b) })
  api('/api/leads?stage=').then(function (d) {
    var sel = $('taskFor'), keep = sel.value; sel.replaceChildren(new Option('Not for a lead', ''))
    d.leads.forEach(function (l) { sel.append(new Option(title(l), l.id)) }); sel.value = keep
  }).catch(function () {})
  api('/api/tasks?view=' + state.taskView).then(function (d) {
    state.today = d.today
    var box = $('taskGroups'); box.replaceChildren()
    var groups = {}, order = []
    d.tasks.forEach(function (t) { var g = t.lead_name || t.client || 'General'; if (!groups[g]) { groups[g] = []; order.push(g) } groups[g].push(t) })
    order.forEach(function (g) {
      var card = el('div', 'card'); var h = el('p', 'lbl group-head'); h.append(el('span', 'pin'), g); card.append(h)
      var ul = el('ul', 'tasklist'); groups[g].forEach(function (t) { ul.append(taskRow(t, false)) }); card.append(ul); box.append(card)
    })
    $('tasksEmpty').hidden = d.tasks.length > 0
    $('tasksEmptyText').textContent = state.taskView === 'done' ? 'Tasks you tick off show here.' : 'Add a task above. Give it a date and it shows on Home when it is due.'
  }).catch(function (e) { status(e.message) })
}
$('taskForm').onsubmit = function (e) {
  e.preventDefault()
  var body = { text: $('taskText').value, due_date: $('taskDue').value, lead_id: $('taskFor').value }
  api('/api/tasks', { method: 'POST', body: JSON.stringify(body) }).then(function () { $('taskText').value = ''; $('taskDue').value = ''; loadTasks(); status('Task added') }).catch(function (err) { status(err.message) })
}
function loadLeadTasks() {
  if (!state.current) return
  api('/api/tasks?view=all&lead=' + encodeURIComponent(state.current)).then(function (d) {
    state.today = d.today
    var ul = $('leadTasks'); ul.replaceChildren(); d.tasks.forEach(function (t) { ul.append(taskRow(t, false)) })
    if (!d.tasks.length) ul.append(el('li', 'small muted', 'No tasks for this lead yet.'))
  }).catch(function (e) { status(e.message) })
}
$('leadTaskForm').onsubmit = function (e) {
  e.preventDefault()
  api('/api/tasks', { method: 'POST', body: JSON.stringify({ text: $('leadTaskText').value, due_date: $('leadTaskDue').value, lead_id: state.current }) }).then(function () { $('leadTaskText').value = ''; $('leadTaskDue').value = ''; loadLeadTasks() }).catch(function (err) { status(err.message) })
}

// ---- start
;(function () {
  var parts = (location.hash || '#home').slice(1).split('/')
  var view = ['home', 'leads', 'tasks', 'money', 'quote', 'clients', 'web', 'beat'].indexOf(parts[0]) >= 0 ? parts[0] : 'home'
  go(view, view === 'leads' && parts[1] ? { stage: '', lead: parts[1] } : {})
})()
setInterval(function () {
  if (document.visibilityState !== 'visible') return
  if (state.view === 'home') loadHome()
  if (state.view === 'leads') { loadLeads(); refreshLead() }
}, 10000)
`
