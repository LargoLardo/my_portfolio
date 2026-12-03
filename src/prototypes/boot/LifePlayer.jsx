import { useEffect, useImperativeHandle, useRef, useState } from 'react'
import { damp, nextGeneration } from '../../life.js'
import PixelIcon from '../cartridge/PixelIcon.jsx'
import { patterns as famous } from '../cartridge/pixels.js'

export const SIZE = 20
const CELL = 7
const STEP_MS = 150
// Each pattern plays like a track, then the player moves on.
const TRACK_LENGTH = 150
// Scrolling the page winds the simulation up to this many times its resting speed.
const SCROLL_BOOST = 4
const GLIDER = [[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]]

// Track one is whatever the intro board left in the player's window when it docked.
const patterns = [{ name: 'primordial soup', soup: true }, ...famous]

function seed(pattern) {
  const cells = new Uint8Array(SIZE * SIZE)
  if (pattern.soup) {
    for (let i = 0; i < cells.length; i += 1) cells[i] = Math.random() < 0.3 ? 1 : 0
    return cells
  }
  const height = pattern.rows.length
  const width = pattern.rows[0].length
  const [left, top] = pattern.at ?? [Math.floor((SIZE - width) / 2), Math.floor((SIZE - height) / 2)]
  pattern.rows.forEach((row, y) => [...row].forEach((pixel, x) => {
    if (pixel === '#') cells[(top + y) * SIZE + left + x] = 1
  }))
  return cells
}

const pad = (value, length) => String(value).padStart(length, '0')
const writeGeneration = (span, at) => {
  if (span) span.textContent = pad(at, 4)
}

