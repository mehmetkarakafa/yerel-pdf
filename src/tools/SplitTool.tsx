import { useState } from 'react'
import { PDFDocument } from 'pdf-lib'
import JSZip from 'jszip'
import { Check, Download, Loader2, RotateCcw } from 'lucide-react'
import { ToolLayout } from '../components/ToolLayout'
import { Dropzone } from '../components/Dropzone'
import { loadPdfJsDocument, renderPdfPageToDataUrl } from '../lib/pdfjs'
import { downloadBlob, downloadBytes, stripPdfExt } from '../lib/download'
import type { ToolProps } from './types'

interface PageThumb {
  pageNumber: number
  dataUrl: string
}

function parseRangeInput(input: string, maxPage: number): number[] {
  const result = new Set<number>()
  for (const part of input.split(',')) {
    const trimmed = part.trim()
    if (!trimmed) continue
    const match = /^(\d+)\s*-\s*(\d+)$/.exec(trimmed)
    if (match) {
      const start = Math.max(1, Math.min(maxPage, Number(match[1])))
      const end = Math.max(1, Math.min(maxPage, Number(match[2])))
      const [lo, hi] = start <= end ? [start, end] : [end, start]
      for (let p = lo; p <= hi; p++) result.add(p)
    } else if (/^\d+$/.test(trimmed)) {
      const p = Number(trimmed)
      if (p >= 1 && p <= maxPage) result.add(p)
    }
  }
  return Array.from(result).sort((a, b) => a - b)
}

