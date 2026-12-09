import { useState } from 'react'
import { PDFDocument, rgb } from 'pdf-lib'
import { Download, Loader2 } from 'lucide-react'
import { ToolLayout } from '../components/ToolLayout'
import { Dropzone } from '../components/Dropzone'
import { downloadBytes, stripPdfExt } from '../lib/download'
import type { ToolProps } from './types'

type NUpLayout = '2up' | '4up' | '1up-reverse'
type Orientation = 'auto' | 'landscape' | 'portrait'

export function NUpTool({ tool, onBack }: ToolProps) {
  const [file, setFile] = useState<File | null>(null)
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [pageCount, setPageCount] = useState(0)
  const [layout, setLayout] = useState<NUpLayout>('2up')
  const [orientation, setOrientation] = useState<Orientation>('auto')
  const [reverseOrder, setReverseOrder] = useState(false)
  const [drawBorder, setDrawBorder] = useState(true)
  const [marginPt, setMarginPt] = useState<12 | 24>(16 as 12)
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

  const handleExport = async () => {
    if (!pdfBytes || !file) return
    setBusy(true)
    setError(null)
    try {
      const src = await PDFDocument.load(pdfBytes)
      const out = await PDFDocument.create()
      const indices = src.getPageIndices()
      if (reverseOrder || layout === '1up-reverse') {
        indices.reverse()
      }

      if (layout === '1up-reverse') {
        const copied = await out.copyPages(src, indices)
        for (const p of copied) out.addPage(p)
        const bytes = await out.save()
        downloadBytes(bytes, `${stripPdfExt(file.name)}-ters.pdf`)
        return
      }

      const embedded = await out.embedPages(indices.map((i) => src.getPage(i)))
      const perSheet = layout === '2up' ? 2 : 4
      const useLandscape =
        orientation === 'landscape' || (orientation === 'auto' && layout === '2up')
      const sheetW = useLandscape ? 841.89 : 595.28
      const sheetH = useLandscape ? 595.28 : 841.89

      const cols = layout === '2up' ? (useLandscape ? 2 : 1) : 2
      const rows = layout === '2up' ? (useLandscape ? 1 : 2) : 2
      const gap = marginPt

      const cellW = (sheetW - gap * (cols + 1)) / cols
      const cellH = (sheetH - gap * (rows + 1)) / rows

      for (let i = 0; i < embedded.length; i += perSheet) {
        const sheet = out.addPage([sheetW, sheetH])
        for (let slot = 0; slot < perSheet && i + slot < embedded.length; slot++) {
          const ep = embedded[i + slot]
          const col = slot % cols
          const row = Math.floor(slot / cols)
          const cellX = gap + col * (cellW + gap)
          const cellY = sheetH - gap - (row + 1) * cellH - row * gap

          const scale = Math.min(cellW / ep.width, cellH / ep.height)
          const drawW = ep.width * scale
          const drawH = ep.height * scale
          const x = cellX + (cellW - drawW) / 2
          const y = cellY + (cellH - drawH) / 2

          sheet.drawPage(ep, { x, y, width: drawW, height: drawH })
          if (drawBorder) {
            sheet.drawRectangle({
              x,
              y,
              width: drawW,
              height: drawH,
              borderColor: rgb(0.75, 0.75, 0.75),
              borderWidth: 0.6,
            })
          }
        }
      }

      const outBytes = await out.save()
      downloadBytes(outBytes, `${stripPdfExt(file.name)}-${layout}.pdf`)
    } catch {
      setError('N-Up düzenleme sırasında hata oluştu.')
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
          title="Sayfaya sığdırılacak veya ters çevrilecek PDF’i seçin"
          subtitle="Slaytlar ve ders notları için vektör kalitesinde N-Up baskı düzeni"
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

          <div className="p-5 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] space-y-4">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Yerleşim</p>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ['2up', 'Sayfada 2 Sayfa (2-Up)'],
                    ['4up', 'Sayfada 4 Sayfa (4-Up)'],
                    ['1up-reverse', 'Sadece Sırayı Ters Çevir'],
                  ] as const
                ).map(([val, lbl]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setLayout(val)}
                    className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer ${
                      layout === val
                        ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                        : 'bg-stone-100 dark:bg-zinc-800'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {layout !== '1up-reverse' && (
              <>
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center gap-2 text-xs sm:text-sm">
                    <span className="font-semibold text-stone-600 dark:text-zinc-300">Yön:</span>
                    {(
                      [
                        ['auto', 'Otomatik'],
                        ['landscape', 'Yatay A4'],
                        ['portrait', 'Dikey A4'],
                      ] as const
                    ).map(([o, lbl]) => (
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
                        {lbl}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 text-xs sm:text-sm">
                    <span className="font-semibold text-stone-600 dark:text-zinc-300">Boşluk:</span>
                    {(
                      [
                        [12, 'Dar'],
                        [24, 'Normal'],
                      ] as const
                    ).map(([m, lbl]) => (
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

                <div className="flex flex-wrap gap-5 pt-1">
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={drawBorder}
                      onChange={(e) => setDrawBorder(e.target.checked)}
                      className="w-4 h-4 accent-red-600"
                    />
                    Sayfalar arası ince çerçeve çiz
                  </label>
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={reverseOrder}
                      onChange={(e) => setReverseOrder(e.target.checked)}
                      className="w-4 h-4 accent-red-600"
                    />
                    Sayfa sırasını ters çevir (Sondan başa)
                  </label>
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleExport}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-semibold text-sm cursor-pointer"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            {busy ? 'Hazırlanıyor...' : 'Oluştur ve İndir'}
          </button>
        </div>
      )}
    </ToolLayout>
  )
}
