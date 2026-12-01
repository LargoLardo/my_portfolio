// Entry for design prototypes. `VITE_PROTO=<folder> vite` serves src/prototypes/<folder>/index.jsx
// at every path except /space, which keeps the journal in orbit.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

const prototypes = import.meta.glob('./*/index.jsx')
const name = import.meta.env.VITE_PROTO
const root = createRoot(document.getElementById('root'))

if (location.pathname === '/space') {
  await import('../styles.css')
  const { default: App } = await import('../App.jsx')
  root.render(<StrictMode><App /></StrictMode>)
} else if (prototypes[`./${name}/index.jsx`]) {
  const favicon = document.getElementById('site-favicon')
  favicon.href = '/life-favicon.png'
  favicon.type = 'image/png'
  document.title = `Logan Zhao · ${name}`
  const { default: Prototype } = await prototypes[`./${name}/index.jsx`]()
  root.render(<StrictMode><Prototype /></StrictMode>)
} else {
  document.body.textContent = `No prototype named "${name}". Available: ${Object.keys(prototypes).map(path => path.split('/')[1]).join(', ')}`
}
