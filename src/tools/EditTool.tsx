import { useRef, useState } from 'react'
import { PDFDocument, rgb } from 'pdf-lib'
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Highlighter,
  ImagePlus,
  Loader2,
  Pencil,
  Square,
  Trash2,
  Type,
  Undo2,
} from 'lucide-react'
import { ToolLayout } from '../components/ToolLayout'
import { Dropzone } from '../components/Dropzone'
import { loadPdfJsDocument, renderPdfPageToDataUrl } from '../lib/pdfjs'
import { renderTextToPngBytes } from '../lib/canvasText'
import { downloadBytes, stripPdfExt } from '../lib/download'
import type { ToolProps } from './types'

type EditorMode = 'text' | 'highlight' | 'rect' | 'draw' | 'image'

type Annotation =
  | { id: string; kind: 'text'; x: number; y: number; text: string; size: number; color: string }
  | { id: string; kind: 'highlight'; x: number; y: number; w: number; h: number; color: string }
  | { id: string; kind: 'rect'; x: number; y: number; w: number; h: number; color: string; stroke: number }
  | { id: string; kind: 'stroke'; points: { x: number; y: number }[]; color: string; stroke: number }
  | { id: string; kind: 'image'; x: number; y: number; w: number; aspect: number; dataUrl: string }

function hexToRgb(hex: string) {
  const clean = hex.replace('#', '')
  const r = parseInt(clean.slice(0, 2), 16) / 255
  const g = parseInt(clean.slice(2, 4), 16) / 255
  const b = parseInt(clean.slice(4, 6), 16) / 255
  return rgb(r, g, b)
}

