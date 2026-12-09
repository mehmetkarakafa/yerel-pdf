import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeftRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  FileCode2,
  FileText,
  Info,
  Languages,
  Loader2,
  Pause,
  Play,
  Printer,
  Square,
} from 'lucide-react'
import type * as pdfjsLib from 'pdfjs-dist'
import { ToolLayout } from '../components/ToolLayout'
import { Dropzone } from '../components/Dropzone'
import { useLang } from '../config/i18n'
import { loadPdfJsFromFile } from '../lib/pdfjs'
import { downloadBlob, downloadBytes, formatBytes, stripPdfExt } from '../lib/download'
import {
  getLanguageLabel,
  isRtlLanguage,
  SOURCE_LANGUAGES,
  TARGET_LANGUAGES,
  translateParagraphs,
  type CustomTranslateConfig,
  type TranslateProvider,
} from '../lib/translator'
import {
  buildTranslatedDocxBlob,
  buildTranslatedMarkdown,
  buildTranslatedPdfBytes,
  printTranslatedVectorPdf,
  type TranslatedPage,
  type TranslatedParagraph,
} from '../lib/translatedExport'
import type { ToolProps } from './types'

interface RawParagraph {
  text: string
  isHeading: boolean
}

function parsePageRanges(raw: string, totalPages: number, isEn: boolean): number[] {
  const trimmed = raw.trim()
  if (!trimmed) {
    return Array.from({ length: totalPages }, (_, i) => i + 1)
  }

  const chosen = new Set<number>()
  const segments = trimmed.split(',').map((s) => s.trim()).filter(Boolean)
  for (const seg of segments) {
    const mRange = /^(\d+)\s*-\s*(\d+)$/.exec(seg)
    if (mRange) {
      const a = Number(mRange[1])
      const b = Number(mRange[2])
      if (a < 1 || b > totalPages || a > b) {
        throw new Error(
          isEn
            ? `Invalid page range "${seg}" (must be between 1 and ${totalPages}).`
            : `Geçersiz sayfa aralığı "${seg}" (1 ile ${totalPages} arasında olmalıdır).`,
        )
      }
      for (let i = a; i <= b; i++) chosen.add(i)
      continue
    }

    const mSingle = /^(\d+)$/.exec(seg)
    if (mSingle) {
      const n = Number(mSingle[1])
      if (n < 1 || n > totalPages) {
        throw new Error(
          isEn
            ? `Page ${n} is out of bounds (1-${totalPages}).`
            : `${n}. sayfa geçerli aralık dışında (1-${totalPages}).`,
        )
      }
      chosen.add(n)
      continue
    }

    throw new Error(
      isEn
        ? `Invalid syntax "${seg}". Example: 1-10, 15, 20-30`
        : `Hatalı sayfa formatı "${seg}". Örnek: 1-10, 15, 20-30`,
    )
  }

  return Array.from(chosen).sort((a, b) => a - b)
}

async function extractPageParagraphs(
  page: pdfjsLib.PDFPageProxy,
): Promise<RawParagraph[]> {
  const content = await page.getTextContent()
  interface LineBucket {
    y: number
    avgH: number
    items: { x: number; str: string; w: number; h: number }[]
  }

  const buckets: LineBucket[] = []
  for (const raw of content.items) {
    if (!('str' in raw)) continue
    if (!raw.str) continue
    const x = raw.transform[4]
    const y = raw.transform[5]
    const h = Math.abs(raw.height || raw.transform[0] || 11)
    const w = Math.abs(raw.width || 0)

    let bucket = buckets.find((b) => Math.abs(b.y - y) <= 3.5)
    if (!bucket) {
      bucket = { y, avgH: h, items: [] }
      buckets.push(bucket)
    }
    bucket.items.push({ x, str: raw.str, w, h })
    bucket.avgH = Math.max(bucket.avgH, h)
  }

  buckets.sort((a, b) => b.y - a.y)

  const lines: { text: string; y: number; h: number; isHeading: boolean }[] = []
  for (const b of buckets) {
    b.items.sort((a, c) => a.x - c.x)
    let line = ''
    let prevEnd = -Infinity
    for (const it of b.items) {
      if (
        prevEnd > -Infinity &&
        it.x - prevEnd > 2.5 &&
        !line.endsWith(' ') &&
        !it.str.startsWith(' ')
      ) {
        line += ' '
      }
      line += it.str
      prevEnd = it.x + it.w
    }
    const clean = line.replace(/\s+/g, ' ').trim()
    if (!clean) continue
    lines.push({
      text: clean,
      y: b.y,
      h: b.avgH,
      isHeading: b.avgH >= 15 && clean.length <= 95,
    })
  }

  // Group wrapped visual lines into coherent paragraphs for better translation context
  const grouped: RawParagraph[] = []
  for (const ln of lines) {
    const prev = grouped[grouped.length - 1]
    const prevLine = lines[lines.indexOf(ln) - 1]
    const yGap = prevLine ? prevLine.y - ln.y : Infinity
    const maxLineGap = prevLine ? Math.max(20, prevLine.h * 1.75) : 0
    const endsHardSentence = prev ? /[.!?:…]$/.test(prev.text) && ln.text.length > 0 && prev.text.length > 180 : false

    if (
      prev &&
      !prev.isHeading &&
      !ln.isHeading &&
      yGap >= 0 &&
      yGap <= maxLineGap &&
      !endsHardSentence
    ) {
      if (prev.text.endsWith('-') && /^[a-zçğıöşü]/i.test(ln.text)) {
        prev.text = prev.text.slice(0, -1) + ln.text
      } else {
        prev.text = `${prev.text} ${ln.text}`
      }
    } else {
      grouped.push({ text: ln.text, isHeading: ln.isHeading })
    }
  }

  return grouped
}

