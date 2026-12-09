import { useState } from 'react'
import { PDFDocument } from 'pdf-lib'
import { Download, Loader2 } from 'lucide-react'
import { ToolLayout } from '../components/ToolLayout'
import { Dropzone } from '../components/Dropzone'
import { loadPdfJsDocument, renderPdfPageToDataUrl } from '../lib/pdfjs'
import { downloadBytes, stripPdfExt } from '../lib/download'
import type { ToolProps } from './types'

export function CropTool({ tool, onBack }: ToolProps) {
  const [file, setFile] = useState<File | null>(null)
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [topPct, setTopPct] = useState(5)
  const [bottomPct, setBottomPct] = useState(5)
  const [leftPct, setLeftPct] = useState(5)
  const [rightPct, setRightPct] = useState(5)
  const [onlyFirst, setOnlyFirst] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFile = async (files: File[]) => {
    const f = files[0]
    if (!f) return
    setError(null)
    try {
      const bytes = new Uint8Array(await f.arrayBuffer())
      await PDFDocument.load(bytes)
      const pdfJsDoc = await loadPdfJsDocument(bytes)
      const { dataUrl } = await renderPdfPageToDataUrl(pdfJsDoc, 1, 0.9, 'image/jpeg', 0.88)
      setFile(f)
      setPdfBytes(bytes)
      setPreviewUrl(dataUrl)
    } catch {
      setError('PDF açılamadı.')
    }
  }

  const handleCrop = async () => {
    if (!pdfBytes || !file) return
    if (leftPct + rightPct >= 90 || topPct + bottomPct >= 90) {
      setError('Kırpma oranları toplamda %90’ı geçemez.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const doc = await PDFDocument.load(pdfBytes)
      const pages = doc.getPages()
      const targetPages = onlyFirst ? [pages[0]] : pages
      for (const page of targetPages) {
        const box = page.getCropBox()
        const x = box.x + (box.width * leftPct) / 100
        const y = box.y + (box.height * bottomPct) / 100
        const w = box.width * (1 - (leftPct + rightPct) / 100)
        const h = box.height * (1 - (topPct + bottomPct) / 100)
        page.setCropBox(x, y, Math.max(10, w), Math.max(10, h))
      }
      const out = await doc.save()
      downloadBytes(out, `${stripPdfExt(file.name)}-kirpilmis.pdf`)
    } catch {
      setError('PDF kırpılırken hata oluştu.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <ToolLayout tool={tool} onBack={onBack} error={error} onDismissError={() => setError(null)}>
      {!file ? (
        <Dropzone
          accept=".pdf,application/pdf"
          onFiles={handleFile}
          title="Kırpılacak PDF dosyasını seçin"
          buttonLabel="PDF Dosyası Seç"
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 space-y-4">
            <div className="p-5 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold truncate">{file.name}</p>
                <button
                  type="button"
                  onClick={() => {
                    setFile(null)
                    setPdfBytes(null)
                    setPreviewUrl(null)
                  }}
                  className="text-xs font-semibold text-red-600 cursor-pointer"
                >
                  Değiştir
                </button>
              </div>

              {(
                [
                  ['Üstten Kırp', topPct, setTopPct],
                  ['Alttan Kırp', bottomPct, setBottomPct],
                  ['Soldan Kırp', leftPct, setLeftPct],
                  ['Sağdan Kırp', rightPct, setRightPct],
                ] as const
              ).map(([lbl, val, setter]) => (
                <div key={lbl}>
                  <div className="flex justify-between text-xs font-medium mb-1">
                    <span>{lbl}</span>
                    <span>%{val}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={40}
                    value={val}
                    onChange={(e) => setter(Number(e.target.value))}
                    className="w-full accent-red-600"
                  />
                </div>
              ))}

              <label className="flex items-center gap-2 text-sm pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyFirst}
                  onChange={(e) => setOnlyFirst(e.target.checked)}
                  className="w-4 h-4 accent-red-600"
                />
                Sadece ilk sayfaya uygula (kapalıysa tüm sayfalara)
              </label>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={handleCrop}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-semibold text-sm cursor-pointer"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              {busy ? 'Kırpılıyor...' : 'Kırpılmış PDF’i İndir'}
            </button>
          </div>

          <div className="lg:col-span-6 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-stone-100 dark:bg-zinc-900/60 p-5 flex flex-col items-center">
            <p className="text-xs font-semibold uppercase tracking-wide text-stone-500 mb-3">
              Sayfa 1 Kırpma Önizlemesi
            </p>
            {previewUrl && (
              <div className="relative inline-block max-w-xs shadow-md rounded overflow-hidden bg-white">
                <img src={previewUrl} alt="Sayfa 1" className="block w-full h-auto" />
                <div
                  className="absolute border-2 border-red-600 bg-transparent pointer-events-none"
                  style={{
                    top: `${topPct}%`,
                    bottom: `${bottomPct}%`,
                    left: `${leftPct}%`,
                    right: `${rightPct}%`,
                    boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.45)',
                  }}
                />
              </div>
            )}
          </div>
        </div>
      )}
    </ToolLayout>
  )
}
