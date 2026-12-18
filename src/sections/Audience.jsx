import Section from '../components/Section.jsx'
import { audience } from '../data/site.js'

/**
 * Who it is for: anyone. One heading and one short paragraph, said the same
 * way on the site, LinkedIn, Instagram and in emails.
 */
export default function Audience() {
  return (
    <Section label="Who it is for" title={audience.title} intro={audience.body} />
  )
}
