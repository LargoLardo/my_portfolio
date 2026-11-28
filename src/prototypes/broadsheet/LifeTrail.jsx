import { useEffect, useRef } from 'react'

// Matches the 12px lattice drawn by .grid-overlay in styles.css.
const TRAIL_CELL = 12
const STEP_MS = 85
// Cells drawn by the cursor start at full heat. Survivors cool a little each generation and
// births inherit their parents' average heat, so every trail fades out within a few seconds.
const SURVIVE_HEAT = 0.93
const BIRTH_HEAT = 0.86
const MIN_HEAT = 0.08

// A full-viewport Game of Life the cursor draws into. With the grid overlay on, a soup runs at full heat.
export default function LifeTrail({ gridOn }) {
  const canvasRef = useRef(null)
  const controlsRef = useRef(null)

  useEffect(() => {
    controlsRef.current?.setGrid(gridOn)
  }, [gridOn])

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas.getContext('2d')
    const finePointer = matchMedia('(hover: hover) and (pointer: fine)')
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
    let columns = 0
    let rows = 0
    let alive = new Uint8Array(0)
    let heat = new Float32Array(0)
    let levels = new Float32Array(0)
    let population = 0
    let grid = false
    let frame = 0
    let lastStep = 0
    let previous = null

    const resize = () => {
      const ratio = Math.min(devicePixelRatio || 1, 2)
      // The canvas covers the viewport minus any scrollbar, so cells stay on the CSS lattice.
      const { clientWidth: width, clientHeight: height } = document.documentElement
      columns = Math.ceil(width / TRAIL_CELL)
      rows = Math.ceil(height / TRAIL_CELL)
      alive = new Uint8Array(columns * rows)
      heat = new Float32Array(columns * rows)
      levels = new Float32Array(columns * rows)
      population = 0
      canvas.width = width * ratio
      canvas.height = height * ratio
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      context.fillStyle = getComputedStyle(canvas).color
      if (grid) seed()
      wake()
    }

    const seed = () => {
      for (let i = 0; i < alive.length; i += 1) {
        alive[i] = Math.random() < 0.16 ? 1 : 0
        heat[i] = alive[i]
      }
      population = alive.reduce((sum, cell) => sum + cell, 0)
    }

    const spawn = (px, py) => {
      const x = Math.floor(px / TRAIL_CELL)
      const y = Math.floor(py / TRAIL_CELL)
      // Scatter a neighbour or two so the trail has something to grow from.
      for (let n = 0; n < 3; n += 1) {
        const cx = n ? x + Math.floor(Math.random() * 3) - 1 : x
        const cy = n ? y + Math.floor(Math.random() * 3) - 1 : y
        if (n && Math.random() < 0.45) continue
        if (cx < 0 || cy < 0 || cx >= columns || cy >= rows) continue
        const index = cy * columns + cx
        if (!alive[index]) population += 1
        alive[index] = 1
        heat[index] = 1
      }
    }

    const step = () => {
      const nextAlive = new Uint8Array(alive.length)
      const nextHeat = new Float32Array(alive.length)
      population = 0
      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < columns; x += 1) {
          let neighbours = 0
          let warmth = 0
          for (let dy = -1; dy <= 1; dy += 1) {
            const ny = y + dy
            if (ny < 0 || ny >= rows) continue
            for (let dx = -1; dx <= 1; dx += 1) {
              const nx = x + dx
              if ((!dx && !dy) || nx < 0 || nx >= columns) continue
              const neighbour = ny * columns + nx
              if (alive[neighbour]) {
                neighbours += 1
                warmth += heat[neighbour]
              }
            }
          }
          const index = y * columns + x
          if (neighbours !== 3 && !(alive[index] && neighbours === 2)) continue
          const next = grid ? 1 : alive[index] ? heat[index] * SURVIVE_HEAT : (warmth / neighbours) * BIRTH_HEAT
          if (next < MIN_HEAT) continue
          nextAlive[index] = 1
          nextHeat[index] = next
          population += 1
        }
      }
      alive = nextAlive
      heat = nextHeat
    }

    const draw = (time) => {
      frame = 0
      if (!reducedMotion.matches && population && time - lastStep > STEP_MS) {
        step()
        lastStep = time
      }
      context.clearRect(0, 0, innerWidth, innerHeight)
      let visible = false
      for (let i = 0; i < alive.length; i += 1) {
        const level = levels[i] + ((alive[i] ? heat[i] : 0) - levels[i]) * 0.22
        if (level < 0.01) {
          levels[i] = 0
          continue
        }
        levels[i] = level
        visible = true
        context.globalAlpha = Math.min(1, level) * (grid ? 0.42 : 0.85)
        context.fillRect((i % columns) * TRAIL_CELL + 1, Math.floor(i / columns) * TRAIL_CELL + 1, TRAIL_CELL - 2, TRAIL_CELL - 2)
      }
      context.globalAlpha = 1
      if (!document.hidden && (visible || population)) frame = requestAnimationFrame(draw)
    }

    function wake() {
      if (!frame) frame = requestAnimationFrame(draw)
    }

    const move = (event) => {
      if (event.pointerType !== 'mouse' || !finePointer.matches || reducedMotion.matches) return
      if (document.querySelector('dialog[open]')) return
      const point = { x: event.clientX, y: event.clientY }
      const from = previous ?? point
      const steps = Math.max(1, Math.ceil(Math.hypot(point.x - from.x, point.y - from.y) / (TRAIL_CELL * 0.8)))
      for (let s = 1; s <= steps; s += 1) spawn(from.x + (point.x - from.x) * (s / steps), from.y + (point.y - from.y) * (s / steps))
      previous = point
      wake()
    }
    const forget = () => { previous = null }

    controlsRef.current = {
      setGrid(on) {
        grid = on
        if (on) seed()
        wake()
      },
    }

    resize()
    addEventListener('resize', resize)
    addEventListener('pointermove', move, { passive: true })
    document.documentElement.addEventListener('pointerleave', forget)
    document.addEventListener('visibilitychange', wake)
    return () => {
      cancelAnimationFrame(frame)
      controlsRef.current = null
      removeEventListener('resize', resize)
      removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', forget)
      document.removeEventListener('visibilitychange', wake)
    }
  }, [])

  return <canvas ref={canvasRef} className="life-trail" aria-hidden="true" />
}
