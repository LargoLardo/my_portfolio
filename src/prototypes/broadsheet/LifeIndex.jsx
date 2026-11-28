import { useEffect, useRef, useState } from 'react'
import { nextGeneration } from '../../life.js'

const COLUMNS = 40
const ROWS = 14
const STEP_MS = 220

function soup() {
  const cells = new Uint8Array(COLUMNS * ROWS)
  for (let i = 0; i < cells.length; i += 1) cells[i] = Math.random() < 0.3 ? 1 : 0
  return cells
}

const count = cells => cells.reduce((sum, cell) => sum + cell, 0)

function createBoard() {
  const cells = soup()
  return { cells, births: new Uint8Array(cells.length), generation: 0, still: 0 }
}

// The masthead's "markets" ear: a tiny live board reported like a stock index.
export default function LifeIndex() {
  const canvasRef = useRef(null)
  const [initialBoard] = useState(createBoard)
  const boardRef = useRef(initialBoard)
  const drawRef = useRef(null)
  const [stats, setStats] = useState({ generation: 0, population: count(initialBoard.cells), change: 0 })

  const reseed = () => {
    boardRef.current = createBoard()
    setStats({ generation: 0, population: count(boardRef.current.cells), change: 0 })
    drawRef.current?.()
  }

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas.getContext('2d')
    const styles = getComputedStyle(canvas)
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
    let visible = true
    let timer = 0

    const draw = () => {
      const { cells, births } = boardRef.current
      const size = canvas.width / COLUMNS
      context.clearRect(0, 0, canvas.width, canvas.height)
      for (let i = 0; i < cells.length; i += 1) {
        if (!cells[i]) continue
        context.fillStyle = births[i] ? styles.getPropertyValue('--accent').trim() : styles.color
        context.fillRect((i % COLUMNS) * size + 1, Math.floor(i / COLUMNS) * size + 1, size - 2, size - 2)
      }
    }

    const step = () => {
      const board = boardRef.current
      const before = count(board.cells)
      const next = nextGeneration(board.cells, COLUMNS, ROWS)
      board.births = next.map((cell, i) => cell && !board.cells[i] ? 1 : 0)
      board.cells = next
      board.generation += 1
      const population = count(next)
      board.still = population === before ? board.still + 1 : 0
      // A dead or settled market reopens with a fresh soup.
      if (!population || board.still > 24 || board.generation > 480) {
        board.cells = soup()
        board.births.fill(0)
        board.generation = 0
        board.still = 0
      }
      setStats({ generation: board.generation, population: count(board.cells), change: population - before })
      draw()
    }

    const schedule = () => {
      clearInterval(timer)
      timer = visible && !document.hidden && !reducedMotion.matches ? setInterval(step, STEP_MS) : 0
    }

    const resize = () => {
      const ratio = Math.min(devicePixelRatio || 1, 2)
      const size = Math.max(3, Math.floor((canvas.clientWidth * ratio) / COLUMNS))
      canvas.width = size * COLUMNS
      canvas.height = size * ROWS
      draw()
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      schedule()
    })
    const sizer = new ResizeObserver(resize)
    observer.observe(canvas)
    sizer.observe(canvas)
    document.addEventListener('visibilitychange', schedule)
    reducedMotion.addEventListener('change', schedule)
    drawRef.current = draw
    resize()
    schedule()
    return () => {
      clearInterval(timer)
      drawRef.current = null
      observer.disconnect()
      sizer.disconnect()
      document.removeEventListener('visibilitychange', schedule)
      reducedMotion.removeEventListener('change', schedule)
    }
  }, [])

  const rising = stats.change >= 0
  return (
    <figure className="life-index">
      <figcaption className="life-index-head">
        <span>Life index</span>
        <span>B3/S23</span>
      </figcaption>
      <button type="button" className="life-index-board" onClick={reseed} aria-label="Reseed the Life index board">
        <canvas ref={canvasRef} aria-hidden="true" />
      </button>
      <p className="life-index-stats" aria-live="off">
        <span>Pop <strong>{String(stats.population).padStart(3, '0')}</strong></span>
        <span className={rising ? 'is-up' : 'is-down'}>{rising ? '▲' : '▼'} {Math.abs(stats.change)}</span>
        <span>Gen {String(stats.generation).padStart(3, '0')}</span>
      </p>
    </figure>
  )
}