export function SplitTool({ tool, onBack }: ToolProps) {
  const [file, setFile] = useState<File | null>(null)
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [thumbs, setThumbs] = useState<PageThumb[]>([])
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [rangeText, setRangeText] = useState('')
  const [mode, setMode] = useState<'single' | 'zip'>('single')
  const [loadingThumbs, setLoadingThumbs] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFile = async (files: File[]) => {
    const f = files[0]
    if (!f) return
    setError(null)
    setLoadingThumbs(true)
    setThumbs([])
    try {
      const bytes = new Uint8Array(await f.arrayBuffer())
      await PDFDocument.load(bytes)
      const pdfDoc = await loadPdfJsDocument(bytes)
      const total = pdfDoc.numPages
      setFile(f)
      setPdfBytes(bytes)
      const all = new Set<number>()
      const list: PageThumb[] = []
      for (let i = 1; i <= total; i++) {
        const { dataUrl } = await renderPdfPageToDataUrl(pdfDoc, i, 0.35, 'image/jpeg', 0.78)
        list.push({ pageNumber: i, dataUrl })
        all.add(i)
      }
      setThumbs(list)
      setSelected(all)
      setRangeText(`1-${total}`)
    } catch {
      setError('PDF dosyası açılamadı. Şifreli veya bozuk olabilir.')
    } finally {
      setLoadingThumbs(false)
    }
  }

  const togglePage = (p: number) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(p)) next.delete(p)
      else next.add(p)
      const sorted = Array.from(next).sort((a, b) => a - b)
      setRangeText(sorted.join(', '))
      return next
    })
  }

  const applyRangeText = (val: string) => {
    setRangeText(val)
    if (!thumbs.length) return
    const parsed = parseRangeInput(val, thumbs.length)
    setSelected(new Set(parsed))
  }

  const handleExport = async () => {
    if (!pdfBytes || !file || selected.size === 0) return
    setBusy(true)
    setError(null)
    try {
      const src = await PDFDocument.load(pdfBytes)
      const indices = Array.from(selected)
        .sort((a, b) => a - b)
        .map((p) => p - 1)
      const baseName = stripPdfExt(file.name)

      if (mode === 'single') {
        const outDoc = await PDFDocument.create()
        const copied = await outDoc.copyPages(src, indices)
        for (const p of copied) outDoc.addPage(p)
        const bytes = await outDoc.save()
        downloadBytes(bytes, `${baseName}-ayiklanan.pdf`)
      } else {
        const zip = new JSZip()
        for (const idx of indices) {
          const singleDoc = await PDFDocument.create()
          const [copied] = await singleDoc.copyPages(src, [idx])
          singleDoc.addPage(copied)
          const b = await singleDoc.save()
          zip.file(`${baseName}-sayfa-${idx + 1}.pdf`, b)
        }
        const zipBlob = await zip.generateAsync({ type: 'blob' })
        downloadBlob(zipBlob, `${baseName}-sayfalar.zip`)
      }
    } catch {
      setError('Sayfalar ayrılırken bir hata oluştu.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <ToolLayout tool={tool} onBack={onBack} error={error} onDismissError={() => setError(null)}>
      {!file && !loadingThumbs ? (
        <Dropzone
          accept=".pdf,application/pdf"
          onFiles={handleFile}
          title="Bölünecek PDF dosyasını seçin"
          buttonLabel="PDF Dosyası Seç"
        />
      ) : loadingThumbs ? (
        <div className="p-14 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-red-600" />
          <p className="text-sm font-medium text-stone-600 dark:text-zinc-300">
            Sayfa önizlemeleri yerel olarak hazırlanıyor...
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex-1 space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-stone-500 dark:text-zinc-400">
                Sayfa Aralığı (Örn: 1-3, 5, 8)
              </label>
              <input
                type="text"
                value={rangeText}
                onChange={(e) => applyRangeText(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-900 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:border-red-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const all = new Set(thumbs.map((t) => t.pageNumber))
                  setSelected(all)
                  setRangeText(`1-${thumbs.length}`)
                }}
                className="px-3 py-2 rounded-lg text-xs font-semibold border border-stone-200 dark:border-zinc-700 hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                Tümünü Seç
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelected(new Set())
                  setRangeText('')
                }}
                className="px-3 py-2 rounded-lg text-xs font-semibold border border-stone-200 dark:border-zinc-700 hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                Temizle
              </button>
              <button
                type="button"
                onClick={() => {
                  setFile(null)
                  setThumbs([])
                  setPdfBytes(null)
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-stone-200 dark:border-zinc-700 hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Yeni Dosya
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22]">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMode('single')}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  mode === 'single'
                    ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                    : 'bg-stone-100 dark:bg-zinc-800 text-stone-700 dark:text-zinc-300'
                }`}
              >
                Seçilenleri Tek PDF Yap
              </button>
              <button
                type="button"
                onClick={() => setMode('zip')}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  mode === 'zip'
                    ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                    : 'bg-stone-100 dark:bg-zinc-800 text-stone-700 dark:text-zinc-300'
                }`}
              >
                Her Sayfayı Ayrı PDF (ZIP)
              </button>
            </div>

            <button
              type="button"
              disabled={selected.size === 0 || busy}
              onClick={handleExport}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-semibold text-sm cursor-pointer"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              {selected.size} Sayfayı İndir
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
            {thumbs.map((t) => {
              const isSelected = selected.has(t.pageNumber)
              return (
                <button
                  key={t.pageNumber}
                  type="button"
                  onClick={() => togglePage(t.pageNumber)}
                  className={`relative rounded-xl p-2 border-2 transition-all text-left cursor-pointer ${
                    isSelected
                      ? 'border-red-600 bg-red-50/40 dark:bg-red-950/30'
                      : 'border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] opacity-60 hover:opacity-90'
                  }`}
                >
                  <img
                    src={t.dataUrl}
                    alt={`Sayfa ${t.pageNumber}`}
                    className="w-full aspect-[3/4] object-contain rounded-lg bg-stone-100 dark:bg-zinc-900"
                  />
                  <div className="mt-2 flex items-center justify-between px-1">
                    <span className="text-xs font-semibold text-stone-700 dark:text-zinc-300">
                      Sayfa {t.pageNumber}
                    </span>
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center ${
                        isSelected
                          ? 'bg-red-600 text-white'
                          : 'border border-stone-300 dark:border-zinc-600'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3" />}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </ToolLayout>
  )
}
