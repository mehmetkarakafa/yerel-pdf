import { useEffect, useState } from 'react'
import { PDFDocument, degrees } from 'pdf-lib'
import { Download, IdCard, Loader2, RotateCw, Trash2 } from 'lucide-react'
import { ToolLayout } from '../components/ToolLayout'
import { Dropzone } from '../components/Dropzone'
import { downloadBytes } from '../lib/download'
import { renderTextToPngBytes } from '../lib/canvasText'
import type { ToolProps } from './types'

interface CardSide {
  file: File
  url: string
  rotation: number
}

async function processCardImage(
  url: string,
  rotation: number,
  grayscale: boolean,
): Promise<Uint8Array> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image()
    el.onload = () => resolve(el)
    el.onerror = () => reject(new Error('Görsel okunamadı'))
    el.src = url
  })

  const swap = rotation === 90 || rotation === 270
  const w = swap ? img.naturalHeight : img.naturalWidth
  const h = swap ? img.naturalWidth : img.naturalHeight

  // Cap max dimension for crisp yet fast A4 export
  const maxDim = 1800
  const scale = Math.min(1, maxDim / Math.max(w, h))
  const cw = Math.max(1, Math.round(w * scale))
  const ch = Math.max(1, Math.round(h * scale))

  const canvas = document.createElement('canvas')
  canvas.width = cw
  canvas.height = ch
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas bağlamı oluşturulamadı.')

  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, cw, ch)
  if (grayscale) {
    ctx.filter = 'grayscale(100%) contrast(118%) brightness(104%)'
  }

  ctx.translate(cw / 2, ch / 2)
  ctx.rotate((rotation * Math.PI) / 180)
  const drawW = swap ? ch : cw
  const drawH = swap ? cw : ch
  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH)

  const blob = await new Promise<Blob>((res, rej) =>
    canvas.toBlob((b) => (b ? res(b) : rej(new Error('JPEG dönüşüm hatası'))), 'image/jpeg', 0.92),
  )
  return new Uint8Array(await blob.arrayBuffer())
}

