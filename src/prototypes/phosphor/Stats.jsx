import { useEffect, useRef } from 'react'

// Every figure here comes straight from content.js.
const STATS = [
  { value: 3.9, decimals: 1, label: 'gpa', note: 'systems design, waterloo' },
  { value: 2000, label: 'elo', note: 'self-play chess engine' },
  { value: 2, prefix: '<', label: 'min', note: 'iPhone video → splats' },
  { value: 10, suffix: '×', label: 'faster', note: 'MCCFR poker training' },
  { value: 3000, suffix: '+', group: true, label: 'reports/hr', note: 'QA automation, Ontario' },
]

const DURATION = 1400
const STAGGER = 110

const format = (stat, value) => {
  const digits = stat.decimals ?? 0
  const number = value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: Boolean(stat.group) })
  return `${stat.prefix ?? ''}${number}${stat.suffix ?? ''}`
}

// Counters that tick up from zero the first time the tile scrolls into view.
export default function Stats({ reducedMotion }) {
  const listRef = useRef(null)
  const numberRefs = useRef([])

  useEffect(() => {
    const write = progressOf => STATS.forEach((stat, index) => {
      numberRefs.current[index].textContent = format(stat, stat.value * progressOf(index))
    })
    if (reducedMotion) {
      write(() => 1)
      return undefined
    }
    write(() => 0)
    let animation = 0
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      let start
      const tick = (time) => {
        start ??= time
        const elapsed = time - start
        write((index) => {
          const t = Math.min(1, Math.max(0, (elapsed - index * STAGGER) / DURATION))
          return t === 1 ? 1 : 1 - 2 ** (-10 * t)
        })
        if (elapsed < DURATION + STAGGER * STATS.length) animation = requestAnimationFrame(tick)
      }
      animation = requestAnimationFrame(tick)
    }, { threshold: 0.4 })
    observer.observe(listRef.current)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(animation)
    }
  }, [reducedMotion])

  return (
    <dl className="stats" ref={listRef}>
      {STATS.map((stat, index) => (
        <div className="stat" key={stat.label}>
          <dt className="stat-label">{stat.label}</dt>
          <dd className="stat-value">
            <span aria-hidden="true" ref={(node) => { numberRefs.current[index] = node }}>{format(stat, stat.value)}</span>
            <span className="sr-only">{format(stat, stat.value)}</span>
          </dd>
          <dd className="stat-note">{stat.note}</dd>
        </div>
      ))}
    </dl>
  )
}
