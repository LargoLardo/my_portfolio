import { useEffect, useRef } from 'react'
import { damp, nextGeneration } from '../../life.js'
import { textCells } from './pixels.js'

const TEXT = '@LOGANZHAO'
const PAD_X = 3
const PAD_Y = 3
const STEP_MS = 120
const word = textCells(TEXT)
const columns = word.width + PAD_X * 2
const rows = word.height + PAD_Y * 2

// The footer wordmark, set in Life cells: hovering lets the letters decay under B3/S23,
// and leaving sweeps them back into place.
export default function Wordmark({ palette }) {
  const canvasRef = useRef(null)
  const coloursRef = useRef({ ink: '#f3f0e7', life: '#5fd67a', ghost: 'rgba(255,255,255,0.05)' })
  const controlsRef = useRef({})
  // Restarts the draw loop, which stops once the letters have formed and every cell has settled.
  const wakeRef = useRef(() => {})

  useEffect(() => {
    const style = getComputedStyle(canvasRef.current)
    coloursRef.current = {
      ink: style.getPropertyValue('--footer-ink').trim(),
      life: style.getPropertyValue('--footer-life').trim(),
      ghost: style.getPropertyValue('--footer-ghost').trim(),
    }
    wakeRef.current()
  }, [palette])

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas.getContext('2d')
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
    const target = new Uint8Array(columns * rows)
    for (const [x, y] of word.cells) target[(y + PAD_Y) * columns + x + PAD_X] = 1
    let cells = new Uint8Array(columns * rows)
    const levels = new Float32Array(columns * rows)
    const delays = new Float32Array(columns * rows)
    let mode = 'idle'
    let formedAt = 0
    let lastStep = 0
    let frame = 0
    let visible = false
    let size = 0
    let reformTimer = 0
    let dirty = true

    const wake = () => {
      dirty = true
      if (visible && !frame) frame = requestAnimationFrame(draw)
    }

    const resize = () => {
      const ratio = Math.min(2, devicePixelRatio || 1)
      size = canvas.clientWidth / columns
      canvas.width = Math.round(canvas.clientWidth * ratio)
      canvas.height = Math.round(size * rows * ratio)
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      wake()
    }

    const form = () => {
      clearTimeout(reformTimer)
      if (reducedMotion) {
        cells = target.slice()
        mode = 'still'
        return wake()
      }
      mode = 'forming'
      formedAt = performance.now()
      for (let i = 0; i < delays.length; i += 1) delays[i] = ((i % columns) / columns) * 650 + Math.random() * 200
      wake()
    }

    const decay = () => {
      if (reducedMotion) return
      clearTimeout(reformTimer)
      mode = 'life'
      wake()
    }

    const seedAt = (clientX, clientY) => {
      if (mode !== 'life') return
      const rect = canvas.getBoundingClientRect()
      const x = Math.floor((clientX - rect.left) / size)
      const y = Math.floor((clientY - rect.top) / size)
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [Math.random() < 0.5 ? -1 : 1, -1]]) {
        const cx = (x + dx + columns) % columns
        const cy = (y + dy + rows) % rows
        cells[cy * columns + cx] = 1
      }
    }

    const draw = (time) => {
      if (mode === 'forming') {
        let pending = false
        for (let i = 0; i < cells.length; i += 1) {
          if (time - formedAt >= delays[i]) cells[i] = target[i]
          else pending = true
        }
        if (!pending) mode = 'still'
      } else if (mode === 'life' && time - lastStep > STEP_MS) {
        lastStep = time
        cells = nextGeneration(cells, columns, rows)
      }

      // Cells fade towards their state. Formed and settled, there's nothing to draw until a hover, a
      // tap, or a theme change wakes it.
      let moving = dirty
      dirty = false
      for (let i = 0; i < cells.length; i += 1) {
        if (levels[i] === cells[i]) continue
        const level = damp(levels[i], cells[i], 0.3)
        levels[i] = Math.abs(cells[i] - level) < 0.004 ? cells[i] : level
        moving = true
      }
      frame = visible && (moving || mode !== 'still') ? requestAnimationFrame(draw) : 0
      if (!moving) return

      // One pass per colour: changing the fill colour is what costs, not the squares.
      const { ink, life, ghost } = coloursRef.current
      const gap = Math.max(1, size * 0.1)
      const square = (i) => context.fillRect((i % columns) * size + gap / 2, Math.floor(i / columns) * size + gap / 2, size - gap, size - gap)
      context.clearRect(0, 0, canvas.width, canvas.height)
      context.globalAlpha = 1
      context.fillStyle = ghost
      for (let i = 0; i < cells.length; i += 1) square(i)
      for (const [colour, letter] of [[ink, 1], [life, 0]]) {
        context.fillStyle = colour
        for (let i = 0; i < cells.length; i += 1) {
          if (target[i] !== letter || levels[i] < 0.02) continue
          context.globalAlpha = levels[i]
          square(i)
        }
      }
      context.globalAlpha = 1
    }

    controlsRef.current = {
      enter: (event) => event.pointerType === 'mouse' && decay(),
      leave: (event) => event.pointerType === 'mouse' && form(),
      move: (event) => event.pointerType === 'mouse' && seedAt(event.clientX, event.clientY),
      tap: (event) => {
        if (event.pointerType === 'mouse') return
        if (mode === 'life') return form()
        decay()
        reformTimer = setTimeout(form, 5000)
      },
    }

    resize()
    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(canvas)
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible && mode === 'idle') form()
      else wake()
    })
    observer.observe(canvas)
    wakeRef.current = wake
    return () => {
      observer.disconnect()
      resizeObserver.disconnect()
      cancelAnimationFrame(frame)
      clearTimeout(reformTimer)
      wakeRef.current = () => {}
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="wordmark"
      style={{ aspectRatio: `${columns} / ${rows}` }}
      role="img"
      aria-label="@LOGANZHAO, drawn in Game of Life cells. Hover to let it evolve."
      onPointerEnter={event => controlsRef.current.enter?.(event)}
      onPointerLeave={event => controlsRef.current.leave?.(event)}
      onPointerMove={event => controlsRef.current.move?.(event)}
      onPointerUp={event => controlsRef.current.tap?.(event)}
    />
  )
}
