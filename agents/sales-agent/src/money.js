// Money for the inbox: quotes from the quote maker, invoices made from accepted quotes, and
// payments received. A quote you mark accepted becomes an invoice, so Money and the quote maker
// always share the same numbers. Amounts are whole rupees or dirhams.

export const CURRENCIES = ['INR', 'AED']
export const QUOTE_STATUSES = ['draft', 'sent', 'accepted', 'declined']
const DATE = /^\d{4}-\d{2}-\d{2}$/

// Starting points for a new quote, taken from the offline quote generator (examples, not a price list).
const DOMAIN = { title: 'Domain name', desc: 'Registered in your name and paid by you, at cost. Renewed each year.', pre: 'About', amount: 1000, suf: 'a year' }
const CARE = (amount) => ({ title: 'Care plan (optional)', desc: 'Small text and photo changes, keeping the site running, and fixes if anything breaks. Cancel any time.', pre: '', amount, suf: 'a month' })
const HOSTING = { title: 'Hosting setup', desc: 'The site set up on hosting and connected to your domain, with a secure (https) address.', amount: 2000 }
export const BASE_TERMS = [
  'Two rounds of changes are included. More changes are quoted separately.',
  'Delivery in 10 working days after we receive your content (text, photos and logo).',
  'You own the finished website and the domain.',
]
export const PACKAGES = {
  five: {
    label: '5-page website',
    title: '5-page business website',
    intro: 'Thank you for your time on the call. Here is what we will build for you, what it costs, and how we will work.',
    items: [
      { title: '5-page website', desc: 'Five pages, for example Home, About, Services, Gallery and Contact. Designed for your business, works well on phones, and launched on your domain.', amount: 25000 },
      { title: 'WhatsApp button and enquiry form', desc: 'A click-to-chat WhatsApp button, plus an enquiry form so customers can send you their details from the site.', amount: 3000 },
      { title: 'Search basics and Google Business Profile', desc: 'Page titles, descriptions and a sitemap so Google can read the site, and your Google Business Profile set up or tidied.', amount: 3000 },
      HOSTING,
    ],
    extras: [DOMAIN, CARE(1500)],
  },
  three: {
    label: '3-page starter',
    title: '3-page starter website',
    intro: 'Thank you for your time on the call. Here is a simple starter website to get your business online, what it costs, and how we will work.',
    items: [
      { title: '3-page website', desc: 'Three pages, for example Home, Services and Contact. Designed for your business, works well on phones, and launched on your domain.', amount: 15000 },
      { title: 'WhatsApp button', desc: 'A click-to-chat WhatsApp button on every page.', amount: 2000 },
      HOSTING,
    ],
    extras: [DOMAIN, CARE(1000)],
  },
  blank: { label: 'Start blank', title: '', intro: '', items: [{ title: '', desc: '', amount: 0 }], extras: [] },
}

const text = (v, max) => String(v ?? '').slice(0, max)
const whole = (v) => {
  const n = Math.round(Number(v))
  return Number.isFinite(n) && n > 0 ? Math.min(n, 1_000_000_000) : 0
}
const addDays = (date, days) => new Date(Date.parse(date + 'T12:00:00Z') + days * 86_400_000).toISOString().slice(0, 10)

