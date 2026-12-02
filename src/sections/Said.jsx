import Section from '../components/Section.jsx'
import { said } from '../data/site.js'

/**
 * "The problem you see is rarely the whole problem": what an owner says, what
 * is usually underneath, and what we would build.
 *
 * The step down and back up is the idea, so it is in the layout: the quote
 * sits high, what is underneath sits a level lower on a darker card, and the
 * fix comes back up. On a phone the three stack, and the indent does the same
 * job as the drop.
 *
 * These are patterns, not client stories (see `said` in site.js).
 */
export default function Said() {
  return (
    <Section id="underneath" label="Underneath" title={said.title} intro={said.intro}>
      <ol className="stagger grid gap-5 md:grid-cols-2 md:gap-6">
        {said.items.map((item, i) => (
          <li key={item.said} className="lift rounded-[22px] border border-line bg-surface p-6 md:p-7">
            <span className="font-mono text-xs text-muted">{String(i + 1).padStart(2, '0')}</span>

            {/* What is said: a speech bubble, with its tail. */}
            <div className="mt-4 w-fit max-w-full rounded-[18px] rounded-bl-[4px] bg-raised px-5 py-3.5">
              <p className="text-[19px] font-semibold leading-snug tracking-tight">{item.said}</p>
            </div>

            {/* What is underneath: one level down. */}
            <div className="ml-5 mt-4 border-l-2 border-dashed border-line pl-5">
              <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-muted">Underneath</p>
              <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{item.under}</p>
            </div>

            {/* What fixes it: back up, in the accent. */}
            <div className="mt-4 rounded-[14px] border border-brass/40 bg-brass/[0.07] px-5 py-4">
              <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-link">What we would build</p>
              <p className="mt-1.5 text-[15px] font-medium leading-relaxed">{item.build}</p>
            </div>
          </li>
        ))}
      </ol>
    </Section>
  )
}
