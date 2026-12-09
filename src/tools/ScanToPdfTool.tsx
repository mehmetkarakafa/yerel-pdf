import { useEffect, useRef, useState } from 'react'
import { PDFDocument } from 'pdf-lib'
import {
  ArrowDown,
  ArrowUp,
  Camera,
  CameraOff,
  CheckCircle2,
  Download,
  Loader2,
  RotateCw,
  Trash2,
  Upload,
} from 'lucide-react'
import { ToolLayout } from '../components/ToolLayout'
import { useLang } from '../config/i18n'
import { downloadBytes, formatBytes } from '../lib/download'
import type { ToolProps } from './types'

type ScanFilter = 'original' | 'enhance' | 'bw'

interface ScannedPage {
  id: string
  originalDataUrl: string
  processedDataUrl: string
  filter: ScanFilter
  rotation: number // 0 | 90 | 180 | 270
}

async function applyScanTransform(
  dataUrl: string,
  filter: ScanFilter,
  rotation: number,
): Promise<string> {
  const img = new Image()
  await new Promise<void>((res, rej) => {
    img.onload = () => res()
    img.onerror = () => rej(new Error('Image load failed'))
    img.src = dataUrl
  })

  const swap = rotation === 90 || rotation === 270
  const w = swap ? img.height : img.width
  const h = swap ? img.width : img.height

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return dataUrl

  ctx.save()
  ctx.translate(w / 2, h / 2)
  ctx.rotate((rotation * Math.PI) / 180)
  ctx.drawImage(img, -img.width / 2, -img.height / 2)
  ctx.restore()

  if (filter !== 'original') {
    const imgData = ctx.getImageData(0, 0, w, h)
    const d = imgData.data
    for (let i = 0; i < d.length; i += 4) {
      if (filter === 'enhance') {
        // High-contrast crisp document boost
        for (let c = 0; c < 3; c++) {
          const v = (d[i + c] - 128) * 1.32 + 142
          d[i + c] = Math.max(0, Math.min(255, v))
        }
      } else if (filter === 'bw') {
        const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]
        const boosted = (lum - 128) * 2.1 + 146
        const clamped = Math.max(0, Math.min(255, boosted))
        d[i] = clamped
        d[i + 1] = clamped
        d[i + 2] = clamped
      }
    }
    ctx.putImageData(imgData, 0, 0)
  }

  return canvas.toDataURL('image/jpeg', 0.9)
}

