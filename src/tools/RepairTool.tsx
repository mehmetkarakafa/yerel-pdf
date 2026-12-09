import { useState } from 'react'
import { PDFDocument as CantooPDFDocument } from '@cantoo/pdf-lib'
import { PDFDocument } from 'pdf-lib'
import { CheckCircle2, Download, Loader2, Wrench } from 'lucide-react'
import { ToolLayout } from '../components/ToolLayout'
import { Dropzone } from '../components/Dropzone'
import { loadPdfJsDocument } from '../lib/pdfjs'
import { downloadBytes, formatBytes, stripPdfExt } from '../lib/download'
import type { ToolProps } from './types'

export function RepairTool({ tool, onBack }: ToolProps) {
  const [file, setFile] = useState<File | null>(null)
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [deepMode, setDeepMode] = useState(false)
  const [busy, setBusy] = useState(false)
  const [report, setReport] = useState<{
    method: string
    recoveredPages: number
    totalPages: number
    afterBytes: number
    out: Uint8Array
  } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleFile = async (files: File[]) => {
    const f = files[0]
    if (!f) return
    setError(null)
    setReport(null)
    try {
      const bytes = new Uint8Array(await f.arrayBuffer())
      setFile(f)
      setPdfBytes(bytes)
    } catch {
      setError('Dosya okunamadı.')
    }
  }

  const handleRepair = async () => {
    if (!pdfBytes || !file) return
    setBusy(true)
    setError(null)
    setReport(null)

    try {
      if (!deepMode) {
        try {
          // Stage 1: tolerant structural rebuild preserving vectors
          const src = await CantooPDFDocument.load(pdfBytes, {
            ignoreEncryption: true,
            throwOnInvalidObject: false,
            warnOnInvalidObjects: true,
            updateMetadata: false,
          })
          const total = src.getPageCount()
          const outDoc = await CantooPDFDocument.create()
          let recovered = 0
          for (let i = 0; i < total; i++) {
            try {
              const [copied] = await outDoc.copyPages(src, [i])
              outDoc.addPage(copied)
              recovered++
            } catch {
              // Skip unrecoverable individual page
            }
          }
          if (recovered > 0) {
            const out = await outDoc.save({ useObjectStreams: true })
            setReport({
              method: 'Yapısal Onarım (Vektör & Metin Korundu)',
              recoveredPages: recovered,
              totalPages: total,
              afterBytes: out.byteLength,
              out,
            })
            return
          }
        } catch {
          // Fall through to Stage 2
        }
      }

      // Stage 2: Deep visual recovery using PDF.js lenient parser
      const jsDoc = await loadPdfJsDocument(pdfBytes)
      const total = jsDoc.numPages
      const outDoc = await PDFDocument.create()
      let recovered = 0

      for (let i = 1; i <= total; i++) {
        try {
          const page = await jsDoc.getPage(i)
          const origVp = page.getViewport({ scale: 1 })
          const vp = page.getViewport({ scale: 2.0 })
          const canvas = document.createElement('canvas')
          canvas.width = Math.max(1, Math.floor(vp.width))
          canvas.height = Math.max(1, Math.floor(vp.height))
          const ctx = canvas.getContext('2d')!
          ctx.fillStyle = '#FFFFFF'
          ctx.fillRect(0, 0, canvas.width, canvas.height)
          await page.render({ canvasContext: ctx, viewport: vp }).promise

          const blob = await new Promise<Blob>((res, rej) =>
            canvas.toBlob((b) => (b ? res(b) : rej(new Error('JPEG hatası'))), 'image/jpeg', 0.92),
          )
          const jpg = await outDoc.embedJpg(new Uint8Array(await blob.arrayBuffer()))
          const newPage = outDoc.addPage([origVp.width, origVp.height])
          newPage.drawImage(jpg, { x: 0, y: 0, width: origVp.width, height: origVp.height })
          recovered++
        } catch {
          // Skip severely damaged page
        }
      }

      if (recovered === 0) {
        setError('Dosyadan kurtarılabilir hiçbir sayfa okunamadı.')
        return
      }

      const out = await outDoc.save({ useObjectStreams: true })
      setReport({
        method: 'Derin Görsel Kurtarma (2× Çözünürlük)',
        recoveredPages: recovered,
        totalPages: total,
        afterBytes: out.byteLength,
        out,
      })
    } catch {
      setError('PDF kurtarılamadı. Dosya başlığı tamamen bozuk veya PDF formatında değil.')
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
          title="Onarılacak veya bozuk PDF dosyasını seçin"
          subtitle="Yapısal xref tablosu onarımı + derin görsel kurtarma motoru"
          buttonLabel="PDF Dosyası Seç"
        />
      ) : (
        <div className="space-y-5">
          <div className="p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold">{file.name}</p>
              <p className="text-xs text-stone-500">Boyut: {formatBytes(file.size)}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setFile(null)
                setPdfBytes(null)
                setReport(null)
              }}
              className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-semibold cursor-pointer"
            >
              Yeni Dosya
            </button>
          </div>

          <div className="p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] space-y-2">
            <label className="flex items-center gap-2.5 text-sm font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={deepMode}
                onChange={(e) => setDeepMode(e.target.checked)}
                className="w-4 h-4 accent-red-600"
              />
              Derin Kurtarma Modunu Zorla (Sayfaları sıfırdan temiz PDF olarak yeniden inşa et)
            </label>
            <p className="text-xs text-stone-500 pl-6">
              Kapalıyken önce metin/vektör yapısını koruyan hızlı onarım denenir; başarısız olursa otomatik derin kurtarmaya geçilir.
            </p>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleRepair}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-semibold text-sm cursor-pointer"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wrench className="w-4 h-4" />}
            {busy ? 'Onarılıyor...' : 'PDF’i Onar ve Kurtar'}
          </button>

          {report && (
            <div className="p-4 rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 text-xs sm:text-sm text-emerald-900 dark:text-emerald-200">
                <p className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  {report.recoveredPages} / {report.totalPages} sayfa başarıyla kurtarıldı!
                </p>
                <p>
                  Yöntem: {report.method} · Yeni boyut: {formatBytes(report.afterBytes)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => downloadBytes(report.out, `${stripPdfExt(file.name)}-onarilmis.pdf`)}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Onarılmış PDF’i İndir
              </button>
            </div>
          )}
        </div>
      )}
    </ToolLayout>
  )
}
