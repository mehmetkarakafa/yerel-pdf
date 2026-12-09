import { useEffect, useRef, useState } from 'react'
import { PDFDocument } from 'pdf-lib'
import { ChevronLeft, ChevronRight, Download, Eraser, Loader2, PenTool } from 'lucide-react'
import { ToolLayout } from '../components/ToolLayout'
import { Dropzone } from '../components/Dropzone'
import { loadPdfJsDocument, renderPdfPageToDataUrl } from '../lib/pdfjs'
import { downloadBytes, stripPdfExt } from '../lib/download'
import type { ToolProps } from './types'

type SignMode = 'draw' | 'type' | 'upload'

const INK_COLORS = [
  { hex: '#111827', label: 'Siyah' },
  { hex: '#1E3A8A', label: 'Lacivert' },
  { hex: '#B91C1C', label: 'Kırmızı' },
]

const FONT_STYLES = [
  { id: 'script', label: 'El Yazısı', css: 'italic 700 54px "Brush Script MT", "Segoe Script", Georgia, serif' },
  { id: 'serif', label: 'Klasik İtalik', css: 'italic 600 48px Georgia, "Times New Roman", serif' },
  { id: 'clean', label: 'Modern İmza', css: '600 44px "Segoe UI", Inter, sans-serif' },
]

