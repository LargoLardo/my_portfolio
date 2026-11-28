// Crisp pixel-art icons drawn from character maps (see icons.js): each character picks a colour from `palette`.
export default function PixelIcon({ map, palette = { '#': 'currentColor' }, scale = 1, className = '' }) {
  const rects = []
  map.forEach((row, y) => {
    // Merge horizontal runs of the same colour into one rect.
    for (let x = 0; x < row.length;) {
      const fill = palette[row[x]]
      let end = x + 1
      while (end < row.length && row[end] === row[x]) end += 1
      if (fill) rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={end - x} height="1" fill={fill} />)
      x = end
    }
  })
  return (
    <svg
      className={`pixel-icon ${className}`}
      viewBox={`0 0 ${map[0].length} ${map.length}`}
      width={map[0].length * scale}
      height={map.length * scale}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {rects}
    </svg>
  )
}
