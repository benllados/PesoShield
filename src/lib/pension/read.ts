/**
 * Reads a pension statement inside the browser.
 *
 * Nothing leaves the device: every worker, engine and model comes from
 * public/ocr/ on our own origin (see scripts/copy-ocr-assets.mjs). pdf.js and
 * Tesseract are only loaded when a file is actually read.
 */
import type { ImageLike, Worker } from 'tesseract.js'

import type { ReadPensionStatement } from './contract.ts'
import { readWith, RECOGNISER_SETTINGS, type Platform, type Recogniser } from './pipeline.ts'

const assets = () => new URL('/ocr/', window.location.origin).href

/** The smallest module that uses SIMD. Phones from before about 2022 reject it. */
const hasSimd = () =>
  WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]))

const browser: Platform = {
  async openPdf(data, signal) {
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
    const base = assets()
    pdfjs.GlobalWorkerOptions.workerSrc = `${base}pdf.worker.min.mjs`
    // Verbosity 0 keeps the library from printing anything about the file.
    const task = pdfjs.getDocument({ data, wasmUrl: base, verbosity: 0 })
    const close = () => void task.destroy().catch(() => {})
    if (signal.aborted) close()
    else signal.addEventListener('abort', close, { once: true })
    return task.promise
  },

  async openPicture(file) {
    // An <img> applies the EXIF turn everywhere and opens HEIC where the system can.
    const url = URL.createObjectURL(file)
    const image = new Image()
    const close = () => {
      image.src = ''
      URL.revokeObjectURL(url)
    }
    try {
      image.src = url
      await image.decode()
    } catch (error) {
      close()
      throw error
    }
    return {
      width: image.naturalWidth,
      height: image.naturalHeight,
      draw: (context, width, height) => context.drawImage(image, 0, 0, width, height),
      close,
    }
  },

  createCanvas(width, height) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    return canvas
  },

  async startRecogniser(onProgress) {
    const { createWorker } = await import('tesseract.js')
    const base = assets()
    let listen = onProgress
    const worker = await new Promise<Worker>((resolve, reject) => {
      createWorker('spa', 1, {
        workerPath: `${base}tesseract.worker.min.js`,
        // Naming the exact file keeps the worker from choosing a variant we do not ship.
        corePath: `${base}tesseract-core-${hasSimd() ? 'simd-' : ''}lstm.js`,
        langPath: base.replace(/\/$/, ''),
        cachePath: 'pesoshield-ocr-1',
        gzip: false,
        workerBlobURL: false,
        logger: (message) => listen(message.progress),
        // When the model cannot be loaded, createWorker never settles. Only this hears of it.
        errorHandler: reject,
      }).then(resolve, reject)
    })
    await worker.setParameters(RECOGNISER_SETTINGS)
    let stopped = false
    const recogniser: Recogniser = {
      async recognise(canvas, progress) {
        listen = progress
        // Encoded here rather than by tesseract.js, which fails out of reach if
        // the worker is stopped while it is still encoding.
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve))
        if (!blob) throw new Error('The picture could not be encoded')
        const bytes = new Uint8Array(await blob.arrayBuffer())
        if (stopped) throw new Error('Stopped')
        return (await worker.recognize(bytes as unknown as ImageLike, {}, { text: false, blocks: true })).data
      },
      stop() {
        stopped = true
        void worker.terminate()
      },
    }
    return recogniser
  },
}

export const readPensionStatement: ReadPensionStatement = (file, options) => readWith(browser, file, options)
