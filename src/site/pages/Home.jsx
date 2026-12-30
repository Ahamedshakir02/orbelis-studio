import { useState } from 'react'
import { Layout, TickList, ClientCard, Kicker } from '../ui.jsx'
import { PROBLEMS, OPTIONS, STEPS, FAQS, CLIENTS } from '../content.js'

function Hero() {
  return (
    <section className="hero">
      <div className="wrap">
        <h1 className="hero-h">Your own tech team, without the hiring.</h1>
        <div className="hero-row">
          <p className="hero-lead">
            We plan, build and run the software a business runs on. Websites, apps and AI tools, for anyone, big or
            small, with the same care from the first idea to long after launch.
          </p>
          <div className="hero-btns">
            <a href="/contact" className="btn btn-cobalt btn-lg">Tell us what you need</a>
            <a href="/work" className="btn btn-line btn-lg">See what we’ve built</a>
          </div>
        </div>
      </div>
    </section>
  )
}

function Bento() {
  return (
    <section className="wrap bento-wrap" aria-label="What we build">
      <div className="bento">
        <a href="/services" className="bento-web">
          <span className="bento-t">Websites</span>
          <span className="bento-s">That bring the enquiry in, fast on any phone.</span>
          <div className="mock-browser" aria-hidden="true">
            <div className="mock-bar"><i /><i /><i /><span>safaritypingservices.com</span></div>
            <div className="mock-body">
              <div>
                <div className="mock-h">Typing and document services, done right.</div>
                <div className="mock-pills"><span>Services</span><span className="wa">WhatsApp</span></div>
              </div>
              <div className="mock-tiles"><i /><i /><i /><i className="blue" /></div>
            </div>
          </div>
        </a>
        <a href="/beatbook" className="bento-app">
          <span className="bento-t">Apps</span>
          <span className="bento-s">Built around how you already work.</span>
          <div className="mock-phone" aria-hidden="true">
            <div className="mock-phone-in">
              <div className="mp-top"><span>BeatBook</span><span className="blue">Today</span></div>
              <span className="mp-k">Collected</span>
              <span className="mp-v">₹4,820</span>
              <div className="mp-bar"><i /></div>
              <div className="mp-row"><span>KK Bakery</span><b className="due">₹860 due</b></div>
              <div className="mp-row"><span>Noor Mart</span><b className="paid">Paid</b></div>
            </div>
          </div>
        </a>
        <a href="/services" className="bento-ai">
          <span className="bento-t">AI tools</span>
          <div className="mock-chat" aria-hidden="true">
            <div className="q">Price for 200 visiting cards?</div>
            <div className="a">₹1,400, ready Thursday.</div>
            <div className="acts"><span className="send">Send</span><span>Edit</span></div>
          </div>
        </a>
        <a href="/services" className="bento-care">
          <span className="care-on"><i />All running</span>
          <span className="care-t">Care after launch</span>
        </a>
      </div>
      <p className="note">Sample screens</p>
    </section>
  )
}

function BuiltBy() {
  return (
    <section className="builtby" aria-label="Built by us">
      <div className="wrap builtby-in">
        <span className="builtby-k">Built by us</span>
        <span className="builtby-list">
          <a href="/beatbook">BeatBook</a>
          <i aria-hidden="true">●</i>
          <span>Holytouch</span>
          <i aria-hidden="true">●</i>
          <a href="https://safaritypingservices.com/" rel="noopener" target="_blank">Safari Typing Services</a>
          <i aria-hidden="true">●</i>
          <span>Sea Shark Shipping</span>
        </span>
      </div>
    </section>
  )
}

function Picker() {
  const [pick, setPick] = useState('app')
  const cur = PROBLEMS.find((p) => p.id === pick)
  return (
    <section className="wrap fix" id="fix">
      <h2 className="h2">What’s slowing the business down?</h2>
      <div className="fix-chips" role="tablist" aria-label="Pick the one that sounds like you">
        {PROBLEMS.map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            id={`tab-${p.id}`}
            aria-selected={p.id === pick}
            aria-controls="fix-panel"
            className="fix-chip"
            onClick={() => setPick(p.id)}
          >
            {p.q}
          </button>
        ))}
      </div>
      <div className={`fix-panel tone-${cur.tone}`} id="fix-panel" role="tabpanel" aria-labelledby={`tab-${cur.id}`}>
        <div className="fix-txt">
          <span className="fix-tag">{cur.tag}</span>
          <h3 className="fix-h">{cur.t}</h3>
          <p className="fix-d">{cur.d}</p>
          <a href="/contact" className="fix-cta">{cur.cta}</a>
        </div>
        <TickList items={cur.pts} tone={cur.tone} className="fix-pts" />
      </div>
    </section>
  )
}

