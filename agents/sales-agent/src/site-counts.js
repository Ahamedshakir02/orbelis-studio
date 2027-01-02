// Website numbers for orbelis.co: page views and WhatsApp button taps, kept as daily totals.
// Nothing here identifies a visitor: no cookies, no id, and the IP address is never stored.
// India time, as YYYY-MM-DD (same as todayIn in store.js, kept here to avoid a circular import).
const todayIn = (d) => new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10)

const LIVE_HOSTS = new Set(['orbelis.co', 'www.orbelis.co'])
// Test addresses of the site (Cloudflare previews, the Vercel fallback, a local build).
const PREVIEW_HOST = /(^|[.-])orbelis-studio\.ahamedshakir02\.workers\.dev$|^orbelis[a-z0-9-]*\.vercel\.app$|^localhost$|^127\.0\.0\.1$/
const BOTS = /bot|crawl|spider|slurp|preview|headless|lighthouse|pingdom|uptime|monitor|curl|wget|python|node-fetch|axios/i
const KEEP_DAYS = 400
// Limits, so fake beacons can never use up the database's free daily writes (sign-in needs them too).
// orbelis.co gets far less than this; once a limit is reached the rest of the day is not counted.
export const MAX_HITS_PER_DAY = 3000
export const MAX_ROWS_PER_DAY = 300

// Names people know, for the sites visitors come from most.
const KNOWN = [
  [/(^|\.)google\./, 'google'], [/(^|\.)bing\.com$/, 'bing'], [/(^|\.)duckduckgo\.com$/, 'duckduckgo'],
  [/(^|\.)instagram\.com$/, 'instagram'], [/(^|\.)facebook\.com$|(^|\.)fb\.(com|me)$/, 'facebook'],
  [/(^|\.)linkedin\.com$|^lnkd\.in$/, 'linkedin'], [/(^|\.)whatsapp\.(com|net)$|^wa\.me$/, 'whatsapp'],
  [/(^|\.)t\.co$|(^|\.)twitter\.com$|(^|\.)x\.com$/, 'x'], [/(^|\.)youtube\.com$/, 'youtube'],
  [/(^|\.)chatgpt\.com$|(^|\.)openai\.com$/, 'chatgpt'], [/(^|\.)claude\.ai$/, 'claude'], [/(^|\.)perplexity\.ai$/, 'perplexity'],
]

function siteOf(host) {
  host = String(host || '').toLowerCase()
  if (LIVE_HOSTS.has(host)) return 'orbelis.co'
  if (PREVIEW_HOST.test(host)) return 'preview'
  return null
}

