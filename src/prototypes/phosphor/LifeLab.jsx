import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { RULES, parseRule, randomCells, step } from './lifeRules.js'

const CELL = 10
const STEP_MS = 90

// A small Life-like playground: draw cells, step through generations, and swap the birth/survival rule.
export default function LifeLab({ reducedMotion }) {
  const [ruleId, setRuleId] = useState(RULES[0].id)
  const [playing, setPlaying] = useState(!reducedMotion)
  const canvasRef = useRef(null)
  const boardRef = useRef(null)
  const generationRef = useRef(null)
  const populationRef = useRef(null)
  const playingRef = useRef(playing)
  const ruleRef = useRef({ ...RULES[0], mask: parseRule(RULES[0].rule) })
  const rule = RULES.find(item => item.id === ruleId)

  useEffect(() => {
    playingRef.current = playing
  }, [playing])

  const readout = () => {
    const board = boardRef.current
    generationRef.current.textContent = String(board.generation).padStart(5, '0')
    populationRef.current.textContent = String(board.cells.reduce((sum, cell) => sum + cell, 0)).padStart(5, '0')
  }

  const reseed = (density = ruleRef.current.density) => {
    const board = boardRef.current
    board.cells = randomCells(board.cells.length, density)
    board.generation = 0
    board.dirty = true
    readout()
  }

  const advance = () => {
    const board = boardRef.current
    board.cells = step(board.cells, board.columns, board.rows, ruleRef.current.mask)
    board.generation += 1
    board.dirty = true
    readout()
  }

  const onStep = useEffectEvent(advance)
  const onReset = useEffectEvent(readout)

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas.getContext('2d')
    let animation = 0
    let last = 0
    let lastStep = 0
    let visible = false

    const resize = () => {
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      const columns = Math.max(8, Math.floor(width / CELL))
      const rows = Math.max(8, Math.floor(height / CELL))
      const current = boardRef.current
      if (current?.columns === columns && current?.rows === rows) return
      const cells = randomCells(columns * rows, ruleRef.current.density)
      boardRef.current = { cells, levels: Float32Array.from(cells), columns, rows, generation: 0, dirty: true }
      const ratio = Math.min(devicePixelRatio, 2)
      canvas.width = columns * CELL * ratio
      canvas.height = rows * CELL * ratio
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      onReset()
    }

    const paint = (elapsed) => {
      const board = boardRef.current
      const fade = 1 - Math.exp(-elapsed / 70)
      let moving = false
      context.clearRect(0, 0, board.columns * CELL, board.rows * CELL)
      context.fillStyle = '#53d66f'
      for (let i = 0; i < board.cells.length; i += 1) {
        const level = board.levels[i] + (board.cells[i] - board.levels[i]) * fade
        board.levels[i] = level
        if (Math.abs(board.cells[i] - level) > 0.01) moving = true
        if (level < 0.02) continue
        context.globalAlpha = board.cells[i] ? level : level * 0.45
        context.fillRect((i % board.columns) * CELL + 1, Math.floor(i / board.columns) * CELL + 1, CELL - 2, CELL - 2)
      }
      context.globalAlpha = 1
      board.dirty = moving
    }

    const frame = (time) => {
      animation = requestAnimationFrame(frame)
      const elapsed = Math.min(64, time - (last || time))
      last = time
      if (!visible || document.hidden) return
      if (playingRef.current && time - lastStep > STEP_MS) {
        onStep()
        lastStep = time
      }
      if (boardRef.current.dirty) paint(elapsed)
    }

    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(canvas)
    const visibility = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting })
    visibility.observe(canvas)
    resize()
    animation = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(animation)
      resizeObserver.disconnect()
      visibility.disconnect()
    }
  }, [])

  // Painting erases when the stroke starts on a live cell, and draws otherwise.
  const strokeRef = useRef(null)
  const cellAt = (event) => {
    const board = boardRef.current
    const rect = event.currentTarget.getBoundingClientRect()
    const column = Math.floor((event.clientX - rect.left) / rect.width * board.columns)
    const row = Math.floor((event.clientY - rect.top) / rect.height * board.rows)
    if (column < 0 || row < 0 || column >= board.columns || row >= board.rows) return -1
    return row * board.columns + column
  }
  const paintCell = (index) => {
    if (index < 0) return
    const board = boardRef.current
    board.cells[index] = strokeRef.current
    board.dirty = true
    readout()
  }

  return (
    <div className="lab">
      <div className="lab-board">
        <canvas
          ref={canvasRef}
          className="lab-canvas"
          role="img"
          aria-label={`Life-like automaton running the ${rule.label} rule. Drag to draw or erase cells.`}
          onPointerDown={(event) => {
            const index = cellAt(event)
            if (index < 0) return
            event.currentTarget.setPointerCapture(event.pointerId)
            strokeRef.current = boardRef.current.cells[index] ? 0 : 1
            paintCell(index)
          }}
          onPointerMove={(event) => { if (strokeRef.current !== null) paintCell(cellAt(event)) }}
          onPointerUp={() => { strokeRef.current = null }}
          onPointerCancel={() => { strokeRef.current = null }}
        />
      </div>

      <div className="lab-panel">
        <fieldset className="lab-rules">
          <legend>rule</legend>
          {RULES.map(item => (
            <label key={item.id} className="lab-rule">
              <input
                type="radio"
                name="life-rule"
                value={item.id}
                checked={item.id === ruleId}
                onChange={() => {
                  ruleRef.current = { ...item, mask: parseRule(item.rule) }
                  setRuleId(item.id)
                  reseed(item.density)
                }}
              />
              <span className="lab-rule-name">{item.label}</span>
              <span className="lab-rule-code">{item.rule}</span>
            </label>
          ))}
        </fieldset>

        <dl className="lab-readout">
          <div><dt>gen</dt><dd ref={generationRef}>00000</dd></div>
          <div><dt>pop</dt><dd ref={populationRef}>00000</dd></div>
        </dl>

        <div className="lab-controls">
          <button type="button" className="lab-primary" aria-pressed={playing} onClick={() => setPlaying(value => !value)}>
            <span className={`play-glyph ${playing ? 'is-pause' : 'is-play'}`} aria-hidden="true" />
            {playing ? 'pause' : 'play'}
          </button>
          <button type="button" onClick={advance} disabled={playing}>step</button>
          <button type="button" onClick={() => reseed()}>random</button>
          <button type="button" onClick={() => reseed(0)}>clear</button>
        </div>
        <p className="lab-hint">drag on the board to draw · start a stroke on a live cell to erase</p>
      </div>
    </div>
  )
}
