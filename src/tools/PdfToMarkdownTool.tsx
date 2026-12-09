import { useMemo, useState } from 'react'
import { Check, Copy, Download, Loader2 } from 'lucide-react'
import { ToolLayout } from '../components/ToolLayout'
import { Dropzone } from '../components/Dropzone'
import { loadPdfJsDocument } from '../lib/pdfjs'
import { downloadBlob, stripPdfExt } from '../lib/download'
import type { ToolProps } from './types'

interface TextItemLike {
  str: string
  transform: number[]
  hasEOL?: boolean
}

export function PdfToMarkdownTool({ tool, onBack }: ToolProps) {
  const [file, setFile] = useState<File | null>(null)
  const [markdown, setMarkdown] = useState('')
  const [pageCount, setPageCount] = useState(0)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFile = async (files: File[]) => {
    const f = files[0]
    if (!f) return
    setBusy(true)
    setError(null)
    setMarkdown('')
    try {
      const bytes = new Uint8Array(await f.arrayBuffer())
      const doc = await loadPdfJsDocument(bytes)
      setFile(f)
      setPageCount(doc.numPages)

      const sections: string[] = []
      for (let p = 1; p <= doc.numPages; p++) {
        const page = await doc.getPage(p)
        const content = await page.getTextContent()
        const items = content.items as unknown as TextItemLike[]

        // Estimate median body font height to detect headings
        const heights = items
          .map((it) => Math.abs(it.transform?.[0] || 0))
          .filter((h) => h > 2)
          .sort((a, b) => a - b)
        const medianH = heights.length ? heights[Math.floor(heights.length / 2)] : 12

        const lines: { text: string; maxH: number }[] = []
        let currentLine = ''
        let currentMaxH = 0
        let lastY: number | null = null

        for (const it of items) {
          const y = Math.round(it.transform?.[5] ?? 0)
          const h = Math.abs(it.transform?.[0] || 0)
          if (lastY !== null && Math.abs(y - lastY) > 4 && currentLine.trim()) {
            lines.push({ text: currentLine.trim(), maxH: currentMaxH })
            currentLine = ''
            currentMaxH = 0
          }
          currentLine += (currentLine && !currentLine.endsWith(' ') ? ' ' : '') + it.str
          if (h > currentMaxH) currentMaxH = h
          lastY = y
          if (it.hasEOL && currentLine.trim()) {
            lines.push({ text: currentLine.trim(), maxH: currentMaxH })
            currentLine = ''
            currentMaxH = 0
            lastY = null
          }
        }
        if (currentLine.trim()) {
          lines.push({ text: currentLine.trim(), maxH: currentMaxH })
        }

        const formatted = lines.map((ln) => {
          if (ln.maxH >= medianH * 1.45 && ln.text.length < 120) return `## ${ln.text}`
          if (ln.maxH >= medianH * 1.22 && ln.text.length < 100) return `### ${ln.text}`
          return ln.text
        })

        sections.push(`<!-- Sayfa ${p} -->\n${formatted.join('\n\n')}`)
      }

      setMarkdown(sections.join('\n\n---\n\n'))
    } catch {
      setError('PDF metni çıkarılamadı.')
    } finally {
      setBusy(false)
    }
  }

  const stats = useMemo(() => {
    const chars = markdown.length
    const words = markdown.trim() ? markdown.trim().split(/\s+/).length : 0
    const tokens = Math.ceil(chars / 4)
    return { chars, words, tokens }
  }, [markdown])

  const copyMarkdown = async () => {
    await navigator.clipboard.writeText(markdown)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const downloadMd = () => {
    if (!file) return
    downloadBlob(
      new Blob([markdown], { type: 'text/markdown;charset=utf-8' }),
      `${stripPdfExt(file.name)}.md`,
    )
  }

  return (
    <ToolLayout tool={tool} onBack={onBack} error={error} onDismissError={() => setError(null)}>
      {!file && !busy ? (
        <Dropzone
          accept=".pdf,application/pdf"
          onFiles={handleFile}
          title="Markdown’a dönüştürülecek PDF’i seçin"
          subtitle="ChatGPT, Claude ve Gemini için temiz metin & token tahmini"
          buttonLabel="PDF Dosyası Seç"
        />
      ) : busy ? (
        <div className="p-14 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-red-600" />
          <p className="text-sm font-medium text-stone-600 dark:text-zinc-300">
            Metin ve başlık yapısı çıkarılıyor...
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs sm:text-sm text-stone-600 dark:text-zinc-300 flex flex-wrap items-center gap-3">
              <strong className="text-stone-900 dark:text-stone-100">{file?.name}</strong>
              <span>{pageCount} sayfa</span>
              <span>· {stats.words.toLocaleString('tr-TR')} kelime</span>
              <span className="px-2 py-0.5 rounded-full bg-stone-100 dark:bg-zinc-800 font-semibold">
                ~{stats.tokens.toLocaleString('tr-TR')} LLM token
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={copyMarkdown}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200 dark:border-zinc-700 text-xs sm:text-sm font-semibold hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Kopyalandı' : 'Kopyala'}
              </button>
              <button
                type="button"
                onClick={downloadMd}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-semibold cursor-pointer"
              >
                <Download className="w-4 h-4" />
                .md İndir
              </button>
              <button
                type="button"
                onClick={() => {
                  setFile(null)
                  setMarkdown('')
                }}
                className="px-3 py-2 rounded-xl border border-stone-200 dark:border-zinc-700 text-xs font-semibold cursor-pointer"
              >
                Yeni Dosya
              </button>
            </div>
          </div>

          <textarea
            value={markdown}
            onChange={(e) => setMarkdown(e.target.value)}
            rows={18}
            className="w-full p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] font-mono text-xs sm:text-sm text-stone-800 dark:text-zinc-200 focus:outline-none focus:border-red-500"
          />
        </div>
      )}
    </ToolLayout>
  )
}
