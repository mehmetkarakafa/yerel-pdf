import { useMemo, useState } from 'react'
import { Download, Loader2, Printer, Upload } from 'lucide-react'
import { ToolLayout } from '../components/ToolLayout'
import { htmlToPdfBytes, printHtmlAsVectorPdf, sanitizeHtml } from '../lib/htmlPdf'
import { downloadBytes } from '../lib/download'
import type { ToolProps } from './types'

const STARTER_MD = `# Toplantı Özeti & Proje Raporu

**Tarih:** 9 Aralık 2026  
**Hazırlayan:** YerelPDF Stüdyosu

## Öne Çıkan Kararlar
- Tüm belgeler **%100 cihaz içinde** işlenecek.
- Dosya boyutu ve günlük işlem limiti olmayacak.
- Çıktılar hem doğrudan indirilebilir hem de *vektör PDF* olarak yazdırılabilir.

| Özellik | Durum | Maliyet |
| :--- | :--- | :--- |
| Gizlilik | Sıfır Yükleme | Ücretsiz |
| Türkçe OCR | Aktif | Ücretsiz |
| Office Dönüşüm | Aktif | Ücretsiz |

> Not: Bu alanı düzenleyebilir veya kendi \`.md\` / \`.html\` dosyanızı yükleyebilirsiniz.`

const STARTER_HTML = `<h1>Örnek HTML Belgesi</h1>
<p>Buraya kendi <strong>HTML</strong> içeriğinizi yapıştırabilir veya dosya yükleyebilirsiniz.</p>
<ul>
  <li>Tamamen tarayıcı içi</li>
  <li>Türkçe karakter tam destekli: ş, ğ, ü, ö, ç, İ</li>
</ul>`

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function inlineMd(text: string): string {
  return escapeHtml(text)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2">$1</a>')
}

function markdownToHtml(md: string): string {
  const lines = md.replace(/\r\n/g, '\n').split('\n')
  const out: string[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()

    if (!trimmed) {
      i++
      continue
    }
    if (trimmed.startsWith('```')) {
      const codeLines: string[] = []
      i++
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(escapeHtml(lines[i]))
        i++
      }
      i++
      out.push(`<pre><code>${codeLines.join('\n')}</code></pre>`)
      continue
    }
    if (/^---+$/.test(trimmed)) {
      out.push('<hr/>')
      i++
      continue
    }
    const hMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed)
    if (hMatch) {
      const lvl = hMatch[1].length
      out.push(`<h${lvl}>${inlineMd(hMatch[2])}</h${lvl}>`)
      i++
      continue
    }
    if (trimmed.startsWith('>')) {
      out.push(`<blockquote><p>${inlineMd(trimmed.slice(1).trim())}</p></blockquote>`)
      i++
      continue
    }
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = []
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(`<li>${inlineMd(lines[i].trim().replace(/^[-*]\s+/, ''))}</li>`)
        i++
      }
      out.push(`<ul>${items.join('')}</ul>`)
      continue
    }
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = []
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(`<li>${inlineMd(lines[i].trim().replace(/^\d+\.\s+/, ''))}</li>`)
        i++
      }
      out.push(`<ol>${items.join('')}</ol>`)
      continue
    }
    if (trimmed.startsWith('|') && i + 1 < lines.length && /^\|[\s:|-]+\|?$/.test(lines[i + 1].trim())) {
      const parseRow = (r: string) =>
        r
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim())
      const headers = parseRow(trimmed)
      i += 2
      const bodyRows: string[][] = []
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        bodyRows.push(parseRow(lines[i]))
        i++
      }
      const thead = `<thead><tr>${headers.map((h) => `<th>${inlineMd(h)}</th>`).join('')}</tr></thead>`
      const tbody = `<tbody>${bodyRows
        .map((row) => `<tr>${row.map((c) => `<td>${inlineMd(c)}</td>`).join('')}</tr>`)
        .join('')}</tbody>`
      out.push(`<table>${thead}${tbody}</table>`)
      continue
    }

    out.push(`<p>${inlineMd(trimmed)}</p>`)
    i++
  }

  return out.join('\n')
}

