import { useEffect, useRef, useState } from 'react'
import { profile } from '../../content.js'
import { glyphs } from '../cartridge/pixels.js'
import { randomCells, step } from '../phosphor/lifeRules.js'
import { SIZE } from './LifePlayer.jsx'

const STEP_MS = 150
const DENSITY = 0.16
const lerp = (from, to, amount) => from + (to - from) * amount
const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const smoothstep = t => t * t * (3 - 2 * t)

// Gliders heading each diagonal, as [x, y] offsets.
const GLIDER = [[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]]

// The title is the page's own pixel name (same glyphs, same layout as cartridge's NameCells), so it
// can fly down into the hero and hand over to it without a seam.
const WORDS = ['LOGAN', 'ZHAO_']
const noise = (seed) => {
  const hash = Math.sin(seed * 127.1 + 311.7) * 43758.5453
  return hash - Math.floor(hash)
}

function TitleGlyph({ letter, slot }) {
  const rects = []
  for (let y = 0; y < 7; y += 1) {
    for (let x = 0; x < 5; x += 1) {
      const delay = (slot * 6 + x) * 9 + noise(slot * 97 + y * 7 + x) * 110
      rects.push(<rect key={`g${x}${y}`} className="ghost" x={x + 0.07} y={y + 0.07} width="0.86" height="0.86" />)
      if (glyphs[letter][y][x] === '#') {
        rects.push(<rect key={`p${x}${y}`} className="px is-on" x={x + 0.07} y={y + 0.07} width="0.86" height="0.86" style={{ '--d': `${Math.round(delay)}ms` }} />)
      }
    }
  }
  return <svg className={letter === '_' ? 'glyph is-cursor' : 'glyph'} viewBox="0 0 5 7" shapeRendering="crispEdges">{rects}</svg>
}

// Copy the player-sized window in the middle of the board out of it, or back into it.
function readWindow(board) {
  const cells = new Uint8Array(SIZE * SIZE)
  const levels = new Float32Array(SIZE * SIZE)
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const index = (board.top + y) * board.columns + board.left + x
      cells[y * SIZE + x] = board.cells[index]
      levels[y * SIZE + x] = board.levels[index]
    }
  }
  return { cells, levels, generation: board.generation }
}

function writeWindow(board, { cells, levels, generation }) {
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const index = (board.top + y) * board.columns + board.left + x
      board.cells[index] = cells[y * SIZE + x]
      board.levels[index] = levels[y * SIZE + x]
    }
  }
  board.generation = generation
  board.dirty = true
}

/**
 * The intro: a full-screen Life board over the page. Scrolling through `trackRef` shrinks it into
 * the life player's screen. The camera zooms so the SIZE × SIZE cells in the middle of the board
 * land exactly on the player's cells, then the board hands them over and hides. Scrolling back up
 * takes the player's cells back, so whatever was playing carries on across the full screen.
 */
