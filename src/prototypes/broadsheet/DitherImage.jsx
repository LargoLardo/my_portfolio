import { useEffect, useRef, useState } from 'react'
import { ditherImage } from './dither.js'

const BLOCK = 5
const DURATION = 520

// An image that rests as a 1-bit print and dissolves block by block into full colour when revealed.
export default function DitherImage({ src, alt = '', revealed, delay = 0, width = 200, ratio = 4 / 3, className = '' }) {
  const canvasRef = useRef(null)
  const imageRef = useRef(null)
  const [loaded, setLoaded] = useState(false)
  const height = Math.round(width / ratio)

  // Key the component by src to swap images; React reports load even for cached images.
  useEffect(() => {
    if (!loaded) return
    const context = canvasRef.current.getContext('2d')
    context.putImageData(ditherImage(imageRef.current, width, height), 0, 0)
    if (!revealed) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      context.clearRect(0, 0, width, height)
      return
    }

    // Clear blocks in a diagonal sweep with a ragged, random edge.
    const columns = Math.ceil(width / BLOCK)
    const rows = Math.ceil(height / BLOCK)
    const order = Array.from({ length: columns * rows }, (_, index) => {
      const x = index % columns
      const y = Math.floor(index / columns)
      return [index, (x / columns + y / rows) * 0.32 + Math.random() * 0.36]
    }).sort((a, b) => a[1] - b[1])
    let start
    let cleared = 0
    let frame
    const tick = (time) => {
      start ??= time + delay
      const progress = Math.min(1, Math.max(0, (time - start) / DURATION))
      const target = Math.floor((1 - (1 - progress) ** 2) * order.length)
      for (; cleared < target; cleared += 1) {
        const index = order[cleared][0]
        context.clearRect((index % columns) * BLOCK, Math.floor(index / columns) * BLOCK, BLOCK, BLOCK)
      }
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [loaded, revealed, delay, width, height])

  return (
    <span className={`dither-image ${className}`} style={{ aspectRatio: ratio }}>
      <img ref={imageRef} src={src} alt={alt} decoding="async" onLoad={() => setLoaded(true)} />
      <canvas ref={canvasRef} width={width} height={height} aria-hidden="true" />
    </span>
  )
}
