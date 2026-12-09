import { useState } from 'react'
import { PDFDocument } from 'pdf-lib'
import { Download, Loader2, Sparkles } from 'lucide-react'
import { ToolLayout } from '../components/ToolLayout'
import { Dropzone } from '../components/Dropzone'
import { loadPdfJsDocument } from '../lib/pdfjs'
import { downloadBytes, formatBytes, stripPdfExt } from '../lib/download'
import type { ToolProps } from './types'

type PresetKey = 'low' | 'medium' | 'high' | '1mb' | '2mb' | '5mb' | '10mb' | 'custom'

const PRESETS: { key: PresetKey; label: string; sub: string; targetMb?: number }[] = [
  { key: '2mb', label: '< 2 MB (ÖSYM / Başvuru)', sub: 'Hedef boyut garantili', targetMb: 1.92 },
  { key: '5mb', label: '< 5 MB (UYAP / e-Devlet)', sub: 'Resmi kurum sınırı', targetMb: 4.85 },
  { key: '1mb', label: '< 1 MB (Ultra Küçük)', sub: 'En hafif çıktı', targetMb: 0.95 },
  { key: '10mb', label: '< 10 MB (E-posta)', sub: 'Yüksek kalite limitli', targetMb: 9.7 },
  { key: 'low', label: 'Kayıpsız Yapısal', sub: 'Metin ve vektör korunur' },
  { key: 'medium', label: 'Dengeli Sıkıştırma', sub: 'Orta çözünürlük & kalite' },
  { key: 'high', label: 'Yüksek Sıkıştırma', sub: 'Maksimum boyut düşürme' },
  { key: 'custom', label: 'Özel MB Hedefi', sub: 'İstediğin MB sınırını yaz' },
]

async function renderCompressedPdf(
  sourceBytes: Uint8Array,
  scale: number,
  jpegQuality: number,
): Promise<Uint8Array> {
  const pdfJsDoc = await loadPdfJsDocument(sourceBytes)
  const outDoc = await PDFDocument.create()
  for (let i = 1; i <= pdfJsDoc.numPages; i++) {
    const page = await pdfJsDoc.getPage(i)
    const origViewport = page.getViewport({ scale: 1 })
    const renderViewport = page.getViewport({ scale })

    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.floor(renderViewport.width))
    canvas.height = Math.max(1, Math.floor(renderViewport.height))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas bağlamı oluşturulamadı.')

    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    await page.render({ canvasContext: ctx, viewport: renderViewport }).promise

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('JPEG hatası'))), 'image/jpeg', jpegQuality)
    })
    const jpgBytes = new Uint8Array(await blob.arrayBuffer())
    const jpgImg = await outDoc.embedJpg(jpgBytes)
    const newPage = outDoc.addPage([origViewport.width, origViewport.height])
    newPage.drawImage(jpgImg, {
      x: 0,
      y: 0,
      width: origViewport.width,
      height: origViewport.height,
    })
  }
  return outDoc.save({ useObjectStreams: true })
}

