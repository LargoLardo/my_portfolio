// Small canvas helpers shared by the split prototype's Life boards and dithered art.

export const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// Size the canvas backing store to its CSS box (device pixels capped at 2x) and draw in CSS pixels.
export function fitCanvas(canvas) {
  const ratio = Math.min(devicePixelRatio || 1, 2)
  const { width, height } = canvas.getBoundingClientRect()
  canvas.width = Math.max(1, Math.round(width * ratio))
  canvas.height = Math.max(1, Math.round(height * ratio))
  const context = canvas.getContext('2d')
  context.setTransform(ratio, 0, 0, ratio, 0, 0)
  return { context, width, height }
}

// Call `frame(time)` every animation frame, but only while `element` is on screen and the tab is visible.
export function runWhileVisible(element, frame) {
  let onScreen = false
  let id = 0
  const tick = (time) => {
    frame(time)
    id = requestAnimationFrame(tick)
  }
  const update = () => {
    const shouldRun = onScreen && !document.hidden
    if (shouldRun && !id) id = requestAnimationFrame(tick)
    if (!shouldRun && id) {
      cancelAnimationFrame(id)
      id = 0
    }
  }
  const observer = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting
    update()
  })
  observer.observe(element)
  document.addEventListener('visibilitychange', update)
  return () => {
    observer.disconnect()
    document.removeEventListener('visibilitychange', update)
    cancelAnimationFrame(id)
  }
}

export function randomBoard(columns, rows, density) {
  const cells = new Uint8Array(columns * rows)
  for (let i = 0; i < cells.length; i += 1) cells[i] = Math.random() < density ? 1 : 0
  return cells
}