export default function BootScreen({ trackRef, playerRef, nameRef, palette, reducedMotion, onDock }) {
  const rootRef = useRef(null)
  const screenRef = useRef(null)
  const canvasRef = useRef(null)
  const frameRef = useRef(null)
  const titleRef = useRef(null)
  const boardRef = useRef(null)
  const viewRef = useRef({ tx: 0, ty: 0, scale: 1 })
  const hoverRef = useRef(-1)
  const pointerTypeRef = useRef('mouse')
  const coloursRef = useRef({ cell: '#53d66f', hover: '#ffb547' })
  const onDockRef = useRef(onDock)
  const [phase, setPhase] = useState(reducedMotion ? 'done' : 'name')
  const [drawn, setDrawn] = useState(false)
  const phaseRef = useRef(phase)

  useEffect(() => {
    onDockRef.current = onDock
    phaseRef.current = phase
  })

  // Board, render loop, and the scroll-linked dock.
  useEffect(() => {
    const root = document.documentElement
    const overlay = rootRef.current
    const screen = screenRef.current
    const canvas = canvasRef.current
    const frameElement = frameRef.current
    const title = titleRef.current
    const titleWords = title.querySelector('.name-words')
    const context = canvas.getContext('2d')
    let animation = 0
    let last = 0
    let lastStep = 0
    let progress = null
    let docked = false
    let adopted = null
    let previousLayout = ''

    const resize = () => {
      const width = screen.clientWidth
      const height = screen.clientHeight
      const current = boardRef.current
      if (current && current.width === width && current.height === height) return
      const cellSize = width < 700 ? 14 : 18
      const columns = Math.ceil(width / cellSize)
      const rows = Math.ceil(height / cellSize)
      const cells = current || phaseRef.current !== 'name' ? randomCells(columns * rows, DENSITY) : new Uint8Array(columns * rows)
      boardRef.current = {
        cells,
        levels: Float32Array.from(cells),
        columns,
        rows,
        cellSize,
        width,
        height,
        // The player's window: the block of cells in the middle that docks into its screen.
        left: Math.max(0, Math.floor((columns - SIZE) / 2)),
        top: Math.max(0, Math.floor((rows - SIZE) / 2)),
        generation: current?.generation ?? 0,
        dirty: true,
      }
      const ratio = Math.min(devicePixelRatio, 2)
      canvas.width = width * ratio
      canvas.height = height * ratio
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      previousLayout = ''
    }

    const dock = () => {
      docked = true
      adopted = playerRef.current
      adopted?.adopt(readWindow(boardRef.current))
      overlay.setAttribute('data-docked', '')
      root.setAttribute('data-docked', '')
      root.setAttribute('data-booted', '')
      onDockRef.current?.(true)
    }

    const undock = () => {
      docked = false
      const snapshot = playerRef.current?.snapshot()
      if (snapshot) writeWindow(boardRef.current, snapshot)
      overlay.removeAttribute('data-docked')
      root.removeAttribute('data-docked')
      onDockRef.current?.(false)
    }

    // Interpolate the board from the full screen to the player's screen.
    const layout = (elapsed) => {
      const travel = trackRef.current?.offsetHeight ?? 0
      const target = travel > 0 ? clamp(scrollY / travel, 0, 1) : 1
      // The first frame lands where the page already is, so a load part-way down doesn't animate.
      progress = progress === null || reducedMotion ? target : lerp(progress, target, 1 - Math.exp(-elapsed / 70))
      if (Math.abs(target - progress) < 0.0004) progress = target
      const screenElement = playerRef.current?.screen
      if (!screenElement) return
      // Targets in the page's flow still have scrolling left to do; aim for where they'll rest once the
      // track is used up, so nothing dips down before it rises. The sidebar's player is sticky, so it stays put.
      const remaining = Math.max(0, travel - scrollY)
      const resting = (element, scrolls) => {
        const box = element.getBoundingClientRect()
        const lift = scrolls ? remaining : 0
        return { left: box.left, top: box.top - lift, width: box.width, height: box.height }
      }
      const slot = resting(screenElement, !screenElement.closest('.sidebar'))
      if (docked && progress === 1) {
        // The player remounts when the layout crosses the phone breakpoint; hand the cells over again.
        if (playerRef.current !== adopted) dock()
        return
      }

      const board = boardRef.current
      const { width, height, cellSize } = board
      const eased = smoothstep(progress)
      const rect = {
        left: lerp(0, slot.left, eased),
        top: lerp(0, slot.top, eased),
        width: lerp(width, slot.width, eased),
        height: lerp(height, slot.height, eased),
      }
      // The camera zooms out until the window's cells match the player's, keeping the window's
      // middle travelling with the shrinking screen.
      const scale = (slot.width / (SIZE * cellSize)) ** eased
      const windowX = (board.left + SIZE / 2) * cellSize
      const windowY = (board.top + SIZE / 2) * cellSize
      const tx = lerp(windowX, slot.left + slot.width / 2, eased) - windowX * scale
      const ty = lerp(windowY, slot.top + slot.height / 2, eased) - windowY * scale
      // The title flies from the middle of the screen onto the hero's name, shrinking to its cells.
      // Its resting size is measured untransformed (offset sizes ignore transforms).
      const titleBox = {
        width: title.offsetWidth,
        height: title.offsetHeight,
        wordsLeft: titleWords.offsetLeft,
        wordsTop: titleWords.offsetTop,
        wordsWidth: titleWords.offsetWidth,
      }
      const heroElement = nameRef.current?.querySelector('.name-words')
      const heroWords = heroElement && resting(heroElement, true)
      const startX = (width - titleBox.width) / 2 + titleBox.wordsLeft
      const startY = (innerHeight - titleBox.height) / 2 - innerHeight * 0.03 + titleBox.wordsTop
      const wordsX = heroWords ? lerp(startX, heroWords.left, eased) : startX
      const wordsY = heroWords ? lerp(startY, heroWords.top, eased) : startY
      const titleScale = heroWords ? lerp(1, heroWords.width / titleBox.wordsWidth, eased) : 1
      const key = `${rect.left.toFixed(1)},${rect.top.toFixed(1)},${rect.width.toFixed(1)},${rect.height.toFixed(1)},${tx.toFixed(1)},${ty.toFixed(1)},${wordsX.toFixed(1)},${wordsY.toFixed(1)}`
      if (key !== previousLayout) {
        previousLayout = key
        const radius = lerp(0, 3, eased)
        viewRef.current = { tx, ty, scale }
        screen.style.clipPath = `inset(${rect.top}px ${width - rect.left - rect.width}px ${height - rect.top - rect.height}px ${rect.left}px round ${radius}px)`
        canvas.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`
        frameElement.style.transform = `translate(${rect.left}px, ${rect.top}px)`
        frameElement.style.width = `${rect.width}px`
        frameElement.style.height = `${rect.height}px`
        frameElement.style.borderRadius = `${radius}px`
        title.style.transformOrigin = `${titleBox.wordsLeft}px ${titleBox.wordsTop}px`
        title.style.transform = `translate(${wordsX - titleBox.wordsLeft}px, ${wordsY - titleBox.wordsTop}px) scale(${titleScale})`
        overlay.style.setProperty('--p', eased.toFixed(4))
        // The page around the board reads this to fade in as it lands.
        root.style.setProperty('--dock', eased.toFixed(4))
      }
      if (progress === 1 && !docked) dock()
      else if (progress < 1 && docked) undock()
    }

    const paint = (elapsed) => {
      const board = boardRef.current
      const { cells, levels, columns, cellSize } = board
      // Births light up quickly; deaths leave a slow phosphor afterglow.
      const rise = 1 - Math.exp(-elapsed / 60)
      const fall = 1 - Math.exp(-elapsed / 480)
      let moving = false
      context.clearRect(0, 0, board.width, board.height)
      context.fillStyle = coloursRef.current.cell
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
        context.strokeStyle = coloursRef.current.hover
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
      if (document.hidden) return
      layout(elapsed)
      // Docked, the player runs the cells and this board waits underneath.
      if (docked) return
      const board = boardRef.current
      if (phaseRef.current !== 'name' && time - lastStep > STEP_MS) {
        board.cells = step(board.cells, board.columns, board.rows)
        board.generation += 1
        board.dirty = true
        lastStep = time
      }
      if (board.dirty || phaseRef.current !== 'done') paint(elapsed)
    }

    resize()
    addEventListener('resize', resize)
    animation = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(animation)
      removeEventListener('resize', resize)
      root.style.removeProperty('--dock')
      root.removeAttribute('data-docked')
      root.removeAttribute('data-booted')
    }
  }, [reducedMotion, trackRef, playerRef, nameRef])

  // The cell colours follow the look (the handheld palette turns the intro into an LCD).
  useEffect(() => {
    const style = getComputedStyle(rootRef.current)
    coloursRef.current = { cell: style.getPropertyValue('--boot-cell').trim(), hover: style.getPropertyValue('--boot-hover').trim() }
    if (boardRef.current) boardRef.current.dirty = true
  }, [palette])

  // Opening: the title's cells draw themselves in on a dark screen, then life spreads outward from it.
  useEffect(() => {
    document.documentElement.toggleAttribute('data-booting', phase === 'name')
    if (phase === 'done') return
    if (phase === 'name') {
      let frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => setDrawn(true))
      })
      const hold = setTimeout(() => setPhase('spread'), 1250)
      const skip = () => setPhase('spread')
      const skipEvents = ['pointerdown', 'keydown', 'wheel', 'touchmove']
      skipEvents.forEach(type => addEventListener(type, skip, { passive: true }))
      return () => {
        cancelAnimationFrame(frame)
        clearTimeout(hold)
        skipEvents.forEach(type => removeEventListener(type, skip))
      }
    }
    setDrawn(true)
    const board = boardRef.current
    const { columns, rows, cellSize, width, height } = board
    const births = []
    for (let index = 0; index < columns * rows; index += 1) {
      if (Math.random() >= DENSITY) continue
      const x = (index % columns + 0.5) * cellSize
      const y = (Math.floor(index / columns) + 0.5) * cellSize
      births.push([index, Math.hypot(x - width / 2, y - height / 2) / Math.hypot(width, height) * 1500 + Math.random() * 120])
    }
    births.sort((a, b) => a[1] - b[1])
    let animation
    let start
    let next = 0
    const tick = (time) => {
      if (boardRef.current !== board) return setPhase('done')
      start ??= time
      while (next < births.length && births[next][1] <= time - start) board.cells[births[next++][0]] = 1
      board.dirty = true
      if (next < births.length) animation = requestAnimationFrame(tick)
      else setPhase('done')
    }
    animation = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(animation)
  }, [phase])

  useEffect(() => () => document.documentElement.removeAttribute('data-booting'), [])

  // Keyboard users tabbing into the page skip straight past the intro.
  useEffect(() => {
    const onFocus = (event) => {
      if (document.documentElement.hasAttribute('data-docked') || rootRef.current.contains(event.target)) return
      scrollTo({ top: trackRef.current.offsetHeight, behavior: 'instant' })
    }
    addEventListener('focusin', onFocus)
    return () => removeEventListener('focusin', onFocus)
  }, [trackRef])

  const cellAt = (event) => {
    const board = boardRef.current
    const { tx, ty, scale } = viewRef.current
    const column = Math.floor((event.clientX - tx) / scale / board.cellSize)
    const row = Math.floor((event.clientY - ty) / scale / board.cellSize)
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
    <div className="boot-screen" ref={rootRef} data-phase={phase}>
      <div
        className="boot-board"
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
        <canvas ref={canvasRef} className="boot-canvas" role="img" aria-label="Conway's Game of Life. Click the board to launch gliders, or drag to draw cells." />
      </div>
      <div className="boot-title" ref={titleRef} aria-hidden="true">
        <span className={`name-words${drawn ? ' is-ready' : ''}`}>
          {WORDS.map((word, line) => (
            <span className="name-word" key={word}>
              {[...word].map((letter, index) => <TitleGlyph key={index} letter={letter} slot={line * 5 + index} />)}
            </span>
          ))}
        </span>
        <p className="boot-tagline"><span className="caret">&gt;</span> {profile.tagline.toLowerCase()}</p>
      </div>
      <p className="boot-hint" aria-hidden="true">
        <span>scroll to dock</span><span className="boot-hint-arrow">↓</span>
        <span className="boot-hint-extra"><span className="on-mouse">click</span><span className="on-touch">tap</span> to launch gliders</span>
      </p>

      <div className="boot-frame" ref={frameRef} aria-hidden="true" />
    </div>
  )
}
