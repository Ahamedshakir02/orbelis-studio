import PageShell from './PageShell.jsx'
import { privacy, terms, notFound, lastUpdated } from '../data/legal.js'
import { brand } from '../data/site.js'

/**
 * The secondary pages, by name. Shared by the browser entry (src/legal.jsx)
 * and the build-time prerender (src/entry-server.jsx), so the HTML a crawler
 * reads and the page a visitor sees are the same tree.
 */
export function legalView(page) {
  return page === 'privacy' ? <Legal doc={privacy} />
    : page === 'terms' ? <Legal doc={terms} />
    : <NotFound />
}

function Legal({ doc }) {
  return (
    <PageShell title={doc.title} intro={doc.intro} footNote={`Last updated ${lastUpdated}`}>
      {doc.sections.map((s) => (
        <section key={s.h}>
          <h2>{s.h}</h2>
          {s.p.map((para, i) => (
            <p key={i}>{para}</p>
          ))}
        </section>
      ))}
    </PageShell>
  )
}

function NotFound() {
  const links = [
    { href: '/work', label: 'What we’ve built' },
    { href: '/services', label: 'What we build' },
    { href: '/beatbook', label: 'BeatBook' },
    { href: '/contact', label: 'Tell us what you need' },
  ]

  return (
    <PageShell title={notFound.title} intro={notFound.intro}>
      <section>
        <h2>Where you were probably going</h2>
        <ul className="rows" style={{ marginTop: '1.5rem' }}>
          {links.map((l) => (
            <li key={l.href} className="row">
              <a href={l.href} className="row-t" style={{ flex: 1, display: 'flex', justifyContent: 'space-between', textDecoration: 'none', color: 'inherit' }}>
                {l.label}
                <span aria-hidden="true">→</span>
              </a>
            </li>
          ))}
        </ul>
        <p>
          If a link brought you here, telling us where it was is genuinely useful:{' '}
          <a href={'mailto:' + brand.email}>{brand.email}</a>.
        </p>
      </section>
    </PageShell>
  )
}
