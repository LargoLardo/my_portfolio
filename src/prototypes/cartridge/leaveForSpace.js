// Leaving for /space: the page sinks to black, the colour the journal opens on, and only then
// navigates, so the two pages meet in the dark instead of cutting from one to the other.
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
export const LEAVE_MS = 480

// The back button can restore this page from the cache mid-fade; bring it back into the light.
addEventListener('pageshow', (event) => {
  if (event.persisted) document.documentElement.removeAttribute('data-leaving')
})

// Takes over plain left clicks and returns true; new-tab and modified clicks, and everything
// without motion, go straight through.
export function leaveForSpace(event, href) {
  if (reducedMotion || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false
  event.preventDefault()
  const root = document.documentElement
  if (!root.hasAttribute('data-leaving')) {
    root.setAttribute('data-leaving', '')
    setTimeout(() => location.assign(href), LEAVE_MS)
  }
  return true
}
