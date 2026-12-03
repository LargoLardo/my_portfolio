import { useEffect, useRef, useState } from 'react'

// Block sizes in CSS pixels, coarse to fine, before the real image takes over.
const BLOCKS = [36, 22, 13, 8, 4, 2]
const STEP_MS = 85

// An image that resolves from a coarse mosaic to sharp the first time it scrolls into view.
export default function PixelImage({ src, alt, className = '' }) {
  const wrapRef = useRef(null)
  const canvasRef = useRef(null)
  const [done, setDone] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)

  useEffect(() => {
    if (done) return
    const canvas = canvasRef.current
    const image = new Image()
    image.src = src
    let timer = 0
    let cancelled = false

    const run = () => {
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      const ratio = Math.min(2, devicePixelRatio || 1)
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      const context = canvas.getContext('2d')
      // Match object-fit: cover so the last mosaic step lines up with the image beneath it.
      const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight)
      const sourceWidth = width / scale
      const sourceHeight = height / scale
      const sourceX = (image.naturalWidth - sourceWidth) / 2
      const sourceY = (image.naturalHeight - sourceHeight) / 2
      const small = document.createElement('canvas')
      const smallContext = small.getContext('2d')
      let step = 0

      const draw = () => {
        if (cancelled) return
        const block = BLOCKS[step]
        const columns = Math.ceil(width / block)
        const rows = Math.ceil(height / block)
        small.width = columns
        small.height = rows
        smallContext.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, columns, rows)
        context.imageSmoothingEnabled = false
        context.clearRect(0, 0, canvas.width, canvas.height)
        context.drawImage(small, 0, 0, columns, rows, 0, 0, columns * block * ratio, rows * block * ratio)
        step += 1
        timer = setTimeout(step < BLOCKS.length ? draw : () => setDone(true), STEP_MS)
      }
      draw()
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      image.decode().then(run, () => setDone(true))
    }, { rootMargin: '0px 0px -12% 0px' })
    observer.observe(wrapRef.current)
    return () => {
      cancelled = true
      observer.disconnect()
      clearTimeout(timer)
    }
  }, [src, done])

  return (
    <span className={`pixel-image ${className}`} ref={wrapRef} data-done={done || undefined}>
      <img src={src} alt={alt} loading="lazy" decoding="async" />
      <canvas ref={canvasRef} aria-hidden="true" />
    </span>
  )
}
