// The way out to the immersive page. A pixel starfield drifts behind the card, stretches into warp
// streaks while you hover it, and goes to full warp for a moment when you launch.
import { useEffect, useRef } from 'react'
import PixelIcon from '../cartridge/PixelIcon.jsx'

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
const LAUNCH_MS = 480
// How hard each state pushes the stars: drifting, hovered, launching.
const WARP = { idle: 0, hover: 0.08, launch: 1 }

export default function OrbitCard({ href }) {
  const cardRef = useRef(null)
  const canvasRef = useRef(null)
  const warpRef = useRef(WARP.idle)

  useEffect(() => {
    const card = cardRef.current
    const canvas = canvasRef.current
    const context = canvas.getContext('2d')
    let stars = []
    let width = 0
    let height = 0
    let speed = 0
    let frame = 0
    let last = 0
    let visible = false

    const seed = () => {
      const ratio = Math.min(devicePixelRatio, 2)
      width = card.clientWidth
      height = card.clientHeight
      canvas.width = width * ratio
      canvas.height = height * ratio
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      // Depth (z) sets each star's brightness, size, and speed, so nearer stars streak further.
      stars = Array.from({ length: Math.round((width * height) / 650) }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        z: 0.25 + Math.random() * 0.75,
      }))
    }

    const draw = () => {
      context.clearRect(0, 0, width, height)
      context.fillStyle = getComputedStyle(card).color
      for (const star of stars) {
        context.globalAlpha = 0.2 + star.z * 0.6
        // Each streak trails behind its star, to the right, as the field rushes left past the planet.
        const length = Math.max(1, Math.round(speed * 90 * star.z))
        context.fillRect(Math.round(star.x), Math.round(star.y), length, star.z > 0.8 ? 2 : 1)
      }
    }

    const tick = (time) => {
      const elapsed = Math.min(64, time - (last || time))
      last = time
      speed += (warpRef.current - speed) * (1 - Math.exp(-elapsed / 160))
      const travel = ((7 + speed * 1500) * elapsed) / 1000
      for (const star of stars) {
        star.x -= travel * star.z
        if (star.x + speed * 90 < 0) {
          star.x = width + Math.random() * 24
          star.y = Math.random() * height
        }
      }
      draw()
      frame = visible ? requestAnimationFrame(tick) : 0
    }

    seed()
    draw()
    if (reducedMotion) return undefined

    // Only animate while the card is on screen.
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible && !frame) {
        last = 0
        frame = requestAnimationFrame(tick)
      }
    })
    observer.observe(card)
    const resizer = new ResizeObserver(() => {
      seed()
      draw()
    })
    resizer.observe(card)
    // Coming back with the back button restores the page mid-launch; settle the stars again.
    const onShow = (event) => {
      if (!event.persisted) return
      warpRef.current = WARP.idle
      card.removeAttribute('data-launch')
    }
    addEventListener('pageshow', onShow)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      resizer.disconnect()
      removeEventListener('pageshow', onShow)
    }
  }, [])

  const aim = (state) => () => {
    if (!cardRef.current.hasAttribute('data-launch')) warpRef.current = WARP[state]
  }

  const launch = (event) => {
    // New-tab and modified clicks go straight through; so does everything without motion.
    if (reducedMotion || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    warpRef.current = WARP.launch
    cardRef.current.setAttribute('data-launch', '')
    setTimeout(() => location.assign(href), LAUNCH_MS)
  }

  return (
    <a
      className="orbit"
      href={href}
      ref={cardRef}
      data-reveal
      onPointerEnter={aim('hover')}
      onPointerLeave={aim('idle')}
      onFocus={aim('hover')}
      onBlur={aim('idle')}
      onClick={launch}
    >
      <canvas className="orbit-stars" ref={canvasRef} aria-hidden="true" />
      <PixelIcon name="saturn" size={3} className="orbit-planet" />
      <span>
        <span className="orbit-title">enter orbit</span>
        <span className="orbit-detail">the immersive, space-bound version of this site</span>
      </span>
      <PixelIcon name="arrow" size={2} className="orbit-arrow" />
    </a>
  )
}
