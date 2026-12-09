export interface TextStampOptions {
  text: string
  fontSizePt: number
  colorHex: string
  opacity?: number
  bold?: boolean
}

/**
 * Renders any Unicode/Turkish string (ş, ğ, ü, ö, ç, İ, ı) into a crisp
 * transparent high-DPI PNG byte array so pdf-lib never crashes on WinAnsi encoding.
 */
export async function renderTextToPngBytes(opts: TextStampOptions): Promise<{
  pngBytes: Uint8Array
  widthPt: number
  heightPt: number
}> {
  const scale = 3
  const fontWeight = opts.bold ? '700' : '500'
  const fontSpec = `${fontWeight} ${opts.fontSizePt * scale}px Inter, "Segoe UI", Arial, sans-serif`

  const measureCanvas = document.createElement('canvas')
  const mctx = measureCanvas.getContext('2d')
  if (!mctx) throw new Error('Canvas 2D bağlamı oluşturulamadı.')
  mctx.font = fontSpec
  const metrics = mctx.measureText(opts.text)

  const padX = 12 * scale
  const padY = 8 * scale
  const textW = Math.ceil(metrics.width)
  const ascent = Math.ceil(metrics.actualBoundingBoxAscent || opts.fontSizePt * scale * 0.85)
  const descent = Math.ceil(metrics.actualBoundingBoxDescent || opts.fontSizePt * scale * 0.25)

  const canvas = document.createElement('canvas')
  canvas.width = Math.max(4, textW + padX * 2)
  canvas.height = Math.max(4, ascent + descent + padY * 2)

  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D bağlamı oluşturulamadı.')

  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.globalAlpha = opts.opacity ?? 1
  ctx.font = fontSpec
  ctx.fillStyle = opts.colorHex
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(opts.text, padX, padY + ascent)

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG dönüştürülemedi.'))), 'image/png')
  })
  const buf = await blob.arrayBuffer()
  return {
    pngBytes: new Uint8Array(buf),
    widthPt: canvas.width / scale,
    heightPt: canvas.height / scale,
  }
}
