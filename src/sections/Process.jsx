import Section from '../components/Section.jsx'
import { process, afterLaunch } from '../data/site.js'

/**
 * How a project runs: four steps that end at launch, then a "You decide" mark,
 * then the monthly plan on its own card.
 *
 * The break is drawn, not just written, because it is a real choice: a project
 * is finished and handed over at step 04, and staying on as the client's tech
 * team is something they pick afterwards. Shown as one equal fifth step it
 * would read as part of the deal.
 */
export default function Process() {
  return (
    <Section id="process" label="Process" title="How we work: like your own tech team." intro="Close to your business, built in small steps, and still here after launch if you want us.">
      <ol className="stagger grid gap-8 sm:grid-cols-2 md:gap-6 lg:grid-cols-4">
        {process.map((p) => (
          <li key={p.step} className="border-t border-line pt-5">
            <span className="font-mono text-xs text-muted">{p.step}</span>
            <h3 className="mt-3 text-xl font-semibold tracking-tight">{p.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">{p.body}</p>
          </li>
        ))}
      </ol>

      <p className="my-10 flex items-center gap-4 text-sm font-medium text-mist md:my-12" aria-hidden>
        <span className="h-px flex-1 bg-line" />
        <span className="rounded-full border border-line bg-surface px-4 py-1.5">You decide</span>
        <span className="h-px flex-1 bg-line" />
      </p>

      <div className="mx-auto max-w-xl rounded-[18px] border border-dashed border-muted/50 p-7 text-center">
        <p className="text-[13px] font-medium text-link">
          <span className="sr-only">After launch, you decide. </span>
          {afterLaunch.when}
        </p>
        <h3 className="mt-2 text-xl font-semibold tracking-tight">
          <span className="mr-2 font-mono text-xs font-normal text-muted">{afterLaunch.step}</span>
          {afterLaunch.title}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-muted">{afterLaunch.body}</p>
      </div>
    </Section>
  )
}
