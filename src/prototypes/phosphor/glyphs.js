// Five-row pixel glyphs, small enough for "LOGAN" to fit across a phone's board.
const glyphs = {
  L: ['#..', '#..', '#..', '#..', '###'],
  O: ['.#.', '#.#', '#.#', '#.#', '.#.'],
  G: ['.##', '#..', '#.#', '#.#', '.##'],
  A: ['.#.', '#.#', '###', '#.#', '#.#'],
  N: ['#..#', '##.#', '#.##', '#..#', '#..#'],
  Z: ['###', '..#', '.#.', '#..', '###'],
  H: ['#.#', '#.#', '###', '#.#', '#.#'],
  ' ': ['.', '.', '.', '.', '.'],
}

// Cell indices spelling the name in the middle of a board, scaled up so it reads at hero size.
export function nameCells(columns, rows, scale = 1) {
  const lines = columns < 43 * scale ? ['LOGAN', 'ZHAO'] : ['LOGAN ZHAO']
  const lineHeight = 7 * scale
  const top = Math.floor(rows / 2) - Math.ceil((lines.length * lineHeight - 2 * scale) / 2)
  return lines.flatMap((line, lineIndex) => {
    const width = [...line].reduce((sum, letter) => sum + (glyphs[letter][0].length + 1) * scale, -scale)
    let left = Math.floor((columns - width) / 2)
    return [...line].flatMap((letter) => {
      const cells = glyphs[letter].flatMap((row, y) => [...row].flatMap((pixel, x) => {
        if (pixel !== '#') return []
        const block = []
        for (let dy = 0; dy < scale; dy += 1) {
          for (let dx = 0; dx < scale; dx += 1) {
            block.push((top + lineIndex * lineHeight + y * scale + dy) * columns + left + x * scale + dx)
          }
        }
        return block
      }))
      left += (glyphs[letter][0].length + 1) * scale
      return cells
    })
  })
}
