/** Wears a clean page down the way a scanner or a phone camera does. */
import { createCanvas, loadImage } from '@napi-rs/canvas'

/** Repeatable noise, so running the generator twice gives the same files. */
export function random(seed) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const gaussian = (next) => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next())

/** Solves the 8 unknowns that map four corners of one plane onto another. */
function homography(from, to) {
  const rows = []
  from.forEach(([x, y], i) => {
    const [u, v] = to[i]
    rows.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v])
  })
  for (let i = 0; i < 8; i++) {
    const pivot = rows.slice(i).reduce((best, row, j) => (Math.abs(row[i]) > Math.abs(rows[best][i]) ? i + j : best), i)
    ;[rows[i], rows[pivot]] = [rows[pivot], rows[i]]
    for (let j = 0; j < 8; j++) {
      if (j === i) continue
      const factor = rows[j][i] / rows[i][i]
      for (let k = i; k < 9; k++) rows[j][k] -= factor * rows[i][k]
    }
  }
  return rows.map((row, i) => row[8] / row[i])
}

async function pixels(png) {
  const image = await loadImage(png)
  const context = createCanvas(image.width, image.height).getContext('2d')
  context.fillStyle = '#fff'
  context.fillRect(0, 0, image.width, image.height)
  context.drawImage(image, 0, 0)
  return context.getImageData(0, 0, image.width, image.height)
}

/**
 * A sheet on a table, photographed by hand.
 *
 * `corners` places the four sheet corners in the photo, as fractions.
 * `shadow` darkens one side, `blur` is in pixels, `noise` in grey levels.
 */
export async function photograph(png, { width, height, corners, shadow, blur, noise, seed }) {
  const page = await pixels(png)
  const next = random(seed)
  const target = corners.map(([x, y]) => [x * width, y * height])
  const h = homography(target, [[0, 0], [page.width, 0], [page.width, page.height], [0, page.height]])

  const sharp = createCanvas(width, height)
  const context = sharp.getContext('2d')
  const out = context.createImageData(width, height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const w = h[6] * x + h[7] * y + 1
      const u = (h[0] * x + h[1] * y + h[2]) / w
      const v = (h[3] * x + h[4] * y + h[5]) / w
      const at = (y * width + x) * 4
      // A soft diagonal shadow, as from the arm holding the phone.
      const edge = 1 / (1 + Math.exp((x / width + (y / height) * 0.5 - 0.75) * 9))
      const light = (1 - shadow * edge) * (1 - 0.12 * Math.hypot(x / width - 0.5, y / height - 0.5))
      let colour = [118 + 10 * Math.sin(y / 37), 84 + 8 * Math.sin(y / 37), 58]
      if (u >= 0 && v >= 0 && u < page.width - 1 && v < page.height - 1) {
        const x0 = Math.floor(u)
        const y0 = Math.floor(v)
        const fx = u - x0
        const fy = v - y0
        const p = (y0 * page.width + x0) * 4
        const q = p + page.width * 4
        colour = [0, 1, 2].map((c) => (page.data[p + c] * (1 - fx) + page.data[p + 4 + c] * fx) * (1 - fy) + (page.data[q + c] * (1 - fx) + page.data[q + 4 + c] * fx) * fy)
        // Paper under a warm lamp is never pure white, nor ink pure black.
        colour = [colour[0] * 0.84 + 28, colour[1] * 0.81 + 26, colour[2] * 0.74 + 24]
      }
      for (let c = 0; c < 3; c++) out.data[at + c] = colour[c] * light
      out.data[at + 3] = 255
    }
  }
  context.putImageData(out, 0, 0)

  const photo = createCanvas(width, height).getContext('2d')
  photo.filter = `blur(${blur}px)`
  photo.drawImage(sharp, 0, 0)
  const final = photo.getImageData(0, 0, width, height)
  for (let i = 0; i < final.data.length; i += 4) {
    const grain = gaussian(next) * noise
    for (let c = 0; c < 3; c++) final.data[i + c] += grain
  }
  photo.filter = 'none'
  photo.putImageData(final, 0, 0)
  return photo.canvas
}

/** A flatbed scan: slightly turned, grey, a little grain. */
export async function scan(png, { turn, noise, seed }) {
  const image = await loadImage(png)
  const next = random(seed)
  const canvas = createCanvas(image.width, image.height)
  const context = canvas.getContext('2d')
  context.fillStyle = '#f4f4f2'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.translate(canvas.width / 2, canvas.height / 2)
  context.rotate((turn * Math.PI) / 180)
  context.filter = 'grayscale(1) blur(0.6px)'
  context.drawImage(image, -canvas.width / 2, -canvas.height / 2)
  const data = context.getImageData(0, 0, canvas.width, canvas.height)
  for (let i = 0; i < data.data.length; i += 4) {
    const grain = gaussian(next) * noise
    for (let c = 0; c < 3; c++) data.data[i + c] = data.data[i + c] * 0.9 + 16 + grain
  }
  context.putImageData(data, 0, 0)
  return canvas
}
