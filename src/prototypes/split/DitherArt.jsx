import { useEffect, useRef } from 'react'
import { fitCanvas, prefersReducedMotion } from './canvas.js'

const DOT = 2
const BLOCK = 12
const EDGE = 0.07
const INK = [29, 36, 33]
const PAPER = [236, 235, 227]
const ACCENT = '#2a8a4a'
// 8×8 ordered-dither thresholds.
const BAYER = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26,
  12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22,
  3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25,
  15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21,
]

// Render the screenshot as a 1-bit negative: the dark UIs become ink on paper.
function ditherBitmap(image, columns, rows, focus) {
  const bitmap = document.createElement('canvas')
  bitmap.width = columns
  bitmap.height = rows
  const context = bitmap.getContext('2d', { willReadFrequently: true })
  const scale = Math.max(columns / image.naturalWidth, rows / image.naturalHeight)
  const width = image.naturalWidth * scale
  const height = image.naturalHeight * scale
  context.drawImage(image, (columns - width) * focus[0], (rows - height) * focus[1], width, height)
  const pixels = context.getImageData(0, 0, columns, rows)
  const { data } = pixels
  const luminance = new Float32Array(columns * rows)
  const histogram = new Uint32Array(256)
  for (let i = 0; i < luminance.length; i += 1) {
    const value = 0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2]
    luminance[i] = value
    histogram[Math.round(value)] += 1
  }
  // Stretch levels between the 2nd and 99th percentiles so dim screenshots still read.
  const percentile = (amount) => {
    let seen = 0
    for (let value = 0; value < 256; value += 1) {
      seen += histogram[value]
      if (seen >= luminance.length * amount) return value
    }
    return 255
  }
  const low = percentile(0.02)
  const high = Math.max(low + 24, percentile(0.99))
  for (let i = 0; i < luminance.length; i += 1) {
    const x = i % columns
    const y = Math.floor(i / columns)
    const tone = 1 - Math.min(1, Math.max(0, (luminance[i] - low) / (high - low)))
    const color = tone ** 1.35 < (BAYER[(y % 8) * 8 + (x % 8)] + 0.5) / 64 ? INK : PAPER
    data.set([...color, 255], i * 4)
  }
  context.putImageData(pixels, 0, 0)
  return bitmap
}

// Dithered cover over the colour image; `developed` dissolves it outward from `origin` (0–1 coordinates).
export default function DitherArt({ project, art, developed, origin }) {
  const canvasRef = useRef(null)
  const stateRef = useRef({ progress: 0, target: 0, paint: null, thresholds: null })

  useEffect(() => {
    const canvas = canvasRef.current
    const state = stateRef.current
    const image = new Image()
    let cancelled = false
    let bitmap
    let size
    let noise

    const build = () => {
      if (!image.naturalWidth) return
      size = fitCanvas(canvas)
      bitmap = ditherBitmap(image, Math.ceil(size.width / DOT), Math.ceil(size.height / DOT), art.focus)
      const columns = Math.ceil(size.width / BLOCK)
      const rows = Math.ceil(size.height / BLOCK)
      noise = Float32Array.from({ length: columns * rows }, Math.random)
      state.blocks = { columns, rows, noise }
      state.setOrigin(state.origin ?? [0.5, 0.5])
      state.paint()
    }

    // Reveal order: distance from the cursor's entry point, roughened with per-block noise.
    state.setOrigin = (point) => {
      state.origin = point
      if (!state.blocks) return
      const { columns, rows } = state.blocks
      const reach = Math.hypot(Math.max(point[0], 1 - point[0]) * columns, Math.max(point[1], 1 - point[1]) * rows)
      state.thresholds = Float32Array.from(state.blocks.noise, (value, index) => {
        const distance = Math.hypot((index % columns + 0.5) - point[0] * columns, (Math.floor(index / columns) + 0.5) - point[1] * rows)
        return (distance / reach) * 0.72 + value * 0.28
      })
    }

    state.paint = () => {
      if (!bitmap) return
      const { context, width, height } = size
      context.imageSmoothingEnabled = false
      context.clearRect(0, 0, width, height)
      if (state.progress >= 1 + EDGE) return
      context.drawImage(bitmap, 0, 0, bitmap.width * DOT, bitmap.height * DOT)
      if (state.progress <= 0) return
      const { columns } = state.blocks
      context.fillStyle = ACCENT
      state.thresholds.forEach((threshold, index) => {
        if (threshold >= state.progress) return
        const x = (index % columns) * BLOCK
        const y = Math.floor(index / columns) * BLOCK
        context.clearRect(x, y, BLOCK, BLOCK)
        // A one-block phosphor edge rides the dissolve front.
        if (threshold > state.progress - EDGE) context.fillRect(x + 2, y + 2, BLOCK - 4, BLOCK - 4)
      })
    }

    image.onload = () => !cancelled && build()
    image.src = project.image
    const resize = new ResizeObserver(build)
    resize.observe(canvas)
    return () => {
      cancelled = true
      resize.disconnect()
      cancelAnimationFrame(state.frame)
    }
  }, [project.image, art.focus])

  useEffect(() => {
    const state = stateRef.current
    if (developed) state.setOrigin(origin)
    state.target = developed ? 1 + EDGE : 0
    if (prefersReducedMotion()) {
      state.progress = state.target
      state.paint()
      return
    }
    let last = 0
    cancelAnimationFrame(state.frame)
    const step = (time) => {
      const elapsed = last ? Math.min(48, time - last) : 16
      last = time
      const speed = developed ? 1 / 700 : 1 / 480
      state.progress = state.target > state.progress
        ? Math.min(state.target, state.progress + elapsed * speed)
        : Math.max(state.target, state.progress - elapsed * speed)
      state.paint()
      if (state.progress !== state.target) state.frame = requestAnimationFrame(step)
    }
    state.frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(state.frame)
  }, [developed, origin])

  return (
    <span className="art" style={{ '--ratio': art.ratio, '--focus': `${art.focus[0] * 100}% ${art.focus[1] * 100}%` }}>
      <img src={project.image} alt="" loading="lazy" decoding="async" />
      <canvas ref={canvasRef} aria-hidden="true" />
    </span>
  )
}
