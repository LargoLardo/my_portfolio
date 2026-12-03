// Theme transitions: a grid of pixels floods outward from the clicked control in the new
// background colour, the theme swaps underneath while the screen is covered, then the same
// pixels clear in the same order.
export function pixelWipe({ x, y, color, onCovered, cell = 32, cover = 300, reveal = 360 }) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    onCovered()
    return
  }

  const canvas = document.createElement('canvas')
  canvas.className = 'pixel-wipe'
  canvas.setAttribute('aria-hidden', 'true')
  const width = innerWidth
  const height = innerHeight
  const ratio = Math.min(2, devicePixelRatio || 1)
  canvas.width = Math.ceil(width * ratio)
  canvas.height = Math.ceil(height * ratio)
  document.body.append(canvas)
  const context = canvas.getContext('2d')
  context.scale(ratio, ratio)

  const columns = Math.ceil(width / cell)
  const rows = Math.ceil(height / cell)
  const originX = x / cell
  const originY = y / cell
  const farthest = Math.hypot(Math.max(originX, columns - originX), Math.max(originY, rows - originY))
  // Mostly distance from the origin, with enough noise that the front reads as dithered.
  const order = Array.from({ length: columns * rows }, (_, i) => {
    const distance = Math.hypot((i % columns) - originX, Math.floor(i / columns) - originY) / farthest
    return Math.min(1, distance * 0.78 + Math.random() * 0.22)
  })

  const paint = (progress, filled) => {
    context.clearRect(0, 0, width, height)
    context.fillStyle = color
    for (let i = 0; i < order.length; i += 1) {
      if ((order[i] <= progress) === filled) context.fillRect((i % columns) * cell, Math.floor(i / columns) * cell, cell, cell)
    }
  }

  const start = performance.now()
  let swapped = false
  const tick = (time) => {
    const elapsed = time - start
    if (elapsed < cover) {
      paint(elapsed / cover, true)
    } else {
      if (!swapped) {
        swapped = true
        paint(1, true)
        onCovered()
      }
      const progress = (elapsed - cover) / reveal
      if (progress >= 1) {
        canvas.remove()
        return
      }
      paint(progress, false)
    }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}
