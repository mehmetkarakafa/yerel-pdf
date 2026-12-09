import { useState } from 'react'
import { PDFDocument, degrees } from 'pdf-lib'
import { ArrowLeft, ArrowRight, Download, Loader2, RotateCcw, RotateCw, Trash2 } from 'lucide-react'
import { ToolLayout } from '../components/ToolLayout'
import { Dropzone } from '../components/Dropzone'
import { loadPdfJsDocument, renderPdfPageToDataUrl } from '../lib/pdfjs'
import { downloadBytes, stripPdfExt } from '../lib/download'
import type { ToolProps } from './types'

interface PageItem {
  id: string
  originalIndex: number
  rotation: number
  dataUrl: string
}

export function OrganizeTool({ tool, onBack }: ToolProps) {
  const [file, setFile] = useState<File | null>(null)
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [pages, setPages] = useState<PageItem[]>([])
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFile = async (files: File[]) => {
    const f = files[0]
    if (!f) return
    setError(null)
    setLoading(true)
    try {
      const bytes = new Uint8Array(await f.arrayBuffer())
      const pdfLibDoc = await PDFDocument.load(bytes)
      const pdfJsDoc = await loadPdfJsDocument(bytes)
      const list: PageItem[] = []
      for (let i = 1; i <= pdfJsDoc.numPages; i++) {
        const { dataUrl } = await renderPdfPageToDataUrl(pdfJsDoc, i, 0.35, 'image/jpeg', 0.78)
        const baseRot = pdfLibDoc.getPage(i - 1).getRotation().angle
        list.push({
          id: `p-${i}-${Math.random()}`,
          originalIndex: i - 1,
          rotation: baseRot,
          dataUrl,
        })
      }
      setFile(f)
      setPdfBytes(bytes)
      setPages(list)
    } catch {
      setError('PDF yüklenemedi. Şifreli veya bozuk olabilir.')
    } finally {
      setLoading(false)
    }
  }

  const rotatePage = (id: string, delta: number) => {
    setPages((prev) =>
      prev.map((p) => (p.id === id ? { ...p, rotation: (p.rotation + delta + 360) % 360 } : p)),
    )
  }

  const movePage = (idx: number, dir: -1 | 1) => {
    setPages((prev) => {
      const target = idx + dir
      if (target < 0 || target >= prev.length) return prev
      const copy = [...prev]
      ;[copy[idx], copy[target]] = [copy[target], copy[idx]]
      return copy
    })
  }

  const removePage = (id: string) => {
    setPages((prev) => prev.filter((p) => p.id !== id))
  }

  const handleSave = async () => {
    if (!pdfBytes || !file || pages.length === 0) return
    setBusy(true)
    setError(null)
    try {
      const src = await PDFDocument.load(pdfBytes)
      const out = await PDFDocument.create()
      const copied = await out.copyPages(
        src,
        pages.map((p) => p.originalIndex),
      )
      copied.forEach((page, i) => {
        page.setRotation(degrees(pages[i].rotation))
        out.addPage(page)
      })
      const outBytes = await out.save()
      downloadBytes(outBytes, `${stripPdfExt(file.name)}-duzenlenmis.pdf`)
    } catch {
      setError('Düzenlenen PDF kaydedilemedi.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <ToolLayout tool={tool} onBack={onBack} error={error} onDismissError={() => setError(null)}>
      {!file && !loading ? (
        <Dropzone
          accept=".pdf,application/pdf"
          onFiles={handleFile}
          title="Sayfaları düzenlenecek PDF dosyasını seçin"
          buttonLabel="PDF Dosyası Seç"
        />
      ) : loading ? (
        <div className="p-14 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-red-600" />
          <p className="text-sm font-medium text-stone-600 dark:text-zinc-300">
            Sayfalar taranıyor...
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm font-semibold text-stone-800 dark:text-stone-100">
              {file?.name} · <span className="text-stone-500 font-normal">{pages.length} sayfa kaldı</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPages((prev) => prev.map((p) => ({ ...p, rotation: (p.rotation + 90) % 360 })))}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 dark:border-zinc-700 text-xs font-semibold hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" />
                Tümünü 90° Döndür
              </button>
              <button
                type="button"
                onClick={() => {
                  setFile(null)
                  setPdfBytes(null)
                  setPages([])
                }}
                className="px-3 py-2 rounded-xl border border-stone-200 dark:border-zinc-700 text-xs font-semibold hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                Yeni Dosya
              </button>
              <button
                type="button"
                disabled={pages.length === 0 || busy}
                onClick={handleSave}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-semibold text-sm cursor-pointer"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                Kaydet ve İndir
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {pages.map((p, idx) => (
              <div
                key={p.id}
                className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] p-2.5 flex flex-col gap-2"
              >
                <div className="aspect-[3/4] rounded-lg bg-stone-100 dark:bg-zinc-900 flex items-center justify-center overflow-hidden p-1">
                  <img
                    src={p.dataUrl}
                    alt={`Sayfa ${idx + 1}`}
                    style={{ transform: `rotate(${p.rotation}deg)` }}
                    className="max-w-full max-h-full object-contain transition-transform duration-200"
                  />
                </div>
                <div className="flex items-center justify-between text-xs font-semibold text-stone-600 dark:text-zinc-300 px-0.5">
                  <span>#{idx + 1}</span>
                  <span className="text-[11px] text-stone-400">(Orj. {p.originalIndex + 1})</span>
                </div>
                <div className="grid grid-cols-5 gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => movePage(idx, -1)}
                    title="Sola taşı"
                    className="p-1.5 rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => rotatePage(p.id, -90)}
                    title="Sola 90°"
                    className="p-1.5 rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 flex items-center justify-center cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => rotatePage(p.id, 90)}
                    title="Sağa 90°"
                    className="p-1.5 rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 flex items-center justify-center cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === pages.length - 1}
                    onClick={() => movePage(idx, 1)}
                    title="Sağa taşı"
                    className="p-1.5 rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={pages.length <= 1}
                    onClick={() => removePage(p.id)}
                    title="Sayfayı sil"
                    className="p-1.5 rounded-lg bg-red-50 dark:bg-red-950/50 text-red-600 hover:bg-red-100 dark:hover:bg-red-900/50 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </ToolLayout>
  )
}