export function HtmlToPdfTool({ tool, onBack }: ToolProps) {
  const [mode, setMode] = useState<'markdown' | 'html'>('markdown')
  const [source, setSource] = useState(STARTER_MD)
  const [filename, setFilename] = useState('belge')
  const [landscape, setLandscape] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const renderedHtml = useMemo(() => {
    return mode === 'markdown' ? markdownToHtml(source) : sanitizeHtml(source)
  }, [mode, source])

  const switchMode = (next: 'markdown' | 'html') => {
    setMode(next)
    if (next === 'html' && source === STARTER_MD) setSource(STARTER_HTML)
    else if (next === 'markdown' && source === STARTER_HTML) setSource(STARTER_MD)
  }

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (!f) return
    const text = await f.text()
    setFilename(f.name.replace(/\.(html|htm|md|markdown|txt)$/i, '') || 'belge')
    setMode(f.name.toLowerCase().endsWith('.html') || f.name.toLowerCase().endsWith('.htm') ? 'html' : 'markdown')
    setSource(text)
    e.target.value = ''
  }

  const handleDownloadPdf = async () => {
    if (!renderedHtml.trim()) return
    setBusy(true)
    setError(null)
    try {
      const bytes = await htmlToPdfBytes(renderedHtml, { landscape, fontSizePx: 13 })
      downloadBytes(bytes, `${filename}.pdf`)
    } catch {
      setError('PDF oluşturulurken hata oluştu.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <ToolLayout tool={tool} onBack={onBack} error={error} onDismissError={() => setError(null)}>
      <div className="space-y-4">
        <div className="p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => switchMode('markdown')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                mode === 'markdown'
                  ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                  : 'bg-stone-100 dark:bg-zinc-800'
              }`}
            >
              Markdown
            </button>
            <button
              type="button"
              onClick={() => switchMode('html')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                mode === 'html'
                  ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                  : 'bg-stone-100 dark:bg-zinc-800'
              }`}
            >
              HTML
            </button>

            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 dark:border-zinc-700 text-xs font-semibold cursor-pointer hover:bg-stone-100 dark:hover:bg-zinc-800">
              <Upload className="w-3.5 h-3.5 text-red-600" />
              .md / .html Yükle
              <input
                type="file"
                accept=".md,.markdown,.html,.htm,.txt"
                className="hidden"
                onChange={handleUpload}
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setLandscape(false)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                !landscape ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900' : 'bg-stone-100 dark:bg-zinc-800'
              }`}
            >
              Dikey A4
            </button>
            <button
              type="button"
              onClick={() => setLandscape(true)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                landscape ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900' : 'bg-stone-100 dark:bg-zinc-800'
              }`}
            >
              Yatay A4
            </button>

            <button
              type="button"
              onClick={() =>
                printHtmlAsVectorPdf(renderedHtml, { title: filename, landscape, fontSizePx: 13 })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-stone-200 dark:border-zinc-700 text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Vektör PDF Yazdır
            </button>
            <button
              type="button"
              disabled={busy || !renderedHtml.trim()}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold cursor-pointer"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              {busy ? 'Hazırlanıyor...' : 'Doğrudan PDF İndir'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
              {mode === 'markdown' ? 'Markdown Editörü' : 'HTML Kaynak Kodu'}
            </p>
            <textarea
              value={source}
              onChange={(e) => setSource(e.target.value)}
              rows={20}
              className="w-full p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] font-mono text-xs sm:text-sm text-stone-800 dark:text-zinc-200 focus:outline-none focus:border-red-500"
            />
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
              Canlı PDF Önizlemesi
            </p>
            <div className="h-[460px] overflow-auto p-6 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white text-stone-900 text-sm [&_h1]:text-xl [&_h1]:font-bold [&_h1]:mb-3 [&_h1]:border-b [&_h1]:border-stone-200 [&_h1]:pb-1.5 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:mt-4 [&_h2]:mb-2 [&_p]:mb-2.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_blockquote]:border-l-4 [&_blockquote]:border-red-600 [&_blockquote]:bg-stone-50 [&_blockquote]:px-3 [&_blockquote]:py-1 [&_table]:w-full [&_table]:border-collapse [&_th]:border [&_th]:border-stone-300 [&_th]:bg-stone-100 [&_th]:p-1.5 [&_td]:border [&_td]:border-stone-300 [&_td]:p-1.5 [&_code]:bg-stone-100 [&_code]:px-1 [&_code]:rounded">
              <div dangerouslySetInnerHTML={{ __html: renderedHtml }} />
            </div>
          </div>
        </div>
      </div>
    </ToolLayout>
  )
}
