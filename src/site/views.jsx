import Home from './pages/Home.jsx'
import Work from './pages/Work.jsx'
import BeatBook from './pages/BeatBook.jsx'
import Services from './pages/Services.jsx'
import About from './pages/About.jsx'
import Contact from './pages/Contact.jsx'
import { legalView } from '../components/LegalPages.jsx'

/** Every page of the site by name: the HTML file's body says which one it is. */
const PAGES = { home: Home, work: Work, beatbook: BeatBook, services: Services, about: About, contact: Contact }

export function view(page) {
  const Page = PAGES[page]
  return Page ? <Page /> : legalView(page)
}

export const pageNames = Object.keys(PAGES)
