export const pad = (number, length = 2) => String(number).padStart(length, '0')

// 'September 2026 — December 2026' → 'sep – dec 2026'
export function shortRange(range) {
  const [from, to] = range.split('—').map(part => part.trim().toLowerCase().split(' '))
  const month = name => name.slice(0, 3)
  return from[1] === to[1]
    ? `${month(from[0])} – ${month(to[0])} ${to[1]}`
    : `${month(from[0])} ${from[1]} – ${month(to[0])} ${to[1]}`
}
