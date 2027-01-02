import { useEffect, useState } from 'react'
import ConsentBanner from '../components/ConsentBanner.jsx'
import { NAV, WA, WA_HELLO, EMAIL, PHONE, SOCIAL, FILM } from './content.js'

/** The logo is the name: "Orbelis" with a sun-yellow full stop. */
export function Wordmark({ className = '' }) {
  return (
    <span className={`wm ${className}`}>
      orbelis<span className="wm-dot">.</span>
    </span>
  )
}

export function Tick({ fg = '#0E0F12', bg = '#FFC933', size = 20 }) {
  return (
    <svg className="tick" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill={fg} />
      <path d="M7.5 12.5l3 2.8L16.5 9" fill="none" stroke={bg} strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  )
}

/* Tick colours for each coloured surface: circle, then check. */
export const TICKS = {
  cobalt: ['#FFC933', '#0E0F12'],
  sun: ['#0E0F12', '#FFC933'],
  ink: ['#FFC933', '#0E0F12'],
  mist: ['#2A45FF', '#FFFFFF'],
  white: ['#2A45FF', '#FFFFFF'],
  navy: ['#FFC933', '#0E0F12'],
}

export function TickList({ items, tone, className = '' }) {
  const [fg, bg] = TICKS[tone] || TICKS.mist
  return (
    <ul className={`ticks ticks-${tone} ${className}`}>
      {items.map((t) => (
        <li key={t}>
          <Tick fg={fg} bg={bg} />
          <span>{t}</span>
        </li>
      ))}
    </ul>
  )
}

function WhatsAppIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 20l1.3-4A8 8 0 1 1 8 18.8L4 20z" fill="none" stroke="#06331A" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  )
}

export function Header({ page }) {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])

  useEffect(() => {
    if (!open) return
    const esc = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', esc)
    document.documentElement.classList.add('menu-open')
    return () => {
      document.removeEventListener('keydown', esc)
      document.documentElement.classList.remove('menu-open')
    }
  }, [open])

  return (
    <header className={`top${scrolled ? ' is-scrolled' : ''}`}>
      <div className="wrap top-in">
        <a href="/" className="top-logo" aria-label="Orbelis home">
          <Wordmark />
        </a>
        <nav className="top-nav" aria-label="Main">
          {NAV.map((n) => (
            <a key={n.key} href={n.href} aria-current={page === n.key ? 'page' : undefined}>
              {n.label}
            </a>
          ))}
        </nav>
        <a href="/contact" className="btn btn-ink top-cta">
          Tell us what you need
        </a>
        <button
          type="button"
          className="top-menu"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          aria-controls="menu"
          onClick={() => setOpen((o) => !o)}
        >
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
            {open ? (
              <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />
            ) : (
              <path d="M3 6h14M3 14h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />
            )}
          </svg>
        </button>
      </div>
      <div id="menu" className="menu" hidden={!open}>
        <nav className="wrap menu-in" aria-label="Menu">
          <a href="/" aria-current={page === 'home' ? 'page' : undefined}>Home</a>
          {NAV.map((n) => (
            <a key={n.key} href={n.href} aria-current={page === n.key ? 'page' : undefined}>
              {n.label}
            </a>
          ))}
          <a href="/contact" aria-current={page === 'contact' ? 'page' : undefined}>Contact</a>
          <div className="menu-actions">
            <a href="/contact" className="btn btn-cobalt">Tell us what you need</a>
            <a href={WA_HELLO} data-wa="header" className="btn btn-line">WhatsApp</a>
          </div>
        </nav>
      </div>
    </header>
  )
}

/**
 * On phones the main action and WhatsApp sit in a bar at the bottom of the
 * screen, where the thumb is. Hidden on larger screens and on the contact page.
 */
export function PhoneBar() {
  return (
    <div className="pbar" role="region" aria-label="Quick contact">
      <a href="/contact" className="pbar-main">Tell us what you need</a>
      <a href={WA_HELLO} data-wa="bar" className="pbar-wa" aria-label="WhatsApp us">
        <WhatsAppIcon />
      </a>
    </div>
  )
}

