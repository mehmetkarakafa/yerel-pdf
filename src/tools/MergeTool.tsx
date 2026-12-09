import { useState } from 'react'
import { PDFDocument } from 'pdf-lib'
import { ArrowDown, ArrowUp, Download, FilePlus2, Loader2, Trash2 } from 'lucide-react'
import { ToolLayout } from '../components/ToolLayout'
import { Dropzone } from '../components/Dropzone'
import { downloadBytes, formatBytes } from '../lib/download'
import type { ToolProps } from './types'

interface QueuedPdf {
  id: string
  file: File
  bytes: Uint8Array
  pageCount: number
}

export function MergeTool({ tool, onBack }: ToolProps) {
  const [items, setItems] = useState<QueuedPdf[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFiles = async (files: File[]) => {
    setError(null)
    const added: QueuedPdf[] = []
    for (const file of files) {
      if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
        setError(`"${file.name}" geçerli bir PDF dosyası değil.`)
        continue
      }
      try {
        const buf = await file.arrayBuffer()
        const bytes = new Uint8Array(buf)
        const doc = await PDFDocument.load(bytes, { ignoreEncryption: false })
        added.push({
          id: `${file.name}-${Date.now()}-${Math.random()}`,
          file,
          bytes,
          pageCount: doc.getPageCount(),
        })
      } catch {
        setError(`"${file.name}" okunamadı veya şifre korumalı.`)
      }
    }
    if (added.length) {
      setItems((prev) => [...prev, ...added])
    }
  }

  const move = (idx: number, dir: -1 | 1) => {
    setItems((prev) => {
      const target = idx + dir
      if (target < 0 || target >= prev.length) return prev
      const copy = [...prev]
      ;[copy[idx], copy[target]] = [copy[target], copy[idx]]
      return copy
    })
  }

  const remove = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id))
  }

  const handleMerge = async () => {
    if (items.length < 2) return
    setBusy(true)
    setError(null)
    try {
      const merged = await PDFDocument.create()
      for (const item of items) {
        const src = await PDFDocument.load(item.bytes)
        const copied = await merged.copyPages(src, src.getPageIndices())
        for (const page of copied) {
          merged.addPage(page)
        }
      }
      const out = await merged.save()
      downloadBytes(out, 'birlestirilmis.pdf')
    } catch {
      setError('PDF birleştirme sırasında bir hata oluştu.')
    } finally {
      setBusy(false)
    }
  }

  const totalPages = items.reduce((acc, i) => acc + i.pageCount, 0)

  return (
    <ToolLayout tool={tool} onBack={onBack} error={error} onDismissError={() => setError(null)}>
      {items.length === 0 ? (
        <Dropzone
          accept=".pdf,application/pdf"
          multiple
          onFiles={handleFiles}
          title="Birleştirilecek PDF dosyalarını buraya bırakın"
          buttonLabel="PDF Dosyalarını Seç"
        />
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] divide-y divide-stone-100 dark:divide-zinc-800 overflow-hidden">
            {items.map((item, idx) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-stone-50/70 dark:hover:bg-zinc-900/40"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-7 h-7 rounded-lg bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 text-xs font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
                      {item.file.name}
                    </p>
                    <p className="text-xs text-stone-500 dark:text-zinc-400">
                      {item.pageCount} sayfa · {formatBytes(item.file.size)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => move(idx, -1)}
                    aria-label="Yukarı taşı"
                    className="p-2 rounded-lg text-stone-500 hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-30 cursor-pointer disabled:cursor-default"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === items.length - 1}
                    onClick={() => move(idx, 1)}
                    aria-label="Aşağı taşı"
                    className="p-2 rounded-lg text-stone-500 hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-30 cursor-pointer disabled:cursor-default"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(item.id)}
                    aria-label="Kaldır"
                    className="p-2 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-[#181B22] hover:bg-stone-50 dark:hover:bg-zinc-800 text-sm font-medium text-stone-700 dark:text-zinc-200 cursor-pointer">
              <FilePlus2 className="w-4 h-4 text-red-600" />
              Daha Fazla PDF Ekle
              <input
                type="file"
                accept=".pdf,application/pdf"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) handleFiles(Array.from(e.target.files))
                  e.target.value = ''
                }}
              />
            </label>

            <div className="flex items-center gap-3">
              <span className="text-xs text-stone-500 dark:text-zinc-400">
                {items.length} dosya · toplam {totalPages} sayfa
              </span>
              <button
                type="button"
                disabled={items.length < 2 || busy}
                onClick={handleMerge}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-semibold text-sm shadow-xs transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                {busy ? 'Birleştiriliyor...' : 'Birleştir ve İndir'}
              </button>
            </div>
          </div>
        </div>
      )}
    </ToolLayout>
  )
}
