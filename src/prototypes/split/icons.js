// Character maps for PixelIcon. '#' is the current colour; '.' is empty.

export const GITHUB = [
  '..#........#..',
  '..##......##..',
  '..##########..',
  '.############.',
  '.############.',
  '.############.',
  '.############.',
  '..##########..',
  '...########...',
  '.....####.....',
  '.#...####.....',
  '..##.####.....',
  '....#####.....',
]

export const LINKEDIN = [
  '.############.',
  '##############',
  '##..##########',
  '##..##########',
  '##############',
  '##..##.....###',
  '##..##..##..##',
  '##..##..##..##',
  '##..##..##..##',
  '##..##..##..##',
  '##..##..##..##',
  '##############',
  '.############.',
]

export const MAIL = [
  '##############',
  '##..........##',
  '#.##......##.#',
  '#...##..##...#',
  '#.....##.....#',
  '#............#',
  '#............#',
  '#............#',
  '##############',
]

export const CHECK = [
  '............##',
  '...........##.',
  '..........##..',
  '.##......##...',
  '..##....##....',
  '...##..##.....',
  '....####......',
  '.....##.......',
  '..............',
]

// Saturn, generated: a shaded disc with a tilted ring passing in front of its lower half.
export const SATURN = (() => {
  const width = 22
  const height = 13
  const tilt = -0.32
  const rows = []
  for (let y = 0; y < height; y += 1) {
    let row = ''
    for (let x = 0; x < width; x += 1) {
      const dx = x + 0.5 - width / 2
      const dy = y + 0.5 - height / 2
      const u = dx * Math.cos(tilt) - dy * Math.sin(tilt)
      const v = dx * Math.sin(tilt) + dy * Math.cos(tilt)
      const ring = (u / 10.6) ** 2 + (v / 2.7) ** 2
      const onRing = ring > 0.5 && ring <= 1
      const onPlanet = dx * dx + dy * dy <= 4.4 ** 2
      if (onRing && (!onPlanet || v > 0)) row += u > 4 ? 'R' : 'r'
      else if (onPlanet) row += dx > 1.6 || dy > 2.4 ? 'd' : 'o'
      else row += '.'
    }
    rows.push(row)
  }
  return rows
})()

export const SATURN_PALETTE = { o: '#e6a957', d: '#b9733f', r: '#d6c49a', R: '#9c8758' }
