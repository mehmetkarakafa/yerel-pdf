import { useState } from 'react'
import { PDFDocument } from 'pdf-lib'
import { Download, Loader2 } from 'lucide-react'
import { ToolLayout } from '../components/ToolLayout'
import { Dropzone } from '../components/Dropzone'
import { downloadBytes, stripPdfExt } from '../lib/download'
import { renderTextToPngBytes } from '../lib/canvasText'
import type { ToolProps } from './types'

type Position =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right'

type NumberFormat = 'plain' | 'slash' | 'sayfa'

export function PageNumbersTool({ tool, onBack }: ToolProps) {
  const [file, setFile] = useState<File | null>(null)
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [pageCount, setPageCount] = useState(0)
  const [position, setPosition] = useState<Position>('bottom-center')
  const [format, setFormat] = useState<NumberFormat>('slash')
  const [fontSize, setFontSize] = useState(12)
  const [startFrom, setStartFrom] = useState(1)
  const [skipFirst, setSkipFirst] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFile = async (files: File[]) => {
    const f = files[0]
    if (!f) return
    setError(null)
    try {
      const bytes = new Uint8Array(await f.arrayBuffer())
      const doc = await PDFDocument.load(bytes)
      setFile(f)
      setPdfBytes(bytes)
      setPageCount(doc.getPageCount())
    } catch {
      setError('PDF dosyası okunamadı.')
    }
  }

  const handleApply = async () => {
    if (!pdfBytes || !file) return
    setBusy(true)
    setError(null)
    try {
      const doc = await PDFDocument.load(pdfBytes)
      const pages = doc.getPages()
      const total = pages.length
      const margin = 24

      for (let i = 0; i < total; i++) {
        if (skipFirst && i === 0) continue
        const page = pages[i]
        const { width, height } = page.getSize()
        const displayNum = startFrom + (skipFirst ? i - 1 : i)
        const displayTotal = startFrom + (skipFirst ? total - 2 : total - 1)

        const label =
          format === 'plain'
            ? `${displayNum}`
            : format === 'slash'
              ? `${displayNum} / ${displayTotal}`
              : `Sayfa ${displayNum}`

        const stamp = await renderTextToPngBytes({
          text: label,
          fontSizePt: fontSize,
          colorHex: '#1C1917',
          opacity: 0.9,
          bold: false,
        })
        const png = await doc.embedPng(stamp.pngBytes)

        const isTop = position.startsWith('top')
        const y = isTop ? height - margin - stamp.heightPt : margin
        let x = (width - stamp.widthPt) / 2
        if (position.endsWith('left')) x = margin
        else if (position.endsWith('right')) x = width - margin - stamp.widthPt

        page.drawImage(png, {
          x,
          y,
          width: stamp.widthPt,
          height: stamp.heightPt,
        })
      }

      const out = await doc.save()
      downloadBytes(out, `${stripPdfExt(file.name)}-numarali.pdf`)
    } catch {
      setError('Sayfa numaraları eklenirken hata oluştu.')
    } finally {
      setBusy(false)
    }
  }

  const positions: { id: Position; label: string }[] = [
    { id: 'top-left', label: 'Üst Sol' },
    { id: 'top-center', label: 'Üst Orta' },
    { id: 'top-right', label: 'Üst Sağ' },
    { id: 'bottom-left', label: 'Alt Sol' },
    { id: 'bottom-center', label: 'Alt Orta' },
    { id: 'bottom-right', label: 'Alt Sağ' },
  ]

  return (
    <ToolLayout tool={tool} onBack={onBack} error={error} onDismissError={() => setError(null)}>
      {!file ? (
        <Dropzone
          accept=".pdf,application/pdf"
          onFiles={handleFile}
          title="Sayfa numarası eklenecek PDF’i seçin"
          buttonLabel="PDF Dosyası Seç"
        />
      ) : (
        <div className="space-y-5">
          <div className="p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold">{file.name}</p>
              <p className="text-xs text-stone-500">{pageCount} sayfa</p>
            </div>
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

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] space-y-3">
              <p className="text-sm font-semibold">Konum</p>
              <div className="grid grid-cols-3 gap-2">
                {positions.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPosition(p.id)}
                    className={`py-2.5 px-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                      position === p.id
                        ? 'border-red-600 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                        : 'border-stone-200 dark:border-zinc-700'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] space-y-3">
              <p className="text-sm font-semibold">Format ve Seçenekler</p>
              <div className="flex flex-wrap gap-2">
                {([
                  ['plain', '1, 2, 3'],
                  ['slash', '1 / 10'],
                  ['sayfa', 'Sayfa 1'],
                ] as const).map(([key, lbl]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFormat(key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      format === key
                        ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                        : 'bg-stone-100 dark:bg-zinc-800'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="text-xs text-stone-500">Başlangıç Numarası</label>
                  <input
                    type="number"
                    min={1}
                    value={startFrom}
                    onChange={(e) => setStartFrom(Math.max(1, Number(e.target.value) || 1))}
                    className="mt-1 w-full px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-900 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs text-stone-500">Yazı Boyutu ({fontSize} pt)</label>
                  <input
                    type="range"
                    min={9}
                    max={20}
                    value={fontSize}
                    onChange={(e) => setFontSize(Number(e.target.value))}
                    className="mt-2.5 w-full accent-red-600"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={skipFirst}
                  onChange={(e) => setSkipFirst(e.target.checked)}
                  className="w-4 h-4 accent-red-600"
                />
                İlk sayfayı (kapağı) numaralandırma
              </label>
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleApply}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-semibold text-sm cursor-pointer"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            {busy ? 'Ekleniyor...' : 'Numaraları Ekle ve İndir'}
          </button>
        </div>
      )}
    </ToolLayout>
  )
}
