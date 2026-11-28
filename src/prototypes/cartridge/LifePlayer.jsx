import { useEffect, useRef, useState } from 'react'
import { damp, nextGeneration } from '../../life.js'
import PixelIcon from './PixelIcon.jsx'
import { patterns } from './pixels.js'

const SIZE = 20
const CELL = 7
const STEP_MS = 150
// Each pattern plays like a track, then the player moves on.
const TRACK_LENGTH = 150

function seed(pattern) {
  const cells = new Uint8Array(SIZE * SIZE)
  const height = pattern.rows.length
  const width = pattern.rows[0].length
  const [left, top] = pattern.at ?? [Math.floor((SIZE - width) / 2), Math.floor((SIZE - height) / 2)]
  pattern.rows.forEach((row, y) => [...row].forEach((pixel, x) => {
    if (pixel === '#') cells[(top + y) * SIZE + left + x] = 1
  }))
  return cells
}

const pad = (value, length) => String(value).padStart(length, '0')

// A pocket Life board in the sidebar that plays famous patterns like a playlist.
export default function LifePlayer({ palette }) {
  const canvasRef = useRef(null)
  const boardRef = useRef(null)
  if (boardRef.current === null) boardRef.current = { cells: seed(patterns[0]), levels: new Float32Array(SIZE * SIZE), generation: 0 }
  const coloursRef = useRef({ on: '#9be3a9', off: 'rgba(255,255,255,0.06)' })
  const controlRef = useRef({})
  const [track, setTrack] = useState(0)
  const [generation, setGeneration] = useState(0)
  const [running, setRunning] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches)

  const load = (index) => {
    const next = (index + patterns.length) % patterns.length
    boardRef.current.cells = seed(patterns[next])
    boardRef.current.generation = 0
    setTrack(next)
    setGeneration(0)
  }

  useEffect(() => {
    controlRef.current = { running, track, load }
  })

  useEffect(() => {
    const style = getComputedStyle(canvasRef.current)
    coloursRef.current = { on: style.getPropertyValue('--screen-on').trim(), off: style.getPropertyValue('--screen-off').trim() }
  }, [palette])

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas.getContext('2d')
    const ratio = Math.min(2, devicePixelRatio || 1)
    canvas.width = SIZE * CELL * ratio
    canvas.height = SIZE * CELL * ratio
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    let frame = 0
    let visible = false
    let lastStep = 0

    const draw = (time) => {
      const board = boardRef.current
      const { running: playing, track: current, load: loadTrack } = controlRef.current
      if (playing && time - lastStep > STEP_MS) {
        lastStep = time
        board.cells = nextGeneration(board.cells, SIZE, SIZE)
        board.generation += 1
        setGeneration(board.generation)
        if (board.generation >= TRACK_LENGTH) loadTrack(current + 1)
      }
      context.clearRect(0, 0, SIZE * CELL, SIZE * CELL)
      for (let i = 0; i < board.cells.length; i += 1) {
        const level = damp(board.levels[i], board.cells[i], 0.32)
        board.levels[i] = level
        const x = (i % SIZE) * CELL
        const y = Math.floor(i / SIZE) * CELL
        context.globalAlpha = 1
        context.fillStyle = coloursRef.current.off
        context.fillRect(x + 1, y + 1, CELL - 1, CELL - 1)
        if (level < 0.02) continue
        context.globalAlpha = level
        context.fillStyle = coloursRef.current.on
        context.fillRect(x + 1, y + 1, CELL - 1, CELL - 1)
      }
      context.globalAlpha = 1
      frame = visible ? requestAnimationFrame(draw) : 0
    }

    // Only animate while the screen is on screen (the mobile drawer hides it off-canvas).
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible && !frame) frame = requestAnimationFrame(draw)
    })
    observer.observe(canvas)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [])

  const paintRef = useRef(null)
  const paint = (event) => {
    if (paintRef.current === null) return
    const rect = event.currentTarget.getBoundingClientRect()
    const x = Math.floor(((event.clientX - rect.left) / rect.width) * SIZE)
    const y = Math.floor(((event.clientY - rect.top) / rect.height) * SIZE)
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return
    boardRef.current.cells[y * SIZE + x] = paintRef.current
  }

  const pattern = patterns[track]
  const ticker = `${pattern.name} — ${pattern.note}`

  return (
    <section className="life-player" aria-label="Game of Life player">
      <div className="lp-head">
        <span className="lp-led" data-on={running || undefined} aria-hidden="true" />
        <span>life player</span>
        <span className="lp-count">{pad(track + 1, 2)}/{pad(patterns.length, 2)}</span>
      </div>
      <div className="lp-screen">
        <canvas
          ref={canvasRef}
          aria-label={`${pattern.name} running in Conway's Game of Life. Click cells to toggle them.`}
          role="img"
          onPointerDown={(event) => {
            const rect = event.currentTarget.getBoundingClientRect()
            const x = Math.floor(((event.clientX - rect.left) / rect.width) * SIZE)
            const y = Math.floor(((event.clientY - rect.top) / rect.height) * SIZE)
            paintRef.current = boardRef.current.cells[y * SIZE + x] ? 0 : 1
            event.currentTarget.setPointerCapture(event.pointerId)
            paint(event)
          }}
          onPointerMove={paint}
          onPointerUp={() => { paintRef.current = null }}
          onPointerCancel={() => { paintRef.current = null }}
        />
        <span className="lp-scan" key={track} aria-hidden="true" />
      </div>
      <div className="lp-ticker" aria-live="polite">
        <span className="sr-only">{ticker}</span>
        <span className="lp-ticker-track" key={track} aria-hidden="true">
          <span>{ticker} ✦ </span><span>{ticker} ✦ </span>
        </span>
      </div>
      <div className="lp-controls">
        <button type="button" onClick={() => load(track - 1)} aria-label="Previous pattern"><PixelIcon name="prev" size={1.5} /></button>
        <button type="button" className="lp-play" onClick={() => setRunning(value => !value)} aria-label={running ? 'Pause' : 'Play'} aria-pressed={running}>
          <PixelIcon name={running ? 'pause' : 'play'} size={1.75} />
        </button>
        <button type="button" onClick={() => load(track + 1)} aria-label="Next pattern"><PixelIcon name="next" size={1.5} /></button>
      </div>
      <div className="lp-gen"><span>gen</span><span>{pad(generation, 4)}</span></div>
    </section>
  )
}
