/**
 * Stands in for the browser in tests: the same pipeline, settings, engine and
 * model, with other ways to open pictures and make canvases.
 */
import { createCanvas, loadImage, type Canvas } from '@napi-rs/canvas'
import sharp from 'sharp'
import { createWorker } from 'tesseract.js'

import { RECOGNISER_SETTINGS, type Platform } from '../../../src/lib/pension/pipeline.ts'

const ocr = new URL('../../../public/ocr/', import.meta.url).pathname

export const node: Platform = {
  async openPdf(data) {
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
    return pdfjs.getDocument({ data, wasmUrl: ocr, verbosity: 0 }).promise
  },

  async openPicture(file) {
    // A browser applies the EXIF turn by itself. Here sharp does.
    const upright = await sharp(Buffer.from(await file.arrayBuffer())).rotate().png().toBuffer()
    const image = await loadImage(upright)
    return {
      width: image.width,
      height: image.height,
      draw: (context, width, height) => context.drawImage(image as unknown as CanvasImageSource, 0, 0, width, height),
      close: () => {},
    }
  },

  createCanvas: (width, height) => createCanvas(width, height) as unknown as HTMLCanvasElement,

  async startRecogniser(onProgress) {
    let listen = onProgress
    const worker = await createWorker('spa', 1, {
      langPath: ocr,
      gzip: false,
      cacheMethod: 'none',
      logger: (message) => listen(message.progress),
      errorHandler: () => {},
    })
    await worker.setParameters(RECOGNISER_SETTINGS)
    return {
      async recognise(canvas, progress) {
        listen = progress
        const png = (canvas as unknown as Canvas).toBuffer('image/png')
        return (await worker.recognize(png, {}, { text: false, blocks: true })).data
      },
      stop: () => void worker.terminate(),
    }
  },
}
