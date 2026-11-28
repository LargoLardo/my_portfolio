import { useEffect, useRef } from 'react'
import { damp, nextGeneration } from '../../life.js'
import { fitCanvas, prefersReducedMotion, randomBoard } from './canvas.js'

export const LATTICE = 24
const INK = '#1d2421'
const ACCENT = '#2a8a4a'

// The page's dotted lattice doubles as a faint Game of Life board; the cursor seeds it.
export default function Backdrop() {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const still = prefersReducedMotion()
    let board
    let context
    let width
    let height
    let frame = 0
    let lastStep = 0
    let lastFrame = 0
    let lastCell = -1

    const seed = () => {
      ({ context, width, height } = fitCanvas(canvas))
      const columns = Math.ceil(width / LATTICE)
      const rows = Math.ceil(height / LATTICE)
      const cells = randomBoard(columns, rows, 0.09)
      // Keep the live pattern where the old board overlaps, so a mobile URL bar resize doesn't reshuffle it.
      if (board) {
        for (let y = 0; y < Math.min(rows, board.rows); y += 1) {
          for (let x = 0; x < Math.min(columns, board.columns); x += 1) cells[y * columns + x] = board.cells[y * board.columns + x]
        }
      }
      board = { columns, rows, cells, levels: Float32Array.from(cells), heat: new Float32Array(cells.length) }
    }

    // Keep the board from dying out by dropping a small random soup somewhere.
    const revive = () => {
      const alive = board.cells.reduce((sum, cell) => sum + cell, 0)
      if (alive > board.cells.length * 0.025) return
      const left = Math.floor(Math.random() * (board.columns - 6))
      const top = Math.floor(Math.random() * (board.rows - 6))
      for (let y = 0; y < 6; y += 1) {
        for (let x = 0; x < 6; x += 1) if (Math.random() < 0.45) board.cells[(top + y) * board.columns + left + x] = 1
      }
    }

    const draw = (time) => {
      const elapsed = Math.min(64, time - (lastFrame || time))
      lastFrame = time
      if (!still && time - lastStep > 460) {
        board.cells = nextGeneration(board.cells, board.columns, board.rows)
        revive()
        lastStep = time
      }
      const fade = still ? 1 : 1 - Math.exp(-elapsed / 280)
      const cool = Math.exp(-elapsed / 900)
      context.clearRect(0, 0, width, height)
      context.fillStyle = INK
      for (let i = 0; i < board.cells.length; i += 1) {
        const level = damp(board.levels[i], board.cells[i], fade)
        board.levels[i] = level
        if (level < 0.02) continue
        context.globalAlpha = level * 0.07
        context.fillRect((i % board.columns) * LATTICE + 3, Math.floor(i / board.columns) * LATTICE + 3, LATTICE - 6, LATTICE - 6)
      }
      // Cells the cursor planted glow green for a moment.
      context.fillStyle = ACCENT
      for (let i = 0; i < board.heat.length; i += 1) {
        if (board.heat[i] < 0.02) continue
        board.heat[i] *= cool
        context.globalAlpha = board.heat[i] * board.levels[i] * 0.32
        context.fillRect((i % board.columns) * LATTICE + 3, Math.floor(i / board.columns) * LATTICE + 3, LATTICE - 6, LATTICE - 6)
      }
      context.globalAlpha = 1
      if (!still) frame = requestAnimationFrame(draw)
    }

    const plant = (event) => {
      if (event.pointerType !== 'mouse') return
      const x = Math.floor(event.clientX / LATTICE)
      const y = Math.floor(event.clientY / LATTICE)
      const cell = y * board.columns + x
      if (cell === lastCell || x >= board.columns || y >= board.rows) return
      lastCell = cell
      // Plant the cell and a random neighbour so the trail has a chance to live.
      const neighbour = ((y + Math.round(Math.random() * 2 - 1) + board.rows) % board.rows) * board.columns
        + ((x + Math.round(Math.random() * 2 - 1) + board.columns) % board.columns)
      for (const index of [cell, neighbour]) {
        board.cells[index] = 1
        board.heat[index] = 1
      }
    }

    const resize = () => {
      seed()
      if (still) draw(0)
    }

    seed()
    if (still) draw(0)
    else {
      frame = requestAnimationFrame(draw)
      addEventListener('pointermove', plant, { passive: true })
    }
    addEventListener('resize', resize)
    return () => {
      cancelAnimationFrame(frame)
      removeEventListener('pointermove', plant)
      removeEventListener('resize', resize)
    }
  }, [])

  return (
    <div className="backdrop" aria-hidden="true">
      <canvas ref={canvasRef} className="backdrop-life" />
      <div className="backdrop-grain" />
    </div>
  )
}
