import { useEffect, useState } from 'react'
import { needsConsent, readConsent, writeConsent, initAnalytics } from '../lib/analytics.js'

/**
 * Consent banner.
 *
 * Renders only when something is configured that genuinely cannot run without
 * permission (see analytics.js). With the default privacy-first setup there is
 * no cookie to consent to, so nothing appears — which is the correct outcome,
 * not a missing feature. A banner on a site that sets no cookies is theatre
 * that costs conversions and teaches people to dismiss the ones that matter.
 *
 * Accept and Decline are given equal visual weight. A greyed-out decline next
 * to a bright accept is a dark pattern, and under the GDPR a consent obtained
 * that way is not freely given — so it is also not valid.
 */
export default function ConsentBanner() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    // Cookieless analytics starts immediately; this only resolves the rest.
    initAnalytics()
    if (needsConsent() && readConsent() === null) setVisible(true)
  }, [])

  if (!visible) return null

  const decide = (value) => {
    writeConsent(value)
    setVisible(false)
    if (value === 'granted') initAnalytics()
  }

  return (
    <div role="dialog" aria-label="Cookie choices" className="consent">
      <p className="consent-p">
        This site would like to use analytics cookies to understand which pages are read. Nothing is shared with
        advertisers, and declining costs you nothing on this site.
      </p>
      <div className="consent-btns">
        <button type="button" onClick={() => decide('granted')} className="btn btn-ink">Accept</button>
        <button type="button" onClick={() => decide('denied')} className="btn btn-line">Decline</button>
        <a href="/privacy" className="note" style={{ margin: 0, textDecoration: 'underline' }}>Privacy policy</a>
      </div>
    </div>
  )
}
