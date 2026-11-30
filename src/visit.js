// The owner's console reader for the log. It loads only when called: `await visits('your VISITS_KEY')`.
export function addVisitsConsole() {
  window.visits = async key => (await import('./visitsConsole.js')).open(key)
}

// Logs one view per page load to /api/visit. Only production builds served from a real host send it.
// Share a link like loganzhao.com/?via=jane to see who opened it in visits.sources().
export function recordVisit() {
  if (!import.meta.env.PROD || ['localhost', '127.0.0.1'].includes(location.hostname)) return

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