/** Checks and tidies what the quote maker sends. Returns { quote } or { error }. */
export function cleanQuote(body = {}) {
  const items = (Array.isArray(body.items) ? body.items : []).slice(0, 30)
    .map((x) => ({ title: text(x?.title, 200).trim(), desc: text(x?.desc, 800).trim(), amount: whole(x?.amount) }))
    .filter((x) => x.title || x.amount)
  const extras = (Array.isArray(body.extras) ? body.extras : []).slice(0, 10)
    .map((x) => ({ title: text(x?.title, 200).trim(), desc: text(x?.desc, 800).trim(), pre: text(x?.pre, 20).trim(), amount: whole(x?.amount), suf: text(x?.suf, 30).trim() }))
    .filter((x) => x.title || x.amount)
  const currency = CURRENCIES.includes(body.currency) ? body.currency : 'INR'
  const valid = Math.round(Number(body.valid_days ?? 14))
  const advance = Math.round(Number(body.advance_pct ?? 50))
  if (body.quote_date && !DATE.test(body.quote_date)) return { error: 'That date does not look right.' }
  if (!(valid >= 1 && valid <= 365)) return { error: 'Valid for should be between 1 and 365 days.' }
  if (!(advance >= 0 && advance <= 100)) return { error: 'Advance should be between 0 and 100 per cent.' }
  return {
    quote: {
      lead_id: body.lead_id ? text(body.lead_id, 24) : null,
      client_name: text(body.client_name, 200).trim(),
      client_business: text(body.client_business, 200).trim(),
      client_phone: text(body.client_phone, 120).trim(),
      title: text(body.title, 200).trim(),
      intro: text(body.intro, 1500).trim(),
      items, extras,
      terms: text(body.terms, 3000).trim(),
      currency, valid_days: valid, advance_pct: advance,
      total: items.reduce((a, x) => a + x.amount, 0),
      quote_date: body.quote_date || null,
    },
  }
}

const parse = (q) => q && { ...q, items: JSON.parse(q.items || '[]'), extras: JSON.parse(q.extras || '[]') }

