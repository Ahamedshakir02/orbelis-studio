import { useState } from 'react'
import { Layout, PageHero } from '../ui.jsx'
import { NEEDS, NEXT, WA_HELLO, waText, EMAIL, PHONE } from '../content.js'

/**
 * The form doesn't post anywhere: it writes the message for the visitor and
 * opens WhatsApp with it filled in, so they press send in their own app and
 * we reply from ours. Nothing is stored on this site.
 */
function WriteIt() {
  const [name, setName] = useState('')
  const [biz, setBiz] = useState('')
  const [need, setNeed] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const send = (e) => {
    e.preventDefault()
    if (msg.trim().length < 8) {
      setErr('Tell us a sentence or two about it, so we can reply properly.')
      return
    }
    setErr('')
    const lines = [
      'Hi Orbelis,',
      name.trim() && `I'm ${name.trim()}${biz.trim() ? ` from ${biz.trim()}` : ''}.`,
      !name.trim() && biz.trim() && `This is ${biz.trim()}.`,
      need && `We need: ${need.toLowerCase()}.`,
      msg.trim(),
    ].filter(Boolean)
    window.open(waText(lines.join('\n')), '_blank', 'noopener')
  }

  return (
    <form className="form" onSubmit={send} noValidate>
      <h2 className="form-h">Or write it here</h2>
      <div className="form-two">
        <label className="field">
          <span>Your name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Name" />
        </label>
        <label className="field">
          <span>Business</span>
          <input value={biz} onChange={(e) => setBiz(e.target.value)} autoComplete="organization" placeholder="Business name" />
        </label>
      </div>
      <fieldset className="field">
        <legend>What do you need?</legend>
        <div className="form-chips">
          {NEEDS.map((n) => (
            <label key={n} className={`form-chip${need === n ? ' on' : ''}`}>
              <input type="radio" name="need" value={n} checked={need === n} onChange={() => setNeed(n)} />
              {n}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="field">
        <span>What’s slowing the business down?</span>
        <textarea
          rows={4}
          value={msg}
          onChange={(e) => setMsg(e.target.value)}
          placeholder="For example: we take orders on WhatsApp and lose track of who has paid."
          aria-invalid={err ? 'true' : undefined}
          aria-describedby={err ? 'form-err' : undefined}
        />
      </label>
      {err && <p className="form-err" id="form-err" role="alert">{err}</p>}
      <div className="form-send">
        <button type="submit" className="btn btn-cobalt btn-lg">Send on WhatsApp</button>
        <span className="note">Opens WhatsApp with your message filled in.</span>
      </div>
    </form>
  )
}

export default function Contact() {
  return (
    <Layout page="contact" band={false} bar={false}>
      <PageHero
        kicker="Contact"
        title="Tell us what you need."
        lead="In plain words. We’ll come back with what we’d build first and a clear quote."
        actions={false}
      />
      <section className="wrap contact">
        <div className="contact-side">
          <a href={WA_HELLO} data-wa="contact" className="cbig tone-sun">
            <span className="cbig-k">WhatsApp, fastest</span>
            <span className="cbig-v">{PHONE}</span>
          </a>
          <a href={`mailto:${EMAIL}`} className="cbig tone-cobalt">
            <span className="cbig-k">Email</span>
            <span className="cbig-v">{EMAIL}</span>
          </a>
          <div className="next">
            <h2 className="next-h">What happens next</h2>
            <ol>
              {NEXT.map((n, i) => (
                <li key={n.t}>
                  <span className="num">{i + 1}</span>
                  <div>
                    <h3 className="next-t">{n.t}</h3>
                    <p className="next-d">{n.d}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
        <WriteIt />
      </section>
    </Layout>
  )
}
