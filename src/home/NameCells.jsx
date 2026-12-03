import { useEffect, useState } from 'react'
import { glyphs } from './pixels.js'

// Two lines per name so phones can stack them; a blinking cursor pads "ZHAO" to five slots
// so every cell has a partner when the name flips.
const names = [['LOGAN', 'ZHAO_'], ['LARGO', 'LARDO']]
const noise = (seed) => {
  const hash = Math.sin(seed * 127.1 + 311.7) * 43758.5453
  return hash - Math.floor(hash)
}

function Slot({ letter, slot }) {
  const rects = []
  for (let y = 0; y < 7; y += 1) {
    for (let x = 0; x < 5; x += 1) {
      // A left-to-right wave with a little jitter, fixed per cell so each flip lands in the same order.
      const delay = (slot * 6 + x) * 9 + noise(slot * 97 + y * 7 + x) * 110
      rects.push(<rect key={`g${x}${y}`} className="ghost" x={x + 0.07} y={y + 0.07} width="0.86" height="0.86" />)
      rects.push(
        <rect
          key={`p${x}${y}`}
          className={glyphs[letter][y][x] === '#' ? 'px is-on' : 'px'}
          x={x + 0.07}
          y={y + 0.07}
          width="0.86"
          height="0.86"
          style={{ '--d': `${Math.round(delay)}ms` }}
        />,
      )
    }
  }
  return <svg className={letter === '_' ? 'glyph is-cursor' : 'glyph'} viewBox="0 0 5 7" shapeRendering="crispEdges">{rects}</svg>
}

// The name drawn in Life cells. Hover (or tap) flips each cell to spell the handle instead.
export default function NameCells() {
  const [ready, setReady] = useState(false)
  const [swapped, setSwapped] = useState(false)

  useEffect(() => {
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => setReady(true)))
    return () => cancelAnimationFrame(frame)
  }, [])

  return (
    <h1
      className={`hero-name${ready ? ' is-ready' : ''}${swapped ? ' is-swapped' : ''}`}
      onPointerEnter={(event) => event.pointerType === 'mouse' && setSwapped(true)}
      onPointerLeave={(event) => event.pointerType === 'mouse' && setSwapped(false)}
      onPointerUp={(event) => event.pointerType !== 'mouse' && setSwapped(value => !value)}
    >
      <span className="sr-only">Logan Zhao</span>
      <span className="name-words" aria-hidden="true">
        {names[swapped ? 1 : 0].map((word, line) => (
          <span className="name-word" key={line}>
            {[...word].map((letter, index) => <Slot key={index} letter={letter} slot={line * 5 + index} />)}
          </span>
        ))}
      </span>
    </h1>
  )
}
