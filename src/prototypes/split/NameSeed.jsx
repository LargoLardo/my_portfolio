import { useEffect, useRef, useState } from 'react'
import { damp, nextGeneration } from '../../life.js'
import { fitCanvas, prefersReducedMotion, runWhileVisible } from './canvas.js'
import { textCells } from './glyphs.js'

const COLUMNS = 47
const ROWS = 13
const INK = '#1d2421'
const ACCENT = '#2a8a4a'
const DOT = 'rgba(29, 36, 33, 0.16)'

function nameBoard() {
  const cells = new Uint8Array(COLUMNS * ROWS)
  for (const index of textCells('LOGAN ZHAO', COLUMNS, ROWS)) cells[index] = 1
  return cells
}

// The name, spelled as a Game of Life seed. Run it, reseed it, or draw on it.
export default function NameSeed() {
  const canvasRef = useRef(null)
  const boardRef = useRef(null)
  const runningRef = useRef(false)
  const [running, setRunning] = useState(false)
  const [stats, setStats] = useState({ generation: 0, population: 0 })

  useEffect(() => {
    runningRef.current = running
  }, [running])

  useEffect(() => {
    const canvas = canvasRef.current
    const still = prefersReducedMotion()
    const target = nameBoard()
    // Births sweep in left to right on first paint.
    const births = [...target.keys()].filter(index => target[index])
      .map(index => [index, (index % COLUMNS) / COLUMNS * 650 + Math.random() * 120])
      .sort((a, b) => a[1] - b[1])
    let born = still ? births.length : 0
    const board = {
      cells: still ? target : new Uint8Array(target.length),
      levels: new Float32Array(target.length),
      age: new Uint16Array(target.length),
      generation: 0,
    }
    boardRef.current = board
    let size = fitCanvas(canvas)
    let start = 0
    let lastStep = 0
    let lastFrame = 0

    const report = () => setStats({ generation: board.generation, population: board.cells.reduce((sum, cell) => sum + cell, 0) })

    const draw = (time) => {
      start ||= time
      if (born < births.length) {
        while (born < births.length && births[born][1] <= time - start) board.cells[births[born++][0]] = 1
        report()
      }
      if (runningRef.current && time - lastStep > 120) {
        const next = nextGeneration(board.cells, COLUMNS, ROWS)
        for (let i = 0; i < next.length; i += 1) board.age[i] = next[i] && board.cells[i] ? Math.min(board.age[i] + 1, 999) : 0
        board.cells = next
        board.generation += 1
        lastStep = time
        report()
      }

      const elapsed = Math.min(64, time - (lastFrame || time))
      lastFrame = time
      const fade = still ? 1 : 1 - Math.exp(-elapsed / 70)
      const { context, width, height } = size
      const cell = width / COLUMNS
      context.clearRect(0, 0, width, height)
      context.fillStyle = DOT
      for (let y = 1; y < ROWS; y += 1) for (let x = 1; x < COLUMNS; x += 1) context.fillRect(x * cell - 0.75, y * cell - 0.75, 1.5, 1.5)
      for (let i = 0; i < board.cells.length; i += 1) {
        const level = damp(board.levels[i], board.cells[i], fade)
        board.levels[i] = level
        if (level < 0.02) continue
        // Newborn cells flash green before settling into ink.
        context.fillStyle = runningRef.current && board.age[i] === 0 ? ACCENT : INK
        context.globalAlpha = level
        context.fillRect((i % COLUMNS) * cell + 1, Math.floor(i / COLUMNS) * cell + 1, cell - 2, cell - 2)
      }
      context.globalAlpha = 1
    }

    const resize = new ResizeObserver(() => {
      size = fitCanvas(canvas)
      if (still) draw(performance.now())
    })
    resize.observe(canvas)
    report()
    const stop = runWhileVisible(canvas, draw)
    return () => {
      stop()
      resize.disconnect()
    }
  }, [])

  const reseed = () => {
    const board = boardRef.current
    board.cells = nameBoard()
    board.age.fill(0)
    board.generation = 0
    setRunning(false)
    setStats({ generation: 0, population: board.cells.reduce((sum, cell) => sum + cell, 0) })
  }

  const paint = (event) => {
    if (event.type === 'pointermove' && !(event.buttons & 1)) return
    const board = boardRef.current
    const rect = event.currentTarget.getBoundingClientRect()
    const x = Math.floor((event.clientX - rect.left) / rect.width * COLUMNS)
    const y = Math.floor((event.clientY - rect.top) / rect.height * ROWS)
    if (x < 0 || x >= COLUMNS || y < 0 || y >= ROWS) return
    board.cells[y * COLUMNS + x] = 1
    setStats(stats => ({ ...stats, population: board.cells.reduce((sum, cell) => sum + cell, 0) }))
  }

  return (
    <figure className="seed">
      <canvas
        ref={canvasRef}
        className="seed-board"
        role="img"
        aria-label="Logan Zhao spelled in Game of Life cells. Draw on the board to add cells."
        onPointerDown={paint}
        onPointerMove={paint}
      />
      <figcaption className="seed-controls">
        <button type="button" className="seed-button" aria-pressed={running} onClick={() => setRunning(value => !value)}>
          <span className={`seed-glyph ${running ? 'is-pause' : 'is-play'}`} aria-hidden="true" />
          {running ? 'pause' : 'run the name'}
        </button>
        <button type="button" className="seed-button" onClick={reseed}>reseed</button>
        <span className="seed-stats" aria-live="off">
          gen {String(stats.generation).padStart(3, '0')} · pop {String(stats.population).padStart(3, '0')}
        </span>
      </figcaption>
    </figure>
  )
}
