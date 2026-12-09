import { useRef, useState } from 'react'
import { PDFDocument } from 'pdf-lib'
import { ChevronLeft, ChevronRight, Download, EyeOff, Loader2, ShieldAlert, Trash2, Undo2 } from 'lucide-react'
import { ToolLayout } from '../components/ToolLayout'
import { Dropzone } from '../components/Dropzone'
import { loadPdfJsDocument, renderPdfPageToDataUrl } from '../lib/pdfjs'
import { downloadBytes, stripPdfExt } from '../lib/download'
import type { ToolProps } from './types'

interface NormBox {
  id: string
  x: number
  y: number
  w: number
  h: number
}

export function RedactTool({ tool, onBack }: ToolProps) {
  const [file, setFile] = useState<File | null>(null)
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [numPages, setNumPages] = useState(0)
  const [pageNum, setPageNum] = useState(1)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [boxesByPage, setBoxesByPage] = useState<Record<number, NormBox[]>>({})
  const [draftBox, setDraftBox] = useState<NormBox | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const stageRef = useRef<HTMLDivElement>(null)
  const startPtRef = useRef<{ x: number; y: number } | null>(null)

  const loadPage = async (bytes: Uint8Array, p: number) => {
    const jsDoc = await loadPdfJsDocument(bytes)
    setNumPages(jsDoc.numPages)
    const { dataUrl } = await renderPdfPageToDataUrl(jsDoc, p, 1.3, 'image/jpeg', 0.9)
    setPreviewUrl(dataUrl)
  }

  const handleFile = async (files: File[]) => {
    const f = files[0]
    if (!f) return
    setError(null)
    try {
      const bytes = new Uint8Array(await f.arrayBuffer())
      await PDFDocument.load(bytes)
      setFile(f)
      setPdfBytes(bytes)
      setPageNum(1)
      setBoxesByPage({})
      await loadPage(bytes, 1)
    } catch {
      setError('PDF açılamadı.')
    }
  }

  const goPage = async (next: number) => {
    if (!pdfBytes || next < 1 || next > numPages) return
    setPageNum(next)
    await loadPage(pdfBytes, next)
  }

  const getRel = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = stageRef.current!.getBoundingClientRect()
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    }
  }

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!stageRef.current) return
    stageRef.current.setPointerCapture(e.pointerId)
    const pt = getRel(e)
    startPtRef.current = pt
    setDraftBox({ id: 'draft', x: pt.x, y: pt.y, w: 0, h: 0 })
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!startPtRef.current) return
    const cur = getRel(e)
    const sx = startPtRef.current.x
    const sy = startPtRef.current.y
    setDraftBox({
      id: 'draft',
      x: Math.min(sx, cur.x),
      y: Math.min(sy, cur.y),
      w: Math.abs(cur.x - sx),
      h: Math.abs(cur.y - sy),
    })
  }

  const onPointerUp = () => {
    if (!startPtRef.current) return
    startPtRef.current = null
    if (draftBox && draftBox.w > 0.01 && draftBox.h > 0.01) {
      const box: NormBox = { ...draftBox, id: `${Date.now()}-${Math.random()}` }
      setBoxesByPage((prev) => ({
        ...prev,
        [pageNum]: [...(prev[pageNum] || []), box],
      }))
    }
    setDraftBox(null)
  }

  const currentBoxes = boxesByPage[pageNum] || []
  const totalBoxes = Object.values(boxesByPage).reduce((sum, arr) => sum + arr.length, 0)

  const handleExport = async () => {
    if (!pdfBytes || !file || totalBoxes === 0) return
    setBusy(true)
    setError(null)
    try {
      const srcLib = await PDFDocument.load(pdfBytes)
      const jsDoc = await loadPdfJsDocument(pdfBytes)
      const outDoc = await PDFDocument.create()

      for (let p = 1; p <= jsDoc.numPages; p++) {
        const boxes = boxesByPage[p]
        if (!boxes || boxes.length === 0) {
          // Preserve untouched pages as original vectors
          const [copied] = await outDoc.copyPages(srcLib, [p - 1])
          outDoc.addPage(copied)
          continue
        }

        // TRUE REDACTION: rasterize page + burn solid #000000 rectangles onto pixels
        const jsPage = await jsDoc.getPage(p)
        const origVp = jsPage.getViewport({ scale: 1 })
        const vp = jsPage.getViewport({ scale: 2.2 })

        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.floor(vp.width))
        canvas.height = Math.max(1, Math.floor(vp.height))
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('Canvas hatası')

        ctx.fillStyle = '#FFFFFF'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        await jsPage.render({ canvasContext: ctx, viewport: vp }).promise

        ctx.fillStyle = '#000000'
        for (const b of boxes) {
          ctx.fillRect(
            b.x * canvas.width,
            b.y * canvas.height,
            b.w * canvas.width,
            b.h * canvas.height,
          )
        }

        const blob = await new Promise<Blob>((res, rej) =>
          canvas.toBlob((bl) => (bl ? res(bl) : rej(new Error('PNG hatası'))), 'image/png'),
        )
        const pngImg = await outDoc.embedPng(new Uint8Array(await blob.arrayBuffer()))
        const newPage = outDoc.addPage([origVp.width, origVp.height])
        newPage.drawImage(pngImg, {
          x: 0,
          y: 0,
          width: origVp.width,
          height: origVp.height,
        })
      }

      const outBytes = await outDoc.save()
      downloadBytes(outBytes, `${stripPdfExt(file.name)}-karartilmis.pdf`)
    } catch {
      setError('Karartma uygulanırken bir hata oluştu.')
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
          title="Hassas bilgileri karartılacak PDF’i seçin"
          subtitle="TC Kimlik, IBAN, adres veya telefon gibi verileri kopyalanamaz şekilde yok edin"
          buttonLabel="PDF Dosyası Seç"
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-4">
            <div className="p-4 rounded-2xl border border-amber-200 dark:border-amber-900/70 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 text-xs leading-relaxed flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                <strong>Gerçek Sansür:</strong> Karartılan sayfalar piksel seviyesinde kalıcı
                siyahlaştırılarak yeniden oluşturulur; gizlenen metin asla seçilemez veya kopyalanamaz.
                Karartma yapılmayan sayfalar orijinal vektör olarak kalır.
              </span>
            </div>

            <div className="p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] space-y-3">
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

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={currentBoxes.length === 0}
                  onClick={() =>
                    setBoxesByPage((prev) => ({
                      ...prev,
                      [pageNum]: (prev[pageNum] || []).slice(0, -1),
                    }))
                  }
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 dark:border-zinc-700 text-xs font-semibold disabled:opacity-40 cursor-pointer"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  Geri Al
                </button>
                <button
                  type="button"
                  disabled={currentBoxes.length === 0}
                  onClick={() =>
                    setBoxesByPage((prev) => ({
                      ...prev,
                      [pageNum]: [],
                    }))
                  }
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 dark:border-zinc-700 text-xs font-semibold disabled:opacity-40 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Sayfayı Temizle
                </button>
              </div>

              <div className="pt-2 border-t border-stone-100 dark:border-zinc-800">
                <p className="text-xs font-semibold text-stone-500 mb-2">
                  Bu Sayfadaki Alanlar ({currentBoxes.length})
                </p>
                {currentBoxes.length === 0 ? (
                  <p className="text-xs text-stone-400">
                    Sağdaki önizleme üzerinde fareyle sürükleyerek karartılacak alanı çizin.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {currentBoxes.map((b, i) => (
                      <div
                        key={b.id}
                        className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-stone-50 dark:bg-zinc-900"
                      >
                        <span>Karartma #{i + 1}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setBoxesByPage((prev) => ({
                              ...prev,
                              [pageNum]: (prev[pageNum] || []).filter((x) => x.id !== b.id),
                            }))
                          }
                          className="text-red-500 hover:underline cursor-pointer"
                        >
                          Sil
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={busy || totalBoxes === 0}
                onClick={handleExport}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-45 text-white font-semibold text-sm cursor-pointer"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                {busy ? 'Kalıcı Karartılıyor...' : `Kalıcı Karart ve İndir (${totalBoxes})`}
              </button>
            </div>
          </div>

          <div className="lg:col-span-8 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-stone-100 dark:bg-zinc-900/60 p-4 flex flex-col items-center gap-3">
            <div className="w-full flex items-center justify-between">
              <span className="text-xs font-semibold text-stone-600 dark:text-zinc-300 inline-flex items-center gap-1.5">
                <EyeOff className="w-3.5 h-3.5 text-zinc-700 dark:text-zinc-300" />
                Karartılacak bilginin üstünü sürükleyerek çizin
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={pageNum <= 1}
                  onClick={() => goPage(pageNum - 1)}
                  className="p-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-stone-200 dark:border-zinc-700 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-semibold px-2">
                  {pageNum} / {numPages}
                </span>
                <button
                  type="button"
                  disabled={pageNum >= numPages}
                  onClick={() => goPage(pageNum + 1)}
                  className="p-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-stone-200 dark:border-zinc-700 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {previewUrl && (
              <div
                ref={stageRef}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                className="relative inline-block max-w-lg shadow-md rounded overflow-hidden bg-white cursor-crosshair select-none touch-none"
              >
                <img src={previewUrl} alt={`Sayfa ${pageNum}`} className="block w-full h-auto pointer-events-none" />
                {[...currentBoxes, ...(draftBox ? [draftBox] : [])].map((b) => (
                  <div
                    key={b.id}
                    style={{
                      left: `${b.x * 100}%`,
                      top: `${b.y * 100}%`,
                      width: `${b.w * 100}%`,
                      height: `${b.h * 100}%`,
                    }}
                    className="absolute bg-black/90 border border-red-500 pointer-events-none"
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </ToolLayout>
  )
}
