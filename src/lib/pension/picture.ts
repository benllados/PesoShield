/** Prepares a photo for a second attempt at reading it. */
import type { Tilt } from './layout.ts'

type MakeCanvas = (width: number, height: number) => HTMLCanvasElement

/**
 * Redraws the page with its lines level.
 *
 * Within one column of pixels, levelling is only a shift and a stretch, so the
 * browser can do it by copying narrow strips instead of working pixel by pixel.
 */
export function level(source: HTMLCanvasElement, tilt: Tilt, makeCanvas: MakeCanvas): HTMLCanvasElement {
  const { width, height } = source
  const canvas = makeCanvas(width, height)
  const context = canvas.getContext('2d')!
  context.fillStyle = '#fff'
  context.fillRect(0, 0, width, height)
  const STRIP = 2
  for (let x = 0; x < width; x += STRIP) {
    const dx = x + STRIP / 2 - tilt.centre
    const stretch = 1 / (1 + tilt.b * dx)
    context.drawImage(source, x, 0, STRIP, height, x, -tilt.a * dx * stretch, STRIP, height * stretch)
  }
  return canvas
}

/**
 * Evens out shadows and softens grain, in place.
 *
 * Each pixel is compared with the paper around it, so ink looks the same in
 * the shade as in the light.
 */
export function evenOut(canvas: HTMLCanvasElement) {
  const { width, height } = canvas
  const context = canvas.getContext('2d')!
  const image = context.getImageData(0, 0, width, height)
  const { data } = image
  const grey = new Uint8ClampedArray(width * height)
  for (let i = 0; i < grey.length; i++) grey[i] = data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11

  // Average light in tiles, then blended between tiles.
  const TILE = 32
  const across = Math.ceil(width / TILE)
  const down = Math.ceil(height / TILE)
  const sums = new Float32Array(across * down)
  const counts = new Uint32Array(across * down)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const tile = ((y / TILE) | 0) * across + ((x / TILE) | 0)
      sums[tile] += grey[y * width + x]
      counts[tile]++
    }
  }
  const light = new Float32Array(across * down)
  for (let ty = 0; ty < down; ty++) {
    for (let tx = 0; tx < across; tx++) {
      let sum = 0
      let count = 0
      for (let y = Math.max(0, ty - 1); y <= Math.min(down - 1, ty + 1); y++) {
        for (let x = Math.max(0, tx - 1); x <= Math.min(across - 1, tx + 1); x++) {
          sum += sums[y * across + x]
          count += counts[y * across + x]
        }
      }
      light[ty * across + tx] = sum / count
    }
  }

  // Anything darker than 35% of the paper is ink, anything above 95% is paper.
  const [ink, paper] = [0.35, 0.95]
  for (let y = 0; y < height; y++) {
    const fy = Math.max(0, Math.min(down - 1, (y + 0.5) / TILE - 0.5))
    const ty = Math.min(down - 1, fy | 0)
    const below = Math.min(down - 1, ty + 1)
    for (let x = 0; x < width; x++) {
      const fx = Math.max(0, Math.min(across - 1, (x + 0.5) / TILE - 0.5))
      const tx = Math.min(across - 1, fx | 0)
      const right = Math.min(across - 1, tx + 1)
      const top = light[ty * across + tx] * (1 - fx + tx) + light[ty * across + right] * (fx - tx)
      const bottom = light[below * across + tx] * (1 - fx + tx) + light[below * across + right] * (fx - tx)
      const around = top * (1 - fy + ty) + bottom * (fy - ty)

      let sum = 0
      let count = 0
      for (let v = Math.max(0, y - 1); v <= Math.min(height - 1, y + 1); v++) {
        for (let u = Math.max(0, x - 1); u <= Math.min(width - 1, x + 1); u++) {
          sum += grey[v * width + u]
          count++
        }
      }
      const value = ((sum / count / (around + 1) - ink) / (paper - ink)) * 255
      const at = (y * width + x) * 4
      data[at] = data[at + 1] = data[at + 2] = value
      data[at + 3] = 255
    }
  }
  context.putImageData(image, 0, 0)
}
