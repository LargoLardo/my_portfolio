import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { addVisitsConsole, recordVisit } from './visit.js'

recordVisit()
addVisitsConsole()

const root = createRoot(document.getElementById('root'))
const render = (module) => {
  const Page = module.default
  root.render(<StrictMode><Page /></StrictMode>)
}

// Each page loads only its own code, so the home page never downloads the journal's 3D scene.
if (location.pathname === '/space') {
  import('./App.jsx').then(render)
} else {
  const favicon = document.getElementById('site-favicon')
  favicon.href = '/life-favicon.png'
  favicon.type = 'image/png'
  import('./home/index.jsx').then(render)
}
