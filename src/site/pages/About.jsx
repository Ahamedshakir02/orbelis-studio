import { Layout, PageHero, SectionHead } from '../ui.jsx'
import { BELIEFS, WHERE, HOW_WE_WORK } from '../content.js'

export default function About() {
  return (
    <Layout page="about">
      <PageHero
        kicker="About"
        title="About Orbelis."
        lead="A tech team for businesses that need one, but don’t want to hire one."
      />

      <section className="wrap">
        <p className="statement">
          Most businesses know what would help them grow. What they lack is <mark>the team to build it.</mark> We learn
          how your business runs, then build what fits.
        </p>
      </section>

      <section className="wrap beliefs">
        {BELIEFS.map((b) => (
          <div key={b.t} className={`belief tone-${b.tone}`}>
            <h3 className="belief-t">{b.t}</h3>
            <p className="belief-d">{b.d}</p>
          </div>
        ))}
      </section>

      <SectionHead title="Where we are." />
      <section className="wrap where">
        {WHERE.map((w) => (
          <div key={w.k} className="where-card">
            <span className="where-k">{w.k}</span>
            <span className="where-v">{w.v}</span>
          </div>
        ))}
      </section>

      <section className="wrap split">
        <h2 className="h2">How we work.</h2>
        <ul className="rows">
          {HOW_WE_WORK.map((h) => (
            <li key={h.t} className="row">
              <div className="row-grid">
                <h3 className="row-t">{h.t}</h3>
                <p className="row-d">{h.d}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </Layout>
  )
}
