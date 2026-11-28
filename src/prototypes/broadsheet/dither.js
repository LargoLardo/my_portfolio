// 1-bit ordered (Bayer) dithering, printed in ink on paper like a newsprint halftone.

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
]

const INK = [20, 20, 20]
const PAPER = [238, 232, 218]
const cache = new Map()

// Draw `image` into a width×height buffer the way object-fit: cover would.
function coverPixels(image, width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight)
  const sourceWidth = width / scale
  const sourceHeight = height / scale
  context.drawImage(
    image,
    (image.naturalWidth - sourceWidth) / 2, (image.naturalHeight - sourceHeight) / 2, sourceWidth, sourceHeight,
    0, 0, width, height,
  )
  return context.getImageData(0, 0, width, height)
}

// Returns ImageData for a loaded <img>. Dark screenshots print as a negative so they read as ink on paper.
export function ditherImage(image, width, height) {
  const key = `${image.currentSrc || image.src}@${width}x${height}`
  if (cache.has(key)) return cache.get(key)

  const pixels = coverPixels(image, width, height)
  const { data } = pixels
  const luminance = new Float32Array(width * height)
  let total = 0
  for (let i = 0; i < luminance.length; i += 1) {
    const value = (0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2]) / 255
    luminance[i] = value
    total += value
  }

  // Stretch the tonal range between the 2nd and 98th percentiles so faint detail survives one bit.
  const sorted = Float32Array.from(luminance).sort()
  const low = sorted[Math.floor(sorted.length * 0.02)]
  const high = Math.max(low + 0.05, sorted[Math.floor(sorted.length * 0.98)])
  const negative = total / luminance.length < 0.45

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = y * width + x
      let value = Math.min(1, Math.max(0, (luminance[index] - low) / (high - low)))
      if (negative) value = 1 - value
      const threshold = (BAYER[y % 4][x % 4] + 0.5) / 16
      const [red, green, blue] = value > threshold ? PAPER : INK
      data[index * 4] = red
      data[index * 4 + 1] = green
      data[index * 4 + 2] = blue
      data[index * 4 + 3] = 255
    }
  }

  cache.set(key, pixels)
  return pixels
}
