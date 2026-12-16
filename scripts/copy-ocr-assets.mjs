/**
 * Fills public/ocr/ with everything the statement reader loads at run time.
 *
 *   node scripts/copy-ocr-assets.mjs
 *
 * The reader promises that a pension statement never leaves the device, so the
 * workers, the recognition engine and the language model are all served from
 * our own origin. Run this again after upgrading pdfjs-dist or tesseract.js:
 * the workers must match the installed packages exactly.
 */
import { createHash } from 'node:crypto'
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net'
import { fileURLToPath } from 'node:url'

// Node gives each address 250 ms to connect, which a slow connection misses.
setDefaultAutoSelectFamilyAttemptTimeout(5000)

const ROOT = new URL('../', import.meta.url)
const OUT = new URL('public/ocr/', ROOT)

/** Apache-2.0, from the Tesseract project. The hash stops a changed file from slipping in. */
const MODEL_URL = 'https://github.com/tesseract-ocr/tessdata_fast/raw/main/spa.traineddata'
const MODEL_SHA256 = '6f2e04d02774a18f01bed44b1111f2cd7f3ba7ac9dc4373cd3f898a40ea6b464'

const COPIES = {
  'pdf.worker.min.mjs': 'pdfjs-dist/legacy/build/pdf.worker.min.mjs',
  // Scanners often store pages as JBIG2 or JPEG 2000, which pdf.js decodes with these.
  'jbig2.wasm': 'pdfjs-dist/wasm/jbig2.wasm',
  'openjpeg.wasm': 'pdfjs-dist/wasm/openjpeg.wasm',
  'qcms_bg.wasm': 'pdfjs-dist/wasm/qcms_bg.wasm',
  'tesseract.worker.min.js': 'tesseract.js/dist/worker.min.js',
  // Every browser since 2021 to 2023 runs the first one. The second is for older phones.
  'tesseract-core-simd-lstm.js': 'tesseract.js-core/tesseract-core-simd-lstm.js',
  'tesseract-core-simd-lstm.wasm': 'tesseract.js-core/tesseract-core-simd-lstm.wasm',
  'tesseract-core-lstm.js': 'tesseract.js-core/tesseract-core-lstm.js',
  'tesseract-core-lstm.wasm': 'tesseract.js-core/tesseract-core-lstm.wasm',
  'LICENSE-pdfjs.txt': 'pdfjs-dist/LICENSE',
  'LICENSE-jbig2.txt': 'pdfjs-dist/wasm/LICENSE_JBIG2',
  'LICENSE-openjpeg.txt': 'pdfjs-dist/wasm/LICENSE_OPENJPEG',
  'LICENSE-qcms.txt': 'pdfjs-dist/wasm/LICENSE_QCMS',
  // The same Apache-2.0 text covers tesseract.js, its core and the Spanish model.
  'LICENSE-tesseract.txt': 'tesseract.js/LICENSE.md',
}

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')

async function model() {
  const path = new URL('spa.traineddata', OUT)
  const existing = await readFile(path).catch(() => null)
  if (existing && sha256(existing) === MODEL_SHA256) return

  const response = await fetch(MODEL_URL)
  if (!response.ok) throw new Error(`The Spanish model answered ${response.status}`)
  const bytes = Buffer.from(await response.arrayBuffer())
  if (sha256(bytes) !== MODEL_SHA256) {
    throw new Error(`The Spanish model changed upstream (sha256 ${sha256(bytes)}). Review it before updating the hash.`)
  }
  await writeFile(path, bytes)
}

await mkdir(OUT, { recursive: true })
for (const [name, source] of Object.entries(COPIES)) {
  await copyFile(new URL(`node_modules/${source}`, ROOT), new URL(name, OUT))
}
await model()
console.log(`Reader files are in ${fileURLToPath(OUT)}`)
