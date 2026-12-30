import { Layout } from '../site/ui.jsx'

/**
 * Layout for the secondary pages: privacy, terms, 404. Same header and footer
 * as the rest of the site, with no contact band or phone bar, because someone
 * reading the privacy policy is looking for one sentence.
 */
export default function PageShell({ title, intro, children, footNote }) {
  return (
    <Layout page="legal" band={false} bar={false}>
      <div className="wrap legal">
        <h1 className="legal-h">{title}</h1>
        {intro && <p className="legal-intro">{intro}</p>}
        <div className="legal-body">{children}</div>
        {footNote && <p className="legal-foot">{footNote}</p>}
      </div>
    </Layout>
  )
}