export function CompressTool({ tool, onBack }: ToolProps) {
  const [file, setFile] = useState<File | null>(null)
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [preset, setPreset] = useState<PresetKey>('2mb')
  const [customMb, setCustomMb] = useState('3')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState('')
  const [result, setResult] = useState<{ before: number; after: number; out: Uint8Array } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleFile = async (files: File[]) => {
    const f = files[0]
    if (!f) return
    setError(null)
    setResult(null)
    try {
      const bytes = new Uint8Array(await f.arrayBuffer())
      await PDFDocument.load(bytes)
      setFile(f)
      setPdfBytes(bytes)
    } catch {
      setError('PDF dosyası okunamadı. Şifreli veya bozuk olabilir.')
    }
  }

  const handleCompress = async () => {
    if (!pdfBytes || !file) return
    setBusy(true)
    setError(null)
    setResult(null)

    try {
      const before = pdfBytes.byteLength
      // First try structural optimization
      setProgress('Yapısal optimizasyon deneniyor...')
      const loaded = await PDFDocument.load(pdfBytes)
      const structuralOut = await loaded.save({ useObjectStreams: true })

      if (preset === 'low') {
        const finalBytes = structuralOut.byteLength < before ? structuralOut : pdfBytes
        setResult({ before, after: finalBytes.byteLength, out: finalBytes })
        return
      }

      if (preset === 'medium') {
        setProgress('Dengeli sıkıştırma uygulanıyor...')
        const out = await renderCompressedPdf(pdfBytes, 1.35, 0.72)
        const best = out.byteLength < structuralOut.byteLength ? out : structuralOut
        setResult({ before, after: best.byteLength, out: best })
        return
      }

      if (preset === 'high') {
        setProgress('Yüksek sıkıştırma uygulanıyor...')
        const out = await renderCompressedPdf(pdfBytes, 1.0, 0.52)
        setResult({ before, after: out.byteLength, out })
        return
      }

      // Target MB mode
      const presetObj = PRESETS.find((p) => p.key === preset)
      const rawTargetMb =
        preset === 'custom' ? Math.max(0.2, Number(customMb.replace(',', '.')) || 2) * 0.96 : presetObj?.targetMb ?? 1.92
      const targetBytes = rawTargetMb * 1024 * 1024

      if (structuralOut.byteLength <= targetBytes) {
        setResult({ before, after: structuralOut.byteLength, out: structuralOut })
        return
      }

      const attempts: [number, number][] = [
        [1.45, 0.82],
        [1.25, 0.72],
        [1.1, 0.62],
        [0.95, 0.52],
        [0.82, 0.42],
        [0.72, 0.34],
      ]

      let bestBytes = structuralOut
      for (let i = 0; i < attempts.length; i++) {
        const [scale, q] = attempts[i]
        setProgress(`Hedef boyuta ayarlanıyor (Adım ${i + 1}/${attempts.length})...`)
        const candidate = await renderCompressedPdf(pdfBytes, scale, q)
        if (candidate.byteLength < bestBytes.byteLength) {
          bestBytes = candidate
        }
        if (candidate.byteLength <= targetBytes) {
          bestBytes = candidate
          break
        }
      }

      setResult({ before, after: bestBytes.byteLength, out: bestBytes })
    } catch {
      setError('Sıkıştırma sırasında bir hata oluştu.')
    } finally {
      setBusy(false)
      setProgress('')
    }
  }

  const savedPct =
    result && result.before > 0
      ? Math.max(0, Math.round(((result.before - result.after) / result.before) * 100))
      : 0

  return (
    <ToolLayout tool={tool} onBack={onBack} error={error} onDismissError={() => setError(null)}>
      {!file ? (
        <Dropzone
          accept=".pdf,application/pdf"
          onFiles={handleFile}
          title="Sıkıştırılacak PDF dosyasını seçin"
          buttonLabel="PDF Dosyası Seç"
        />
      ) : (
        <div className="space-y-5">
          <div className="p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">{file.name}</p>
              <p className="text-xs text-stone-500 dark:text-zinc-400">
                Mevcut Boyut: <strong>{formatBytes(file.size)}</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setFile(null)
                setPdfBytes(null)
                setResult(null)
              }}
              className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-semibold hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              Farklı Dosya Seç
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {PRESETS.map((p) => {
              const active = preset === p.key
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setPreset(p.key)}
                  className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                    active
                      ? 'border-red-600 bg-red-50/70 dark:bg-red-950/40 ring-1 ring-red-600'
                      : 'border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] hover:border-stone-300 dark:hover:border-zinc-700'
                  }`}
                >
                  <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">{p.label}</p>
                  <p className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5">{p.sub}</p>
                </button>
              )
            })}
          </div>

          {preset === 'custom' && (
            <div className="p-4 rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] flex items-center gap-3">
              <label className="text-sm font-medium text-stone-700 dark:text-zinc-200">
                Hedef Maksimum Boyut (MB):
              </label>
              <input
                type="number"
                step="0.5"
                min="0.3"
                value={customMb}
                onChange={(e) => setCustomMb(e.target.value)}
                className="w-28 px-3 py-1.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-900 text-sm"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              disabled={busy}
              onClick={handleCompress}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-semibold text-sm cursor-pointer"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {busy ? progress || 'Sıkıştırılıyor...' : 'PDF Boyutunu Küçült'}
            </button>

            {result && (
              <div className="flex flex-wrap items-center gap-4 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800">
                <div className="text-xs sm:text-sm text-emerald-900 dark:text-emerald-200">
                  <strong>{formatBytes(result.before)}</strong> →{' '}
                  <strong>{formatBytes(result.after)}</strong>{' '}
                  <span className="ml-1 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-xs font-bold">
                    %{savedPct} küçüldü
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => downloadBytes(result.out, `${stripPdfExt(file.name)}-sikistirilmis.pdf`)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  İndir
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </ToolLayout>
  )
}
