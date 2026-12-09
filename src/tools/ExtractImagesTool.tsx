import { useEffect, useState } from 'react'
import JSZip from 'jszip'
import { Download, ImageDown, Loader2, PackageCheck } from 'lucide-react'
import { ToolLayout } from '../components/ToolLayout'
import { Dropzone } from '../components/Dropzone'
import { useLang } from '../config/i18n'
import { loadPdfJsDocument, pdfjsLib } from '../lib/pdfjs'
import { downloadBlob, formatBytes, stripPdfExt } from '../lib/download'
import type { ToolProps } from './types'

interface ExtractedImageItem {
  id: string
  pageNumber: number
  width: number
  height: number
  blob: Blob
  url: string
  selected: boolean
}

interface PdfDecodedImage {
  width: number
  height: number
  kind?: number
  data?: Uint8ClampedArray | Uint8Array
  bitmap?: ImageBitmap
}

async function pdfImageToPngBlob(imgData: PdfDecodedImage): Promise<Blob | null> {
  const w = imgData.width
  const h = imgData.height
  if (!w || !h || w < 24 || h < 24) return null

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  if (imgData.bitmap) {
    ctx.drawImage(imgData.bitmap, 0, 0, w, h)
  } else if (imgData.data) {
    const src = imgData.data
    const out = ctx.createImageData(w, h)
    const dst = out.data

    // pdf.js image kind: 1 = GRAYSCALE_1BPP, 2 = RGB_24BPP, 3 = RGBA_32BPP
    if (src.length === w * h * 4) {
      dst.set(src)
    } else if (src.length === w * h * 3) {
      for (let i = 0, j = 0; i < src.length; i += 3, j += 4) {
        dst[j] = src[i]
        dst[j + 1] = src[i + 1]
        dst[j + 2] = src[i + 2]
        dst[j + 3] = 255
      }
    } else if (src.length === w * h) {
      for (let i = 0, j = 0; i < src.length; i++, j += 4) {
        const v = src[i]
        dst[j] = v
        dst[j + 1] = v
        dst[j + 2] = v
        dst[j + 3] = 255
      }
    } else if (imgData.kind === 1) {
      const rowBytes = Math.ceil(w / 8)
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const byte = src[y * rowBytes + (x >> 3)] ?? 0
          const bit = (byte >> (7 - (x & 7))) & 1
          const v = bit ? 255 : 0
          const j = (y * w + x) * 4
          dst[j] = v
          dst[j + 1] = v
          dst[j + 2] = v
          dst[j + 3] = 255
        }
      }
    } else {
      return null
    }

    ctx.putImageData(out, 0, 0)
  } else {
    return null
  }

  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
}

