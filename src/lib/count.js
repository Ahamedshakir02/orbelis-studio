/**
 * Orbelis's own visit counter: one small beacon per page view and per tap on
 * a WhatsApp button, sent to the Orbelis inbox, which keeps only daily totals.
 *
 * It sets no cookie, stores nothing in the browser and sends no identifier.
 * For the referrer it sends only the site name (google.com, not the full
 * address), so nothing typed into a search travels with it.
 */
const COUNT_URL = 'https://orbelis-sales-agent.ahamedshakir02.workers.dev/c'

function send(data) {
  const body = JSON.stringify({ ...data, h: location.hostname, p: location.pathname })
  try {
    if (navigator.sendBeacon && navigator.sendBeacon(COUNT_URL, new Blob([body], { type: 'text/plain' }))) return
    fetch(COUNT_URL, { method: 'POST', body, keepalive: true, mode: 'no-cors', headers: { 'Content-Type': 'text/plain' } }).catch(() => {})
  } catch {
    /* counting must never break the page */
  }
}

function referrerHost() {
  try {
    return document.referrer ? new URL(document.referrer).hostname : ''
  } catch {
    return ''
  }
}

let started = false

export function startCounting() {
  if (started || typeof window === 'undefined' || navigator.webdriver) return
  started = true
  const utm = new URLSearchParams(location.search).get('utm_source') || ''
  send({ k: 'view', r: referrerHost(), u: utm })

  // Any link to WhatsApp counts as a tap. data-wa on the link, or on a parent,
  // says which button it was.
  document.addEventListener(
    'click',
    (e) => {
      const a = e.target instanceof Element ? e.target.closest('a[href*="wa.me/"]') : null
      if (!a) return
      const where = a.closest('[data-wa]')?.getAttribute('data-wa') || 'other'
      send({ k: 'tap', l: where })
    },
    { capture: true },
  )
}
