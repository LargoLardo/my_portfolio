import { useEffect, useRef, useState } from 'react'
import { profile } from '../../content.js'
import PixelIcon from '../cartridge/PixelIcon.jsx'
import { randomCells, step } from '../phosphor/lifeRules.js'
import { SIZE } from './LifePlayer.jsx'

const STEP_MS = 150
const DENSITY = 0.16
// Scrolling up through the page into the hero (see the detent below). Speeds are in px/ms over the
// last WHEEL_WINDOW ms of wheel input: an arrival slower than SLOW just stops on the hero, and faster
// ones bounce off it, running BOUNCE_MIN px into the intro, or up to BOUNCE_MAX at FAST and above.
const WHEEL_WINDOW = 120
const SLOW = 0.2
const FAST = 3
const BOUNCE_MIN = 32
const BOUNCE_MAX = 96
const BOUNCE_BACK_MS = 380
// How far a scroll up from the hero pulls before it gives into the intro.
const PULL = 140
// The bounce is armed again once the page has been this far below the hero, or back in the intro.
const REARM = 200
// Scrolling down from the intro, the page takes over this many ms (at the scroll's speed) before the
// hero, and brakes to a stop on it.
const LAND_LEAD = 120
const lerp = (from, to, amount) => from + (to - from) * amount
const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const smoothstep = t => t * t * (3 - 2 * t)

// The page fades in as the board lands, waiting until it's nearly home so the shrinking board never
// sits half over the text, with the sidebar and controls last. It's set on just these elements: a
// variable on the root would restyle the whole page on every frame of the scroll.
const FADES = [['.boot main', 0.7, 3.4], ['.boot :is(.sidebar, .controls, .mobile-bar)', 0.8, 5.1]]
function fadePage(eased) {
  for (const [selector, from, rate] of FADES) {
    const opacity = clamp((eased - from) * rate, 0, 1)
    for (const element of document.querySelectorAll(selector)) element.style.opacity = opacity === 1 ? '' : opacity.toFixed(3)
  }
}

// A glider heading down and to the right, as [x, y] offsets; flipping an axis turns it.
const GLIDER = [[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]]
// How long a launched glider is escorted (see `guard`), in generations: about four seconds of travel.
const ESCORT_GENERATIONS = 24

const cellIndex = (board, x, y) => (((y % board.rows) + board.rows) % board.rows) * board.columns + (((x % board.columns) + board.columns) % board.columns)

// For its first few seconds a launched glider has an escort: the band of cells three and four steps
// out from it is kept empty, so nothing else on the board can reach it and wreck it before it's away.
function guard(board, escorts) {
  return escorts.filter((escort) => {
    escort.age += 1
    const centreX = escort.column + Math.round(escort.age / 4) * escort.flipX
    const centreY = escort.row + Math.round(escort.age / 4) * escort.flipY
    for (let y = -4; y <= 4; y += 1) {
      for (let x = -4; x <= 4; x += 1) {
        if (Math.max(Math.abs(x), Math.abs(y)) >= 3) board.cells[cellIndex(board, centreX + x, centreY + y)] = 0
      }
    }
    return escort.age < ESCORT_GENERATIONS
  })
}

