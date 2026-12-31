/**
 * Export the company profile to public/orbelis-profile.pdf.
 *
 * The brochure is generated from src/data/site.js rather than laid out by hand,
 * for the same reason the assistant and the structured data read that file: a
 * service changed on the site must not survive in a PDF someone was sent last
 * month. Re-run after any copy change.
 *
 * Printed with the Chrome or Edge already on the machine, like the share card
 * and the icons — no headless-browser dependency.
 *
 *   npm run brochure
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { findBrowser } from './render.mjs'
import {
  brand,
  manifesto,
  services,
  problems,
  problemIntro,
  flow,
  audience,
  afterLaunch,
  process as steps,
  stats,
  studio,
  work,
} from '../src/data/site.js'
import { SITE_HOST, PRINT_HOST } from '../src/data/domain.js'

const root = resolve(fileURLToPath(new URL('..', import.meta.url)))
const output = join(root, 'public', 'orbelis-profile.pdf')

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// The working link (Vercel until orbelis.co is live) goes in the contact list;
// page footers and the cover print the address only once the domain is live.
const host = SITE_HOST
const printHost = PRINT_HOST
let pageNo = 0

/** One A4 sheet. Every page after the cover carries the same quiet footer. */
function page(body, { cover = false, cls = '' } = {}) {
  pageNo += 1
  const footer = cover
    ? ''
    : `<footer><span class="wm">${esc(brand.name.toLowerCase())}<span class="dot">.</span></span><span>${esc(printHost ?? '')}</span><span>${String(pageNo).padStart(2, '0')}</span></footer>`
  return `<section class="page${cover ? ' cover' : ''}${cls ? ` ${cls}` : ''}">${body}${footer}</section>`
}

const head = (eyebrow, title) => `<p class="eyebrow">${esc(eyebrow)}</p><h2>${esc(title)}</h2>`

const serviceBlock = (s) => `
  <article class="card">
    <div class="row">
      <span class="num">${esc(s.index)}</span>
      <span class="grp">Quoted to your requirements</span>
    </div>
    <h3>${esc(s.title)}</h3>
    <p>${esc(s.body)}</p>
    <ul class="dots">${s.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
  </article>`


const contactLines = [
  ['Email', brand.email],
  ['Web', host],
  // Phone appears only once a real number is set in site.js.
  ...(brand.phone ? [['Phone / WhatsApp', brand.phone]] : []),
  [
    'Based in',
    [brand.address.street, `${brand.address.locality}, ${brand.address.region} ${brand.address.postalCode}`, 'India']
      .filter(Boolean)
      .join(', '),
  ],
]

