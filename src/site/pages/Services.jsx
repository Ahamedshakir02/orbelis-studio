import { Layout, PageHero, SectionHead, TickList } from '../ui.jsx'
import { SERVICES, PRICING } from '../content.js'

export default function Services() {
  return (
    <Layout page="services">
      <PageHero
        kicker="Services"
        title="What we build."
        lead="Three things, and a team that stays after. Every project is scoped and quoted before work starts."
      />

      <section className="wrap svcs">
        {SERVICES.map((s, i) => (
          <article key={s.n} className={`svc tone-${s.tone}`}>
            <div className="svc-txt">
              <span className="svc-n">0{i + 1}</span>
              <h2 className="svc-h">{s.n}</h2>
              <p className="svc-d">{s.d}</p>
              <p className="svc-eg">{s.eg}</p>
            </div>
            <TickList items={s.pts} tone={s.tone} className="svc-pts" />
          </article>
        ))}
      </section>

      <SectionHead title="After launch." sub="We don’t hand it over and disappear." />
      <section className="wrap after">
        <div className="after-card tone-mist">
          <h3 className="after-t">Care plan</h3>
          <p className="after-d">We keep it secure, fast and up to date, and fix what breaks.</p>
        </div>
        <div className="after-card tone-cobalt">
          <h3 className="after-t">Monthly tech team</h3>
          <p className="after-d">New features, new tools and changes when you need them, from people who already know your business.</p>
        </div>
      </section>

      <section className="wrap split">
        <h2 className="h2">How we price.</h2>
        <ol className="rows">
          {PRICING.map((p, i) => (
            <li key={p.t} className="row row-num">
              <span className="num">{i + 1}</span>
              <div className="row-grid">
                <h3 className="row-t">{p.t}</h3>
                <p className="row-d">{p.d}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </Layout>
  )
}