export function EditTool({ tool, onBack }: ToolProps) {
  const [file, setFile] = useState<File | null>(null)
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [numPages, setNumPages] = useState(0)
  const [pageNum, setPageNum] = useState(1)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [pageSize, setPageSize] = useState({ w: 595, h: 842 })

  const [mode, setMode] = useState<EditorMode>('text')
  const [textVal, setTextVal] = useState('Örnek Not')
  const [fontSize, setFontSize] = useState(16)
  const [color, setColor] = useState('#DC2626')
  const [highlightColor, setHighlightColor] = useState('#FACC15')
  const [strokeW, setStrokeW] = useState(3)
  const [pendingImg, setPendingImg] = useState<{ dataUrl: string; aspect: number } | null>(null)
  const [imgWidthPct, setImgWidthPct] = useState(25)

  const [annotsByPage, setAnnotsByPage] = useState<Record<number, Annotation[]>>({})
  const [draftRect, setDraftRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null)
  const [draftStroke, setDraftStroke] = useState<{ x: number; y: number }[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const stageRef = useRef<HTMLDivElement>(null)
  const startRef = useRef<{ x: number; y: number } | null>(null)

  const loadPage = async (bytes: Uint8Array, p: number) => {
    const jsDoc = await loadPdfJsDocument(bytes)
    setNumPages(jsDoc.numPages)
    const { dataUrl } = await renderPdfPageToDataUrl(jsDoc, p, 1.25, 'image/jpeg', 0.9)
    const libDoc = await PDFDocument.load(bytes)
    const sz = libDoc.getPage(p - 1).getSize()
    setPageSize({ w: sz.width, h: sz.height })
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
      setAnnotsByPage({})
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

  const handleImagePick = (files: File[]) => {
    const f = files[0]
    if (!f) return
    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = String(reader.result)
      const img = new Image()
      img.onload = () => {
        setPendingImg({ dataUrl, aspect: img.naturalHeight / img.naturalWidth })
      }
      img.src = dataUrl
    }
    reader.readAsDataURL(f)
  }

  const getRel = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = stageRef.current!.getBoundingClientRect()
    return {
      x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
      y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)),
    }
  }

  const addAnnot = (item: Annotation) => {
    setAnnotsByPage((prev) => ({
      ...prev,
      [pageNum]: [...(prev[pageNum] || []), item],
    }))
  }

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!stageRef.current) return
    const pt = getRel(e)
    if (mode === 'text') {
      if (!textVal.trim()) return
      addAnnot({
        id: `${Date.now()}-${Math.random()}`,
        kind: 'text',
        x: pt.x,
        y: pt.y,
        text: textVal,
        size: fontSize,
        color,
      })
      return
    }
    if (mode === 'image') {
      if (!pendingImg) return
      addAnnot({
        id: `${Date.now()}-${Math.random()}`,
        kind: 'image',
        x: pt.x,
        y: pt.y,
        w: imgWidthPct / 100,
        aspect: pendingImg.aspect,
        dataUrl: pendingImg.dataUrl,
      })
      return
    }
    stageRef.current.setPointerCapture(e.pointerId)
    startRef.current = pt
    if (mode === 'draw') {
      setDraftStroke([pt])
    } else {
      setDraftRect({ x: pt.x, y: pt.y, w: 0, h: 0 })
    }
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!startRef.current) return
    const cur = getRel(e)
    if (mode === 'draw') {
      setDraftStroke((prev) => (prev ? [...prev, cur] : [cur]))
    } else {
      const sx = startRef.current.x
      const sy = startRef.current.y
      setDraftRect({
        x: Math.min(sx, cur.x),
        y: Math.min(sy, cur.y),
        w: Math.abs(cur.x - sx),
        h: Math.abs(cur.y - sy),
      })
    }
  }

  const onPointerUp = () => {
    if (!startRef.current) return
    startRef.current = null
    if (mode === 'draw' && draftStroke && draftStroke.length > 1) {
      addAnnot({
        id: `${Date.now()}-${Math.random()}`,
        kind: 'stroke',
        points: draftStroke,
        color,
        stroke: strokeW,
      })
    } else if ((mode === 'highlight' || mode === 'rect') && draftRect && draftRect.w > 0.01 && draftRect.h > 0.01) {
      if (mode === 'highlight') {
        addAnnot({
          id: `${Date.now()}-${Math.random()}`,
          kind: 'highlight',
          ...draftRect,
          color: highlightColor,
        })
      } else {
        addAnnot({
          id: `${Date.now()}-${Math.random()}`,
          kind: 'rect',
          ...draftRect,
          color,
          stroke: strokeW,
        })
      }
    }
    setDraftRect(null)
    setDraftStroke(null)
  }

  const currentAnnots = annotsByPage[pageNum] || []
  const totalAnnots = Object.values(annotsByPage).reduce((s, a) => s + a.length, 0)

  const handleSave = async () => {
    if (!pdfBytes || !file || totalAnnots === 0) return
    setBusy(true)
    setError(null)
    try {
      const doc = await PDFDocument.load(pdfBytes)
      const pages = doc.getPages()

      for (const [pStr, list] of Object.entries(annotsByPage)) {
        const pIdx = Number(pStr) - 1
        const page = pages[pIdx]
        if (!page || list.length === 0) continue
        const { width, height } = page.getSize()

        for (const item of list) {
          if (item.kind === 'highlight') {
            page.drawRectangle({
              x: item.x * width,
              y: height * (1 - item.y - item.h),
              width: item.w * width,
              height: item.h * height,
              color: hexToRgb(item.color),
              opacity: 0.35,
            })
          } else if (item.kind === 'rect') {
            page.drawRectangle({
              x: item.x * width,
              y: height * (1 - item.y - item.h),
              width: item.w * width,
              height: item.h * height,
              borderColor: hexToRgb(item.color),
              borderWidth: item.stroke,
            })
          } else if (item.kind === 'text') {
            const stamp = await renderTextToPngBytes({
              text: item.text,
              fontSizePt: item.size,
              colorHex: item.color,
              opacity: 1,
              bold: true,
            })
            const png = await doc.embedPng(stamp.pngBytes)
            page.drawImage(png, {
              x: item.x * width,
              y: height * (1 - item.y) - stamp.heightPt * 0.7,
              width: stamp.widthPt,
              height: stamp.heightPt,
            })
          } else if (item.kind === 'image') {
            const blob = await (await fetch(item.dataUrl)).blob()
            const imgBytes = new Uint8Array(await blob.arrayBuffer())
            const embedded = blob.type.includes('png')
              ? await doc.embedPng(imgBytes)
              : await doc.embedJpg(imgBytes)
            const drawW = item.w * width
            const drawH = (embedded.height / embedded.width) * drawW
            page.drawImage(embedded, {
              x: item.x * width - drawW / 2,
              y: height * (1 - item.y) - drawH / 2,
              width: drawW,
              height: drawH,
            })
          } else if (item.kind === 'stroke') {
            const scale = 2
            const c = document.createElement('canvas')
            c.width = Math.round(width * scale)
            c.height = Math.round(height * scale)
            const ctx = c.getContext('2d')!
            ctx.strokeStyle = item.color
            ctx.lineWidth = item.stroke * scale
            ctx.lineCap = 'round'
            ctx.lineJoin = 'round'
            ctx.beginPath()
            item.points.forEach((pt, idx) => {
              const px = pt.x * c.width
              const py = pt.y * c.height
              if (idx === 0) ctx.moveTo(px, py)
              else ctx.lineTo(px, py)
            })
            ctx.stroke()
            const blob = await new Promise<Blob>((res, rej) =>
              c.toBlob((b) => (b ? res(b) : rej(new Error('PNG hatası'))), 'image/png'),
            )
            const png = await doc.embedPng(new Uint8Array(await blob.arrayBuffer()))
            page.drawImage(png, { x: 0, y: 0, width, height })
          }
        }
      }

      const out = await doc.save()
      downloadBytes(out, `${stripPdfExt(file.name)}-duzenlenmis.pdf`)
    } catch {
      setError('PDF kaydedilirken hata oluştu.')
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
          title="Düzenlenecek PDF dosyasını seçin"
          subtitle="Metin, vurgu, şekil, çizim veya görsel ekleyin"
          buttonLabel="PDF Dosyası Seç"
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-4">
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

              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['text', 'Metin', Type],
                    ['highlight', 'Vurgula', Highlighter],
                    ['rect', 'Kutu', Square],
                    ['draw', 'Kalem', Pencil],
                    ['image', 'Görsel', ImagePlus],
                  ] as const
                ).map(([m, lbl, Icon]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={`flex flex-col items-center gap-1 py-2 px-1 rounded-xl text-xs font-semibold border cursor-pointer ${
                      mode === m
                        ? 'border-red-600 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                        : 'border-stone-200 dark:border-zinc-700'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {lbl}
                  </button>
                ))}
              </div>

              {mode === 'text' && (
                <div className="space-y-2.5 pt-1">
                  <input
                    type="text"
                    value={textVal}
                    onChange={(e) => setTextVal(e.target.value)}
                    placeholder="Eklenecek metin"
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-900 text-sm"
                  />
                  <div className="flex items-center justify-between gap-3">
                    <label className="text-xs text-stone-500">Boyut ({fontSize}pt)</label>
                    <input
                      type="range"
                      min={10}
                      max={40}
                      value={fontSize}
                      onChange={(e) => setFontSize(Number(e.target.value))}
                      className="flex-1 accent-red-600"
                    />
                    <input
                      type="color"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      className="w-8 h-7 rounded border-0 cursor-pointer"
                    />
                  </div>
                </div>
              )}

              {mode === 'highlight' && (
                <div className="flex items-center gap-2 pt-1">
                  <span className="text-xs text-stone-500">Vurgu Rengi:</span>
                  {['#FACC15', '#4ADE80', '#F472B6', '#38BDF8'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setHighlightColor(c)}
                      style={{ backgroundColor: c }}
                      className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                        highlightColor === c ? 'border-stone-900 scale-110' : 'border-transparent'
                      }`}
                    />
                  ))}
                </div>
              )}

              {(mode === 'rect' || mode === 'draw') && (
                <div className="flex items-center justify-between gap-3 pt-1">
                  <span className="text-xs text-stone-500">Kalınlık ({strokeW}px)</span>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    value={strokeW}
                    onChange={(e) => setStrokeW(Number(e.target.value))}
                    className="flex-1 accent-red-600"
                  />
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="w-8 h-7 rounded border-0 cursor-pointer"
                  />
                </div>
              )}

              {mode === 'image' && (
                <div className="space-y-2.5 pt-1">
                  <Dropzone
                    compact
                    accept="image/png,image/jpeg"
                    onFiles={handleImagePick}
                    title={pendingImg ? 'Görsel hazır — sayfaya tıkla' : 'Eklenecek görseli seç'}
                    subtitle="JPG veya PNG"
                    buttonLabel="Görsel Seç"
                  />
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-stone-500">Genişlik (%{imgWidthPct})</span>
                    <input
                      type="range"
                      min={8}
                      max={60}
                      value={imgWidthPct}
                      onChange={(e) => setImgWidthPct(Number(e.target.value))}
                      className="flex-1 accent-red-600"
                    />
                  </div>
                </div>
              )}

              <div className="flex gap-2 pt-2 border-t border-stone-100 dark:border-zinc-800">
                <button
                  type="button"
                  disabled={currentAnnots.length === 0}
                  onClick={() =>
                    setAnnotsByPage((prev) => ({
                      ...prev,
                      [pageNum]: (prev[pageNum] || []).slice(0, -1),
                    }))
                  }
                  className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl border border-stone-200 dark:border-zinc-700 text-xs font-semibold disabled:opacity-40 cursor-pointer"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  Geri Al
                </button>
                <button
                  type="button"
                  disabled={currentAnnots.length === 0}
                  onClick={() => setAnnotsByPage((prev) => ({ ...prev, [pageNum]: [] }))}
                  className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl border border-stone-200 dark:border-zinc-700 text-xs font-semibold disabled:opacity-40 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Temizle
                </button>
              </div>

              <button
                type="button"
                disabled={busy || totalAnnots === 0}
                onClick={handleSave}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-45 text-white font-semibold text-sm cursor-pointer"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                {busy ? 'Kaydediliyor...' : `Düzenlemeleri İndir (${totalAnnots})`}
              </button>
            </div>
          </div>

          <div className="lg:col-span-8 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-stone-100 dark:bg-zinc-900/60 p-4 flex flex-col items-center gap-3">
            <div className="w-full flex items-center justify-between">
              <span className="text-xs font-semibold text-stone-600 dark:text-zinc-300">
                {mode === 'text' || mode === 'image'
                  ? 'Eklemek için sayfa üzerine tıklayın'
                  : 'Eklemek için sayfa üzerinde sürükleyin'}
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

                <svg
                  viewBox={`0 0 ${pageSize.w} ${pageSize.h}`}
                  className="absolute inset-0 w-full h-full pointer-events-none"
                >
                  {currentAnnots.map((a) => {
                    if (a.kind === 'stroke') {
                      const d = a.points
                        .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x * pageSize.w} ${pt.y * pageSize.h}`)
                        .join(' ')
                      return (
                        <path
                          key={a.id}
                          d={d}
                          fill="none"
                          stroke={a.color}
                          strokeWidth={a.stroke}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )
                    }
                    return null
                  })}
                  {draftStroke && draftStroke.length > 1 && (
                    <path
                      d={draftStroke
                        .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x * pageSize.w} ${pt.y * pageSize.h}`)
                        .join(' ')}
                      fill="none"
                      stroke={color}
                      strokeWidth={strokeW}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                </svg>

                {currentAnnots.map((a) => {
                  if (a.kind === 'highlight') {
                    return (
                      <div
                        key={a.id}
                        style={{
                          left: `${a.x * 100}%`,
                          top: `${a.y * 100}%`,
                          width: `${a.w * 100}%`,
                          height: `${a.h * 100}%`,
                          backgroundColor: a.color,
                        }}
                        className="absolute opacity-35 pointer-events-none"
                      />
                    )
                  }
                  if (a.kind === 'rect') {
                    return (
                      <div
                        key={a.id}
                        style={{
                          left: `${a.x * 100}%`,
                          top: `${a.y * 100}%`,
                          width: `${a.w * 100}%`,
                          height: `${a.h * 100}%`,
                          borderColor: a.color,
                          borderWidth: a.stroke,
                        }}
                        className="absolute border pointer-events-none"
                      />
                    )
                  }
                  if (a.kind === 'text') {
                    return (
                      <span
                        key={a.id}
                        style={{
                          left: `${a.x * 100}%`,
                          top: `${a.y * 100}%`,
                          color: a.color,
                          fontSize: `${Math.max(10, a.size * 0.72)}px`,
                        }}
                        className="absolute font-bold whitespace-nowrap pointer-events-none leading-none -translate-y-1/2"
                      >
                        {a.text}
                      </span>
                    )
                  }
                  if (a.kind === 'image') {
                    return (
                      <img
                        key={a.id}
                        src={a.dataUrl}
                        alt=""
                        style={{
                          left: `${a.x * 100}%`,
                          top: `${a.y * 100}%`,
                          width: `${a.w * 100}%`,
                          transform: 'translate(-50%, -50%)',
                        }}
                        className="absolute pointer-events-none"
                      />
                    )
                  }
                  return null
                })}

                {draftRect && (
                  <div
                    style={{
                      left: `${draftRect.x * 100}%`,
                      top: `${draftRect.y * 100}%`,
                      width: `${draftRect.w * 100}%`,
                      height: `${draftRect.h * 100}%`,
                      backgroundColor: mode === 'highlight' ? highlightColor : 'transparent',
                      borderColor: mode === 'rect' ? color : 'transparent',
                      borderWidth: mode === 'rect' ? strokeW : 0,
                      opacity: mode === 'highlight' ? 0.35 : 1,
                    }}
                    className="absolute border pointer-events-none"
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
