import * as pdfjsLib from 'pdfjs-dist'
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker

export { pdfjsLib }

export async function loadPdfJsDocument(data: Uint8Array | ArrayBuffer, password?: string) {
  const bytes = data instanceof Uint8Array ? data.slice() : new Uint8Array(data.slice(0))
  const loadingTask = pdfjsLib.getDocument({ data: bytes, password })
  return loadingTask.promise
}

export async function loadPdfJsFromFile(
  file: File,
  password?: string,
): Promise<{ doc: pdfjsLib.PDFDocumentProxy; dispose: () => void }> {
  const url = URL.createObjectURL(file)
  try {
    const loadingTask = pdfjsLib.getDocument({
      url,
      password,
      disableAutoFetch: true,
      disableStream: false,
    })
    const doc = await loadingTask.promise
    return {
      doc,
      dispose: () => {
        try {
          void doc.destroy()
        } catch {
          // ignore destroy errors
        }
        URL.revokeObjectURL(url)
      },
    }
  } catch (err) {
    URL.revokeObjectURL(url)
    throw err
  }
}

export async function renderPdfPageToDataUrl(
  pdfDoc: pdfjsLib.PDFDocumentProxy,
  pageNumber: number,
  scale = 0.5,
  format: 'image/png' | 'image/jpeg' = 'image/jpeg',
  quality = 0.85,
): Promise<{ dataUrl: string; width: number; height: number }> {
  const page = await pdfDoc.getPage(pageNumber)
  const viewport = page.getViewport({ scale })
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.floor(viewport.width))
  canvas.height = Math.max(1, Math.floor(viewport.height))
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Canvas 2D bağlamı oluşturulamadı.')
  }
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  await page.render({ canvasContext: ctx, viewport }).promise
  const dataUrl = canvas.toDataURL(format, quality)
  return { dataUrl, width: canvas.width, height: canvas.height }
}