// The sidebar's pocket Life board. The intro board docks into its screen and hands over its cells
// (`adopt`), and takes them back when it undocks (`snapshot`). It only steps while `live`.
export default function LifePlayer({ ref, palette, live, className = '' }) {
  const canvasRef = useRef(null)
  const boardRef = useRef(null)
  if (boardRef.current === null) {
    boardRef.current = { cells: new Uint8Array(SIZE * SIZE), levels: new Float32Array(SIZE * SIZE), generation: 0, trackStart: 0, dirty: true }
  }
  // The generation counter ticks many times a second while the page scrolls, so it's written
  // straight into its span rather than re-rendering the player.
  const generationRef = useRef(null)
  const showGeneration = at => writeGeneration(generationRef.current, at)
  const coloursRef = useRef({ on: '#53d66f', off: 'rgba(255,255,255,0.05)' })
  const controlRef = useRef({})
  // Restarts the draw loop, which stops while the player is paused and every cell has settled.
  const wakeRef = useRef(() => {})
  const [track, setTrack] = useState(0)
  const [running, setRunning] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches)

  const load = (index) => {
    const next = (index + patterns.length) % patterns.length
    Object.assign(boardRef.current, { cells: seed(patterns[next]), generation: 0, trackStart: 0 })
    setTrack(next)
    showGeneration(0)
    wakeRef.current()
  }

  useImperativeHandle(ref, () => ({
    get screen() {
      return canvasRef.current
    },
    adopt({ cells, levels, generation: at }) {
      Object.assign(boardRef.current, { cells, levels, generation: at, trackStart: at, dirty: true })
      showGeneration(at)
      wakeRef.current()
    },
    snapshot() {
      const { cells, levels, generation: at } = boardRef.current
      return { cells: cells.slice(), levels: levels.slice(), generation: at }
    },
    // Drop a glider somewhere on the screen, heading a random diagonal (the board wraps, so it keeps going).
    spark() {
      const { cells } = boardRef.current
      const left = Math.floor(Math.random() * SIZE)
      const top = Math.floor(Math.random() * SIZE)
      const flipX = Math.random() < 0.5 ? 1 : -1
      const flipY = Math.random() < 0.5 ? 1 : -1
      for (const [x, y] of GLIDER) cells[((top + y * flipY + SIZE) % SIZE) * SIZE + ((left + x * flipX + SIZE) % SIZE)] = 1
      wakeRef.current()
    },
  }), [])

  useEffect(() => {
    controlRef.current = { running: running && live, track, load }
    wakeRef.current()
  })

  useEffect(() => {
    const style = getComputedStyle(canvasRef.current)
    coloursRef.current = { on: style.getPropertyValue('--screen-on').trim(), off: style.getPropertyValue('--screen-off').trim() }
    boardRef.current.dirty = true
  }, [palette])

  useEffect(() => writeGeneration(generationRef.current, boardRef.current.generation), [])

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
    let lastScroll = scrollY
    let boost = 0

    const draw = (time) => {
      const board = boardRef.current
      const { running: playing, track: current, load: loadTrack } = controlRef.current
      // The page's scroll speed feeds the simulation, easing back to its own pace when you stop.
      boost = Math.max(boost * 0.94, Math.min(1, Math.abs(scrollY - lastScroll) / 36))
      lastScroll = scrollY
      if (playing && time - lastStep > STEP_MS / (1 + boost * SCROLL_BOOST)) {
        lastStep = time
        board.cells = nextGeneration(board.cells, SIZE, SIZE)
        board.generation += 1
        writeGeneration(generationRef.current, board.generation)
        if (board.generation - board.trackStart >= TRACK_LENGTH) loadTrack(current + 1)
      }
      const { cells, levels } = board
      // Cells fade towards their state; once every one has arrived there's nothing new to draw.
      let moving = board.dirty
      for (let i = 0; i < cells.length; i += 1) {
        if (levels[i] === cells[i]) continue
        const level = damp(levels[i], cells[i], 0.32)
        levels[i] = Math.abs(cells[i] - level) < 0.004 ? cells[i] : level
        moving = true
      }
      // Paused with every cell settled, it stops until something wakes it. (`frame` still holds this
      // frame's id until here, so a wake from inside it, like a track change, doesn't start a second loop.)
      frame = visible && (playing || moving) ? requestAnimationFrame(draw) : 0
      if (!moving) return
      board.dirty = false
      // Two passes, one colour each: setting the fill colour is what costs, not the squares.
      context.clearRect(0, 0, SIZE * CELL, SIZE * CELL)
      context.globalAlpha = 1
      context.fillStyle = coloursRef.current.off
      for (let i = 0; i < cells.length; i += 1) context.fillRect((i % SIZE) * CELL + 1, Math.floor(i / SIZE) * CELL + 1, CELL - 1, CELL - 1)
      context.fillStyle = coloursRef.current.on
      for (let i = 0; i < cells.length; i += 1) {
        if (levels[i] < 0.02) continue
        context.globalAlpha = levels[i]
        context.fillRect((i % SIZE) * CELL + 1, Math.floor(i / SIZE) * CELL + 1, CELL - 1, CELL - 1)
      }
      context.globalAlpha = 1
    }

    wakeRef.current = () => {
      if (!visible || frame) return
      // Scrolling while it slept shouldn't count as a burst of speed.
      lastScroll = scrollY
      frame = requestAnimationFrame(draw)
    }
    // Only animate while the screen is on screen (the mobile drawer hides it off-canvas).
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      wakeRef.current()
    })
    observer.observe(canvas)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
      wakeRef.current = () => {}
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
    wakeRef.current()
  }

  const pattern = patterns[track]

  return (
    <section className={`life-player ${className}`} aria-label="Game of Life player">
      <div className="lp-head">
        <span className="lp-led" data-on={(running && live) || undefined} aria-hidden="true" />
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
      <div className="lp-controls">
        <button type="button" onClick={() => load(track - 1)} aria-label="Previous pattern"><PixelIcon name="prev" size={1.5} /></button>
        <button type="button" className="lp-play" onClick={() => setRunning(value => !value)} aria-label={running ? 'Pause' : 'Play'} aria-pressed={running}>
          <PixelIcon name={running ? 'pause' : 'play'} size={1.75} />
        </button>
        <button type="button" onClick={() => load(track + 1)} aria-label="Next pattern"><PixelIcon name="next" size={1.5} /></button>
      </div>
      <div className="lp-gen"><span>gen</span><span ref={generationRef} /></div>
    </section>
  )
}