export function ExtractImagesTool({ tool, onBack }: ToolProps) {
  const { lang } = useLang()
  const isEn = lang === 'en'

  const [file, setFile] = useState<File | null>(null)
  const [images, setImages] = useState<ExtractedImageItem[]>([])
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    return () => {
      images.forEach((im) => URL.revokeObjectURL(im.url))
    }
  }, [images])

  const clearImages = (prev: ExtractedImageItem[]) => {
    prev.forEach((im) => URL.revokeObjectURL(im.url))
  }

  const handleFile = async (files: File[]) => {
    const f = files[0]
    if (!f) return

    clearImages(images)
    setImages([])
    setFile(f)
    setBusy(true)
    setError(null)
    setProgress('')

    try {
      const bytes = new Uint8Array(await f.arrayBuffer())
      const pdf = await loadPdfJsDocument(bytes)
      const collected: ExtractedImageItem[] = []
      const seenGlobal = new Set<string>()
      const opsToCheck = new Set<number>([
        pdfjsLib.OPS.paintImageXObject,
        pdfjsLib.OPS.paintInlineImageXObject,
      ])

      const scratchCanvas = document.createElement('canvas')
      const scratchCtx = scratchCanvas.getContext('2d')

      for (let p = 1; p <= pdf.numPages; p++) {
        setProgress(isEn ? `Scanning page ${p} / ${pdf.numPages}...` : `Sayfa ${p} / ${pdf.numPages} taranıyor...`)
        const page = await pdf.getPage(p)

        // Ensure page decodes image XObjects into page.objs / commonObjs
        if (scratchCtx) {
          const vp = page.getViewport({ scale: 0.35 })
          scratchCanvas.width = Math.max(1, Math.floor(vp.width))
          scratchCanvas.height = Math.max(1, Math.floor(vp.height))
          await page.render({ canvasContext: scratchCtx, viewport: vp }).promise
        }

        const opList = await page.getOperatorList()
        const pageSeen = new Set<string>()

        for (let i = 0; i < opList.fnArray.length; i++) {
          const fn = opList.fnArray[i]
          if (!opsToCheck.has(fn)) continue

          const arg = opList.argsArray[i]?.[0]
          try {
            let decoded: PdfDecodedImage | null = null
            let dedupeKey = ''

            if (fn === pdfjsLib.OPS.paintInlineImageXObject && arg && typeof arg === 'object') {
              decoded = arg as PdfDecodedImage
              dedupeKey = `inline-${p}-${i}-${decoded.width}x${decoded.height}`
            } else if (typeof arg === 'string') {
              if (pageSeen.has(arg)) continue
              pageSeen.add(arg)
              dedupeKey = arg

              if (page.objs.has(arg)) {
                decoded = page.objs.get(arg) as PdfDecodedImage
              } else if (page.commonObjs.has(arg)) {
                decoded = page.commonObjs.get(arg) as PdfDecodedImage
              }
            }

            if (!decoded || !dedupeKey) continue
            const sig = `${dedupeKey}-${decoded.width}x${decoded.height}`
            if (seenGlobal.has(sig)) continue

            const blob = await pdfImageToPngBlob(decoded)
            if (!blob) continue
            seenGlobal.add(sig)

            collected.push({
              id: `${p}-${collected.length + 1}`,
              pageNumber: p,
              width: decoded.width,
              height: decoded.height,
              blob,
              url: URL.createObjectURL(blob),
              selected: true,
            })
          } catch {
            // Skip unreadable image object safely
          }
        }
      }

      setImages(collected)
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : isEn
            ? 'Failed to extract images from PDF.'
            : 'PDF içindeki görseller ayıklanırken hata oluştu.',
      )
    } finally {
      setBusy(false)
      setProgress('')
    }
  }

  const selectedImages = images.filter((i) => i.selected)

  const handleDownloadZip = async () => {
    if (!file || selectedImages.length === 0) return
    setBusy(true)
    try {
      const zip = new JSZip()
      selectedImages.forEach((im, idx) => {
        zip.file(
          `${stripPdfExt(file.name)}_s${im.pageNumber}_gorsel_${String(idx + 1).padStart(2, '0')}.png`,
          im.blob,
        )
      })
      const blob = await zip.generateAsync({ type: 'blob' })
      downloadBlob(blob, `${stripPdfExt(file.name)}_gorseller.zip`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <ToolLayout tool={tool} onBack={onBack} error={error} onDismissError={() => setError(null)}>
      {!file ? (
        <Dropzone
          accept="application/pdf,.pdf"
          onFiles={handleFile}
          title={isEn ? 'Select a PDF to extract embedded images' : 'İçinden görsel ayıklanacak PDF’i seçin'}
          subtitle={
            isEn
              ? 'Pulls embedded photos & graphics cleanly as lossless PNGs—filters out tiny artifacts.'
              : 'PDF gömülü fotoğraf ve grafikleri doğrudan bulup tekli PNG veya toplu ZIP olarak verir.'
          }
        />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22]">
            <div>
              <p className="text-sm font-bold text-stone-900 dark:text-stone-100">{file.name}</p>
              <p className="text-xs text-stone-500 dark:text-zinc-400">
                {busy
                  ? progress
                  : isEn
                    ? `${images.length} embedded image(s) extracted · ${selectedImages.length} selected`
                    : `${images.length} gömülü görsel ayıklandı · ${selectedImages.length} seçili`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {images.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const allSel = selectedImages.length === images.length
                      setImages((prev) => prev.map((im) => ({ ...im, selected: !allSel })))
                    }}
                    className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    {selectedImages.length === images.length
                      ? isEn
                        ? 'Deselect All'
                        : 'Tüm Seçimi Kaldır'
                      : isEn
                        ? 'Select All'
                        : 'Tümünü Seç'}
                  </button>
                  <button
                    type="button"
                    disabled={busy || selectedImages.length === 0}
                    onClick={handleDownloadZip}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                  >
                    {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <PackageCheck className="w-3.5 h-3.5" />}
                    {isEn ? `Download ZIP (${selectedImages.length})` : `Seçilenleri ZIP İndir (${selectedImages.length})`}
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  clearImages(images)
                  setImages([])
                  setFile(null)
                }}
                className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium text-stone-600 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                {isEn ? 'Change File' : 'Farklı Dosya'}
              </button>
            </div>
          </div>

          {busy && images.length === 0 ? (
            <div className="p-12 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] flex flex-col items-center gap-3 text-sm text-stone-500 dark:text-zinc-400">
              <Loader2 className="w-7 h-7 animate-spin text-red-600" />
              <span>{progress || (isEn ? 'Inspecting PDF objects...' : 'PDF nesneleri taranıyor...')}</span>
            </div>
          ) : images.length === 0 ? (
            <div className="p-10 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] text-center space-y-2">
              <ImageDown className="w-9 h-9 text-stone-400 mx-auto" />
              <p className="text-sm font-semibold text-stone-700 dark:text-zinc-200">
                {isEn ? 'No embedded raster images found in this PDF.' : 'Bu PDF içinde gömülü raster görsel bulunamadı.'}
              </p>
              <p className="text-xs text-stone-500 dark:text-zinc-400">
                {isEn
                  ? 'If the document uses vector shapes, use "PDF → Image" to render pages.'
                  : 'Belgeniz tamamen vektör çizimlerden oluşuyorsa sayfaları dışa aktarmak için "PDF → Görsel" aracını kullanabilirsiniz.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {images.map((im) => (
                <div
                  key={im.id}
                  className={`rounded-2xl border p-3 bg-white dark:bg-[#181B22] flex flex-col justify-between gap-3 transition-colors ${
                    im.selected
                      ? 'border-red-400 dark:border-red-600'
                      : 'border-stone-200 dark:border-zinc-800 opacity-75'
                  }`}
                >
                  <div className="relative aspect-square rounded-xl overflow-hidden bg-stone-100 dark:bg-zinc-900 flex items-center justify-center">
                    <img
                      src={im.url}
                      alt={`Page ${im.pageNumber}`}
                      className="max-w-full max-h-full object-contain"
                    />
                    <label className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/90 dark:bg-zinc-900/90 text-[11px] font-semibold cursor-pointer shadow-xs">
                      <input
                        type="checkbox"
                        checked={im.selected}
                        onChange={(e) =>
                          setImages((prev) =>
                            prev.map((x) => (x.id === im.id ? { ...x, selected: e.target.checked } : x)),
                          )
                        }
                        className="accent-red-600"
                      />
                      <span>S.{im.pageNumber}</span>
                    </label>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="text-stone-500 dark:text-zinc-400 leading-tight">
                      <div className="font-semibold text-stone-800 dark:text-stone-200">
                        {im.width} × {im.height} px
                      </div>
                      <div>{formatBytes(im.blob.size)}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        downloadBlob(im.blob, `${stripPdfExt(file.name)}_s${im.pageNumber}_${im.id}.png`)
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-red-600 hover:text-white text-stone-700 dark:text-zinc-200 font-semibold transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      PNG
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </ToolLayout>
  )
}
