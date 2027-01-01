import { Layout, PageHero, SectionHead, ClientCard, TickList, Kicker } from '../ui.jsx'
import { CLIENTS, FILM, PROMISES } from '../content.js'

export default function Work() {
  return (
    <Layout page="work">
      <PageHero
        kicker="Work"
        title="What we’ve built."
        lead="Websites and apps for businesses in India and the UAE, and one product of our own."
      />

      <section className="wrap">
        <article className="case">
          <div className="case-txt">
            <span className="status status-wip">In progress</span>
            <h2 className="case-h">Sea Shark Shipping</h2>
            <p className="case-p">
              An eight-page website for a ship agency on the UAE east coast: ship agency, marine survey and underwater
              services.
            </p>
            <TickList
              tone="navy"
              className="case-pts"
              items={[
                'Every page written around what ship owners ask first',
                'A page for each service, the water barge and the ports',
                'WhatsApp one tap away on every page',
              ]}
            />
          </div>
          <div className="case-art">
            <img className="case-desk" src="/img/ss-desk.webp" alt="Sea Shark Shipping home page on a computer" width="1440" height="1000" loading="lazy" />
            <div className="case-phone">
              <img src="/img/ss-phone-crop.webp" alt="Sea Shark Shipping home page on a phone" width="390" height="608" loading="lazy" />
            </div>
          </div>
        </article>

        <article className="case case-flip">
          <div className="case-txt">
            <span className="status status-live">Live</span>
            <h2 className="case-h">Safari Typing Services</h2>
            <p className="case-p">
              A website for a typing and document services centre in Ajman: visas, Emirates ID, attestation and business
              set-up.
            </p>
            <TickList
              tone="navy"
              className="case-pts"
              items={[
                'Every service laid out in plain words',
                'Call and WhatsApp one tap away',
                'Fast and clear on any phone',
              ]}
            />
            <a className="client-url case-url" href="https://safaritypingservices.com/" rel="noopener" target="_blank">safaritypingservices.com</a>
          </div>
          <div className="case-art case-art-st">
            <img className="case-desk" src="/img/st-desk.webp" alt="Safari Typing Services home page on a computer" width="1440" height="1000" loading="lazy" />
            <div className="case-phone">
              <img src="/img/st-phone-crop.webp" alt="Safari Typing Services home page on a phone" width="390" height="608" loading="lazy" />
            </div>
          </div>
        </article>

        <article className="case case-ht">
          <div className="case-txt">
            <span className="status status-wip">In progress</span>
            <h2 className="case-h">Holytouch</h2>
            <p className="case-p">
              A website for a construction and design company in Kerala: homes taken from first plan to handover.
            </p>
            <TickList
              tone="navy"
              className="case-pts"
              items={[
                'Design, planning and building, each explained',
                'Projects shown with large photos',
                'A call or a message one tap away',
              ]}
            />
          </div>
          <div className="case-art">
            <img className="case-desk" src="/img/ht-desk.webp" alt="Holytouch home page on a computer" width="1440" height="1000" loading="lazy" />
            <div className="case-phone">
              <img src="/img/ht-phone-crop.webp" alt="Holytouch home page on a phone" width="390" height="608" loading="lazy" />
            </div>
          </div>
        </article>
      </section>

      <section className="bbwork">
        <div className="wrap bbwork-in">
          <div>
            <Kicker tone="ink">Our own product</Kicker>
            <h2 className="bbwork-h">BeatBook</h2>
            <p className="bbwork-p">Billing and dues for distributors with staff on daily routes. Works on the Android phones your staff already use, even with no signal.</p>
            <TickList
              tone="sun"
              className="bbwork-pts"
              items={['Bills in a few taps, printed or sent on WhatsApp', 'The owner sees sales, cash, UPI and who owes', 'Dues reminders on WhatsApp']}
            />
            <a href="/beatbook" className="btn btn-ink btn-lg">See how BeatBook works</a>
          </div>
          <div className="bbwork-shots swipe">
            {FILM.slice(0, 4).map((x) => (
              <div key={x.f} className="shot">
                <img src={`/img/${x.f}.webp`} alt={`BeatBook: ${x.s}`} width="390" height="608" loading="lazy" />
              </div>
            ))}
          </div>
        </div>
      </section>

      <SectionHead title="Client websites." sub="Businesses in India and the UAE." />
      <div className="wrap">
        <div className="clients swipe">
          {CLIENTS.map((c) => <ClientCard key={c.n} c={c} />)}
        </div>
        <p className="note swipe-note">Swipe for more work</p>
      </div>

      <section className="wrap promise-sec">
        <div className="promise">
          <h2 className="h2">What every project gets.</h2>
          <TickList items={PROMISES} tone="cobalt" className="promise-pts" />
        </div>
      </section>
    </Layout>
  )
}