// The title, set in Doto, one span per word so a narrow screen breaks it between the words.
const WORDS = profile.name.toUpperCase().split(' ')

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
export default function BootScreen({ trackRef, playerRef, reducedMotion, onDock, onBoot }) {
  const rootRef = useRef(null)
  const screenRef = useRef(null)
  const canvasRef = useRef(null)
  const frameRef = useRef(null)
  const titleRef = useRef(null)
  const boardRef = useRef(null)
  const viewRef = useRef({ tx: 0, ty: 0, scale: 1 })
  const hoverRef = useRef(-1)
  const pressRef = useRef(null)
  const escortsRef = useRef([])
  const pointerTypeRef = useRef('mouse')
  const coloursRef = useRef({ cell: '#53d66f', hover: '#ffb547' })
  // Set while the detent bounces a scroll off the hero: it's coming straight back, so the board stays docked.
  const bouncingRef = useRef(false)
  const onDockRef = useRef(onDock)
  const onBootRef = useRef(onBoot)
  const [phase, setPhase] = useState(reducedMotion ? 'done' : 'name')
  const [drawn, setDrawn] = useState(false)
  const phaseRef = useRef(phase)

  useEffect(() => {
    onDockRef.current = onDock
    onBootRef.current = onBoot
    phaseRef.current = phase
  })

  // Board, render loop, and the scroll-linked dock.
  useEffect(() => {
    const root = document.documentElement
    const overlay = rootRef.current
    const screen = screenRef.current
    const canvas = canvasRef.current
    const frameElement = frameRef.current
    const context = canvas.getContext('2d')
    let animation = 0
    let last = 0
    let lastStep = 0
    let progress = null
    let docked = false
    let booted = false
    let adopted = null
    let previousLayout = ''

    const resize = () => {
      const width = screen.clientWidth
      const height = screen.clientHeight
      const current = boardRef.current
      if (current && current.width === width && current.height === height) return
      const cellSize = width < 700 ? 17 : 22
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
      escortsRef.current = []
    }

    // The hero starts rising in (and its tagline typing) once, the first time the board nears the player.
    const boot = () => {
      booted = true
      root.setAttribute('data-booted', '')
      onBootRef.current?.()
    }

    const dock = () => {
      docked = true
      let handover = readWindow(boardRef.current)
      // Docked before life had spread into the middle (a quick scroll, or a reload part-way down the
      // page)? Seed the window, so the player never starts on a blank screen.
      const alive = handover.cells.reduce((sum, cell) => sum + cell, 0)
      if (phaseRef.current !== 'done' && alive < SIZE * SIZE * DENSITY * 0.4) {
        handover = { cells: randomCells(SIZE * SIZE, DENSITY), levels: new Float32Array(SIZE * SIZE), generation: handover.generation }
      }
      adopted = playerRef.current
      adopted?.adopt(handover)
      overlay.setAttribute('data-docked', '')
      root.setAttribute('data-docked', '')
      if (!booted) boot()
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
      const target = travel > 0 && !bouncingRef.current ? clamp(scrollY / travel, 0, 1) : 1
      // The first frame lands where the page already is, so a load part-way down doesn't animate.
      progress = progress === null || reducedMotion ? target : lerp(progress, target, 1 - Math.exp(-elapsed / 70))
      if (Math.abs(target - progress) < 0.0004) progress = target
      if (docked && progress === 1) {
        // The player remounts when the layout crosses the phone breakpoint; hand the cells over again.
        if (playerRef.current && playerRef.current !== adopted) dock()
        return
      }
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

      const board = boardRef.current
      const { width, height, cellSize } = board
      const eased = smoothstep(progress)
      // Don't wait for the board to settle: the hero rises in as the page around it starts to show.
      if (!booted && eased > 0.7) boot()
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
      const key = `${rect.left.toFixed(1)},${rect.top.toFixed(1)},${rect.width.toFixed(1)},${rect.height.toFixed(1)},${tx.toFixed(1)},${ty.toFixed(1)}`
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
        // The title fades on this as you start scrolling.
        overlay.style.setProperty('--p', eased.toFixed(4))
        fadePage(eased)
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

    // Docked, the board has nothing to do until the page scrolls or resizes, so the loop sleeps till
    // then, after a short grace: the player remounts a moment after a resize that moves it.
    let idle = 0
    const frame = (time) => {
      animation = requestAnimationFrame(frame)
      const elapsed = Math.min(64, time - (last || time - 1000 / 60))
      last = time
      if (document.hidden) return
      layout(elapsed)
      // Docked, the player runs the cells and this board waits underneath.
      if (docked) {
        if ((idle += 1) > 30) {
          cancelAnimationFrame(animation)
          animation = 0
          last = 0
        }
        return
      }
      idle = 0
      const board = boardRef.current
      if (phaseRef.current !== 'name' && time - lastStep > STEP_MS) {
        board.cells = step(board.cells, board.columns, board.rows)
        if (escortsRef.current.length) escortsRef.current = guard(board, escortsRef.current)
        board.generation += 1
        board.dirty = true
        lastStep = time
      }
      if (board.dirty || phaseRef.current !== 'done') paint(elapsed)
    }

    const wake = () => {
      idle = 0
      if (!animation) animation = requestAnimationFrame(frame)
    }
    const onResize = () => {
      resize()
      wake()
    }

    resize()
    addEventListener('resize', onResize)
    addEventListener('scroll', wake, { passive: true })
    animation = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(animation)
      removeEventListener('resize', onResize)
      removeEventListener('scroll', wake)
      fadePage(1)
      root.removeAttribute('data-docked')
      root.removeAttribute('data-booted')
    }
  }, [reducedMotion, trackRef, playerRef])

  // The cell colours live in CSS with the rest of the intro's palette.
  useEffect(() => {
    const style = getComputedStyle(rootRef.current)
    coloursRef.current = { cell: style.getPropertyValue('--boot-cell').trim(), hover: style.getPropertyValue('--boot-hover').trim() }
    if (boardRef.current) boardRef.current.dirty = true
  }, [])

  // Opening: the title's letters resolve on a dark screen, then life spreads outward from it.
  useEffect(() => {
    document.documentElement.toggleAttribute('data-booting', phase === 'name')
    if (phase === 'done') return
    if (phase === 'name') {
      let frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => setDrawn(true))
      })
      const hold = setTimeout(() => setPhase('spread'), 900)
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

  // The intro has no resting place part-way: the board follows the scroll continuously, but when a
  // scroll comes to rest inside the track it carries on to the end it was heading for. A small nudge
  // falls back to where it came from instead, and a finger still on the screen holds it.
  //
  // The end of the track (the hero, with the board docked) is a detent. For the wheel and trackpad:
  // - A scroll down from the intro brakes into the hero. Near the end the page takes it over at its
  //   own speed and eases it to a stop on the name, so it neither sails past nor gets cut off.
  // - The first scroll up into the hero bounces off it, running a little way into the intro, as far
  //   as its speed carries it, and springing back. A slow one just stops there. The bounce is armed
  //   again by a trip back through the intro, or a little way down the page.
  // - Whatever a scroll still has after the brake or the bounce is spent on the hero. Scrolling up
  //   again from there gets into the intro after a short pull.
  // Browsers only let a page cancel the first wheel event of a swipe, so the rest of it, momentum
  // included, can't always be stopped from script. Holding the hero locks the page's overflow
  // instead, until the wheel goes quiet.
  useEffect(() => {
    if (reducedMotion) return
    const root = document.documentElement
    let timer = 0
    let lastY = scrollY
    let heading = 0
    let touching = false
    // The current wheel gesture (momentum included): where and when it began, whether it has reached
    // the hero yet, and its last stretch of input, which gives its speed.
    let wheelStart = null
    let began = 0
    let arrived = false
    let recent = []
    let lastWheel = -Infinity
    let lastDelta = 0
    let pull = 0
    // Whether the next scroll up into the hero bounces.
    let armed = true
    let touchStart = null
    // A fling from the page that crossed into the track; it goes back to the hero when it settles.
    let carried = false
    // 'land' while a scroll down brakes into the hero, 'bounce' while one up runs past it and springs
    // back, and 'held' for the rest of a gesture stopped on the hero.
    let state = null
    // A new gesture began during the landing or bounce, so it isn't held afterwards.
    let fresh = false
    // While the hero holds a gesture: the wheel's smoothed step, and the step it picked up again at
    // after its last pause, which is where fingers landing for a new swipe start from.
    let pace = 0
    let resumed = Infinity
    let locked = false
    let frame = 0
    let release = 0
    const travel = () => trackRef.current?.offsetHeight ?? 0
    const hold = (top) => scrollTo({ top, behavior: 'instant' })
    const easeOut = t => 1 - (1 - t) ** 3

    const settle = () => {
      if (touching || state === 'land' || state === 'bounce') return
      const line = travel()
      const fromPage = carried
      carried = false
      touchStart = null
      if (line <= 0 || scrollY <= 0 || scrollY >= line - 1) return
      const progress = scrollY / line
      const forward = fromPage || (heading > 0 ? progress > 0.06 : heading < 0 ? progress > 0.9 : progress > 0.5)
      scrollTo({ top: forward ? line : 0, behavior: 'smooth' })
    }
    const later = () => {
      clearTimeout(timer)
      timer = setTimeout(settle, 120)
    }

    const lock = () => {
      locked = true
      root.style.overflow = 'hidden'
      root.style.scrollbarGutter = 'stable'
    }
    const unlock = () => {
      clearTimeout(release)
      locked = false
      root.style.overflow = ''
      root.style.scrollbarGutter = ''
    }
    const letGo = () => {
      state = null
      unlock()
    }
    // The page stays locked until the wheel has been quiet for a moment.
    const quiet = () => {
      clearTimeout(release)
      release = setTimeout(letGo, 160)
    }
    const holdOn = () => {
      if (state === null) {
        pace = Math.abs(lastDelta)
        resumed = Infinity
      }
      state = 'held'
      lock()
      quiet()
    }
    // Keeps a wheel event from carrying the page past the hero.
    const stop = (event, line) => {
      if (event.cancelable) event.preventDefault()
      else {
        lock()
        quiet()
      }
      if (Math.abs(scrollY - line) > 0.5) hold(line)
    }
    // The gesture's recent speed in px/ms, in the direction given (1 down, -1 up).
    const speed = (direction) => {
      if (!recent.length) return 0
      const span = Math.min(WHEEL_WINDOW, lastWheel - recent[0][0] + 16)
      return recent.reduce((sum, [, delta]) => sum + Math.max(0, delta * direction), 0) / span
    }

    // Takes the scroll over and runs it along `path` (ms → position) for `duration` ms, then holds
    // the hero for the rest of the gesture. `lead` starts it that far in, so a wheel step it cancelled
    // still moves the page on the frame it was due, rather than that frame standing still.
    const run = (kind, duration, path, lead = 0) => {
      state = kind
      bouncingRef.current = kind === 'bounce'
      fresh = false
      pace = Math.abs(lastDelta)
      resumed = Infinity
      lock()
      clearTimeout(release)
      cancelAnimationFrame(frame)
      let begun = null
      const step = (time) => {
        begun ??= time - Math.min(lead, duration)
        const t = Math.min(duration, time - begun)
        hold(path(t))
        if (t < duration) frame = requestAnimationFrame(step)
        else {
          bouncingRef.current = false
          if (fresh) letGo()
          else holdOn()
        }
      }
      frame = requestAnimationFrame(step)
    }
    // How far into a takeover to start: about the time the event it replaces would have covered. A
    // scroll event's step has already happened, and so has an uncancelable wheel event's.
    const leadFor = (event, incoming) => (event.type === 'wheel' && event.cancelable ? clamp(Math.abs(lastDelta) / Math.max(incoming, 0.01), 0, 34) : 0)
    // Down from the intro: carry on at the scroll's speed and ease to a stop on the hero.
    const land = (event, line) => {
      const incoming = speed(1)
      const from = scrollY
      const duration = clamp((3 * (line - from)) / Math.max(incoming, 0.01), 140, 420)
      run('land', duration, t => from + (line - from) * easeOut(t / duration), leadFor(event, incoming))
    }
    const bounce = (event, incoming, line) => {
      armed = false
      pull = 0
      const depth = lerp(BOUNCE_MIN, BOUNCE_MAX, clamp((incoming - SLOW) / (FAST - SLOW), 0, 1))
      const from = scrollY
      // Momentum that already ran further than that before it was caught just comes back.
      const peak = Math.min(from, line - depth)
      // The way out starts at about the speed the scroll came in with, and eases to a stop.
      const out = peak < from ? clamp((3 * (from - peak)) / incoming, 80, 200) : 0
      run('bounce', out + BOUNCE_BACK_MS, (t) => {
        if (t < out) return from + (peak - from) * easeOut(t / out)
        const u = (t - out) / BOUNCE_BACK_MS
        return peak + (line - peak) * (u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2)
      }, out ? leadFor(event, incoming) : 0)
    }
    // A scroll up has reached the hero (or, starting on it, has run long enough to judge).
    const arrive = (event, line) => {
      arrived = true
      const incoming = speed(-1)
      if (incoming < SLOW) return stop(event, line)
      if (event.cancelable) event.preventDefault()
      bounce(event, incoming, line)
    }

    const onWheel = (event) => {
      const line = travel()
      if (line <= 0 || event.ctrlKey) return
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1
      const delta = event.deltaY * unit
      if (!delta) return
      const gap = event.timeStamp - lastWheel
      // Wheel events closer together than 220ms are one gesture, trackpad momentum included. While
      // the hero holds one, a new swipe can start sooner: fingers landing stop the momentum, and after
      // that short pause the wheel picks up again well below its pace, or turns back. The pace is
      // smoothed because a busy page gets wheel events merged in pairs.
      if (state !== null) {
        pace = pace * 0.7 + Math.abs(delta) * 0.3
        if (gap > 50) resumed = Math.abs(delta)
      }
      const swipe = state !== null && (Math.sign(delta) !== Math.sign(lastDelta) || pace > Math.max(6, resumed * 2))
      lastWheel = event.timeStamp
      lastDelta = delta
      touchStart = null
      if (gap > 220 || swipe) {
        wheelStart = scrollY
        began = event.timeStamp
        arrived = false
        recent = []
        if (gap > 600) pull = 0
        if (state === 'held') letGo()
        else if (state !== null) fresh = true
      }
      recent.push([event.timeStamp, delta])
      while (event.timeStamp - recent[0][0] > WHEEL_WINDOW) recent.shift()

      if (state !== null) {
        if (event.cancelable) event.preventDefault()
        if (state === 'held') quiet()
        return
      }
      const next = scrollY + delta
      if (delta > 0 && wheelStart < line - 1) {
        // Down from the intro: brake into the hero. Momentum that got past it first is brought back.
        if (scrollY >= line) {
          stop(event, line)
          holdOn()
        } else if (next > line || line - scrollY <= speed(1) * LAND_LEAD) {
          if (event.cancelable) event.preventDefault()
          land(event, line)
        }
      } else if (delta < 0 && scrollY >= line - 1 && next < line) {
        // Up into the hero, or up from it.
        if (armed && !arrived) {
          // From a standstill on the hero, the swipe gets a moment to show its speed first.
          const travelled = -recent.reduce((sum, [, step]) => sum + Math.min(0, step), 0)
          if (scrollY > line + 1 || event.timeStamp - began > 60 || travelled > 24) arrive(event, line)
          else stop(event, line)
          return
        }
        pull -= delta
        if (pull < PULL) stop(event, line)
        else if (locked) unlock()
      }
    }

    const onScroll = (event) => {
      const line = travel()
      if (line > 0) {
        // Momentum the page couldn't cancel can get ahead of its wheel events. (Under 100ms since the
        // wheel, so the smooth scroll that settles a stopped scroll isn't mistaken for it.)
        if (state === null && event.timeStamp - lastWheel < 100) {
          if (wheelStart < line - 1 && scrollY > lastY) {
            if (scrollY >= line) {
              hold(line)
              holdOn()
            } else if (line - scrollY <= speed(1) * LAND_LEAD) land(event, line)
          } else if (wheelStart >= line - 1 && scrollY < lastY && lastY >= line && scrollY < line) {
            if (armed && !arrived) arrive(event, line)
            else if (pull < PULL) {
              hold(line)
              lock()
              quiet()
            }
          }
        }
        if ((state === 'held' || (state === null && locked)) && Math.abs(scrollY - line) > 0.5) hold(line)
        // Only after that check, so a pull into the intro that clears this in one step isn't bounced.
        if (scrollY < line - BOUNCE_MAX - 4 || scrollY > line + REARM) armed = true
      }
      // A finger lifted mid-flick: the fling gets the same detent as wheel momentum.
      if (!touching && touchStart !== null && line > 0) {
        if (touchStart < line - 1 && lastY < line && scrollY > line) hold(line)
        else if (touchStart > line + 1 && lastY > line && scrollY < line) {
          carried = true
          hold(line)
        }
      }
      if (scrollY !== lastY) heading = Math.sign(scrollY - lastY)
      lastY = scrollY
      later()
    }
    const onTouchStart = () => {
      touching = true
      touchStart = scrollY
      if (state === 'held') letGo()
      clearTimeout(timer)
    }
    const onTouchEnd = () => {
      touching = false
      later()
    }
    const events = [['scroll', onScroll], ['touchstart', onTouchStart], ['touchend', onTouchEnd], ['touchcancel', onTouchEnd]]
    events.forEach(([type, listener]) => addEventListener(type, listener, { passive: true }))
    addEventListener('wheel', onWheel, { passive: false })
    return () => {
      clearTimeout(timer)
      cancelAnimationFrame(frame)
      bouncingRef.current = false
      unlock()
      events.forEach(([type, listener]) => removeEventListener(type, listener))
      removeEventListener('wheel', onWheel)
    }
  }, [reducedMotion, trackRef])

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

  // A glider launches into a little cleared room, heading down whichever diagonal has the most open
  // board ahead of it, and gets an escort for its first few seconds, so every click visibly flies.
  const launchGlider = (index) => {
    const board = boardRef.current
    const column = index % board.columns
    const row = Math.floor(index / board.columns)
    const at = (x, y) => cellIndex(board, x, y)
    const crowd = ([dx, dy]) => {
      let count = Math.random() * 0.5
      for (let distance = 2; distance <= 14; distance += 1) {
        for (let y = -1; y <= 1; y += 1) {
          for (let x = -1; x <= 1; x += 1) count += board.cells[at(column + dx * distance + x, row + dy * distance + y)]
        }
      }
      return count
    }
    const [, flipX, flipY] = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(way => [crowd(way), ...way]).sort((a, b) => a[0] - b[0])[0]
    for (let y = -3; y <= 3; y += 1) {
      for (let x = -3; x <= 3; x += 1) board.cells[at(column + x, row + y)] = 0
    }
    for (const [x, y] of GLIDER) {
      board.cells[at(column + (x - 1) * flipX, row + (y - 1) * flipY)] = 1
    }
    escortsRef.current.push({ column, row, flipX, flipY, age: 0 })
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
          pressRef.current = { x: event.clientX, y: event.clientY, drawing: false }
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
          // A click that wobbles a pixel shouldn't draw over the glider it just launched: drawing only
          // starts once the drag has really moved.
          const press = pressRef.current
          if (event.buttons !== 1 || !press || index < 0) return
          press.drawing ||= Math.hypot(event.clientX - press.x, event.clientY - press.y) > 12
          if (press.drawing) boardRef.current.cells[index] = 1
        }}
        onPointerUp={() => { pressRef.current = null }}
        onPointerLeave={() => {
          hoverRef.current = -1
          boardRef.current.dirty = true
        }}
      >
        <canvas ref={canvasRef} className="boot-canvas" role="img" aria-label="Conway's Game of Life. Click the board to launch gliders, or drag to draw cells." />
      </div>
      <div className={`boot-title${drawn ? ' is-drawn' : ''}`} ref={titleRef} aria-hidden="true">
        <p className="boot-name">
          {WORDS.map((word, line) => (
            <span className="boot-word" key={word}>
              {[...word].map((letter, index) => <span key={index} style={{ '--i': line * 5 + index }}>{letter}</span>)}
            </span>
          ))}
        </p>
        <p className="boot-tagline"><span className="caret">&gt;</span> {profile.tagline.toLowerCase()}</p>
      </div>
      <button
        type="button"
        className="boot-hint"
        aria-label="Scroll to the page"
        onClick={() => scrollTo({ top: trackRef.current.offsetHeight, behavior: 'smooth' })}
      >
        <PixelIcon name="down" size={3} />
      </button>

      <div className="boot-frame" ref={frameRef} aria-hidden="true" />
    </div>
  )
}
