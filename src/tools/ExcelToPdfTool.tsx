import { useMemo, useState } from 'react'
import { Download, Loader2, Printer } from 'lucide-react'
import { ToolLayout } from '../components/ToolLayout'
import { Dropzone } from '../components/Dropzone'
import { htmlToPdfBytes, printHtmlAsVectorPdf, sanitizeHtml } from '../lib/htmlPdf'
import { downloadBytes } from '../lib/download'
import type { ToolProps } from './types'

interface ParsedSheet {
  name: string
  html: string
}

export function ExcelToPdfTool({ tool, onBack }: ToolProps) {
  const [file, setFile] = useState<File | null>(null)
  const [sheets, setSheets] = useState<ParsedSheet[]>([])
  const [selectedIdx, setSelectedIdx] = useState<number | 'all'>(0)
  const [landscape, setLandscape] = useState(true)
  const [fontSizePx, setFontSizePx] = useState(11)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFile = async (files: File[]) => {
    const f = files[0]
    if (!f) return
    setLoading(true)
    setError(null)
    try {
      const XLSX = await import('xlsx')
      const bytes = new Uint8Array(await f.arrayBuffer())
      const wb = XLSX.read(bytes, { type: 'array' })
      const parsed: ParsedSheet[] = wb.SheetNames.map((name) => {
        const ws = wb.Sheets[name]
        const rawHtml = XLSX.utils.sheet_to_html(ws, { editable: false })
        return { name, html: sanitizeHtml(rawHtml) }
      })
      if (parsed.length === 0) {
        setError('Dosyada okunabilir çalışma sayfası bulunamadı.')
        return
      }
      setFile(f)
      setSheets(parsed)
      setSelectedIdx(0)
    } catch {
      setError('Excel / CSV dosyası okunamadı.')
    } finally {
      setLoading(false)
    }
  }

  const combinedHtml = useMemo(() => {
    if (sheets.length === 0) return ''
    if (selectedIdx === 'all') {
      return sheets.map((s) => `<h2>${s.name}</h2>${s.html}`).join('<hr/>')
    }
    const target = sheets[selectedIdx]
    return target ? `<h2>${target.name}</h2>${target.html}` : ''
  }, [sheets, selectedIdx])

  const handleDownloadPdf = async () => {
    if (!file || !combinedHtml) return
    setBusy(true)
    setError(null)
    try {
      const bytes = await htmlToPdfBytes(combinedHtml, { landscape, fontSizePx })
      downloadBytes(bytes, `${file.name.replace(/\.(xlsx|xls|csv)$/i, '')}.pdf`)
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
          accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
          onFiles={handleFile}
          title="PDF’e dönüştürülecek Excel veya CSV dosyasını seçin"
          subtitle="XLSX, XLS ve CSV tabloları doğrudan tarayıcınızda işlenir"
          buttonLabel="Excel / CSV Seç"
        />
      ) : loading ? (
        <div className="p-14 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-red-600" />
          <p className="text-sm font-medium text-stone-600 dark:text-zinc-300">
            Tablo sayfaları okunuyor...
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">{file?.name}</p>
                <p className="text-xs text-stone-500">{sheets.length} çalışma sayfası bulundu</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFile(null)
                    setSheets([])
                  }}
                  className="px-3 py-2 rounded-xl border border-stone-200 dark:border-zinc-700 text-xs font-semibold cursor-pointer"
                >
                  Yeni Dosya
                </button>
                <button
                  type="button"
                  onClick={() =>
                    printHtmlAsVectorPdf(combinedHtml, {
                      title: file?.name.replace(/\.(xlsx|xls|csv)$/i, '') || 'Tablo',
                      landscape,
                      fontSizePx,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm font-semibold cursor-pointer"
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

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-stone-100 dark:border-zinc-800">
              <div className="flex flex-wrap gap-1.5">
                {sheets.map((s, idx) => (
                  <button
                    key={s.name}
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      selectedIdx === idx
                        ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                        : 'bg-stone-100 dark:bg-zinc-800'
                    }`}
                  >
                    {s.name}
                  </button>
                ))}
                {sheets.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setSelectedIdx('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      selectedIdx === 'all'
                        ? 'bg-red-600 text-white'
                        : 'bg-stone-100 dark:bg-zinc-800'
                    }`}
                  >
                    Tüm Sayfalar
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setLandscape(true)}
                    className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                      landscape ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900' : 'bg-stone-100 dark:bg-zinc-800'
                    }`}
                  >
                    Yatay A4
                  </button>
                  <button
                    type="button"
                    onClick={() => setLandscape(false)}
                    className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                      !landscape ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900' : 'bg-stone-100 dark:bg-zinc-800'
                    }`}
                  >
                    Dikey A4
                  </button>
                </div>

                <div className="flex items-center gap-1">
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
            </div>
          </div>

          <div className="rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white p-5 overflow-auto max-h-[600px]">
            <div
              style={{ fontSize: `${fontSizePx}px` }}
              className="text-stone-900 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:mb-3 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-stone-300 [&_td]:px-2.5 [&_td]:py-1.5 [&_tr:first-child_td]:bg-stone-100 [&_tr:first-child_td]:font-semibold [&_tr:nth-child(even)_td]:bg-stone-50"
              dangerouslySetInnerHTML={{ __html: combinedHtml }}
            />
          </div>
        </div>
      )}
    </ToolLayout>
  )
}
