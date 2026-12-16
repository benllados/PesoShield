/**
 * Rebuilds the sample statements in this folder.
 *
 *   node tests/fixtures/pension/generate.mjs
 *
 * Everything is invented and marked EJEMPLO FICTICIO. Needs Google Chrome, or
 * CHROME=/path/to/a/chromium. The files are committed, so tests never run this.
 */
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

import sharp from 'sharp'

import { photograph, scan } from './images.mjs'
import { statements } from './layouts.mjs'
import { imagePdf, lockedPdf } from './pdf.mjs'

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const run = promisify(execFile)

/** Prints or photographs HTML with Chrome, in a profile of its own. */
export async function chrome(html, kind, { width = 794, height = 1122, scale = 2 } = {}) {
  const folder = await mkdtemp(join(tmpdir(), 'pension-fixture-'))
  try {
    const source = join(folder, 'page.html')
    const result = join(folder, `out.${kind}`)
    await writeFile(source, html)
    await run(CHROME, [
      '--headless',
      '--disable-gpu',
      '--no-first-run',
      '--hide-scrollbars',
      `--user-data-dir=${join(folder, 'profile')}`,
      ...(kind === 'pdf'
        ? ['--no-pdf-header-footer', `--print-to-pdf=${result}`]
        : [`--window-size=${width},${height}`, `--force-device-scale-factor=${scale}`, `--screenshot=${result}`]),
      `file://${source}`,
    ])
    return await readFile(result)
  } finally {
    await rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
}

async function main() {
  const save = (name, bytes) => writeFile(new URL(name, import.meta.url), bytes)

  const printed = {
    'anses-texto.pdf': 'regular',
    'anses-dos-hojas.pdf': 'twoPages',
    'anses-junio-aguinaldo.pdf': 'june',
    'anses-sin-neto.pdf': 'withoutNet',
    'anses-no-cierra.pdf': 'doesNotAddUp',
    'ips-texto.pdf': 'ips',
    'exterior-dolares.pdf': 'dollars',
    'exterior-euros.pdf': 'euros',
  }
  for (const [file, name] of Object.entries(printed)) await save(file, await chrome(statements[name], 'pdf'))

  const shot = (name, options) => chrome(statements[name], 'png', options)
  const small = (png) => sharp(png).png({ palette: true, colours: 64 }).toBuffer()
  await save('anses-captura.png', await small(await shot('phone', { width: 500, height: 760 })))
  await save('ticket-supermercado.png', await small(await shot('ticket', { width: 500, height: 460 })))

  const scanned = await scan(await shot('typewriter'), { turn: 0.7, noise: 5, seed: 11 })
  const scannedJpeg = await sharp(scanned.toBuffer('image/png')).jpeg({ quality: 55 }).toBuffer()
  await save('anses-escaneado.pdf', imagePdf(scannedJpeg, scanned.width, scanned.height))

  const photo = await photograph(await shot('regular', { scale: 3 }), {
    width: 1920,
    height: 2560,
    corners: [[0.09, 0.06], [0.93, 0.035], [0.97, 0.95], [0.045, 0.97]],
    shadow: 0.45,
    blur: 1.1,
    noise: 7,
    seed: 29,
  })
  // Stored sideways with an EXIF turn, which is how phones save portrait photos.
  const sideways = await sharp(photo.toBuffer('image/png')).rotate(-90).jpeg({ quality: 70 }).withMetadata({ orientation: 6 }).toBuffer()
  await save('anses-foto.jpg', sideways)

  await save('anses-con-clave.pdf', lockedPdf('EJEMPLO FICTICIO - Recibo de haberes', 'inventada'))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main()
