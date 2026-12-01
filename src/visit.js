export const KEY_STORE = 'portfolio-visits-key'

const ownerKey = () => {
  try {
    return localStorage.getItem(KEY_STORE)
  } catch {
    return null
  }
}

// The owner's console reader for the log: `await visits('your key')`. Once a browser remembers the
// key, every page load there reads the log and lists the commands; visitors see nothing.
export function addVisitsConsole() {
  const reader = () => import('./visitsConsole.js')
  window.visits = async key => (await reader()).open(key)
  if (ownerKey()) reader().then(module => module.resume())
}

// Logs one view per page load to /api/visit. Only production builds served from a real host send it.
// Share a link like loganzhao.com/?via=jane to see who opened it in visits.sources().
export function recordVisit() {
  if (!import.meta.env.PROD || ['localhost', '127.0.0.1'].includes(location.hostname)) return
  // Your own views stop counting once this browser remembers the key.
  if (ownerKey()) return

  let visitor = null
  try {
    // A random id kept in this browser, so repeat views from one person count as one visitor.
    visitor = localStorage.getItem('portfolio-visitor') ?? crypto.randomUUID()
    localStorage.setItem('portfolio-visitor', visitor)
  } catch {
    // Without storage the view still counts, just not as a returning visitor.
  }

  const params = new URLSearchParams(location.search)
  const body = JSON.stringify({
    visitor,
    path: location.pathname,
    via: params.get('via') ?? params.get('ref'),
    referrer: document.referrer || null,
  })
  if (!navigator.sendBeacon?.('/api/visit', body)) {
    fetch('/api/visit', { method: 'POST', body, keepalive: true }).catch(() => {})
  }
}
