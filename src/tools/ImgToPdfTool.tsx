import { useState } from 'react'
import { PDFDocument } from 'pdf-lib'
import { ArrowDown, ArrowUp, Download, ImagePlus, Loader2, Trash2 } from 'lucide-react'
import { ToolLayout } from '../components/ToolLayout'
import { Dropzone } from '../components/Dropzone'
import { downloadBytes, formatBytes } from '../lib/download'
import type { ToolProps } from './types'

interface ImageItem {
  id: string
  file: File
  previewUrl: string
}

async function fileToJpgOrPngBytes(file: File): Promise<{ kind: 'jpg' | 'png'; bytes: Uint8Array }> {
  const lower = file.name.toLowerCase()
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg') || file.type === 'image/jpeg') {
    return { kind: 'jpg', bytes: new Uint8Array(await file.arrayBuffer()) }
  }
  if (lower.endsWith('.png') || file.type === 'image/png') {
    return { kind: 'png', bytes: new Uint8Array(await file.arrayBuffer()) }
  }
  // Convert WebP or other browser-supported image via canvas to JPEG
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Görsel yüklenemedi'))
      el.src = url
    })
    const canvas = document.createElement('canvas')
    canvas.width = img.naturalWidth
    canvas.height = img.naturalHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas hatası')
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0)
    const blob = await new Promise<Blob>((res, rej) =>
      canvas.toBlob((b) => (b ? res(b) : rej(new Error('Dönüşüm hatası'))), 'image/jpeg', 0.92),
    )
    return { kind: 'jpg', bytes: new Uint8Array(await blob.arrayBuffer()) }
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function ImgToPdfTool({ tool, onBack }: ToolProps) {
  const [items, setItems] = useState<ImageItem[]>([])
  const [pageSize, setPageSize] = useState<'a4' | 'original'>('a4')
  const [orientation, setOrientation] = useState<'auto' | 'portrait' | 'landscape'>('auto')
  const [marginPt, setMarginPt] = useState<0 | 18 | 36>(18)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFiles = (files: File[]) => {
    setError(null)
    const valid: ImageItem[] = []
    for (const f of files) {
      if (!f.type.startsWith('image/')) {
        setError(`"${f.name}" desteklenen bir görsel değil.`)
        continue
      }
      valid.push({
        id: `${f.name}-${Date.now()}-${Math.random()}`,
        file: f,
        previewUrl: URL.createObjectURL(f),
      })
    }
    if (valid.length) setItems((prev) => [...prev, ...valid])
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
    setItems((prev) => {
      const target = prev.find((i) => i.id === id)
      if (target) URL.revokeObjectURL(target.previewUrl)
      return prev.filter((i) => i.id !== id)
    })
  }

  const handleConvert = async () => {
    if (items.length === 0) return
    setBusy(true)
    setError(null)
    try {
      const doc = await PDFDocument.create()
      for (const item of items) {
        const prepared = await fileToJpgOrPngBytes(item.file)
        const embedded =
          prepared.kind === 'jpg' ? await doc.embedJpg(prepared.bytes) : await doc.embedPng(prepared.bytes)

        const imgW = embedded.width
        const imgH = embedded.height

        if (pageSize === 'original') {
          const page = doc.addPage([imgW + marginPt * 2, imgH + marginPt * 2])
          page.drawImage(embedded, { x: marginPt, y: marginPt, width: imgW, height: imgH })
        } else {
          const isLandscape =
            orientation === 'landscape' || (orientation === 'auto' && imgW > imgH)
          const pageW = isLandscape ? 841.89 : 595.28
          const pageH = isLandscape ? 595.28 : 841.89
          const page = doc.addPage([pageW, pageH])

          const availW = pageW - marginPt * 2
          const availH = pageH - marginPt * 2
          const scale = Math.min(availW / imgW, availH / imgH)
          const drawW = imgW * scale
          const drawH = imgH * scale

          page.drawImage(embedded, {
            x: (pageW - drawW) / 2,
            y: (pageH - drawH) / 2,
            width: drawW,
            height: drawH,
          })
        }
      }
      const bytes = await doc.save()
      downloadBytes(bytes, 'gorseller.pdf')
    } catch {
      setError('Görseller PDF’e dönüştürülürken hata oluştu.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <ToolLayout tool={tool} onBack={onBack} error={error} onDismissError={() => setError(null)}>
      {items.length === 0 ? (
        <Dropzone
          accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
          multiple
          onFiles={handleFiles}
          title="PDF’e dönüştürülecek görselleri seçin"
          subtitle="JPG, PNG, WebP desteklenir — cihazınızdan hiç çıkmaz"
          buttonLabel="Görselleri Seç"
        />
      ) : (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2 text-xs sm:text-sm">
              <span className="font-semibold text-stone-600 dark:text-zinc-300">Sayfa:</span>
              <button
                type="button"
                onClick={() => setPageSize('a4')}
                className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                  pageSize === 'a4'
                    ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                    : 'bg-stone-100 dark:bg-zinc-800'
                }`}
              >
                A4
              </button>
              <button
                type="button"
                onClick={() => setPageSize('original')}
                className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                  pageSize === 'original'
                    ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                    : 'bg-stone-100 dark:bg-zinc-800'
                }`}
              >
                Orijinal Boyut
              </button>
            </div>

            {pageSize === 'a4' && (
              <div className="flex items-center gap-2 text-xs sm:text-sm">
                <span className="font-semibold text-stone-600 dark:text-zinc-300">Yön:</span>
                {(['auto', 'portrait', 'landscape'] as const).map((o) => (
                  <button
                    key={o}
                    type="button"
                    onClick={() => setOrientation(o)}
                    className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                      orientation === o
                        ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                        : 'bg-stone-100 dark:bg-zinc-800'
                    }`}
                  >
                    {o === 'auto' ? 'Otomatik' : o === 'portrait' ? 'Dikey' : 'Yatay'}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2 text-xs sm:text-sm">
              <span className="font-semibold text-stone-600 dark:text-zinc-300">Kenar Boşluğu:</span>
              {([
                [0, 'Yok'],
                [18, 'Dar'],
                [36, 'Normal'],
              ] as const).map(([m, lbl]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMarginPt(m)}
                  className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                    marginPt === m
                      ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                      : 'bg-stone-100 dark:bg-zinc-800'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] divide-y divide-stone-100 dark:divide-zinc-800">
            {items.map((item, idx) => (
              <div key={item.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={item.previewUrl}
                    alt={item.file.name}
                    className="w-11 h-11 rounded-lg object-cover border border-stone-200 dark:border-zinc-700 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
                      {item.file.name}
                    </p>
                    <p className="text-xs text-stone-500 dark:text-zinc-400">
                      {formatBytes(item.file.size)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => move(idx, -1)}
                    className="p-2 rounded-lg text-stone-500 hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === items.length - 1}
                    onClick={() => move(idx, 1)}
                    className="p-2 rounded-lg text-stone-500 hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(item.id)}
                    className="p-2 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-[#181B22] hover:bg-stone-50 dark:hover:bg-zinc-800 text-sm font-medium cursor-pointer">
              <ImagePlus className="w-4 h-4 text-red-600" />
              Görsel Ekle
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) handleFiles(Array.from(e.target.files))
                  e.target.value = ''
                }}
              />
            </label>

            <button
              type="button"
              disabled={busy}
              onClick={handleConvert}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-semibold text-sm cursor-pointer"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              {busy ? 'Dönüştürülüyor...' : 'PDF Oluştur ve İndir'}
            </button>
          </div>
        </div>
      )}
    </ToolLayout>
  )
}
