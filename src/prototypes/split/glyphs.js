// Five-row pixel glyphs (from the home page) used to spell the name as Life cells.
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

const lineWidth = text => [...text].reduce((sum, letter) => sum + glyphs[letter][0].length + 1, -1)

// Cell indices that spell `text` centred on a columns × rows board.
export function textCells(text, columns, rows) {
  const top = Math.floor((rows - 5) / 2)
  let left = Math.floor((columns - lineWidth(text)) / 2)
  return [...text].flatMap((letter) => {
    const cells = glyphs[letter].flatMap((row, y) => [...row].flatMap((pixel, x) => (
      pixel === '#' ? [(top + y) * columns + left + x] : []
    )))
    left += glyphs[letter][0].length + 1
    return cells
  })
}
