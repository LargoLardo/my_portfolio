// Life-like cellular automata on a wrapping board, parameterised by a B/S rule string.

export const RULES = [
  { id: 'conway', label: 'Conway', rule: 'B3/S23', density: 0.22 },
  { id: 'highlife', label: 'HighLife', rule: 'B36/S23', density: 0.22 },
  { id: 'seeds', label: 'Seeds', rule: 'B2/S', density: 0.04 },
  { id: 'daynight', label: 'Day & Night', rule: 'B3678/S34678', density: 0.5 },
]

// "B36/S23" → bit masks where bit n is set when n neighbours cause a birth or survival.
export function parseRule(rule) {
  const [, birth = '', survive = ''] = /^B(\d*)\/S(\d*)$/i.exec(rule) ?? []
  const mask = digits => [...digits].reduce((bits, digit) => bits | (1 << Number(digit)), 0)
  return { birth: mask(birth), survive: mask(survive) }
}

export const CONWAY = parseRule('B3/S23')

export function step(cells, columns, rows, { birth, survive } = CONWAY) {
  const next = new Uint8Array(cells.length)
  for (let y = 0; y < rows; y += 1) {
    const up = ((y - 1 + rows) % rows) * columns
    const row = y * columns
    const down = ((y + 1) % rows) * columns
    for (let x = 0; x < columns; x += 1) {
      const left = (x - 1 + columns) % columns
      const right = (x + 1) % columns
      const neighbours = cells[up + left] + cells[up + x] + cells[up + right]
        + cells[row + left] + cells[row + right]
        + cells[down + left] + cells[down + x] + cells[down + right]
      next[row + x] = ((cells[row + x] ? survive : birth) >> neighbours) & 1
    }
  }
  return next
}

export function randomCells(length, density) {
  const cells = new Uint8Array(length)
  for (let i = 0; i < length; i += 1) cells[i] = Math.random() < density ? 1 : 0
  return cells
}

if (globalThis.process?.argv[1]?.endsWith('lifeRules.js')) {
  const blinker = new Uint8Array(25)
  blinker.set([1, 1, 1], 11)
  const turned = step(blinker, 5, 5)
  console.assert(turned[7] && turned[12] && turned[17] && turned.reduce((sum, cell) => sum + cell, 0) === 3, 'blinker')
  const { birth, survive } = parseRule('B36/S23')
  console.assert(birth === 0b1001000 && survive === 0b1100, 'parse')
  console.assert(parseRule('B2/S').survive === 0, 'empty survive')
}
