import { useEffect, useRef } from 'react'
import { damp, nextGeneration } from '../../life.js'
import { links, profile } from '../../content.js'
import { fitCanvas, prefersReducedMotion, randomBoard, runWhileVisible } from './canvas.js'
import { pad } from './format.js'

const CELL = 16
const NIGHT = '#0c1b13'
const PHOSPHOR = '#53d66f'
const AFTERGLOW = '#1f6b37'
// Click drops one of these: a glider, an R-pentomino, or an acorn.
const PATTERNS = [
  [[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]],
  [[1, 0], [2, 0], [0, 1], [1, 1], [1, 2]],
  [[1, 0], [3, 1], [0, 2], [1, 2], [4, 2], [5, 2], [6, 2]],
]

// The page lifts away to reveal a phosphor Life board fixed underneath it.
export default function FooterReveal() {
  const footerRef = useRef(null)
  const canvasRef = useRef(null)
  const generationRef = useRef(null)
  const boardRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const still = prefersReducedMotion()
    let size
    let lastStep = 0
    let lastFrame = 0

    const seed = () => {
      size = fitCanvas(canvas)
      const columns = Math.ceil(size.width / CELL)
      const rows = Math.ceil(size.height / CELL)
      const cells = randomBoard(columns, rows, 0.16)
      boardRef.current = {
        columns, rows, cells, levels: Float32Array.from(cells), glow: new Float32Array(cells.length), generation: 0,
        // With reduced motion nothing animates, so repaint once after each edit.
        redraw: () => still && draw(performance.now()),
      }
    }

    const draw = (time) => {
      const board = boardRef.current
      const elapsed = Math.min(64, time - (lastFrame || time))
      lastFrame = time
      if (!still && time - lastStep > 140) {
        board.cells = nextGeneration(board.cells, board.columns, board.rows)
        board.generation += 1
        lastStep = time
        if (board.cells.reduce((sum, cell) => sum + cell, 0) < board.cells.length * 0.03) {
          board.cells = randomBoard(board.columns, board.rows, 0.16)
        }
        generationRef.current.textContent = pad(board.generation, 4)
      }
      const fade = still ? 1 : 1 - Math.exp(-elapsed / 90)
      const cool = still ? 0 : Math.exp(-elapsed / 1400)
      const { context, width, height } = size
      context.fillStyle = NIGHT
      context.fillRect(0, 0, width, height)
      for (let i = 0; i < board.cells.length; i += 1) {
        const level = damp(board.levels[i], board.cells[i], fade)
        board.levels[i] = level
        // Dead cells leave a slow green afterglow, like phosphor on an old CRT.
        board.glow[i] = Math.max(board.glow[i] * cool, level)
        const x = (i % board.columns) * CELL + 2
        const y = Math.floor(i / board.columns) * CELL + 2
        if (board.glow[i] > 0.03) {
          context.globalAlpha = board.glow[i] * 0.5
          context.fillStyle = AFTERGLOW
          context.fillRect(x, y, CELL - 4, CELL - 4)
        }
        if (level > 0.03) {
          context.globalAlpha = level
          context.fillStyle = PHOSPHOR
          context.fillRect(x, y, CELL - 4, CELL - 4)
        }
      }
      context.globalAlpha = 1
    }

    seed()
    draw(performance.now())
    const resize = new ResizeObserver(() => {
      seed()
      draw(performance.now())
    })
    resize.observe(canvas)
    const stop = still ? () => {} : runWhileVisible(footerRef.current, draw)
    return () => {
      stop()
      resize.disconnect()
    }
  }, [])

  const plant = (event) => {
    if (event.target.closest('a, button')) return
    if (event.type === 'pointermove' && !(event.buttons & 1)) return
    const board = boardRef.current
    const rect = canvasRef.current.getBoundingClientRect()
    const x = Math.floor((event.clientX - rect.left) / CELL)
    const y = Math.floor((event.clientY - rect.top) / CELL)
    const flipX = Math.random() < 0.5 ? -1 : 1
    const flipY = Math.random() < 0.5 ? -1 : 1
    const shape = event.type === 'pointerdown' ? PATTERNS[Math.floor(Math.random() * PATTERNS.length)] : [[0, 0]]
    for (const [dx, dy] of shape) {
      const column = (x + dx * flipX + board.columns) % board.columns
      const row = (y + dy * flipY + board.rows) % board.rows
      board.cells[row * board.columns + column] = 1
    }
    board.redraw()
  }

  return (
    <footer ref={footerRef} className="footer" aria-labelledby="footer-line">
      <div className="footer-stage" onPointerDown={plant} onPointerMove={plant}>
        <canvas ref={canvasRef} className="footer-life" aria-hidden="true" />
        <div className="footer-scrim" aria-hidden="true" />
        <div className="footer-content">
          <p className="footer-hint" aria-hidden="true">
            <span><span className="hint-hover">click</span><span className="hint-touch">tap</span> anywhere to add life</span>
            <span className="footer-gen">gen <span ref={generationRef}>0000</span></span>
          </p>
          <p id="footer-line" className="footer-line">thanks for scrolling all the way down.</p>
          <div className="footer-row">
            <nav className="footer-links" aria-label="Contact">
              {links.map(link => (
                <a key={link.label} href={link.href} {...(!link.href.startsWith('mailto:') && { target: '_blank', rel: 'noreferrer' })}>
                  {link.label.toLowerCase()}
                </a>
              ))}
              <a href={profile.space}>enter orbit ↗</a>
            </nav>
            <p className="footer-meta">
              © 2026 · {profile.name.toLowerCase()} · {profile.location.toLowerCase()}
              <a className="footer-top" href="#top">back to top ↑</a>
            </p>
          </div>
        </div>
      </div>
    </footer>
  )
}
