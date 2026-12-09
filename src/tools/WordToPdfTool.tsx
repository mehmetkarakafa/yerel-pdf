import { useState } from 'react'
import { Download, Loader2, Printer } from 'lucide-react'
import { ToolLayout } from '../components/ToolLayout'
import { Dropzone } from '../components/Dropzone'
import { htmlToPdfBytes, printHtmlAsVectorPdf, sanitizeHtml } from '../lib/htmlPdf'
import { downloadBytes } from '../lib/download'
import type { ToolProps } from './types'

export function WordToPdfTool({ tool, onBack }: ToolProps) {
  const [file, setFile] = useState<File | null>(null)
  const [html, setHtml] = useState('')
  const [notices, setNotices] = useState<string[]>([])
  const [landscape, setLandscape] = useState(false)
  const [fontSizePx, setFontSizePx] = useState(13)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFile = async (files: File[]) => {
    const f = files[0]
    if (!f) return
    if (!f.name.toLowerCase().endsWith('.docx')) {
      setError('Tarayıcı içi dönüştürme için lütfen .docx formatında bir Word belgesi seçin.')
      return
    }
    setLoading(true)
    setError(null)
    setNotices([])
    try {
      const mammoth = await import('mammoth')
      const arrayBuffer = await f.arrayBuffer()
      const res = await mammoth.convertToHtml({ arrayBuffer })
      setFile(f)
      setHtml(sanitizeHtml(res.value || '<p>(Belge boş görünüyor)</p>'))
      const warnList = res.messages
        .filter((m) => m.type === 'warning')
        .map((m) => m.message)
        .slice(0, 4)
      setNotices(warnList)
    } catch {
      setError('Word (.docx) dosyası okunamadı. Dosyanın geçerli ve şifresiz olduğundan emin olun.')
    } finally {
      setLoading(false)
    }
  }

  const handleDownloadPdf = async () => {
    if (!file || !html) return
    setBusy(true)
    setError(null)
    try {
      const bytes = await htmlToPdfBytes(html, { landscape, fontSizePx })
      downloadBytes(bytes, `${file.name.replace(/\.docx$/i, '')}.pdf`)
    } catch {
      setError('PDF oluşturulurken hata oluştu.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <ToolLayout tool={tool} onBack={onBack} error={error} onDismissError={() => setError(null)}>
      {!file && !loading ? (
        <Dropzone
          accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          onFiles={handleFile}
          title="PDF’e dönüştürülecek Word (.docx) belgesini seçin"
          subtitle="Başlıklar, tablolar, listeler ve görseller doğrudan tarayıcınızda işlenir"
          buttonLabel="Word (.docx) Seç"
        />
      ) : loading ? (
        <div className="p-14 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-red-600" />
          <p className="text-sm font-medium text-stone-600 dark:text-zinc-300">
            Word belgesi yerel olarak çözümleniyor...
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              <div>
                <p className="text-sm font-semibold">{file?.name}</p>
                <p className="text-xs text-stone-500">Önizleme hazır</p>
              </div>

              <div className="flex items-center gap-1.5 text-xs">
                <span className="font-semibold text-stone-500">Yön:</span>
                <button
                  type="button"
                  onClick={() => setLandscape(false)}
                  className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                    !landscape ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900' : 'bg-stone-100 dark:bg-zinc-800'
                  }`}
                >
                  Dikey A4
                </button>
                <button
                  type="button"
                  onClick={() => setLandscape(true)}
                  className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                    landscape ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900' : 'bg-stone-100 dark:bg-zinc-800'
                  }`}
                >
                  Yatay A4
                </button>
              </div>

              <div className="flex items-center gap-1.5 text-xs">
                <span className="font-semibold text-stone-500">Yazı:</span>
                {[11, 13, 15].map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setFontSizePx(sz)}
                    className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                      fontSizePx === sz ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900' : 'bg-stone-100 dark:bg-zinc-800'
                    }`}
                  >
                    {sz}px
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setFile(null)
                  setHtml('')
                }}
                className="px-3 py-2 rounded-xl border border-stone-200 dark:border-zinc-700 text-xs font-semibold cursor-pointer"
              >
                Yeni Dosya
              </button>
              <button
                type="button"
                onClick={() =>
                  printHtmlAsVectorPdf(html, {
                    title: file?.name.replace(/\.docx$/i, '') || 'Belge',
                    landscape,
                    fontSizePx,
                  })
                }
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm font-semibold hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Vektör PDF Yazdır
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleDownloadPdf}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold cursor-pointer"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                {busy ? 'Oluşturuluyor...' : 'Doğrudan PDF İndir'}
              </button>
            </div>
          </div>

          {notices.length > 0 && (
            <div className="p-3.5 rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-800 dark:text-amber-200">
              <strong>Dönüşüm Notları:</strong> {notices.join(' · ')}
            </div>
          )}

          <div className="rounded-2xl border border-stone-200 dark:border-zinc-800 bg-stone-100 dark:bg-zinc-900/60 p-4 sm:p-8 overflow-auto">
            <div
              style={{ fontSize: `${fontSizePx}px`, maxWidth: landscape ? '980px' : '740px' }}
              className="mx-auto bg-white text-stone-900 p-8 sm:p-12 rounded-lg shadow-sm border border-stone-200 prose prose-sm max-w-none [&_table]:w-full [&_table]:border-collapse [&_th]:border [&_th]:border-stone-300 [&_th]:bg-stone-100 [&_th]:p-2 [&_td]:border [&_td]:border-stone-300 [&_td]:p-2 [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:mb-3 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:mt-5 [&_h2]:mb-2 [&_p]:mb-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          </div>
        </div>
      )}
    </ToolLayout>
  )
}