const pages = [
  page(
    `<div class="sun"></div>
     <p class="eyebrow">Company profile</p>
     <h1>${esc(brand.name.toLowerCase())}<span class="dot">.</span></h1>
     <p class="tagline">${esc(brand.tagline)}</p>
     <p class="cover-foot">Websites, apps and AI tools${printHost ? `<br>${esc(printHost)}` : ''}</p>`,
    { cover: true, cls: 'blue' },
  ),

  page(
    `${head('Who we are', 'Websites, apps and AI tools.')}
     ${studio.body.map((p) => `<p class="lede">${esc(p)}</p>`).join('')}
     <dl class="facts">${studio.facts.map((f) => `<div><dt>${esc(f.k)}</dt><dd>${esc(f.v)}</dd></div>`).join('')}</dl>
     <div class="rule"></div>
     <p class="eyebrow">What we believe</p>
     ${manifesto.map((m) => `<p class="belief">${esc(m)}</p>`).join('')}`,
  ),

  page(
    `${head('The problem', problemIntro.title)}
     <p class="lede">${esc(problemIntro.intro)}</p>
     <div class="grid3">${problems
       .map(
         (p, i) =>
           `<article class="card"><span class="num">${String(i + 1).padStart(2, '0')}</span><h3>${esc(p.title)}</h3><p>${esc(p.body)}</p></article>`,
       )
       .join('')}</div>`,
  ),

  page(
    `${head('Services', 'Websites, apps and AI tools.')}
     <div class="stack">${services.map(serviceBlock).join('')}</div>
     <p class="note">${esc(afterLaunch)} Every project is quoted to its requirements, before any work starts. Quotes are in Indian Rupees and exclude any taxes that apply.</p>`,
  ),

  page(
    `${head('One example', 'An enquiry, handled end to end.')}
     <ol class="flow">${flow
       .map((f) => `<li><span class="num">${esc(f.step)}</span><h3>${esc(f.title)}</h3><p>${esc(f.body)}</p></li>`)
       .join('')}</ol>
     <div class="rule gap"></div>
     <p class="eyebrow">Who it is for</p>
     <h2>${esc(audience.title)}</h2>
     <p class="lede">${esc(audience.body)}</p>`,
  ),


  page(
    `${head('Process', 'How we work: like your own tech team.')}
     <div class="grid2">${steps
       .map((p) => `<article class="card"><span class="num">${esc(p.step)}</span><h3>${esc(p.title)}</h3><p>${esc(p.body)}</p></article>`)
       .join('')}</div>
     <div class="rule"></div>
     <p class="eyebrow">Numbers you can hold us to</p>
     <div class="grid4">${stats
       .map((s) => `<div class="stat"><span class="big">${esc(s.value)}${esc(s.suffix)}</span><p>${esc(s.label)}</p></div>`)
       .join('')}</div>`,
  ),

  work.length && page(
    `${head('Our work', 'Work we’ve built.')}
     <div class="stack">${work
       .map(
         (w) => `
       <article class="card">
         <div class="row"><span class="num">${esc(w.status)} · ${esc(w.year)}</span><span class="grp">${esc(w.role)}</span></div>
         <h3>${esc(w.title)}</h3>
         <p>${esc(w.summary)}</p>
         <ul class="chips">${w.stack.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
       </article>`,
       )
       .join('')}</div>`,
  ),

  page(
    `<div class="sun low"></div>
     <p class="eyebrow">Start a project</p>
     <h2 class="xl">Tell us what you need.</h2>
     <dl class="contact">${contactLines.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
     <p class="note">A few lines are enough. We reply with what we would build, what it would cost and how long it takes. A full tech team's work, at a small business budget.</p>`,
    { cls: 'blue' },
  ),
]

const fontDir = pathToFileURL(join(root, 'node_modules', '@fontsource')).href
const face = (family, pkg, w) =>
  `@font-face { font-family: "${family}"; font-weight: ${w}; font-style: normal; src: url("${fontDir}/${pkg}/files/${pkg}-latin-${w}-normal.woff2") format("woff2"); }`

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>${esc(brand.full)} — Company profile</title>
<style>
  /* The site's own self-hosted fonts (npm install brings them), so the PDF
     needs nothing from the network and matches orbelis.co. */
  ${face('Space Grotesk', 'space-grotesk', 600)}
  ${face('Space Grotesk', 'space-grotesk', 700)}
  ${face('Manrope', 'manrope', 500)}
  ${face('Manrope', 'manrope', 600)}
  ${face('Manrope', 'manrope', 700)}
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  html, body { margin: 0; padding: 0; background: #fff; }
  body { font-family: Manrope, system-ui, sans-serif; font-weight: 500; color: #0b0d17; font-size: 10.5pt; line-height: 1.55; }
  .page { position: relative; width: 210mm; height: 297mm; padding: 22mm 20mm 24mm; overflow: hidden; background: #fff; page-break-after: always; }
  .page:last-child { page-break-after: auto; }
  h1, h2, h3, .big, .belief, .tagline, .wm, .contact dd { font-family: "Space Grotesk", system-ui, sans-serif; font-weight: 700; letter-spacing: -0.04em; margin: 0; }
  h1 { font-size: 92pt; line-height: 0.9; letter-spacing: -0.06em; }
  h2 { font-size: 30pt; line-height: 1.02; margin: 0 0 9mm; max-width: 155mm; }
  h2.xl { font-size: 48pt; line-height: 0.95; margin-bottom: 14mm; }
  h3 { font-size: 14pt; line-height: 1.15; margin: 2.5mm 0 2mm; letter-spacing: -0.02em; }
  p { margin: 0 0 3mm; color: #5b6070; }
  .dot { color: #ffc933; }
  .eyebrow, .num, .grp, dt, footer, .chips li { font-family: Manrope, system-ui, sans-serif; font-weight: 700; font-size: 7.5pt; letter-spacing: 0.14em; text-transform: uppercase; }
  .eyebrow { color: #2a45ff; margin: 0 0 5mm; }
  .num { color: #2a45ff; }
  .grp { color: #5b6070; }
  .lede { font-size: 11.5pt; color: #0b0d17; max-width: 160mm; }
  .belief { font-size: 15pt; line-height: 1.25; color: #0b0d17; margin-bottom: 4mm; font-weight: 600; letter-spacing: -0.02em; }
  .note { font-size: 8.5pt; margin-top: 5mm; max-width: 150mm; }
  .rule { height: 1px; background: #e6e8ef; margin: 9mm 0 7mm; }
  .card { background: #f3f5fb; border-radius: 5mm; padding: 6mm; }
  .card p { font-size: 9.5pt; margin-bottom: 0; }
  .row { display: flex; justify-content: space-between; align-items: baseline; gap: 6mm; }
  .stack { display: grid; gap: 5mm; }
  .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 5mm; }
  .grid3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4mm; }
  .grid4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 5mm; }
  .dots, .chips { list-style: none; margin: 4mm 0 0; padding: 0; }
  .dots { display: grid; grid-template-columns: 1fr 1fr; gap: 1.5mm 5mm; font-size: 9pt; }
  .dots li::before { content: ""; display: inline-block; width: 1.6mm; height: 1.6mm; border-radius: 50%; background: #ffc933; margin-right: 2.5mm; vertical-align: middle; }
  .chips { display: flex; flex-wrap: wrap; gap: 2mm; }
  .chips li { background: #fff; border-radius: 99px; padding: 1mm 3mm; color: #5b6070; font-size: 6.5pt; }
  .facts, .contact { display: grid; grid-template-columns: repeat(4, 1fr); gap: 5mm; margin: 8mm 0 0; }
  .contact { grid-template-columns: 1fr 1fr; gap: 8mm 10mm; margin-bottom: 12mm; }
  dt { color: #5b6070; margin-bottom: 1.5mm; }
  dd { margin: 0; font-size: 10.5pt; font-weight: 600; }
  .contact dd { font-size: 15pt; letter-spacing: -0.02em; }
  .flow { list-style: none; margin: 0; padding: 6mm 0 0; display: grid; grid-template-columns: repeat(5, 1fr); gap: 3mm; border-top: 2px solid #2a45ff; }
  .flow h3 { font-size: 11.5pt; }
  .flow p { font-size: 8.5pt; }
  .stat { border-top: 2px solid #2a45ff; padding-top: 4mm; }
  .big { display: block; white-space: nowrap; font-size: 22pt; line-height: 1; color: #2a45ff; margin-bottom: 3mm; }
  .stat p { font-size: 8.5pt; }
  footer { position: absolute; left: 20mm; right: 20mm; bottom: 12mm; display: flex; justify-content: space-between; color: #5b6070; border-top: 1px solid #e6e8ef; padding-top: 4mm; font-size: 6.5pt; }
  footer .wm { font-size: 9pt; letter-spacing: -0.03em; text-transform: none; color: #0b0d17; }
  /* Cover and contact: the site's cobalt block with the yellow sun. */
  .blue { background: #2a45ff; color: #fff; }
  .blue p, .blue dt, .blue .eyebrow { color: rgba(255,255,255,0.78); }
  .blue h1, .blue h2, .blue dd { color: #fff; }
  .cover { display: flex; flex-direction: column; justify-content: flex-end; padding-bottom: 30mm; }
  .tagline { font-size: 26pt; line-height: 1.08; color: #fff; margin-top: 9mm; max-width: 140mm; }
  .cover-foot { position: absolute; top: 22mm; right: 20mm; text-align: right; font-weight: 700; font-size: 7.5pt; letter-spacing: 0.14em; text-transform: uppercase; }
  .sun { position: absolute; width: 120mm; height: 120mm; right: -30mm; top: 34mm; border-radius: 50%; background: #ffc933; }
  .sun.low { top: auto; bottom: 40mm; right: -55mm; width: 110mm; height: 110mm; }
  .rule.gap { margin: 22mm 0 12mm; }
  .blue footer { color: rgba(255,255,255,0.78); border-top-color: rgba(255,255,255,0.3); }
  .blue footer .wm { color: #fff; }
  .page > *:not(.sun):not(footer):not(.cover-foot) { position: relative; }
</style></head><body>${pages.filter(Boolean).join('')}</body></html>`

const tmp = mkdtempSync(join(tmpdir(), 'orbelis-brochure-'))
const file = join(tmp, 'brochure.html')
writeFileSync(file, html, 'utf8')

try {
  execFileSync(
    findBrowser(),
    [
      '--headless=new',
      ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []),
      '--disable-gpu',
      '--no-pdf-header-footer',
      // Webfonts need a moment to arrive; printing early exports a fallback face.
      '--virtual-time-budget=6000',
      `--print-to-pdf=${output}`,
      pathToFileURL(file).href,
    ],
    { stdio: 'ignore' },
  )
} catch (err) {
  console.error('Brochure export failed:', err.message)
  process.exit(1)
} finally {
  rmSync(tmp, { recursive: true, force: true })
}

if (!existsSync(output)) {
  console.error(`Browser exited without writing ${output}`)
  process.exit(1)
}

console.log(`public/orbelis-profile.pdf — ${pages.length} pages, ${(statSync(output).size / 1024).toFixed(1)} kB`)