function cleanPath(p) {
  let s = String(p || '/').split(/[?#]/)[0].toLowerCase().slice(0, 80)
  if (!s.startsWith('/') || !/^[a-z0-9/_.-]*$/.test(s)) return null
  s = s.replace(/\/index\.html$/, '/').replace(/\.html$/, '').replace(/\/+$/, '')
  return s || '/'
}

function cleanSource(utm, ref, site) {
  const u = String(utm || '').toLowerCase().trim()
  if (/^[a-z0-9._-]{1,40}$/.test(u)) return u
  const r = String(ref || '').toLowerCase().trim()
  if (!r) return 'direct'
  if (!/^[a-z0-9.-]{1,120}$/.test(r)) return 'other'
  if (siteOf(r) === site) return 'internal'
  for (const [re, name] of KNOWN) if (re.test(r)) return name
  return r.replace(/^(www|m|l|lm|mobile)\./, '').slice(0, 60)
}

/** Turns one beacon from the site into a row to count, or null to ignore it. */
export function cleanHit(body, { userAgent = '' } = {}) {
  if (!body || typeof body !== 'object' || BOTS.test(userAgent) || !userAgent) return null
  const kind = body.k === 'tap' ? 'tap' : body.k === 'view' ? 'view' : null
  const site = siteOf(body.h)
  const path = cleanPath(body.p)
  if (!kind || !site || !path) return null
  const source = kind === 'view' ? cleanSource(body.u, body.r, site) : ''
  const label = kind === 'tap' ? (String(body.l || '').toLowerCase().replace(/[^a-z0-9 -]/g, '').trim().slice(0, 40) || 'other') : ''
  return { host: site, kind, path, source, label }
}

export function createSiteCounts(db, { now = () => new Date() } = {}) {
  const all = async (sql, ...args) => (await db.prepare(sql).bind(...args).all()).results

  // This instance's idea of today's totals, refreshed from the database at most once a minute.
  let tally = { day: '', hits: 0, rows: 0, at: 0, keys: new Set() }
  async function room(day) {
    if (tally.day !== day || now().getTime() - tally.at > 60_000) {
      const r = await db.prepare('SELECT COUNT(*) AS rows, COALESCE(SUM(n), 0) AS hits FROM site_counts WHERE day = ?').bind(day).first()
      tally = { day, hits: r?.hits ?? 0, rows: r?.rows ?? 0, at: now().getTime(), keys: tally.day === day ? tally.keys : new Set() }
    }
    return tally
  }

  return {
    /** Counts one hit. Returns false when today's limit is reached and it was not counted. */
    async countHit(hit) {
      const day = todayIn(now())
      const t = await room(day)
      if (t.hits >= MAX_HITS_PER_DAY) return false
      // Past the row limit, new pages and sources still count, but under "other".
      if (t.rows >= MAX_ROWS_PER_DAY) hit = { ...hit, path: '/other', source: hit.source ? 'other' : '', label: hit.label ? 'other' : '' }
      t.hits += 1
      const key = [hit.host, hit.kind, hit.path, hit.source, hit.label].join('|')
      if (!t.keys.has(key)) { t.keys.add(key); t.rows += 1 } // may count a row that already existed; the next refresh corrects it
      await db.prepare(`INSERT INTO site_counts (day, host, kind, path, source, label, n) VALUES (?, ?, ?, ?, ?, ?, 1)
        ON CONFLICT(day, host, kind, path, source, label) DO UPDATE SET n = n + 1`).bind(day, hit.host, hit.kind, hit.path, hit.source, hit.label).run()
      if (Math.random() < 0.01) {
        const cut = todayIn(new Date(now().getTime() - KEEP_DAYS * 86400000))
        await db.prepare('DELETE FROM site_counts WHERE day < ?').bind(cut).run()
      }
      return true
    },

    /** Totals for the last `days` days (today included) and the same number of days before that. */
    async siteSummary({ days = 30, host = 'orbelis.co' } = {}) {
      days = [7, 30, 90].includes(Number(days)) ? Number(days) : 30
      const today = todayIn(now())
      const dayAt = (back) => new Date(Date.parse(today + 'T12:00:00Z') - back * 86400000).toISOString().slice(0, 10)
      const from = dayAt(days - 1), before = dayAt(2 * days - 1)
      const rows = await all('SELECT day, kind, path, source, label, n FROM site_counts WHERE host = ? AND day >= ?', host, before)
      const cur = rows.filter((r) => r.day >= from), prev = rows.filter((r) => r.day < from)
      const totals = (list) => ({
        visits: list.filter((r) => r.kind === 'view' && r.source !== 'internal').reduce((a, r) => a + r.n, 0),
        views: list.filter((r) => r.kind === 'view').reduce((a, r) => a + r.n, 0),
        taps: list.filter((r) => r.kind === 'tap').reduce((a, r) => a + r.n, 0),
      })
      const group = (list, key) => {
        const m = new Map()
        for (const r of list) m.set(r[key], (m.get(r[key]) || 0) + r.n)
        return [...m].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name))
      }
      const byDay = []
      for (let i = days - 1; i >= 0; i--) {
        const day = dayAt(i), list = cur.filter((r) => r.day === day)
        byDay.push({ day, ...totals(list) })
      }
      const views = cur.filter((r) => r.kind === 'view'), taps = cur.filter((r) => r.kind === 'tap')
      return {
        days, today, from, host,
        total: totals(cur), previous: totals(prev), byDay,
        pages: group(views, 'path').slice(0, 10),
        sources: group(views.filter((r) => r.source !== 'internal'), 'source').slice(0, 10),
        tapPages: group(taps, 'path').slice(0, 10),
        buttons: group(taps, 'label').slice(0, 10),
      }
    },
  }
}