const PREVIEW_PAGE_SIZE = 10

export function TranslatePdfTool({ tool, onBack }: ToolProps) {
  const { lang } = useLang()
  const isEn = lang === 'en'

  const sessionRef = useRef<{ doc: pdfjsLib.PDFDocumentProxy; dispose: () => void } | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const pausedRef = useRef(false)

  const [file, setFile] = useState<File | null>(null)
  const [totalPages, setTotalPages] = useState(0)
  const [sourceLang, setSourceLang] = useState('auto')
  const [targetLang, setTargetLang] = useState(() => (lang === 'en' ? 'en' : 'tr'))
  const [pageRangeInput, setPageRangeInput] = useState('')
  const [layout, setLayout] = useState<'translated' | 'bilingual'>('translated')
  const [ocrFallback, setOcrFallback] = useState(false)

  const [showAdvanced, setShowAdvanced] = useState(false)
  const [provider, setProvider] = useState<TranslateProvider>('auto')
  const [endpoint, setEndpoint] = useState('http://localhost:11434')
  const [apiKey, setApiKey] = useState('')
  const [model, setModel] = useState('llama3.2')
  const [paceMode, setPaceMode] = useState<'fast' | 'safe'>('fast')

  const [running, setRunning] = useState(false)
  const [paused, setPaused] = useState(false)
  const [currentIdx, setCurrentIdx] = useState(0)
  const [targetTotal, setTargetTotal] = useState(0)
  const [detectedSource, setDetectedSource] = useState<string | null>(null)
  const [elapsedSec, setElapsedSec] = useState(0)

  const [translatedPages, setTranslatedPages] = useState<TranslatedPage[]>([])
  const [previewSlice, setPreviewSlice] = useState(0)
  const [exportBusy, setExportBusy] = useState(false)
  const [exportProgress, setExportProgress] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
      sessionRef.current?.dispose()
      sessionRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!running || paused) return
    const t = setInterval(() => setElapsedSec((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [running, paused])

  const resetSession = () => {
    abortRef.current?.abort()
    abortRef.current = null
    pausedRef.current = false
    setPaused(false)
    setRunning(false)
    sessionRef.current?.dispose()
    sessionRef.current = null
    setFile(null)
    setTotalPages(0)
    setTranslatedPages([])
    setDetectedSource(null)
    setPreviewSlice(0)
    setCurrentIdx(0)
    setTargetTotal(0)
    setElapsedSec(0)
    setError(null)
  }

  const handleFile = async (files: File[]) => {
    const f = files[0]
    if (!f) return
    resetSession()
    try {
      const session = await loadPdfJsFromFile(f)
      sessionRef.current = session
      setFile(f)
      setTotalPages(session.doc.numPages)
    } catch {
      setError(
        isEn
          ? 'Could not open PDF file. Ensure it is valid and not password-locked (use Unlock PDF first).'
          : 'PDF dosyası açılamadı. Dosyanın geçerli ve şifresiz olduğundan emin olun.',
      )
    }
  }

  const waitIfPaused = async (signal: AbortSignal) => {
    while (pausedRef.current) {
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError')
      await new Promise((r) => setTimeout(r, 150))
    }
  }

  const handleStartTranslate = async () => {
    const session = sessionRef.current
    if (!session || !file) return
    setError(null)

    let pageNums: number[]
    try {
      pageNums = parsePageRanges(pageRangeInput, session.doc.numPages, isEn)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Invalid page range')
      return
    }

    const controller = new AbortController()
    abortRef.current = controller
    pausedRef.current = false
    setPaused(false)
    setRunning(true)
    setTranslatedPages([])
    setPreviewSlice(0)
    setCurrentIdx(0)
    setTargetTotal(pageNums.length)
    setDetectedSource(null)
    setElapsedSec(0)

    const config: CustomTranslateConfig = {
      provider,
      endpoint,
      apiKey,
      model,
    }

    let ocrWorker: Awaited<ReturnType<(typeof import('tesseract.js'))['createWorker']>> | null = null

    try {
      const delayMs = pageNums.length >= 80 || paceMode === 'safe' ? 320 : 120

      for (let i = 0; i < pageNums.length; i++) {
        if (controller.signal.aborted) break
        await waitIfPaused(controller.signal)

        const pNum = pageNums[i]
        setCurrentIdx(i + 1)

        const page = await session.doc.getPage(pNum)
        let rawParagraphs: RawParagraph[] = []
        let usedOcr = false

        try {
          rawParagraphs = await extractPageParagraphs(page)

          if (rawParagraphs.length === 0 && ocrFallback) {
            usedOcr = true
            const vp = page.getViewport({ scale: 1.6 })
            const ocrCanvas = document.createElement('canvas')
            ocrCanvas.width = Math.max(1, Math.floor(vp.width))
            ocrCanvas.height = Math.max(1, Math.floor(vp.height))
            const octx = ocrCanvas.getContext('2d')
            if (octx) {
              octx.fillStyle = '#FFFFFF'
              octx.fillRect(0, 0, ocrCanvas.width, ocrCanvas.height)
              await page.render({ canvasContext: octx, viewport: vp }).promise

              if (!ocrWorker) {
                const Tesseract = await import('tesseract.js')
                ocrWorker = await Tesseract.createWorker('tur+eng')
              }
              const res = await ocrWorker.recognize(ocrCanvas)
              const ocrLines = res.data.text
                .split(/\n{2,}/)
                .map((s) => s.replace(/\s+/g, ' ').trim())
                .filter(Boolean)
              rawParagraphs = ocrLines.map((t) => ({ text: t, isHeading: false }))
            }
          }
        } finally {
          page.cleanup()
        }

        let translatedStrings: string[] = []
        if (rawParagraphs.length > 0) {
          translatedStrings = await translateParagraphs(
            rawParagraphs.map((rp) => rp.text),
            {
              sourceLang,
              targetLang,
              config,
              delayMs,
              signal: controller.signal,
              waitIfPaused: () => waitIfPaused(controller.signal),
              onDetectedLang: (det) => setDetectedSource((prev) => prev || det),
            },
          )
        }

        const outParagraphs: TranslatedParagraph[] = rawParagraphs.map((rp, idx) => ({
          original: rp.text,
          translated: translatedStrings[idx] ?? rp.text,
          isHeading: rp.isHeading,
        }))

        const resultPage: TranslatedPage = {
          pageNumber: pNum,
          paragraphs: outParagraphs,
          ocrUsed: usedOcr,
          empty: outParagraphs.length === 0,
        }

        setTranslatedPages((prev) => [...prev, resultPage])
      }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) {
        setError(
          e instanceof Error
            ? e.message
            : isEn
              ? 'Translation interrupted due to network or engine error.'
              : 'Çeviri sırasında bağlantı veya servis hatası oluştu. Şimdiye kadar çevrilen sayfaları yine de indirebilirsiniz.',
        )
      }
    } finally {
      if (ocrWorker) {
        try {
          await ocrWorker.terminate()
        } catch {
          // ignore
        }
      }
      setRunning(false)
      setPaused(false)
      pausedRef.current = false
    }
  }

  const togglePause = () => {
    const next = !pausedRef.current
    pausedRef.current = next
    setPaused(next)
  }

  const handleStop = () => {
    abortRef.current?.abort()
  }

  const handleSwapLangs = () => {
    if (sourceLang === 'auto') {
      if (detectedSource && TARGET_LANGUAGES.some((l) => l.code === detectedSource)) {
        setSourceLang(targetLang)
        setTargetLang(detectedSource)
      }
      return
    }
    const prevSource = sourceLang
    setSourceLang(targetLang)
    setTargetLang(prevSource)
  }

  const rtl = isRtlLanguage(targetLang)

  const handleExportPdf = async () => {
    if (!file || translatedPages.length === 0) return
    setExportBusy(true)
    setError(null)
    setExportProgress('')
    try {
      const bytes = await buildTranslatedPdfBytes(translatedPages, {
        layout,
        rtl,
        isEn,
        onProgress: (done, total) =>
          setExportProgress(
            isEn ? `Rendering PDF sheet ${done} / ${total}...` : `PDF hazırlanıyor (${done} / ${total})...`,
          ),
      })
      downloadBytes(bytes, `${stripPdfExt(file.name)}_${targetLang}.pdf`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'PDF export error')
    } finally {
      setExportBusy(false)
      setExportProgress('')
    }
  }

  const handleExportDocx = async () => {
    if (!file || translatedPages.length === 0) return
    setExportBusy(true)
    setError(null)
    try {
      const blob = await buildTranslatedDocxBlob(translatedPages, {
        layout,
        rtl,
        isEn,
      })
      downloadBlob(blob, `${stripPdfExt(file.name)}_${targetLang}.docx`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Word export error')
    } finally {
      setExportBusy(false)
    }
  }

  const handleExportMarkdown = () => {
    if (!file || translatedPages.length === 0) return
    const md = buildTranslatedMarkdown(translatedPages, { layout, isEn })
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' })
    downloadBlob(blob, `${stripPdfExt(file.name)}_${targetLang}.md`)
  }

  const handlePrintVector = () => {
    if (!file || translatedPages.length === 0) return
    printTranslatedVectorPdf(translatedPages, {
      title: `${stripPdfExt(file.name)} (${targetLang.toUpperCase()})`,
      layout,
      rtl,
      isEn,
    })
  }

  const previewTotalSlices = Math.max(1, Math.ceil(translatedPages.length / PREVIEW_PAGE_SIZE))
  const visiblePreviewPages = useMemo(() => {
    const start = previewSlice * PREVIEW_PAGE_SIZE
    return translatedPages.slice(start, start + PREVIEW_PAGE_SIZE)
  }, [translatedPages, previewSlice])

  const progressPct = targetTotal > 0 ? Math.round((currentIdx / targetTotal) * 100) : 0

  return (
    <ToolLayout tool={tool} onBack={onBack} error={error} onDismissError={() => setError(null)}>
      <div className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 text-xs text-blue-900 dark:text-blue-200">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-blue-600 dark:text-blue-400" />
        <span>
          {isEn
            ? 'Your PDF never leaves your browser—only extracted text slices are translated. Works with files of any MB size or page count; set a local Ollama/LibreTranslate endpoint below for 100% air-gapped offline translation.'
            : 'PDF dosyanızın kendisi asla sunucuya yüklenmez; yalnızca sayfa metinleri parçalı olarak çevrilir. Dosya boyutu veya sayfa sayısı sınırı yoktur; dilerseniz Gelişmiş Ayarlardan yerel Ollama/LibreTranslate adresinizi girerek %100 çevrimdışı da çalıştırabilirsiniz.'}
        </span>
      </div>

      {!file ? (
        <Dropzone
          accept="application/pdf,.pdf"
          onFiles={handleFile}
          title={isEn ? 'Drop any PDF (no page or MB limit)' : 'Çevrilecek PDF dosyasını seçin (sayfa / MB sınırı yok)'}
          subtitle={
            isEn
              ? 'Streams huge PDFs safely inside browser memory without freezing. Translates into 30+ languages.'
              : 'Büyük ve çok sayfalı PDF’leri tarayıcı belleğini şişirmeden akışla okur ve istediğiniz dile çevirir.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left 2 columns: configuration, progress, windowed preview */}
          <div className="lg:col-span-2 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22]">
              <div className="flex items-center gap-3 min-w-0">
                <Languages className="w-5 h-5 text-violet-600 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-stone-900 dark:text-stone-100 truncate">
                    {file.name}
                  </p>
                  <p className="text-xs text-stone-500 dark:text-zinc-400">
                    {formatBytes(file.size)} · {totalPages} {isEn ? 'page(s)' : 'sayfa'}
                    {detectedSource &&
                      ` · ${isEn ? 'Detected:' : 'Algılanan:'} ${getLanguageLabel(detectedSource, isEn)}`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={running}
                onClick={resetSession}
                className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium text-stone-600 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-40 cursor-pointer"
              >
                {isEn ? 'Change PDF' : 'Farklı PDF Seç'}
              </button>
            </div>

            {/* Translation settings panel */}
            <div className="p-5 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-3 items-end">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-stone-700 dark:text-zinc-300">
                    {isEn ? 'Source Language' : 'Kaynak Dil'}
                  </label>
                  <select
                    disabled={running}
                    value={sourceLang}
                    onChange={(e) => setSourceLang(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-stone-900 dark:text-stone-100"
                  >
                    {SOURCE_LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {isEn ? l.labelEn : l.labelTr}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  disabled={running || (sourceLang === 'auto' && !detectedSource)}
                  onClick={handleSwapLangs}
                  title={isEn ? 'Swap languages' : 'Dilleri değiştir'}
                  className="p-2.5 rounded-xl border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-900 hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-40 text-stone-700 dark:text-zinc-200 cursor-pointer self-center sm:mb-0.5"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                </button>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-stone-700 dark:text-zinc-300">
                    {isEn ? 'Target Language' : 'Hedef Dil'}
                  </label>
                  <select
                    disabled={running}
                    value={targetLang}
                    onChange={(e) => setTargetLang(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-stone-900 dark:text-stone-100"
                  >
                    {TARGET_LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {isEn ? l.labelEn : l.labelTr}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-stone-700 dark:text-zinc-300">
                    {isEn ? 'Page Range (blank = All Pages)' : 'Sayfa Aralığı (boş = Tüm Sayfalar)'}
                  </label>
                  <input
                    type="text"
                    disabled={running}
                    value={pageRangeInput}
                    onChange={(e) => setPageRangeInput(e.target.value)}
                    placeholder={isEn ? `e.g. 1-${totalPages} or 1-10, 15` : `Örn: 1-${totalPages} veya 1-10, 15`}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-stone-900 dark:text-stone-100"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-stone-700 dark:text-zinc-300">
                    {isEn ? 'Output Layout' : 'Belge Düzeni'}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setLayout('translated')}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold cursor-pointer ${
                        layout === 'translated'
                          ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                          : 'border border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-300'
                      }`}
                    >
                      {isEn ? 'Translation Only' : 'Sadece Çeviri'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setLayout('bilingual')}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold cursor-pointer ${
                        layout === 'bilingual'
                          ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                          : 'border border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-300'
                      }`}
                    >
                      {isEn ? 'Bilingual (Side)' : 'Çift Dilli (Alt Alta)'}
                    </button>
                  </div>
                </div>
              </div>

              <label className="flex items-start gap-2.5 text-xs text-stone-700 dark:text-zinc-300 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  disabled={running}
                  checked={ocrFallback}
                  onChange={(e) => setOcrFallback(e.target.checked)}
                  className="mt-0.5 accent-red-600"
                />
                <span>
                  {isEn
                    ? 'Run offline OCR automatically on scanned pages that have no selectable text'
                    : 'Seçilebilir metin olmayan taranmış sayfalarda otomatik OCR kullan'}
                </span>
              </label>

              {/* Collapsible Advanced Settings */}
              <div className="border-t border-stone-100 dark:border-zinc-800 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 dark:text-zinc-300 hover:text-stone-900 dark:hover:text-white cursor-pointer"
                >
                  {showAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  {isEn ? 'Advanced Engine & Pacing Settings' : 'Gelişmiş Çeviri Motoru ve Hız Ayarları'}
                </button>

                {showAdvanced && (
                  <div className="mt-3 p-4 rounded-xl bg-stone-50 dark:bg-zinc-900/60 border border-stone-200 dark:border-zinc-800 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-stone-600 dark:text-zinc-400">
                          {isEn ? 'Translation Provider' : 'Çeviri Sağlayıcısı'}
                        </label>
                        <select
                          disabled={running}
                          value={provider}
                          onChange={(e) => setProvider(e.target.value as TranslateProvider)}
                          className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                        >
                          <option value="auto">
                            {isEn ? 'Free Built-in Engine (Default)' : 'Ücretsiz Yerleşik Motor (Varsayılan)'}
                          </option>
                          <option value="libre">LibreTranslate (Custom / Local)</option>
                          <option value="openai">Ollama / OpenAI-Compatible API</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-stone-600 dark:text-zinc-400">
                          {isEn ? 'Request Pacing' : 'Büyük PDF Hız Modu'}
                        </label>
                        <select
                          disabled={running}
                          value={paceMode}
                          onChange={(e) => setPaceMode(e.target.value as 'fast' | 'safe')}
                          className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                        >
                          <option value="fast">{isEn ? 'Fast (120ms delay)' : 'Hızlı (Standart)'}</option>
                          <option value="safe">{isEn ? 'Large PDF Safe (320ms)' : 'Dengeli (Çok Sayfalı Korumalı)'}</option>
                        </select>
                      </div>
                    </div>

                    {provider !== 'auto' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-stone-600 dark:text-zinc-400">
                            Endpoint URL
                          </label>
                          <input
                            type="text"
                            value={endpoint}
                            onChange={(e) => setEndpoint(e.target.value)}
                            placeholder={
                              provider === 'libre' ? 'https://libretranslate.com' : 'http://localhost:11434'
                            }
                            className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-stone-600 dark:text-zinc-400">
                            {provider === 'openai' ? 'Model' : 'API Key (Opsiyonel)'}
                          </label>
                          {provider === 'openai' ? (
                            <input
                              type="text"
                              value={model}
                              onChange={(e) => setModel(e.target.value)}
                              placeholder="llama3.2"
                              className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                            />
                          ) : (
                            <input
                              type="password"
                              value={apiKey}
                              onChange={(e) => setApiKey(e.target.value)}
                              placeholder="Opsiyonel"
                              className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                            />
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Action buttons + live progress */}
              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                {!running ? (
                  <button
                    type="button"
                    onClick={handleStartTranslate}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold transition-colors cursor-pointer"
                  >
                    <Languages className="w-4 h-4" />
                    {translatedPages.length > 0
                      ? isEn
                        ? 'Re-translate PDF'
                        : 'Yeniden Çevir'
                      : isEn
                        ? 'Start Translation'
                        : 'Çeviriyi Başlat'}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={togglePause}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold cursor-pointer"
                    >
                      {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                      {paused ? (isEn ? 'Resume' : 'Devam Et') : isEn ? 'Pause' : 'Duraklat'}
                    </button>
                    <button
                      type="button"
                      onClick={handleStop}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs sm:text-sm font-bold cursor-pointer"
                    >
                      <Square className="w-3.5 h-3.5" />
                      {isEn ? 'Stop (Keep Progress)' : 'Durdur (Kazanılanı Tut)'}
                    </button>
                  </>
                )}
              </div>

              {(running || targetTotal > 0) && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between text-xs text-stone-600 dark:text-zinc-300">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      {running && !paused && <Loader2 className="w-3.5 h-3.5 animate-spin text-red-600" />}
                      {running
                        ? paused
                          ? isEn
                            ? `Paused at page ${currentIdx} / ${targetTotal}`
                            : `Duraklatıldı (${currentIdx} / ${targetTotal}. sayfa)`
                          : isEn
                            ? `Translating page ${currentIdx} / ${targetTotal}...`
                            : `${currentIdx} / ${targetTotal}. sayfa çevriliyor...`
                        : isEn
                          ? `Completed: ${translatedPages.length} / ${targetTotal} page(s) translated`
                          : `Tamamlandı: ${translatedPages.length} / ${targetTotal} sayfa çevrildi`}
                    </span>
                    <span className="font-mono text-[11px] text-stone-500">
                      {progressPct}% · {elapsedSec}s
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-stone-100 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full bg-red-600 transition-all duration-300"
                      style={{ width: `${Math.min(100, progressPct)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Windowed Live Preview */}
            {translatedPages.length > 0 && (
              <div className="p-5 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-stone-100 dark:border-zinc-800">
                  <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                    {isEn
                      ? `Live Preview (${translatedPages.length} pages ready)`
                      : `Canlı Çeviri Önizleme (${translatedPages.length} sayfa hazır)`}
                  </h3>

                  {previewTotalSlices > 1 && (
                    <div className="flex items-center gap-1.5 text-xs">
                      <button
                        type="button"
                        disabled={previewSlice === 0}
                        onClick={() => setPreviewSlice((s) => Math.max(0, s - 1))}
                        className="p-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 disabled:opacity-30 cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-2 font-mono text-stone-600 dark:text-zinc-300">
                        {previewSlice + 1} / {previewTotalSlices}
                      </span>
                      <button
                        type="button"
                        disabled={previewSlice >= previewTotalSlices - 1}
                        onClick={() => setPreviewSlice((s) => Math.min(previewTotalSlices - 1, s + 1))}
                        className="p-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 disabled:opacity-30 cursor-pointer"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-6 max-h-[540px] overflow-y-auto pr-1">
                  {visiblePreviewPages.map((p) => (
                    <div
                      key={p.pageNumber}
                      className="space-y-2 pb-4 border-b last:border-b-0 border-stone-100 dark:border-zinc-800"
                    >
                      <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-stone-400">
                        <span>{isEn ? `Page ${p.pageNumber}` : `Sayfa ${p.pageNumber}`}</span>
                        {p.ocrUsed && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                            OCR
                          </span>
                        )}
                      </div>

                      {p.paragraphs.length === 0 ? (
                        <p className="text-xs italic text-stone-400">
                          {isEn ? 'No selectable text on this page.' : 'Bu sayfada metin bulunamadı.'}
                        </p>
                      ) : (
                        p.paragraphs.map((para, idx) => (
                          <div key={idx} className="space-y-1">
                            {layout === 'bilingual' && (
                              <p className="text-xs italic text-stone-500 dark:text-zinc-400 border-l-2 border-stone-300 dark:border-zinc-700 pl-2.5">
                                {para.original}
                              </p>
                            )}
                            <p
                              dir={rtl ? 'rtl' : 'ltr'}
                              className={
                                para.isHeading
                                  ? 'text-base font-bold text-stone-900 dark:text-stone-100'
                                  : 'text-sm text-stone-800 dark:text-zinc-200 leading-relaxed'
                              }
                            >
                              {para.translated}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right column: Export actions */}
          <div className="space-y-4">
            <div className="p-5 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] space-y-3">
              <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                {isEn ? 'Download Translated Document' : 'Çevrilen Belgeyi İndir'}
              </h3>

              <button
                type="button"
                disabled={translatedPages.length === 0 || exportBusy}
                onClick={handleExportPdf}
                className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-45 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {exportBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                {isEn ? 'Download PDF (.pdf)' : 'PDF İndir (.pdf)'}
              </button>

              {exportProgress && (
                <p className="text-[11px] text-center text-stone-500 dark:text-zinc-400">{exportProgress}</p>
              )}

              <button
                type="button"
                disabled={translatedPages.length === 0 || exportBusy}
                onClick={handleExportDocx}
                className="w-full py-2.5 rounded-xl border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-900 hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-45 text-stone-800 dark:text-stone-100 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <FileText className="w-4 h-4 text-blue-600" />
                {isEn ? 'Download Word (.docx)' : 'Word İndir (.docx)'}
              </button>

              <button
                type="button"
                disabled={translatedPages.length === 0 || exportBusy}
                onClick={handlePrintVector}
                className="w-full py-2.5 rounded-xl border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-900 hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-45 text-stone-800 dark:text-stone-100 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4 text-emerald-600" />
                {isEn ? 'Print Selectable Vector PDF' : 'Vektör PDF Yazdır / Kaydet'}
              </button>

              <button
                type="button"
                disabled={translatedPages.length === 0 || exportBusy}
                onClick={handleExportMarkdown}
                className="w-full py-2.5 rounded-xl border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-900 hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-45 text-stone-800 dark:text-stone-100 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <FileCode2 className="w-4 h-4 text-amber-600" />
                {isEn ? 'Download Markdown (.md)' : 'Markdown İndir (.md)'}
              </button>

              <div className="pt-2 border-t border-stone-100 dark:border-zinc-800 text-[11px] text-stone-500 dark:text-zinc-400 space-y-1">
                <p>
                  {isEn
                    ? '• Supports all Unicode scripts including Turkish, Arabic, Persian, Cyrillic, Japanese, Korean & Chinese.'
                    : '• Türkçe, İngilizce, Almanca, Arapça (sağdan sola), Rusça, Japonca dahil 31 dil ve tam Unicode destekler.'}
                </p>
                <p>
                  {isEn
                    ? '• Even if paused or stopped early, all finished pages export immediately.'
                    : '• Uzun belgelerde duraklatsanız bile o ana kadar çevrilen tüm sayfaları anında indirebilirsiniz.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </ToolLayout>
  )
}
