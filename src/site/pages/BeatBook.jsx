import { Layout, SectionHead, Kicker, PhoneFilm, FilmSteps } from '../ui.jsx'
import { DAY, BB_FEATURES, BB_WHO, BB_TRY } from '../content.js'
import { Faq } from './Home.jsx'

// Same answers as the earlier BeatBook page, which match what the app does today.
const BB_FAQS = [
  { q: 'Do my staff need a new phone?', a: 'No. BeatBook runs on the Android phones they already use, in the browser or installed like an app.' },
  { q: 'What happens when there is no network?', a: 'Billing works fully offline. Bills are kept on the phone and sync on their own when the phone gets signal.' },
  { q: 'Can staff change or delete a bill?', a: 'No. A wrong bill is cancelled with a reason, and you see every cancellation. Nothing disappears quietly.' },
  { q: 'Who owns the data?', a: 'You do. Your shops, bills and dues are yours, and you can download them at any time.' },
  { q: 'What does it cost?', a: 'A simple monthly plan, priced by how many staff phones you run. Message us with your number of routes and we will tell you the exact amount.' },
]

export default function BeatBook() {
  return (
    <Layout page="beatbook">
      <section className="bbhero">
        <div className="wrap bbhero-in">
          <div className="bbhero-txt">
            <Kicker tone="ink">Our own product · App</Kicker>
            <h1 className="bbhero-h">BeatBook</h1>
            <p className="bbhero-p">
              Sales on the road, without the bill book. Staff bill shops from their phone. The owner sees every shop
              and every rupee, the same day.
            </p>
            <a href={BB_TRY} className="btn btn-ink btn-lg">Try it on one route</a>
          </div>
          <PhoneFilm className="bbhero-film" />
          <div className="bbhero-steps">
            <FilmSteps />
            <p className="note note-sun">Plays by itself · real screens, sample data</p>
          </div>
        </div>
      </section>

      <section className="wrap bbfilm-sec" aria-labelledby="bbfilm-h">
        <div className="bbfilm">
          <div className="bbfilm-txt">
            <Kicker tone="ink">The film · 41 seconds</Kicker>
            <h2 className="h2 bbfilm-h" id="bbfilm-h">BeatBook, start to finish.</h2>
            <p className="split-p">
              One day on the route in under a minute: billing a shop, taking cash or UPI, closing the day and the
              owner’s evening check. Real screens with sample data, and the words are on screen, so it works with the
              sound off.
            </p>
            <a href={BB_TRY} className="btn btn-ink btn-lg">Try it on one route</a>
          </div>
          <video
            className="bbfilm-vid"
            src="/video/beatbook-film.mp4"
            poster="/video/beatbook-film-poster.webp"
            width="720"
            height="1280"
            controls
            playsInline
            preload="none"
            aria-label="BeatBook film: a day on the route, shown on real app screens with sample data"
          />
        </div>
      </section>

      <SectionHead title="A day on the route." sub="From the first shop in the morning to the owner’s evening check." />
      <div className="wrap">
        <div className="day swipe">
          {DAY.map((d) => (
            <div key={d.f} className="day-card">
              <div className="shot">
                <img src={`/img/${d.f}.webp`} alt="" width="390" height="844" loading="lazy" />
              </div>
              <h3 className="day-t">{d.t}</h3>
              <p className="day-d">{d.d}</p>
            </div>
          ))}
        </div>
        <p className="note swipe-note">Swipe through the day</p>
      </div>

      <section className="wrap feats">
        {BB_FEATURES.map((f) => (
          <div key={f.t} className={`feat tone-${f.tone}`}>
            <h3 className="feat-t">{f.t}</h3>
            <p className="feat-d">{f.d}</p>
          </div>
        ))}
      </section>

      <section className="wrap split">
        <h2 className="h2">Who it’s for.</h2>
        <div>
          <p className="split-p">Distributors whose staff visit shops every day: bakery products, snacks, dairy, stationery, anything sold on a route.</p>
          <div className="chips chips-mist">
            {BB_WHO.map((t) => <span key={t}>{t}</span>)}
          </div>
        </div>
      </section>

      <Faq items={BB_FAQS} title="Questions." className="faq-standalone" />
    </Layout>
  )
}