function BeatBookBand() {
  return (
    <section className="bbband" id="work">
      <div className="wrap bbband-in">
        <div className="bbband-txt">
          <Kicker tone="ink">Our own product</Kicker>
          <h2 className="bbband-h">BeatBook</h2>
          <p className="bbband-p">
            Sales on the road, without the bill book. Staff bill shops from their phone and collect dues. The owner
            sees every shop and every rupee, the same day.
          </p>
          <div className="chips">
            <span>Works offline</span>
            <span>Dues reminders on WhatsApp</span>
            <span>English and Malayalam</span>
          </div>
          <a href="/beatbook" className="btn btn-ink btn-lg">See BeatBook</a>
        </div>
        <div className="bbart" aria-hidden="true">
          <div className="bbart-book">
            <span className="k">Old way</span>
            <span className="t">Bill book</span>
            <div className="lines">KK Bakery ... 860?<br />Noor ... paid (check)<br />Fathima ... 1240</div>
          </div>
          <div className="bbart-phone">
            <div className="in">
              <span className="k">Bill · KK Bakery</span>
              <div className="r"><span>Milk bread × 20</span><span>₹600</span></div>
              <div className="r"><span>Rusk × 10</span><span>₹450</span></div>
              <div className="r"><span>Cake slice × 12</span><span>₹360</span></div>
              <div className="r tot"><span>Total</span><span>₹1,410</span></div>
              <div className="pay"><span>Cash</span><span className="upi">UPI</span></div>
            </div>
          </div>
          <span className="bbart-note">Sample screens</span>
        </div>
      </div>
    </section>
  )
}

function Clients() {
  return (
    <section className="wrap clients-sec">
      <div className="shead shead-flush">
        <h2 className="h2">And for our clients.</h2>
        <p className="shead-sub">Businesses in India and the UAE.</p>
      </div>
      <div className="clients swipe">
        {CLIENTS.map((c) => <ClientCard key={c.n} c={c} />)}
      </div>
      <p className="note swipe-note">Swipe for more work</p>
    </section>
  )
}

function How() {
  return (
    <section className="wrap how-sec" id="how">
      <div className="how">
        <h2 className="h2 how-h">The team you’d hire, without hiring it.</h2>
        <div className="opts">
          {OPTIONS.map((o) => (
            <div key={o.k} className={`opt${o.ours ? ' opt-ours' : ''}`}>
              <span className="opt-k">{o.k}</span>
              <div className="opt-t">{o.t}</div>
              <ul className="opt-rows">
                {o.rows.map((r) => (
                  <li key={r}>
                    <span className="opt-i" aria-hidden="true">{o.ours ? '✓' : '–'}</span>
                    {r}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <ol className="steps">
          {STEPS.map((s, i) => (
            <li key={s.t}>
              <span className="num">{i + 1}</span>
              <span className="steps-t">{s.t}</span>
              <span className="steps-d">{s.d}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

export function Faq({ items = FAQS, title = 'Straight answers.', className = '' }) {
  const [open, setOpen] = useState(0)
  return (
    <section className={`wrap faq ${className}`} id="faq">
      <h2 className="h2">{title}</h2>
      <div className="faq-list">
        {items.map((f, i) => {
          const on = open === i
          return (
            <div key={f.q} className="faq-item">
              <h3>
                <button
                  type="button"
                  className="faq-q"
                  aria-expanded={on}
                  aria-controls={`faq-a-${i}`}
                  onClick={() => setOpen(on ? -1 : i)}
                >
                  {f.q}
                  <span className={`faq-sign${on ? ' on' : ''}`} aria-hidden="true">{on ? '−' : '+'}</span>
                </button>
              </h3>
              <div id={`faq-a-${i}`} className="faq-a" hidden={!on}>{f.a}</div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

export default function Home() {
  return (
    <Layout page="home">
      <Hero />
      <Bento />
      <BuiltBy />
      <Picker />
      <BeatBookBand />
      <Clients />
      <How />
      <Faq />
    </Layout>
  )
}
