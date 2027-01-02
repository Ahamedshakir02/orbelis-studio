import React from 'react'
import ReactDOM from 'react-dom/client'
import { view } from './site/views.jsx'
import { injectStructuredData } from './lib/seo.js'
import { startCounting } from './lib/count.js'
import './site/fonts.css'
import './site/site.css'

/**
 * One entry for every page. Which page to draw comes from `data-page` on the
 * body of the HTML file that loaded this script, so each page stays a real,
 * separately crawlable document with its own title and description.
 *
 * The build prerenders each page into #root (scripts/prerender.mjs), so in
 * production React hydrates the markup that is already there; in dev the root
 * is empty and it renders from scratch.
 */
const page = document.body.dataset.page || 'home'
if (page === 'home') injectStructuredData()
startCounting()

const root = document.getElementById('root')
const app = <React.StrictMode>{view(page)}</React.StrictMode>

if (root.hasChildNodes()) ReactDOM.hydrateRoot(root, app)
else ReactDOM.createRoot(root).render(app)
