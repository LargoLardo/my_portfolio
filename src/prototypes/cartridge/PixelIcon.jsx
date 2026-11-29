import { icons } from './pixels.js'

const colours = { '#': 'currentColor', p: 'var(--planet)', r: 'var(--ring)', b: 'color-mix(in srgb, var(--planet) 78%, var(--ring))' }

// Renders a bitmap from pixels.js as crisp SVG, merging horizontal runs into single rects.
export default function PixelIcon({ name, size = 2, className = '' }) {
  const rows = icons[name]
  const rects = []
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      const pixel = row[x]
      let end = x + 1
      while (end < row.length && row[end] === pixel) end += 1
      if (pixel !== '.') rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={end - x} height={1} fill={colours[pixel]} />)
      x = end
    }
  })
  return (
    <svg
      className={`pixel-icon ${className}`}
      viewBox={`0 0 ${rows[0].length} ${rows.length}`}
      width={rows[0].length * size}
      height={rows.length * size}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      {rects}
    </svg>
  )
}