export function SignTool({ tool, onBack }: ToolProps) {
  const [file, setFile] = useState<File | null>(null)
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [numPages, setNumPages] = useState(0)
  const [pageNum, setPageNum] = useState(1)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  const [mode, setMode] = useState<SignMode>('draw')
  const [inkColor, setInkColor] = useState('#1E3A8A')
  const [strokeWidth, setStrokeWidth] = useState(3.5)
  const [typedName, setTypedName] = useState('')
  const [fontStyleIdx, setFontStyleIdx] = useState(0)
  const [removeWhiteBg, setRemoveWhiteBg] = useState(true)
  const [sigDataUrl, setSigDataUrl] = useState<string | null>(null)

  // Normalized placement (center x, y in 0..1; width fraction of page)
  const [posX, setPosX] = useState(0.72)
  const [posY, setPosY] = useState(0.84)
  const [widthPct, setWidthPct] = useState(24)
  const [applyAllPages, setApplyAllPages] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const padRef = useRef<HTMLCanvasElement>(null)
  const drawingRef = useRef(false)

  const renderPreview = async (bytes: Uint8Array, p: number) => {
    const jsDoc = await loadPdfJsDocument(bytes)
    setNumPages(jsDoc.numPages)
    const { dataUrl } = await renderPdfPageToDataUrl(jsDoc, p, 1.2, 'image/jpeg', 0.9)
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
      await renderPreview(bytes, 1)
    } catch {
      setError('PDF açılamadı.')
    }
  }

  const goPage = async (next: number) => {
    if (!pdfBytes || next < 1 || next > numPages) return
    setPageNum(next)
    await renderPreview(pdfBytes, next)
  }

  // Generate signature PNG whenever typed mode updates
  useEffect(() => {
    if (mode !== 'type') return
    if (!typedName.trim()) {
      setSigDataUrl(null)
      return
    }
    const canvas = document.createElement('canvas')
    canvas.width = 720
    canvas.height = 220
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.font = FONT_STYLES[fontStyleIdx].css
    ctx.fillStyle = inkColor
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(typedName.trim(), canvas.width / 2, canvas.height / 2)
    setSigDataUrl(canvas.toDataURL('image/png'))
  }, [mode, typedName, fontStyleIdx, inkColor])

  const getPadPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = padRef.current!
    const rect = c.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) / rect.width) * c.width,
      y: ((e.clientY - rect.top) / rect.height) * c.height,
    }
  }

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = padRef.current
    if (!c) return
    c.setPointerCapture(e.pointerId)
    const ctx = c.getContext('2d')
    if (!ctx) return
    const pt = getPadPoint(e)
    drawingRef.current = true
    ctx.strokeStyle = inkColor
    ctx.lineWidth = strokeWidth * 2
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(pt.x, pt.y)
  }

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !padRef.current) return
    const ctx = padRef.current.getContext('2d')
    if (!ctx) return
    const pt = getPadPoint(e)
    ctx.lineTo(pt.x, pt.y)
    ctx.stroke()
  }

  const endDraw = () => {
    if (!drawingRef.current || !padRef.current) return
    drawingRef.current = false
    setSigDataUrl(padRef.current.toDataURL('image/png'))
  }

  const clearPad = () => {
    const c = padRef.current
    if (!c) return
    c.getContext('2d')?.clearRect(0, 0, c.width, c.height)
    setSigDataUrl(null)
  }

  const handleSigUpload = async (files: File[]) => {
    const f = files[0]
    if (!f) return
    const url = URL.createObjectURL(f)
    try {
      const img = await new Promise<HTMLImageElement>((res, rej) => {
        const el = new Image()
        el.onload = () => res(el)
        el.onerror = () => rej(new Error('Görsel okunamadı'))
        el.src = url
      })
      const canvas = document.createElement('canvas')
      canvas.width = img.naturalWidth
      canvas.height = img.naturalHeight
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(img, 0, 0)
      if (removeWhiteBg) {
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const d = imgData.data
        for (let i = 0; i < d.length; i += 4) {
          if (d[i] > 218 && d[i + 1] > 218 && d[i + 2] > 218) {
            d[i + 3] = 0
          }
        }
        ctx.putImageData(imgData, 0, 0)
      }
      setSigDataUrl(canvas.toDataURL('image/png'))
    } catch {
      setError('İmza görseli yüklenemedi.')
    } finally {
      URL.revokeObjectURL(url)
    }
  }

  const handlePageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const nx = Math.max(0.08, Math.min(0.92, (e.clientX - rect.left) / rect.width))
    const ny = Math.max(0.06, Math.min(0.94, (e.clientY - rect.top) / rect.height))
    setPosX(nx)
    setPosY(ny)
  }

  const handleApply = async () => {
    if (!pdfBytes || !file || !sigDataUrl) return
    setBusy(true)
    setError(null)
    try {
      const res = await fetch(sigDataUrl)
      const sigBytes = new Uint8Array(await (await res.blob()).arrayBuffer())
      const doc = await PDFDocument.load(pdfBytes)
      const embedded = await doc.embedPng(sigBytes)

      const pages = doc.getPages()
      const targets = applyAllPages ? pages : [pages[pageNum - 1]]
      for (const page of targets) {
        const { width, height } = page.getSize()
        const drawW = (width * widthPct) / 100
        const drawH = (embedded.height / embedded.width) * drawW
        const x = width * posX - drawW / 2
        const y = height * (1 - posY) - drawH / 2
        page.drawImage(embedded, { x, y, width: drawW, height: drawH })
      }
      const out = await doc.save()
      downloadBytes(out, `${stripPdfExt(file.name)}-imzali.pdf`)
    } catch {
      setError('İmza PDF’e eklenirken hata oluştu.')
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
          title="İmzalanacak PDF dosyasını seçin"
          subtitle="İmzanız ve belgeniz yalnızca tarayıcınızda işlenir"
          buttonLabel="PDF Dosyası Seç"
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-4">
            <div className="p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold truncate">{file.name}</span>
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

              <div className="flex gap-1.5 bg-stone-100 dark:bg-zinc-900 p-1 rounded-xl">
                {(
                  [
                    ['draw', 'Çiz'],
                    ['type', 'Yaz'],
                    ['upload', 'Görsel Yükle'],
                  ] as const
                ).map(([m, lbl]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      mode === m
                        ? 'bg-white dark:bg-zinc-800 shadow-xs text-stone-900 dark:text-stone-100'
                        : 'text-stone-500'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              {mode === 'draw' && (
                <div className="space-y-2.5">
                  <canvas
                    ref={padRef}
                    width={640}
                    height={220}
                    onPointerDown={startDraw}
                    onPointerMove={moveDraw}
                    onPointerUp={endDraw}
                    onPointerCancel={endDraw}
                    className="w-full h-36 rounded-xl border border-stone-300 dark:border-zinc-700 bg-white touch-none cursor-crosshair"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {INK_COLORS.map((c) => (
                        <button
                          key={c.hex}
                          type="button"
                          onClick={() => setInkColor(c.hex)}
                          title={c.label}
                          style={{ backgroundColor: c.hex }}
                          className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                            inkColor === c.hex ? 'border-red-500 scale-110' : 'border-stone-300'
                          }`}
                        />
                      ))}
                      <input
                        type="range"
                        min={1.5}
                        max={7}
                        step={0.5}
                        value={strokeWidth}
                        onChange={(e) => setStrokeWidth(Number(e.target.value))}
                        className="w-20 accent-red-600"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={clearPad}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-stone-600 dark:text-zinc-300 px-2.5 py-1 rounded-lg bg-stone-100 dark:bg-zinc-800 cursor-pointer"
                    >
                      <Eraser className="w-3.5 h-3.5" />
                      Temizle
                    </button>
                  </div>
                </div>
              )}

              {mode === 'type' && (
                <div className="space-y-3">
                  <input
                    type="text"
                    value={typedName}
                    onChange={(e) => setTypedName(e.target.value)}
                    placeholder="Adınız Soyadınız"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-900 text-sm"
                  />
                  <div className="flex flex-wrap gap-2">
                    {FONT_STYLES.map((st, idx) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setFontStyleIdx(idx)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                          fontStyleIdx === idx
                            ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                            : 'bg-stone-100 dark:bg-zinc-800'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    {INK_COLORS.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => setInkColor(c.hex)}
                        style={{ backgroundColor: c.hex }}
                        className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                          inkColor === c.hex ? 'border-red-500 scale-110' : 'border-stone-300'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              )}

              {mode === 'upload' && (
                <div className="space-y-2.5">
                  <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={removeWhiteBg}
                      onChange={(e) => setRemoveWhiteBg(e.target.checked)}
                      className="w-4 h-4 accent-red-600"
                    />
                    Beyaz kağıt arka planını otomatik temizle
                  </label>
                  <Dropzone
                    compact
                    accept="image/png,image/jpeg,image/webp"
                    onFiles={handleSigUpload}
                    title="İmza görseli seç"
                    subtitle="PNG veya beyaz kağıt fotoğrafı"
                    buttonLabel="Görsel Yükle"
                  />
                </div>
              )}
            </div>

            <div className="p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] space-y-3">
              <div>
                <div className="flex justify-between text-xs font-medium mb-1">
                  <span>İmza Boyutu</span>
                  <span>%{widthPct}</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={50}
                  value={widthPct}
                  onChange={(e) => setWidthPct(Number(e.target.value))}
                  className="w-full accent-red-600"
                />
              </div>

              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={applyAllPages}
                  onChange={(e) => setApplyAllPages(e.target.checked)}
                  className="w-4 h-4 accent-red-600"
                />
                Tüm sayfalara aynı konumda ekle
              </label>

              <button
                type="button"
                disabled={busy || !sigDataUrl}
                onClick={handleApply}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-45 text-white font-semibold text-sm cursor-pointer"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                {busy ? 'İmzalanıyor...' : 'İmzalı PDF’i İndir'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-stone-100 dark:bg-zinc-900/60 p-4 flex flex-col items-center gap-3">
            <div className="w-full flex items-center justify-between">
              <span className="text-xs font-semibold text-stone-600 dark:text-zinc-300 inline-flex items-center gap-1.5">
                <PenTool className="w-3.5 h-3.5 text-blue-600" />
                İmza konumunu belirlemek için sayfaya tıklayın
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
                onClick={handlePageClick}
                className="relative inline-block max-w-md shadow-md rounded overflow-hidden bg-white cursor-crosshair select-none"
              >
                <img src={previewUrl} alt={`Sayfa ${pageNum}`} className="block w-full h-auto pointer-events-none" />
                {sigDataUrl && (
                  <img
                    src={sigDataUrl}
                    alt="İmza önizleme"
                    style={{
                      left: `${posX * 100}%`,
                      top: `${posY * 100}%`,
                      width: `${widthPct}%`,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className="absolute pointer-events-none border border-dashed border-blue-500/70 bg-blue-50/15 rounded"
                  />
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </ToolLayout>
  )
}
