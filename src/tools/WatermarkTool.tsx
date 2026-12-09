import { useState } from 'react'
import { PDFDocument, degrees } from 'pdf-lib'
import { Download, Loader2 } from 'lucide-react'
import { ToolLayout } from '../components/ToolLayout'
import { Dropzone } from '../components/Dropzone'
import { downloadBytes, stripPdfExt } from '../lib/download'
import { renderTextToPngBytes } from '../lib/canvasText'
import type { ToolProps } from './types'

const QUICK_PRESETS = ['GİZLİ', 'KOPYADIR', 'SADECE BAŞVURU İÇİNDİR', 'TASLAK']

export function WatermarkTool({ tool, onBack }: ToolProps) {
  const [file, setFile] = useState<File | null>(null)
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [text, setText] = useState('GİZLİ')
  const [opacity, setOpacity] = useState(0.25)
  const [angle, setAngle] = useState(-35)
  const [fontSize, setFontSize] = useState(44)
  const [color, setColor] = useState('#DC2626')
  const [tiled, setTiled] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFile = async (files: File[]) => {
    const f = files[0]
    if (!f) return
    setError(null)
    try {
      const bytes = new Uint8Array(await f.arrayBuffer())
      await PDFDocument.load(bytes)
      setFile(f)
      setPdfBytes(bytes)
    } catch {
      setError('PDF dosyası okunamadı.')
    }
  }

  const handleApply = async () => {
    if (!pdfBytes || !file || !text.trim()) return
    setBusy(true)
    setError(null)
    try {
      const doc = await PDFDocument.load(pdfBytes)
      const stamp = await renderTextToPngBytes({
        text: text.trim(),
        fontSizePt: tiled ? Math.min(fontSize, 28) : fontSize,
        colorHex: color,
        opacity,
        bold: true,
      })
      const png = await doc.embedPng(stamp.pngBytes)

      const rad = (angle * Math.PI) / 180
      const pages = doc.getPages()
      for (const page of pages) {
        const { width, height } = page.getSize()
        const centers = tiled
          ? [0.22, 0.5, 0.78].flatMap((rx) => [0.22, 0.5, 0.78].map((ry) => [width * rx, height * ry] as const))
          : ([[width / 2, height / 2]] as const)

        for (const [cx, cy] of centers) {
          // Rotate around center of stamp
          const w = stamp.widthPt
          const h = stamp.heightPt
          const dx = (w / 2) * Math.cos(rad) - (h / 2) * Math.sin(rad)
          const dy = (w / 2) * Math.sin(rad) + (h / 2) * Math.cos(rad)
          page.drawImage(png, {
            x: cx - dx,
            y: cy - dy,
            width: w,
            height: h,
            rotate: degrees(angle),
          })
        }
      }

      const out = await doc.save()
      downloadBytes(out, `${stripPdfExt(file.name)}-filigranli.pdf`)
    } catch {
      setError('Filigran eklenirken bir hata oluştu.')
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
          title="Filigran eklenecek PDF dosyasını seçin"
          buttonLabel="PDF Dosyası Seç"
        />
      ) : (
        <div className="space-y-5">
          <div className="p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] flex items-center justify-between">
            <p className="text-sm font-semibold">{file.name}</p>
            <button
              type="button"
              onClick={() => {
                setFile(null)
                setPdfBytes(null)
              }}
              className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-semibold cursor-pointer"
            >
              Yeni Dosya
            </button>
          </div>

          <div className="p-5 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] space-y-4">
            <div>
              <label className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                Filigran Metni (Tüm Türkçe karakterler desteklenir)
              </label>
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                className="mt-1.5 w-full px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-900 text-sm"
              />
              <div className="mt-2 flex flex-wrap gap-2">
                {QUICK_PRESETS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setText(p)}
                    className="px-2.5 py-1 rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-xs font-medium cursor-pointer"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="text-xs text-stone-500">Şeffaflık (%{Math.round(opacity * 100)})</label>
                <input
                  type="range"
                  min={0.08}
                  max={0.85}
                  step={0.02}
                  value={opacity}
                  onChange={(e) => setOpacity(Number(e.target.value))}
                  className="mt-2 w-full accent-red-600"
                />
              </div>
              <div>
                <label className="text-xs text-stone-500">Açı ({angle}°)</label>
                <input
                  type="range"
                  min={-90}
                  max={90}
                  value={angle}
                  onChange={(e) => setAngle(Number(e.target.value))}
                  className="mt-2 w-full accent-red-600"
                />
              </div>
              <div>
                <label className="text-xs text-stone-500">Yazı Boyutu ({fontSize} pt)</label>
                <input
                  type="range"
                  min={18}
                  max={84}
                  value={fontSize}
                  onChange={(e) => setFontSize(Number(e.target.value))}
                  className="mt-2 w-full accent-red-600"
                />
              </div>
              <div>
                <label className="text-xs text-stone-500">Renk</label>
                <div className="mt-1.5 flex items-center gap-2">
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="w-10 h-8 rounded cursor-pointer border-0"
                  />
                  <span className="text-xs font-mono text-stone-500">{color}</span>
                </div>
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={tiled}
                onChange={(e) => setTiled(e.target.checked)}
                className="w-4 h-4 accent-red-600"
              />
              Tüm sayfaya 3×3 tekrarlı desen olarak uygula
            </label>
          </div>

          <button
            type="button"
            disabled={busy || !text.trim()}
            onClick={handleApply}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-semibold text-sm cursor-pointer"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            {busy ? 'Uygulanıyor...' : 'Filigran Ekle ve İndir'}
          </button>
        </div>
      )}
    </ToolLayout>
  )
}
