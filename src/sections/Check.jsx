import { useEffect, useRef, useState } from 'react'
import Section from '../components/Section.jsx'
import { WhatsAppIcon } from '../components/WhatsApp.jsx'
import { check, checkWhatsappHref } from '../data/site.js'

const QUESTIONS = check.questions
/** How far a card has to be dragged, in px, before it counts as an answer. */
const SWIPE = 90
/** How long a card takes to leave, in ms. Matches the transition below. */
const LEAVE_MS = 240

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/**
 * The 1-minute check: six yes-or-no cards, one at a time, then what would
 * help with each yes and one button that carries those yeses into WhatsApp.
 *
 * Answer with the buttons, or drag the card right for yes and left for no.
 * The buttons are the real control; the drag is a shortcut for thumbs, so the
 * check works the same with a keyboard or a screen reader.
 *
 * Nothing is stored or sent from here. The result only builds the text of the
 * visitor's own WhatsApp message (checkWhatsappHref in site.js).
 */
export default function Check() {
  /** One entry per answered card, in order: true for yes. */
  const [answers, setAnswers] = useState([])
  /** The answer whose card is on its way out, or null while it sits still. */
  const [leaving, setLeaving] = useState(null)
  const [drag, setDrag] = useState(0)
  const start = useRef(null)
  const timer = useRef(null)
  const resultHeading = useRef(null)
  const deck = useRef(null)

  const at = answers.length
  const done = at >= QUESTIONS.length
  const yesIds = QUESTIONS.filter((_, i) => answers[i]).map((q) => q.id)

  useEffect(() => () => clearTimeout(timer.current), [])

  // When the result appears, move focus to its heading so a keyboard or
  // screen-reader user lands on it rather than on a button that has gone.
  useEffect(() => {
    if (done) resultHeading.current?.focus({ preventScroll: true })
  }, [done])

  function answer(yes) {
    if (leaving !== null || done) return
    setDrag(0)
    if (reducedMotion()) {
      setAnswers((a) => [...a, yes])
      return
    }
    setLeaving(yes)
    timer.current = setTimeout(() => {
      setAnswers((a) => [...a, yes])
      setLeaving(null)
    }, LEAVE_MS)
  }

  function back() {
    if (leaving !== null) return
    setAnswers((a) => a.slice(0, -1))
  }

  function restart() {
    setAnswers([])
    // Back to the first card, and to the top of the deck on a phone.
    requestAnimationFrame(() => deck.current?.querySelector('button')?.focus({ preventScroll: true }))
  }

  const onPointerDown = (e) => {
    if (leaving !== null) return
    start.current = e.clientX
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  const onPointerMove = (e) => {
    if (start.current === null) return
    setDrag(e.clientX - start.current)
  }
  const onPointerUp = () => {
    if (start.current === null) return
    start.current = null
    if (drag > SWIPE) answer(true)
    else if (drag < -SWIPE) answer(false)
    else setDrag(0)
  }

  return (
    <Section id="check" label="1-minute check" title={check.title} intro={check.intro} width="narrow">
      <div ref={deck} className="mx-auto max-w-[520px]">
        {!done ? (
          <>
            {/* Progress: a bar for the eye, the words for everyone. */}
            <div className="mb-5 flex items-center gap-4">
              <div className="h-1 flex-1 overflow-hidden rounded-full bg-line" aria-hidden>
                <div className="h-full rounded-full bg-brass transition-[width] duration-300" style={{ width: `${(at / QUESTIONS.length) * 100}%` }} />
              </div>
              <p className="font-mono text-xs text-muted" aria-live="polite">
                {at + 1} of {QUESTIONS.length}
              </p>
            </div>

            <div className="relative h-[260px] select-none md:h-[280px]">
              {/* The next two cards, peeking out underneath. */}
              {QUESTIONS.slice(at + 1, at + 3).map((q, i) => (
                <div
                  key={q.id}
                  aria-hidden
                  className="absolute inset-0 rounded-[22px] border border-line bg-surface"
                  style={{ transform: `translateY(${(i + 1) * 12}px) scale(${1 - (i + 1) * 0.05})`, zIndex: 2 - i, opacity: 1 - (i + 1) * 0.25 }}
                />
              ))}

              <div
                key={QUESTIONS[at].id}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                className="absolute inset-0 z-10 flex cursor-grab touch-pan-y flex-col justify-between rounded-[22px] border border-line bg-raised p-7 active:cursor-grabbing md:p-9"
                style={{
                  transform:
                    leaving !== null
                      ? `translateX(${leaving ? 120 : -120}%) rotate(${leaving ? 12 : -12}deg)`
                      : `translateX(${drag}px) rotate(${drag / 22}deg)`,
                  opacity: leaving !== null ? 0 : 1,
                  transition: start.current !== null ? 'none' : `transform ${LEAVE_MS}ms ease-out, opacity ${LEAVE_MS}ms ease-out`,
                }}
              >
                <span className="font-mono text-xs text-muted">{String(at + 1).padStart(2, '0')}</span>
                <p className="text-[22px] font-semibold leading-snug tracking-tight [text-wrap:balance] md:text-[26px]">
                  {QUESTIONS[at].question}
                </p>
                {/* What the drag means, shown as the card tilts. */}
                <p className="flex justify-between text-[13px] font-medium text-muted" aria-hidden>
                  <span style={{ opacity: drag < -20 ? 1 : 0.45 }}>← No</span>
                  <span style={{ opacity: drag > 20 ? 1 : 0.45 }}>Yes →</span>
                </p>
              </div>
            </div>

            <div className="mt-8 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => answer(false)}
                className="h-12 rounded-full border border-line bg-surface text-[17px] font-medium transition hover:border-muted active:scale-[0.97]"
              >
                No
              </button>
              <button
                type="button"
                onClick={() => answer(true)}
                className="h-12 rounded-full bg-action text-[17px] font-medium text-onaction transition hover:bg-actionhover active:scale-[0.97]"
              >
                Yes
              </button>
            </div>

            <div className="mt-4 flex min-h-[24px] items-center justify-between text-sm text-muted">
              {at > 0 ? (
                <button type="button" onClick={back} className="underline-offset-4 hover:text-mist hover:underline">
                  ← Previous question
                </button>
              ) : (
                <span />
              )}
              <span className="hidden sm:inline">You can also swipe the card.</span>
            </div>
          </>
        ) : (
          <Result yesIds={yesIds} headingRef={resultHeading} onRestart={restart} />
        )}
      </div>
    </Section>
  )
}

function Result({ yesIds, headingRef, onRestart }) {
  const yes = QUESTIONS.filter((q) => yesIds.includes(q.id))
  const href = checkWhatsappHref(yesIds)

  return (
    <div className="rounded-[22px] border border-line bg-surface p-7 md:p-9">
      <p className="font-mono text-xs text-muted">Your result</p>
      <h3 ref={headingRef} tabIndex={-1} className="mt-3 text-2xl font-semibold leading-snug tracking-tight focus:outline-none md:text-[28px]">
        {yes.length === 0
          ? 'None of these is slowing you down.'
          : `${yes.length} of ${QUESTIONS.length} sound like your week.`}
      </h3>
      <p className="mt-3 text-[15px] leading-relaxed text-muted">
        {yes.length === 0
          ? 'Good news. If there is an idea you want built or a different problem, tell us about it.'
          : yes.length >= 3
            ? 'That is a lot of time going to work that could run on its own. Here is what would help with each:'
            : 'Here is what would help:'}
      </p>

      {yes.length > 0 && (
        <ul className="mt-6 space-y-4">
          {yes.map((q) => (
            <li key={q.id} className="border-t border-line pt-4">
              <p className="text-[15px] text-muted">{q.said}</p>
              <p className="mt-1 flex gap-2.5 text-[16px] font-medium leading-snug">
                <span className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-brass" aria-hidden />
                {q.fits}
              </p>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-8 flex flex-col gap-3">
        {href && (
          <a
            href={href}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex h-12 flex-1 items-center justify-center gap-2.5 rounded-full bg-action px-6 text-[16px] font-medium text-onaction transition hover:bg-actionhover active:scale-[0.97]"
          >
            <WhatsAppIcon size={20} />
            {yes.length ? 'Send my answers on WhatsApp' : 'Message us on WhatsApp'}
          </a>
        )}
        <a
          href="#contact"
          className="inline-flex h-12 flex-1 items-center justify-center rounded-full border border-link px-6 text-[16px] text-link transition hover:bg-link/10 active:scale-[0.97]"
        >
          Book a free consultation
        </a>
      </div>
      <p className="mt-4 text-[13px] leading-relaxed text-muted">
        {yes.length ? 'Your answers are written into the message for you. Nothing is sent until you press send.' : 'Nothing you tapped is stored.'}{' '}
        <button type="button" onClick={onRestart} className="text-link underline-offset-4 hover:underline">
          Start again
        </button>
      </p>
    </div>
  )
}