export function IdCardTool({ tool, onBack }: ToolProps) {
  const [front, setFront] = useState<CardSide | null>(null)
  const [back, setBack] = useState<CardSide | null>(null)
  const [grayscale, setGrayscale] = useState(false)
  const [addWatermark, setAddWatermark] = useState(true)
  const [watermarkText, setWatermarkText] = useState('SADECE BAŞVURU İÇİNDİR')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    return () => {
      if (front) URL.revokeObjectURL(front.url)
      if (back) URL.revokeObjectURL(back.url)
    }
  }, [front, back])

  const setSide = (side: 'front' | 'back', files: File[]) => {
    const f = files[0]
    if (!f) return
    if (!f.type.startsWith('image/')) {
      setError('Lütfen JPG, PNG veya WebP formatında bir kimlik/ehliyet fotoğrafı seçin.')
      return
    }
    setError(null)
    const item: CardSide = { file: f, url: URL.createObjectURL(f), rotation: 0 }
    if (side === 'front') {
      if (front) URL.revokeObjectURL(front.url)
      setFront(item)
    } else {
      if (back) URL.revokeObjectURL(back.url)
      setBack(item)
    }
  }

  const handleExport = async () => {
    if (!front && !back) return
    setBusy(true)
    setError(null)
    try {
      const doc = await PDFDocument.create()
      // A4 Portrait (595.28 x 841.89 pt)
      const pageW = 595.28
      const pageH = 841.89
      const page = doc.addPage([pageW, pageH])

      // Realistic enlarged ID-1 card slot width (~310 pt ≈ 109 mm for clean readability on A4)
      const slotW = 310
      const slotH = 196 // 1.586 ISO ID-1 aspect ratio

      const drawCard = async (card: CardSide, centerY: number) => {
        const jpgBytes = await processCardImage(card.url, card.rotation, grayscale)
        const embedded = await doc.embedJpg(jpgBytes)
        const scale = Math.min(slotW / embedded.width, slotH / embedded.height)
        const dw = embedded.width * scale
        const dh = embedded.height * scale
        page.drawImage(embedded, {
          x: (pageW - dw) / 2,
          y: centerY - dh / 2,
          width: dw,
          height: dh,
        })
      }

      if (front && back) {
        await drawCard(front, pageH * 0.67)
        await drawCard(back, pageH * 0.33)
      } else if (front) {
        await drawCard(front, pageH * 0.55)
      } else if (back) {
        await drawCard(back, pageH * 0.55)
      }

      if (addWatermark && watermarkText.trim()) {
        const stamp = await renderTextToPngBytes({
          text: watermarkText.trim(),
          fontSizePt: 22,
          colorHex: '#B91C1C',
          opacity: 0.24,
          bold: true,
        })
        const wmImg = await doc.embedPng(stamp.pngBytes)
        const positions = [pageH * 0.67, pageH * 0.33]
        for (const cy of positions) {
          page.drawImage(wmImg, {
            x: (pageW - stamp.widthPt) / 2 + 25,
            y: cy - stamp.heightPt / 2 - 45,
            width: stamp.widthPt,
            height: stamp.heightPt,
            rotate: degrees(18),
          })
        }
      }

      const bytes = await doc.save()
      downloadBytes(bytes, 'kimlik-on-arka-a4.pdf')
    } catch {
      setError('Kimlik PDF oluşturulurken bir hata oluştu.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <ToolLayout tool={tool} onBack={onBack} error={error} onDismissError={() => setError(null)}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <p className="text-sm font-semibold text-stone-800 dark:text-stone-100">1. Ön Yüz</p>
              {!front ? (
                <Dropzone
                  compact
                  accept="image/*"
                  onFiles={(f) => setSide('front', f)}
                  title="Ön Yüz Fotoğrafı"
                  subtitle="JPG, PNG veya WebP"
                  buttonLabel="Ön Yüz Seç"
                />
              ) : (
                <div className="rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] p-3 space-y-2">
                  <img
                    src={front.url}
                    alt="Ön Yüz"
                    style={{
                      transform: `rotate(${front.rotation}deg)`,
                      filter: grayscale ? 'grayscale(100%) contrast(118%)' : 'none',
                    }}
                    className="w-full h-40 object-contain rounded-lg bg-stone-100 dark:bg-zinc-900 transition-all"
                  />
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() =>
                        setFront((p) => (p ? { ...p, rotation: (p.rotation + 90) % 360 } : p))
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-lg bg-stone-100 dark:bg-zinc-800 cursor-pointer"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      Döndür
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        URL.revokeObjectURL(front.url)
                        setFront(null)
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-red-600 px-2 py-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Kaldır
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-sm font-semibold text-stone-800 dark:text-stone-100">2. Arka Yüz</p>
              {!back ? (
                <Dropzone
                  compact
                  accept="image/*"
                  onFiles={(f) => setSide('back', f)}
                  title="Arka Yüz Fotoğrafı"
                  subtitle="JPG, PNG veya WebP"
                  buttonLabel="Arka Yüz Seç"
                />
              ) : (
                <div className="rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] p-3 space-y-2">
                  <img
                    src={back.url}
                    alt="Arka Yüz"
                    style={{
                      transform: `rotate(${back.rotation}deg)`,
                      filter: grayscale ? 'grayscale(100%) contrast(118%)' : 'none',
                    }}
                    className="w-full h-40 object-contain rounded-lg bg-stone-100 dark:bg-zinc-900 transition-all"
                  />
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() =>
                        setBack((p) => (p ? { ...p, rotation: (p.rotation + 90) % 360 } : p))
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-lg bg-stone-100 dark:bg-zinc-800 cursor-pointer"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      Döndür
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        URL.revokeObjectURL(back.url)
                        setBack(null)
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-red-600 px-2 py-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Kaldır
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] space-y-3">
            <label className="flex items-center gap-2.5 text-sm font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={grayscale}
                onChange={(e) => setGrayscale(e.target.checked)}
                className="w-4 h-4 accent-red-600"
              />
              Siyah-Beyaz Fotokopi Modu (Netleştirilmiş)
            </label>

            <label className="flex items-center gap-2.5 text-sm font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={addWatermark}
                onChange={(e) => setAddWatermark(e.target.checked)}
                className="w-4 h-4 accent-red-600"
              />
              Güvenlik Filigranı Ekle (Tavsiye edilir)
            </label>

            {addWatermark && (
              <input
                type="text"
                value={watermarkText}
                onChange={(e) => setWatermarkText(e.target.value)}
                placeholder="Örn: SADECE BAŞVURU İÇİNDİR"
                className="w-full px-3.5 py-2 rounded-xl border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-900 text-sm"
              />
            )}
          </div>

          <button
            type="button"
            disabled={(!front && !back) || busy}
            onClick={handleExport}
            className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-45 text-white font-semibold text-sm cursor-pointer disabled:cursor-not-allowed"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            {busy ? 'A4 PDF Hazırlanıyor...' : 'Tek A4 PDF Olarak İndir'}
          </button>
        </div>

        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-stone-200 dark:border-zinc-800 bg-stone-100 dark:bg-zinc-900/60 p-5 flex flex-col items-center">
            <p className="text-xs font-semibold uppercase tracking-wide text-stone-500 dark:text-zinc-400 mb-3">
              Canlı A4 Önizleme
            </p>
            <div className="w-full max-w-[260px] aspect-[210/297] bg-white shadow-md rounded-md border border-stone-200 p-5 flex flex-col items-center justify-evenly relative overflow-hidden">
              {[front, back].map((side, i) => (
                <div
                  key={i}
                  className="w-[78%] aspect-[1.586/1] rounded-md border border-dashed border-stone-300 flex items-center justify-center overflow-hidden bg-stone-50 relative"
                >
                  {side ? (
                    <img
                      src={side.url}
                      alt={i === 0 ? 'Ön' : 'Arka'}
                      style={{
                        transform: `rotate(${side.rotation}deg)`,
                        filter: grayscale ? 'grayscale(100%) contrast(118%)' : 'none',
                      }}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <span className="flex flex-col items-center gap-1 text-[10px] text-stone-400">
                      <IdCard className="w-4 h-4" />
                      {i === 0 ? 'Ön Yüz' : 'Arka Yüz'}
                    </span>
                  )}
                  {addWatermark && side && watermarkText.trim() && (
                    <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <span className="-rotate-12 text-[9px] font-bold text-red-700/35 text-center px-1">
                        {watermarkText}
                      </span>
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </ToolLayout>
  )
}