export function ScanToPdfTool({ tool, onBack }: ToolProps) {
  const { lang } = useLang()
  const isEn = lang === 'en'

  const videoRef = useRef<HTMLVideoElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const [cameraActive, setCameraActive] = useState(false)
  const [pages, setPages] = useState<ScannedPage[]>([])
  const [defaultFilter, setDefaultFilter] = useState<ScanFilter>('enhance')
  const [addMargin, setAddMargin] = useState(true)
  const [busy, setBusy] = useState(false)
  const [doneSize, setDoneSize] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop())
      streamRef.current = null
    }
    setCameraActive(false)
  }

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((tr) => tr.stop())
      }
    }
  }, [])

  const startCamera = async () => {
    setError(null)
    if (!navigator.mediaDevices?.getUserMedia) {
      setError(
        isEn
          ? 'Camera API is unavailable in this browser. Upload photos from your device instead.'
          : 'Bu tarayıcıda kamera API desteği bulunamadı. Cihazınızdan fotoğraf seçerek devam edebilirsiniz.',
      )
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      })
      streamRef.current = stream
      setCameraActive(true)
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          void videoRef.current.play()
        }
      }, 40)
    } catch {
      setError(
        isEn
          ? 'Camera permission denied or no camera detected. You can still upload document photos directly.'
          : 'Kamera izni verilmedi veya cihazda kamera bulunamadı. Fotoğraf yükleyerek taramaya devam edebilirsiniz.',
      )
    }
  }

  const addDataUrlPage = async (rawUrl: string) => {
    const processed = await applyScanTransform(rawUrl, defaultFilter, 0)
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    setPages((prev) => [
      ...prev,
      {
        id,
        originalDataUrl: rawUrl,
        processedDataUrl: processed,
        filter: defaultFilter,
        rotation: 0,
      },
    ])
  }

  const handleCapture = async () => {
    const video = videoRef.current
    if (!video || !video.videoWidth || !video.videoHeight) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(video, 0, 0)
    await addDataUrlPage(canvas.toDataURL('image/jpeg', 0.92))
  }

  const handleFileUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    setError(null)
    for (const f of Array.from(fileList)) {
      if (!f.type.startsWith('image/')) continue
      const url = await new Promise<string>((res, rej) => {
        const r = new FileReader()
        r.onload = () => res(String(r.result))
        r.onerror = () => rej(new Error('Read error'))
        r.readAsDataURL(f)
      })
      await addDataUrlPage(url)
    }
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const updatePageTransform = async (id: string, filter: ScanFilter, rotation: number) => {
    const target = pages.find((p) => p.id === id)
    if (!target) return
    const processed = await applyScanTransform(target.originalDataUrl, filter, rotation)
    setPages((prev) =>
      prev.map((p) => (p.id === id ? { ...p, filter, rotation, processedDataUrl: processed } : p)),
    )
  }

  const movePage = (idx: number, dir: -1 | 1) => {
    const next = idx + dir
    if (next < 0 || next >= pages.length) return
    setPages((prev) => {
      const copy = [...prev]
      const [item] = copy.splice(idx, 1)
      copy.splice(next, 0, item)
      return copy
    })
  }

  const handleBuildPdf = async () => {
    if (pages.length === 0) return
    setBusy(true)
    setError(null)
    setDoneSize(null)
    try {
      const doc = await PDFDocument.create()
      const A4_W = 595.28
      const A4_H = 841.89
      const pad = addMargin ? 24 : 0

      for (const p of pages) {
        const res = await fetch(p.processedDataUrl)
        const bytes = new Uint8Array(await res.arrayBuffer())
        const jpg = await doc.embedJpg(bytes)
        const landscape = jpg.width > jpg.height
        const pageW = landscape ? A4_H : A4_W
        const pageH = landscape ? A4_W : A4_H
        const page = doc.addPage([pageW, pageH])

        const maxW = pageW - pad * 2
        const maxH = pageH - pad * 2
        const scale = Math.min(maxW / jpg.width, maxH / jpg.height)
        const drawW = jpg.width * scale
        const drawH = jpg.height * scale
        page.drawImage(jpg, {
          x: (pageW - drawW) / 2,
          y: (pageH - drawH) / 2,
          width: drawW,
          height: drawH,
        })
      }

      const out = await doc.save({ useObjectStreams: true })
      downloadBytes(out, 'taranan_belge.pdf')
      setDoneSize(out.length)
    } catch {
      setError(isEn ? 'Failed to export PDF.' : 'PDF oluşturulurken hata oluştu.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <ToolLayout tool={tool} onBack={onBack} error={error} onDismissError={() => setError(null)}>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-5">
          <div className="p-5 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {!cameraActive ? (
                  <button
                    type="button"
                    onClick={startCamera}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold transition-colors cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    {isEn ? 'Open Camera' : 'Kamerayı Başlat'}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleCapture}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition-colors cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
                      {isEn ? 'Capture Page' : 'Belge Çek (Ekle)'}
                    </button>
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-stone-200 dark:border-zinc-700 text-xs font-semibold text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      <CameraOff className="w-4 h-4" />
                      {isEn ? 'Stop Camera' : 'Kamerayı Kapat'}
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-900 hover:bg-stone-100 dark:hover:bg-zinc-800 text-stone-800 dark:text-stone-100 text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  {isEn ? 'Upload / Mobile Camera' : 'Fotoğraf Çek / Seç'}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  multiple
                  className="hidden"
                  onChange={(e) => handleFileUpload(e.target.files)}
                />
              </div>
            </div>

            {cameraActive && (
              <div className="rounded-xl overflow-hidden bg-black aspect-video flex items-center justify-center">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="w-full h-full object-contain"
                />
              </div>
            )}

            {pages.length === 0 ? (
              <div className="py-10 text-center text-xs sm:text-sm text-stone-500 dark:text-zinc-400 border border-dashed border-stone-200 dark:border-zinc-700 rounded-xl">
                {isEn
                  ? 'Start your camera or upload document photos. You can rotate, apply B&W scan filter, and reorder pages before exporting.'
                  : 'Kamerayı başlatın veya cihazınızdan belge fotoğrafı yükleyin. Çektiğiniz sayfaları netleştirip sıralayarak tek PDF yapabilirsiniz.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {pages.map((p, idx) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-900/60 p-3 space-y-2.5"
                  >
                    <div className="aspect-[3/4] rounded-lg overflow-hidden bg-white dark:bg-zinc-950 flex items-center justify-center border border-stone-200 dark:border-zinc-800">
                      <img
                        src={p.processedDataUrl}
                        alt={`Scan ${idx + 1}`}
                        className="max-w-full max-h-full object-contain"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-stone-700 dark:text-zinc-200">
                        {isEn ? `Page ${idx + 1}` : `Sayfa ${idx + 1}`}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => updatePageTransform(p.id, p.filter, (p.rotation + 90) % 360)}
                          title={isEn ? 'Rotate 90°' : '90° Döndür'}
                          className="p-1.5 rounded-lg hover:bg-stone-200 dark:hover:bg-zinc-800 cursor-pointer"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => movePage(idx, -1)}
                          className="p-1.5 rounded-lg hover:bg-stone-200 dark:hover:bg-zinc-800 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === pages.length - 1}
                          onClick={() => movePage(idx, 1)}
                          className="p-1.5 rounded-lg hover:bg-stone-200 dark:hover:bg-zinc-800 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPages((prev) => prev.filter((x) => x.id !== p.id))}
                          className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          ['original', isEn ? 'Original' : 'Orijinal'],
                          ['enhance', isEn ? 'Crisp' : 'Netleştir'],
                          ['bw', isEn ? 'B&W Scan' : 'S/B Tara'],
                        ] as [ScanFilter, string][]
                      ).map(([fKey, fLabel]) => (
                        <button
                          key={fKey}
                          type="button"
                          onClick={() => updatePageTransform(p.id, fKey, p.rotation)}
                          className={`py-1 px-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                            p.filter === fKey
                              ? 'bg-red-600 text-white'
                              : 'bg-white dark:bg-zinc-800 text-stone-600 dark:text-zinc-300 border border-stone-200 dark:border-zinc-700'
                          }`}
                        >
                          {fLabel}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="p-5 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] space-y-4">
            <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
              {isEn ? 'Scanner Options' : 'Tarama Ayarları'}
            </h3>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-700 dark:text-zinc-300">
                {isEn ? 'Default Filter for New Scans' : 'Yeni Taramalar İçin Varsayılan Filtre'}
              </label>
              <select
                value={defaultFilter}
                onChange={(e) => setDefaultFilter(e.target.value as ScanFilter)}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-stone-900 dark:text-stone-100"
              >
                <option value="enhance">{isEn ? 'Document Enhance (Crisp)' : 'Belge Netleştir (Önerilen)'}</option>
                <option value="bw">{isEn ? 'Black & White Scan' : 'Siyah-Beyaz Tarama'}</option>
                <option value="original">{isEn ? 'Original Color' : 'Orijinal Renkli'}</option>
              </select>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-stone-700 dark:text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={addMargin}
                onChange={(e) => setAddMargin(e.target.checked)}
                className="mt-0.5 accent-red-600"
              />
              <span>
                {isEn ? 'Add neat A4 print margin around pages' : 'A4 sayfası etrafında baskı kenar boşluğu bırak'}
              </span>
            </label>

            <button
              type="button"
              disabled={busy || pages.length === 0}
              onClick={handleBuildPdf}
              className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              {isEn ? `Export A4 PDF (${pages.length})` : `A4 PDF Oluştur (${pages.length} Sayfa)`}
            </button>

            {doneSize !== null && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {isEn
                    ? `Scanned PDF ready (${formatBytes(doneSize)})`
                    : `Taranan PDF indirildi (${formatBytes(doneSize)})`}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </ToolLayout>
  )
}
