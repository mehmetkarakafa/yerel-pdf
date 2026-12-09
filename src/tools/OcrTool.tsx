import { useMemo, useState } from 'react'
import { PDFDocument } from 'pdf-lib'
import { Check, Copy, Download, Loader2, ScanText } from 'lucide-react'
import { ToolLayout } from '../components/ToolLayout'
import { Dropzone } from '../components/Dropzone'
import { loadPdfJsDocument } from '../lib/pdfjs'
import { downloadBlob, downloadBytes, stripPdfExt } from '../lib/download'
import type { ToolProps } from './types'

type OcrLang = 'tur' | 'eng' | 'tur+eng'

export function OcrTool({ tool, onBack }: ToolProps) {
  const [file, setFile] = useState<File | null>(null)
  const [lang, setLang] = useState<OcrLang>('tur')
  const [busy, setBusy] = useState(false)
  const [progressText, setProgressText] = useState('')
  const [progressPct, setProgressPct] = useState(0)
  const [ocrText, setOcrText] = useState('')
  const [searchablePdfBytes, setSearchablePdfBytes] = useState<Uint8Array | null>(null)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFile = async (files: File[]) => {
    const f = files[0]
    if (!f) return
    setFile(f)
    setError(null)
    setOcrText('')
    setSearchablePdfBytes(null)
    setProgressPct(0)
    setProgressText('')
  }

  const runOcr = async () => {
    if (!file) return
    setBusy(true)
    setError(null)
    setOcrText('')
    setSearchablePdfBytes(null)
    setProgressPct(0)
    setProgressText('OCR motoru hazırlanıyor (ilk seferde dil paketi indirilir ve önbelleğe alınır)...')

    let worker: Awaited<ReturnType<(typeof import('tesseract.js'))['createWorker']>> | null = null
    try {
      const Tesseract = await import('tesseract.js')
      let currentPageIdx = 1
      let totalPages = 1

      worker = await Tesseract.createWorker(lang, 1, {
        logger: (m) => {
          if (m.status === 'recognizing text') {
            const p = Math.round(m.progress * 100)
            setProgressPct(p)
            setProgressText(`Sayfa ${currentPageIdx}/${totalPages} taranıyor... (%${p})`)
          } else if (m.status) {
            setProgressText(`Hazırlanıyor: ${m.status}...`)
          }
        },
      })

      const isPdf = file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf'
      const mergedPdf = await PDFDocument.create()
      let hasPdfOutput = true
      const texts: string[] = []

      if (isPdf) {
        const bytes = new Uint8Array(await file.arrayBuffer())
        const jsDoc = await loadPdfJsDocument(bytes)
        totalPages = jsDoc.numPages

        for (let p = 1; p <= totalPages; p++) {
          currentPageIdx = p
          setProgressPct(0)
          setProgressText(`Sayfa ${p}/${totalPages} hazırlanıyor...`)
          const page = await jsDoc.getPage(p)
          const vp = page.getViewport({ scale: 2.0 })
          const canvas = document.createElement('canvas')
          canvas.width = Math.max(1, Math.floor(vp.width))
          canvas.height = Math.max(1, Math.floor(vp.height))
          const ctx = canvas.getContext('2d')!
          ctx.fillStyle = '#FFFFFF'
          ctx.fillRect(0, 0, canvas.width, canvas.height)
          await page.render({ canvasContext: ctx, viewport: vp }).promise

          const res = await worker.recognize(canvas, {}, { text: true, pdf: true })
          texts.push(`--- Sayfa ${p} ---\n${res.data.text.trim()}`)
          if (res.data.pdf && res.data.pdf.length > 0) {
            const pagePdf = await PDFDocument.load(new Uint8Array(res.data.pdf))
            const [copied] = await mergedPdf.copyPages(pagePdf, [0])
            mergedPdf.addPage(copied)
          } else {
            hasPdfOutput = false
          }
        }
      } else {
        totalPages = 1
        currentPageIdx = 1
        const res = await worker.recognize(file, {}, { text: true, pdf: true })
        texts.push(res.data.text.trim())
        if (res.data.pdf && res.data.pdf.length > 0) {
          const pagePdf = await PDFDocument.load(new Uint8Array(res.data.pdf))
          const [copied] = await mergedPdf.copyPages(pagePdf, [0])
          mergedPdf.addPage(copied)
        } else {
          hasPdfOutput = false
        }
      }

      setOcrText(texts.join('\n\n'))
      if (hasPdfOutput && mergedPdf.getPageCount() > 0) {
        setSearchablePdfBytes(await mergedPdf.save())
      }
      setProgressPct(100)
      setProgressText('OCR taraması tamamlandı!')
    } catch {
      setError(
        'OCR işlemi başarısız oldu. İlk kullanımda dil paketi indirilebilmesi için internet bağlantısı gerekir; sonrasında çevrimdışı çalışır.',
      )
    } finally {
      if (worker) {
        await worker.terminate().catch(() => {})
      }
      setBusy(false)
    }
  }

  const stats = useMemo(() => {
    const chars = ocrText.length
    const words = ocrText.trim() ? ocrText.trim().split(/\s+/).length : 0
    return { chars, words }
  }, [ocrText])

  const copyText = async () => {
    await navigator.clipboard.writeText(ocrText)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <ToolLayout tool={tool} onBack={onBack} error={error} onDismissError={() => setError(null)}>
      {!file ? (
        <Dropzone
          accept=".pdf,application/pdf,image/jpeg,image/png,image/webp"
          onFiles={handleFile}
          title="Metin tanınacak taranmış PDF veya fotoğrafı seçin"
          subtitle="Türkçe ve İngilizce OCR tamamen tarayıcınızda (Tesseract WASM) çalışır"
          buttonLabel="PDF veya Görsel Seç"
        />
      ) : (
        <div className="space-y-5">
          <div className="p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold">{file.name}</p>
              <p className="text-xs text-stone-500">Dil paketi bir kez önbelleğe alındıktan sonra çevrimdışı da çalışır.</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  ['tur', 'Türkçe'],
                  ['eng', 'İngilizce'],
                  ['tur+eng', 'Türkçe + İngilizce'],
                ] as const
              ).map(([code, lbl]) => (
                <button
                  key={code}
                  type="button"
                  disabled={busy}
                  onClick={() => setLang(code)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    lang === code
                      ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                      : 'bg-stone-100 dark:bg-zinc-800'
                  }`}
                >
                  {lbl}
                </button>
              ))}
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setFile(null)
                  setOcrText('')
                  setSearchablePdfBytes(null)
                }}
                className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-semibold cursor-pointer"
              >
                Yeni Dosya
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={runOcr}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-55 text-white font-semibold text-sm cursor-pointer"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ScanText className="w-4 h-4" />}
              {busy ? 'Taranıyor...' : 'OCR Başlat ve Metni Çıkar'}
            </button>

            {searchablePdfBytes && (
              <button
                type="button"
                onClick={() =>
                  downloadBytes(
                    searchablePdfBytes,
                    `${stripPdfExt(file.name).replace(/\.[^.]+$/, '')}-ocr-aranabilir.pdf`,
                  )
                }
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Aranabilir PDF İndir
              </button>
            )}
          </div>

          {(busy || progressText) && (
            <div className="p-4 rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-stone-600 dark:text-zinc-300">
                <span>{progressText}</span>
                <span>%{progressPct}</span>
              </div>
              <div className="w-full h-2 rounded-full bg-stone-100 dark:bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-red-600 transition-all duration-200"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}

          {ocrText && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-stone-500">
                  {stats.words.toLocaleString('tr-TR')} kelime · {stats.chars.toLocaleString('tr-TR')} karakter
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={copyText}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-semibold cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Kopyalandı' : 'Metni Kopyala'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadBlob(
                        new Blob([ocrText], { type: 'text/plain;charset=utf-8' }),
                        `${stripPdfExt(file.name).replace(/\.[^.]+$/, '')}-ocr.txt`,
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    .txt İndir
                  </button>
                </div>
              </div>

              <textarea
                value={ocrText}
                onChange={(e) => setOcrText(e.target.value)}
                rows={14}
                className="w-full p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] text-sm text-stone-800 dark:text-zinc-200 focus:outline-none focus:border-red-500"
              />
            </div>
          )}
        </div>
      )}
    </ToolLayout>
  )
}