/** The money half of the store. Added onto createStore's object. */
export function createMoney(db, { now = () => new Date(), today = () => now().toISOString().slice(0, 10) } = {}) {
  const one = (sql, ...args) => db.prepare(sql).bind(...args).first()
  const all = async (sql, ...args) => (await db.prepare(sql).bind(...args).all()).results
  const run = (sql, ...args) => db.prepare(sql).bind(...args).run()
  const iso = () => now().toISOString()

  async function nextNumber(table, prefix, date) {
    const year = date.slice(0, 4)
    const last = await one(`SELECT number FROM ${table} WHERE number LIKE ? ORDER BY id DESC LIMIT 1`, `${prefix}-${year}-%`)
    const n = last ? Number(last.number.split('-').pop()) + 1 : 1
    return `${prefix}-${year}-${String(n).padStart(3, '0')}`
  }

  const invoiceSelect = `SELECT i.*, COALESCE((SELECT SUM(amount) FROM payments p WHERE p.invoice_id = i.id), 0) AS paid FROM invoices i`

  return {
    async quotes({ status = '' } = {}) {
      const rows = status && QUOTE_STATUSES.includes(status)
        ? await all('SELECT * FROM quotes WHERE status = ? ORDER BY id DESC LIMIT 200', status)
        : await all('SELECT * FROM quotes ORDER BY id DESC LIMIT 200')
      return rows.map(parse)
    },
    async quote(id) {
      return parse(await one('SELECT * FROM quotes WHERE id = ?', id))
    },
    async addQuote(q) {
      const date = q.quote_date || today()
      const number = await nextNumber('quotes', 'Q', date)
      const r = await run(`INSERT INTO quotes (number, lead_id, client_name, client_business, client_phone, title, intro, items, extras, terms, currency, valid_days, advance_pct, total, status, quote_date, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?)`,
        number, q.lead_id, q.client_name, q.client_business, q.client_phone, q.title, q.intro, JSON.stringify(q.items), JSON.stringify(q.extras), q.terms, q.currency, q.valid_days, q.advance_pct, q.total, date, iso(), iso())
      return this.quote(r.meta.last_row_id)
    },
    async updateQuote(id, q) {
      await run(`UPDATE quotes SET lead_id = ?, client_name = ?, client_business = ?, client_phone = ?, title = ?, intro = ?, items = ?, extras = ?, terms = ?, currency = ?, valid_days = ?, advance_pct = ?, total = ?, quote_date = COALESCE(?, quote_date), updated_at = ? WHERE id = ?`,
        q.lead_id, q.client_name, q.client_business, q.client_phone, q.title, q.intro, JSON.stringify(q.items), JSON.stringify(q.extras), q.terms, q.currency, q.valid_days, q.advance_pct, q.total, q.quote_date, iso(), id)
      return this.quote(id)
    },
    async deleteQuote(id) {
      await run('DELETE FROM quotes WHERE id = ?', id)
    },

    /**
     * Moves a quote on. "sent" puts its lead on Quoted; "accepted" makes the invoice (once) and marks
     * the lead Won; "declined" marks the lead Lost only if it has no other live quote.
     */
    async setQuoteStatus(id, status) {
      const q = await this.quote(id)
      await run('UPDATE quotes SET status = ?, updated_at = ? WHERE id = ?', status, iso(), id)
      let invoice = await one('SELECT id FROM invoices WHERE quote_id = ?', id)
      if (status === 'accepted' && !invoice) {
        const date = today()
        const number = await nextNumber('invoices', 'INV', date)
        const r = await run(`INSERT INTO invoices (number, quote_id, lead_id, client_name, client_business, title, total, currency, issue_date, due_date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          number, id, q.lead_id, q.client_name, q.client_business, q.title, q.total, q.currency, date, addDays(date, 7), iso())
        invoice = { id: r.meta.last_row_id }
      }
      if (q.lead_id) {
        if (status === 'sent') await run("UPDATE leads SET stage = 'quoted', updated_at = ? WHERE id = ? AND stage IN ('new', 'talking', 'qualified', 'handed_over')", iso(), q.lead_id)
        if (status === 'accepted') await run("UPDATE leads SET stage = 'won', updated_at = ? WHERE id = ?", iso(), q.lead_id)
        if (status === 'declined') {
          const live = await one("SELECT COUNT(*) AS n FROM quotes WHERE lead_id = ? AND id <> ? AND status IN ('draft', 'sent', 'accepted')", q.lead_id, id)
          if (!live?.n) await run("UPDATE leads SET stage = 'lost', updated_at = ? WHERE id = ? AND stage = 'quoted'", iso(), q.lead_id)
        }
      }
      return { quote: await this.quote(id), invoiceId: invoice?.id ?? null }
    },

    async invoices() {
      return all(`${invoiceSelect} ORDER BY i.id DESC LIMIT 200`)
    },
    async invoice(id) {
      const inv = await one(`${invoiceSelect} WHERE i.id = ?`, id)
      if (!inv) return null
      return { ...inv, payments: await all('SELECT * FROM payments WHERE invoice_id = ? ORDER BY paid_on, id', id), quote: inv.quote_id ? await this.quote(inv.quote_id) : null }
    },
    async updateInvoice(id, { due_date }) {
      await run('UPDATE invoices SET due_date = ? WHERE id = ?', due_date || null, id)
      return this.invoice(id)
    },
    async addPayment(invoiceId, { amount, paid_on, note = '' }) {
      await run('INSERT INTO payments (invoice_id, amount, paid_on, note, created_at) VALUES (?, ?, ?, ?, ?)', invoiceId, amount, paid_on, String(note).slice(0, 300), iso())
      return this.invoice(invoiceId)
    },
    async deletePayment(invoiceId, paymentId) {
      await run('DELETE FROM payments WHERE id = ? AND invoice_id = ?', paymentId, invoiceId)
      return this.invoice(invoiceId)
    },

    /** The numbers at the top of Money, per currency, for the month that `day` falls in. */
    async moneySummary(day) {
      const month = day.slice(0, 7)
      const received = await all(`SELECT i.currency, SUM(p.amount) AS amount FROM payments p JOIN invoices i ON i.id = p.invoice_id WHERE p.paid_on LIKE ? GROUP BY i.currency`, month + '%')
      const invoices = await this.invoices()
      const owed = {}
      const overdue = {}
      for (const inv of invoices) {
        const left = inv.total - inv.paid
        if (left <= 0) continue
        owed[inv.currency] = (owed[inv.currency] || 0) + left
        if (inv.due_date && inv.due_date < day) overdue[inv.currency] = (overdue[inv.currency] || 0) + left
      }
      const out = await all("SELECT currency, COUNT(*) AS n, SUM(total) AS amount FROM quotes WHERE status = 'sent' GROUP BY currency")
      return {
        month,
        received: Object.fromEntries(received.map((r) => [r.currency, r.amount])),
        owed, overdue,
        quotesOut: Object.fromEntries(out.map((r) => [r.currency, { n: r.n, amount: r.amount }])),
      }
    },
  }
}
