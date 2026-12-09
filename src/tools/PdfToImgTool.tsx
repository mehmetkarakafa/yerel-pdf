import { useState } from 'react'
import JSZip from 'jszip'
import { Download, Loader2 } from 'lucide-react'
import { ToolLayout } from '../components/ToolLayout'
import { Dropzone } from '../components/Dropzone'
import { loadPdfJsDocument, renderPdfPageToDataUrl } from '../lib/pdfjs'
import { downloadBlob, stripPdfExt } from '../lib/download'
import type { ToolProps } from './types'

interface RenderedImage {
  pageNumber: number
  dataUrl: string
}

export function PdfToImgTool({ tool, onBack }: ToolProps) {
  const [file, setFile] = useState<File | null>(null)
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [format, setFormat] = useState<'image/jpeg' | 'image/png'>('image/jpeg')
  const [dpiScale, setDpiScale] = useState<number>(2.0) // ~144-216 DPI
  const [images, setImages] = useState<RenderedImage[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const renderAll = async (bytes: Uint8Array, fmt: 'image/jpeg' | 'image/png', scale: number) => {
    setBusy(true)
    setError(null)
    try {
      const pdfDoc = await loadPdfJsDocument(bytes)
      const list: RenderedImage[] = []
      for (let i = 1; i <= pdfDoc.numPages; i++) {
        const { dataUrl } = await renderPdfPageToDataUrl(pdfDoc, i, scale, fmt, 0.92)
        list.push({ pageNumber: i, dataUrl })
      }
      setImages(list)
    } catch {
      setError('PDF sayfaları görsele dönüştürülemedi.')
    } finally {
      setBusy(false)
    }
  }

  const handleFile = async (files: File[]) => {
    const f = files[0]
    if (!f) return
    const bytes = new Uint8Array(await f.arrayBuffer())
    setFile(f)
    setPdfBytes(bytes)
    await renderAll(bytes, format, dpiScale)
  }

  const downloadSingle = async (img: RenderedImage) => {
    if (!file) return
    const res = await fetch(img.dataUrl)
    const blob = await res.blob()
    const ext = format === 'image/jpeg' ? 'jpg' : 'png'
    downloadBlob(blob, `${stripPdfExt(file.name)}-sayfa-${img.pageNumber}.${ext}`)
  }

  const downloadAllZip = async () => {
    if (!file || images.length === 0) return
    const zip = new JSZip()
    const ext = format === 'image/jpeg' ? 'jpg' : 'png'
    const base = stripPdfExt(file.name)
    for (const img of images) {
      const base64 = img.dataUrl.split(',')[1]
      zip.file(`${base}-sayfa-${img.pageNumber}.${ext}`, base64, { base64: true })
    }
    const blob = await zip.generateAsync({ type: 'blob' })
    downloadBlob(blob, `${base}-gorseller.zip`)
  }

  return (
    <ToolLayout tool={tool} onBack={onBack} error={error} onDismissError={() => setError(null)}>
      {!file ? (
        <Dropzone
          accept=".pdf,application/pdf"
          onFiles={handleFile}
          title="Görsele dönüştürülecek PDF’i seçin"
          buttonLabel="PDF Dosyası Seç"
        />
      ) : (
        <div className="space-y-5">
          <div className="p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2 text-xs sm:text-sm">
                <span className="font-semibold text-stone-600 dark:text-zinc-300">Format:</span>
                {([
                  ['image/jpeg', 'JPG'],
                  ['image/png', 'PNG'],
                ] as const).map(([fVal, lbl]) => (
                  <button
                    key={fVal}
                    type="button"
                    onClick={() => {
                      setFormat(fVal)
                      if (pdfBytes) renderAll(pdfBytes, fVal, dpiScale)
                    }}
                    className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                      format === fVal
                        ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                        : 'bg-stone-100 dark:bg-zinc-800'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 text-xs sm:text-sm">
                <span className="font-semibold text-stone-600 dark:text-zinc-300">Çözünürlük:</span>
                {([
                  [1.5, '150 DPI'],
                  [2.1, '200 DPI'],
                  [3.0, '300 DPI'],
                ] as const).map(([sc, lbl]) => (
                  <button
                    key={sc}
                    type="button"
                    onClick={() => {
                      setDpiScale(sc)
                      if (pdfBytes) renderAll(pdfBytes, format, sc)
                    }}
                    className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                      dpiScale === sc
                        ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                        : 'bg-stone-100 dark:bg-zinc-800'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setFile(null)
                  setPdfBytes(null)
                  setImages([])
                }}
                className="px-3 py-2 rounded-xl border border-stone-200 dark:border-zinc-700 text-xs font-semibold hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                Yeni Dosya
              </button>
              <button
                type="button"
                disabled={busy || images.length === 0}
                onClick={downloadAllZip}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-semibold text-sm cursor-pointer"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                Tümünü ZIP İndir ({images.length})
              </button>
            </div>
          </div>

          {busy ? (
            <div className="p-14 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] flex flex-col items-center gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-red-600" />
              <p className="text-sm font-medium text-stone-600 dark:text-zinc-300">
                Sayfalar yüksek kalitede görsele işleniyor...
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {images.map((img) => (
                <div
                  key={img.pageNumber}
                  className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] p-2.5 flex flex-col gap-2"
                >
                  <img
                    src={img.dataUrl}
                    alt={`Sayfa ${img.pageNumber}`}
                    className="w-full aspect-[3/4] object-contain rounded-lg bg-stone-100 dark:bg-zinc-900"
                  />
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-semibold">Sayfa {img.pageNumber}</span>
                    <button
                      type="button"
                      onClick={() => downloadSingle(img)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      İndir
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
