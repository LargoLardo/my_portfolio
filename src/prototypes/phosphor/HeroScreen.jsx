import { useEffect, useImperativeHandle, useRef, useState } from 'react'
import { profile } from '../../content.js'
import { nameCells } from './glyphs.js'
import { randomCells, step } from './lifeRules.js'

const STEP_MS = 150
const DENSITY = 0.16
const lerp = (from, to, amount) => from + (to - from) * amount
const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const smoothstep = t => t * t * (3 - 2 * t)
const pad = number => String(number).padStart(6, '0')

// Gliders heading each diagonal, as [x, y] offsets.
const GLIDER = [[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]]

/**
 * A full-viewport Life board that, as the page scrolls, shrinks and rounds into the
 * first bento tile (`slotRef`). The board stays live once docked.
 */
export default function HeroScreen({ ref, slotRef, running, onToggleRunning, reducedMotion }) {
  const trackRef = useRef(null)
  const stageRef = useRef(null)
  const screenRef = useRef(null)
  const canvasRef = useRef(null)
  const frameRef = useRef(null)
  const generationRef = useRef(null)
  const boardRef = useRef(null)
  const viewRef = useRef({ tx: 0, ty: 0, scale: 1 })
  const hoverRef = useRef(-1)
  const pointerTypeRef = useRef('mouse')
  const runningRef = useRef(running)
  const [phase, setPhase] = useState(reducedMotion ? 'done' : 'name')
  const phaseRef = useRef(phase)

  useEffect(() => {
    runningRef.current = running
    phaseRef.current = phase
  }, [running, phase])

  const reseed = () => {
    const board = boardRef.current
    board.cells = randomCells(board.cells.length, DENSITY)
    board.generation = 0
    board.dirty = true
    setPhase('done')
  }

  useImperativeHandle(ref, () => ({ reseed }))

  // Board, render loop, and the scroll-linked dock.
  useEffect(() => {
    const track = trackRef.current
    const stage = stageRef.current
    const screen = screenRef.current
    const canvas = canvasRef.current
    const frameElement = frameRef.current
    const context = canvas.getContext('2d')
    let animation = 0
    let last = 0
    let lastStep = 0
    let travel = 0
    let progress = reducedMotion ? 1 : 0
    let visible = true
    let previousLayout = ''

    const resize = () => {
      const width = stage.clientWidth
      const height = stage.clientHeight
      travel = track.offsetHeight - height
      const current = boardRef.current
      if (current && current.width === width && current.height === height) return
      const cellSize = width < 700 ? 14 : 18
      const columns = Math.ceil(width / cellSize)
      const rows = Math.ceil(height / cellSize)
      const cells = current || phaseRef.current !== 'name' ? randomCells(columns * rows, DENSITY) : new Uint8Array(columns * rows)
      boardRef.current = { cells, levels: Float32Array.from(cells), columns, rows, cellSize, width, height, generation: 0, dirty: true }
      const ratio = Math.min(devicePixelRatio, 2)
      canvas.width = width * ratio
      canvas.height = height * ratio
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      previousLayout = ''
    }

    // Interpolate the screen from the full stage to the slot tile's live position.
    const layout = (elapsed) => {
      const target = travel > 0 ? clamp(-track.getBoundingClientRect().top / travel, 0, 1) : 1
      progress = reducedMotion ? target : lerp(progress, target, 1 - Math.exp(-elapsed / 70))
      if (Math.abs(target - progress) < 0.0004) progress = target
      const eased = smoothstep(progress)
      const stageRect = stage.getBoundingClientRect()
      const slot = slotRef.current.getBoundingClientRect()
      const width = stageRect.width
      const height = stageRect.height
      const rect = {
        left: lerp(0, slot.left - stageRect.left, eased),
        top: lerp(0, slot.top - stageRect.top, eased),
        width: lerp(width, slot.width, eased),
        height: lerp(height, slot.height, eased),
      }
      const key = `${rect.left.toFixed(1)},${rect.top.toFixed(1)},${rect.width.toFixed(1)},${rect.height.toFixed(1)}`
      if (key === previousLayout) return
      previousLayout = key
      const radius = lerp(0, 20, eased)
      const scale = Math.max(rect.width / width, rect.height / height)
      const view = viewRef.current
      view.scale = scale
      view.tx = rect.left + rect.width / 2 - (width / 2) * scale
      view.ty = rect.top + rect.height / 2 - (height / 2) * scale
      screen.style.clipPath = `inset(${rect.top}px ${width - rect.left - rect.width}px ${height - rect.top - rect.height}px ${rect.left}px round ${radius}px)`
      canvas.style.transform = `translate(${view.tx}px, ${view.ty}px) scale(${scale})`
      frameElement.style.transform = `translate(${rect.left}px, ${rect.top}px)`
      frameElement.style.width = `${rect.width}px`
      frameElement.style.height = `${rect.height}px`
      frameElement.style.borderRadius = `${radius}px`
      stage.style.setProperty('--p', eased.toFixed(4))
      // The overview tiles read this to stay hidden until the board has nearly settled.
      document.documentElement.style.setProperty('--dock', eased.toFixed(4))
      stage.toggleAttribute('data-docked', eased > 0.985)
    }

    const paint = (elapsed) => {
      const board = boardRef.current
      const { cells, levels, columns, cellSize } = board
      // Births light up quickly; deaths leave a slow phosphor afterglow.
      const rise = 1 - Math.exp(-elapsed / 60)
      const fall = 1 - Math.exp(-elapsed / 480)
      let moving = false
      context.clearRect(0, 0, board.width, board.height)
      context.fillStyle = '#53d66f'
      for (let i = 0; i < cells.length; i += 1) {
        const alive = cells[i]
        const before = levels[i]
        const level = before + (alive - before) * (alive ? rise : fall)
        levels[i] = level
        if (Math.abs(alive - level) > 0.01) moving = true
        if (level < 0.015) continue
        const x = (i % columns) * cellSize
        const y = Math.floor(i / columns) * cellSize
        if (alive) {
          context.globalAlpha = level * 0.09
          context.fillRect(x - 3, y - 3, cellSize + 6, cellSize + 6)
          context.globalAlpha = level
        } else {
          context.globalAlpha = level * 0.5
        }
        context.fillRect(x + 1, y + 1, cellSize - 2, cellSize - 2)
      }
      const hovered = hoverRef.current
      if (hovered >= 0) {
        context.globalAlpha = 0.95
        context.strokeStyle = '#ffb547'
        context.lineWidth = 1.5
        context.strokeRect((hovered % columns) * cellSize + 1.5, Math.floor(hovered / columns) * cellSize + 1.5, cellSize - 3, cellSize - 3)
      }
      context.globalAlpha = 1
      board.dirty = moving
    }

    const frame = (time) => {
      animation = requestAnimationFrame(frame)
      const elapsed = Math.min(64, time - (last || time))
      last = time
      if (!visible || document.hidden) return
      layout(elapsed)
      const board = boardRef.current
      if (runningRef.current && phaseRef.current !== 'name' && time - lastStep > STEP_MS) {
        board.cells = step(board.cells, board.columns, board.rows)
        board.generation += 1
        board.dirty = true
        lastStep = time
        generationRef.current.textContent = pad(board.generation)
      }
      if (board.dirty || phaseRef.current !== 'done') paint(elapsed)
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      // A jump past the hero can skip the frames that finish the dock, so settle the tiles here.
      if (!visible && entry.boundingClientRect.top < 0) document.documentElement.style.setProperty('--dock', '1')
    })
    observer.observe(stage)
    resize()
    addEventListener('resize', resize)
    animation = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(animation)
      removeEventListener('resize', resize)
      observer.disconnect()
      document.documentElement.style.removeProperty('--dock')
    }
  }, [reducedMotion, slotRef])

  // Opening: the name sweeps in alone, then life spreads outward from it.
  useEffect(() => {
    document.documentElement.toggleAttribute('data-booting', phase === 'name')
    if (phase === 'done') return
    const board = boardRef.current
    const { columns, rows, cellSize, width, height } = board
    const position = index => [(index % columns + 0.5) * cellSize, (Math.floor(index / columns) + 0.5) * cellSize]
    let births = []
    if (phase === 'name') {
      board.cells.fill(0)
      board.levels.fill(0)
      births = nameCells(columns, rows).map(index => [index, (position(index)[0] / width + Math.random() * 0.12) * 700])
    } else {
      for (let index = 0; index < columns * rows; index += 1) {
        if (Math.random() >= DENSITY) continue
        const [x, y] = position(index)
        births.push([index, Math.hypot(x - width / 2, y - height / 2) / Math.hypot(width, height) * 1700 + Math.random() * 120])
      }
    }
    births.sort((a, b) => a[1] - b[1])
    let animation
    let hold
    let start
    let next = 0
    const tick = (time) => {
      if (boardRef.current !== board) return setPhase(phase === 'name' ? 'spread' : 'done')
      start ??= time
      while (next < births.length && births[next][1] <= time - start) board.cells[births[next++][0]] = 1
      board.dirty = true
      if (next < births.length) animation = requestAnimationFrame(tick)
      else if (phase === 'name') hold = setTimeout(() => setPhase('spread'), 650)
      else setPhase('done')
    }
    animation = requestAnimationFrame(tick)
    const skip = () => setPhase('spread')
    const skipEvents = phase === 'name' ? ['pointerdown', 'keydown', 'wheel', 'touchmove'] : []
    skipEvents.forEach(type => addEventListener(type, skip, { passive: true }))
    return () => {
      cancelAnimationFrame(animation)
      clearTimeout(hold)
      skipEvents.forEach(type => removeEventListener(type, skip))
    }
  }, [phase])

  useEffect(() => () => document.documentElement.removeAttribute('data-booting'), [])

  const cellAt = (event) => {
    const board = boardRef.current
    const stage = stageRef.current.getBoundingClientRect()
    const { tx, ty, scale } = viewRef.current
    const column = Math.floor((event.clientX - stage.left - tx) / scale / board.cellSize)
    const row = Math.floor((event.clientY - stage.top - ty) / scale / board.cellSize)
    if (column < 0 || row < 0 || column >= board.columns || row >= board.rows) return -1
    return row * board.columns + column
  }

  const launchGlider = (index) => {
    const board = boardRef.current
    const flipX = Math.random() < 0.5 ? 1 : -1
    const flipY = Math.random() < 0.5 ? 1 : -1
    const column = index % board.columns
    const row = Math.floor(index / board.columns)
    for (const [x, y] of GLIDER) {
      const cellX = (column + (x - 1) * flipX + board.columns) % board.columns
      const cellY = (row + (y - 1) * flipY + board.rows) % board.rows
      board.cells[cellY * board.columns + cellX] = 1
    }
    board.dirty = true
  }

  return (
    <header className="hero-track" ref={trackRef} id="top">
      <div className="hero-stage" ref={stageRef} data-phase={phase}>
        <div
          className="hero-screen"
          ref={screenRef}
          onPointerDown={(event) => {
            // Touch launches on tap (click) instead, so a scroll gesture doesn't spawn gliders.
            pointerTypeRef.current = event.pointerType
            if (event.pointerType !== 'mouse') return
            const index = cellAt(event)
            if (index < 0) return
            event.currentTarget.setPointerCapture(event.pointerId)
            launchGlider(index)
          }}
          onClick={(event) => {
            if (pointerTypeRef.current === 'mouse') return
            const index = cellAt(event)
            if (index >= 0) launchGlider(index)
          }}
          onPointerMove={(event) => {
            if (event.pointerType !== 'mouse') return
            const index = cellAt(event)
            hoverRef.current = index
            boardRef.current.dirty = true
            if (event.buttons === 1 && index >= 0) boardRef.current.cells[index] = 1
          }}
          onPointerLeave={() => {
            hoverRef.current = -1
            boardRef.current.dirty = true
          }}
        >
          <canvas ref={canvasRef} className="hero-canvas" role="img" aria-label="Conway's Game of Life. Click the board to launch gliders, or drag to draw cells." />
        </div>
        <div className="hero-scrim" aria-hidden="true" />

        <div className="hero-copy">
          <p className="hero-kicker"><span className="live-dot" aria-hidden="true" />machine learning · creative tools · interactive systems</p>
          <h1 className="hero-name" aria-label={profile.name}>
            {profile.name.toUpperCase().split('').map((letter, index) => (
              <span key={index} aria-hidden="true" style={{ '--i': index }}>{letter === ' ' ? ' ' : letter}</span>
            ))}
          </h1>
          <p className="hero-tagline">{profile.tagline}</p>
        </div>
        <p className="hero-hint" aria-hidden="true">
          <span>scroll to dock</span><span className="hero-hint-arrow">↓</span>
          <span className="hero-hint-extra">click to launch gliders · <kbd>⌘K</kbd></span>
        </p>

        <div className="screen-frame" ref={frameRef}>
          <div className="screen-caption">
            <span className="screen-title"><span className="live-dot" aria-hidden="true" />life.exe</span>
            <span className="screen-generation">gen <span ref={generationRef}>000000</span></span>
            <span className="screen-actions">
              <button type="button" onClick={onToggleRunning} aria-pressed={!running} aria-label={running ? 'Pause the board' : 'Play the board'}>
                {running ? 'pause' : 'play'}
              </button>
              <button type="button" onClick={reseed} aria-label="Reseed the board">reseed</button>
            </span>
          </div>
        </div>
      </div>
    </header>
  )
}
