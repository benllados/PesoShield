/**
 * Turns loose words with positions into the rows a person would see.
 *
 * Both sources end up here: a PDF's own text and words recognised from a
 * picture. Order in the file means nothing, so only geometry is used.
 */

export interface Word {
  text: string
  x0: number
  y0: number
  x1: number
  y1: number
  /** 0 to 100. Text taken from the file itself is always 100. */
  confidence: number
}

export interface Page {
  words: Word[]
  /** True when the words were recognised from a picture. */
  recognised: boolean
}

export interface Row {
  words: Word[]
  /** Middle of the row. */
  y: number
  height: number
  page: number
  recognised: boolean
}

/** A line of text as recognised: where its baseline starts and ends. */
export interface Baseline {
  x0: number
  y0: number
  x1: number
  y1: number
}

const median = (values: number[]) => [...values].sort((a, b) => a - b)[values.length >> 1] ?? 0

/** How the lines of a photographed page lean. At height y the slope is a + b·y. */
export interface Tilt {
  a: number
  b: number
  /** The x at which heights are left as they are. */
  centre: number
}

/**
 * Measures the lean of a photo from its lines of text.
 *
 * Seen at an angle, the lines of a page all point to one vanishing point. That
 * makes their slope a straight-line function of height.
 */
export function measureTilt(words: Word[], baselines: Baseline[]): Tilt | null {
  const height = median(words.map((w) => w.y1 - w.y0))
  const lines = baselines
    .filter((l) => l.x1 - l.x0 > height * 5)
    .map((l) => ({ weight: l.x1 - l.x0, slope: (l.y1 - l.y0) / (l.x1 - l.x0), y: (l.y0 + l.y1) / 2 }))
  if (lines.length < 3) return null

  // A few lines are always misjudged, so drop whatever strays from the rest.
  const usual = median(lines.map((l) => l.slope))
  const good = lines.filter((l) => Math.abs(l.slope - usual) < 0.05)
  let total = 0
  let sumY = 0
  let sumSlope = 0
  for (const l of good) {
    total += l.weight
    sumY += l.weight * l.y
    sumSlope += l.weight * l.slope
  }
  const meanY = sumY / total
  const meanSlope = sumSlope / total
  let cross = 0
  let spread = 0
  for (const l of good) {
    cross += l.weight * (l.y - meanY) * (l.slope - meanSlope)
    spread += l.weight * (l.y - meanY) ** 2
  }
  // Lines bunched together say nothing about how the slope changes.
  const b = spread / total > (height * 4) ** 2 ? cross / spread : 0
  const centre = (Math.min(...words.map((w) => w.x0)) + Math.max(...words.map((w) => w.x1))) / 2
  return { a: meanSlope - b * meanY, b, centre }
}

/** Levels tilted words, so a label on the left lines up with its amount on the right. */
export function straighten(words: Word[], tilt: Tilt | null): Word[] {
  if (!tilt) return words
  return words.map((w) => {
    const dx = (w.x0 + w.x1) / 2 - tilt.centre
    const y = (w.y0 + w.y1) / 2
    const shift = (y - tilt.a * dx) / (1 + tilt.b * dx) - y
    return { ...w, y0: w.y0 + shift, y1: w.y1 + shift }
  })
}

/** Groups words into rows from top to bottom, each read left to right. */
export function toRows(pages: Page[]): Row[] {
  return pages.flatMap((page, index) => {
    const words = page.words
      // A lone dash is a minus sign in a real file, but usually dirt in a picture.
      .filter((w) => /[\p{L}\p{N}$€%]/u.test(w.text) || (!page.recognised && /^[-–—−]$/.test(w.text)))
      .sort((a, b) => a.y0 + a.y1 - (b.y0 + b.y1))
    const rows: Row[] = []
    for (const word of words) {
      const y = (word.y0 + word.y1) / 2
      const height = word.y1 - word.y0
      // Several rows can be near: in a tall heading's neighbourhood, or on a wavy photo.
      const row = rows
        .slice(-4)
        .filter((r) => Math.abs(r.y - y) < Math.min(r.height, height) * 0.5)
        .sort((p, q) => Math.abs(p.y - y) - Math.abs(q.y - y))[0]
      if (row) {
        row.words.push(word)
        row.y += (y - row.y) / row.words.length
        row.height += (height - row.height) / row.words.length
      } else {
        rows.push({ words: [word], y, height, page: index, recognised: page.recognised })
      }
    }
    for (const row of rows) {
      row.words.sort((a, b) => a.x0 - b.x0)
      // Some files draw text twice to make it look bold.
      row.words = row.words.filter((w, i) => !(i && w.text === row.words[i - 1].text && w.x0 - row.words[i - 1].x0 < row.height * 0.2))
    }
    return rows.sort((a, b) => a.y - b.y)
  })
}