export function FooterLine() {
  return (
    <div className="foot">
      <div className="wrap foot-in">
        <Wordmark className="wm-foot" />
        <span>Based in Edappal, Kerala. Clients in India and the UAE.</span>
        <span className="foot-links">
          {SOCIAL.map((s, i) => (
            <span key={s.label}>
              {i > 0 && ' · '}
              <a href={s.href} rel="noopener" target="_blank">{s.label === 'Instagram' ? 'Instagram @orbelis.co' : s.label}</a>
            </span>
          ))}
          {' · '}
          <a href="/privacy">Privacy</a>
          {' · '}
          <a href="/terms">Terms</a>
        </span>
      </div>
    </div>
  )
}

/** The dark "Tell us what you need" band with the sun, and the footer. */
export function ContactBand() {
  return (
    <footer className="band" id="contact">
      <span className="band-sun" aria-hidden="true" />
      <div className="wrap band-in">
        <h2 className="band-h">Tell us what you need.</h2>
        <p className="band-p">In plain words, on WhatsApp or email. We’ll come back with what we’d build first and a clear quote.</p>
        <div className="band-btns">
          <a href={WA_HELLO} data-wa="cta" className="btn btn-sun btn-lg">WhatsApp {PHONE}</a>
          <a href={`mailto:${EMAIL}`} className="btn btn-wline btn-lg">{EMAIL}</a>
        </div>
      </div>
      <FooterLine />
    </footer>
  )
}

export function Kicker({ children, tone = 'mist' }) {
  return <span className={`kicker kicker-${tone}`}>{children}</span>
}

export function PageHero({ kicker, title, lead, actions = true }) {
  return (
    <section className="phero">
      <span className="phero-sun" aria-hidden="true" />
      <div className="wrap phero-in">
        <Kicker>{kicker}</Kicker>
        <h1 className="phero-h">{title}</h1>
        <div className="phero-row">
          <p className="phero-lead">{lead}</p>
          {actions && (
            <div className="phero-btns">
              <a href="/contact" className="btn btn-cobalt btn-lg">Tell us what you need</a>
              <a href={WA_HELLO} data-wa="hero" className="btn btn-line btn-lg">WhatsApp</a>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

export function SectionHead({ title, sub, id }) {
  return (
    <div className="wrap shead" id={id}>
      <h2 className="h2">{title}</h2>
      {sub && <p className="shead-sub">{sub}</p>}
    </div>
  )
}

/** A client tile: a real screenshot where we have one, a drawn tile otherwise. */
export function ClientCard({ c }) {
  return (
    <article className="client">
      {c.img ? (
        <div className="client-art">
          <img src={c.img} alt={c.imgAlt} loading="lazy" width="1440" height="1000" />
        </div>
      ) : (
        <div className="client-art client-art-drawn" aria-hidden="true" style={{ background: c.art.bg }}>
          <i style={{ width: '74%', background: c.art.fg }} />
          <i style={{ width: '50%', background: c.art.fg }} />
          <b style={{ background: c.art.acc }} />
        </div>
      )}
      <div className="client-row">
        <div className="client-txt">
          <h3 className="client-n">{c.n}</h3>
          <span className="client-d">{c.d}</span>
          <span className="client-w">{c.w}</span>
          {c.url && (
            <a className="client-url" href={c.url} rel="noopener" target="_blank">{c.host}</a>
          )}
        </div>
        {c.st && <span className={`status status-${c.st === 'Live' ? 'live' : 'wip'}`}>{c.st}</span>}
      </div>
    </article>
  )
}

/** A phone frame whose screens change by themselves, CSS only. */
export function PhoneFilm({ className = '' }) {
  return (
    <div className={`film ${className}`}>
      <div className="film-screen cy">
        {FILM.map((x, i) => (
          <img key={x.f} src={`/img/${x.f}.webp`} alt={i === 0 ? 'BeatBook on a phone: ' + x.s : ''} width="390" height="844" />
        ))}
      </div>
    </div>
  )
}

export function FilmSteps() {
  return (
    <ol className="fsteps cyl">
      {FILM.map((x) => (
        <li key={x.f}>
          <span className="fsteps-k">{x.t}</span>
          <span className="fsteps-s">{x.s}</span>
          <i />
        </li>
      ))}
    </ol>
  )
}

export function Layout({ page, children, bar = true, band = true }) {
  return (
    <>
      <a href="#main" className="skip">Skip to content</a>
      <Header page={page} />
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      {band ? <ContactBand /> : <footer className="band band-plain"><FooterLine /></footer>}
      {bar && <PhoneBar />}
      <ConsentBanner />
    </>
  )
}
