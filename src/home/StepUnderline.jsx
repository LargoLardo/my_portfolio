import { useEffect, useMemo, useRef, useState } from 'react'

// Deterministic stair-step segments for a phrase: short runs that hop between three pixel rows.
function stairs(text) {
  let seed = [...text].reduce((hash, letter) => (hash * 31 + letter.charCodeAt(0)) >>> 0, 7)
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 2 ** 32
  }
  const count = Math.max(5, Math.round(text.length / 2.2))
  const widths = Array.from({ length: count }, () => 0.6 + random() * 0.9)
  const total = widths.reduce((sum, width) => sum + width, 0)
  let level = 1
  let x = 0
  return widths.map((width) => {
    const segment = { x, width: (width / total) * 100 + 0.6, level }
    x += (width / total) * 100
    level = Math.max(0, Math.min(2, level + (random() < 0.5 ? -1 : 1)))
    return segment
  })
}

// Underlines a phrase with a pixel stair-step line that draws in when it scrolls into view
// (trigger="view") or while an ancestor `.draws-underline` is hovered (trigger="hover").
export default function StepUnderline({ children, text, trigger = 'view', delay = 0 }) {
  const ref = useRef(null)
  const [drawn, setDrawn] = useState(false)
  const segments = useMemo(() => stairs(text), [text])

  useEffect(() => {
    if (trigger !== 'view') return
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      setDrawn(true)
      observer.disconnect()
    }, { rootMargin: '0px 0px -15% 0px' })
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [trigger])

  return (
    <span className="step-underline" data-drawn={drawn || undefined} ref={ref} style={{ '--delay': `${delay}ms` }}>
      {children}
      <svg viewBox="0 0 100 3" preserveAspectRatio="none" shapeRendering="crispEdges" aria-hidden="true">
        {segments.map(segment => <rect key={segment.x} x={segment.x} y={segment.level} width={segment.width} height="1" />)}
      </svg>
    </span>
  )
}
