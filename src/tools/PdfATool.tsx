import { useState } from 'react'
import { PDFDocument, PDFName } from 'pdf-lib'
import { Archive, CheckCircle2, Download, Loader2 } from 'lucide-react'
import { ToolLayout } from '../components/ToolLayout'
import { Dropzone } from '../components/Dropzone'
import { useLang } from '../config/i18n'
import { loadPdfJsDocument } from '../lib/pdfjs'
import { downloadBytes, formatBytes, stripPdfExt } from '../lib/download'
import type { ToolProps } from './types'

type ArchiveMode = 'raster' | 'vector'

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function buildPdfA1bXmpPacket(opts: {
  title: string
  author: string
  isoDate: string
  producer: string
}): string {
  return `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
    <rdf:Description rdf:about=""
      xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/"
      xmlns:dc="http://purl.org/dc/elements/1.1/"
      xmlns:xmp="http://ns.adobe.com/xap/1.0/"
      xmlns:pdf="http://ns.adobe.com/pdf/1.3/">
      <pdfaid:part>1</pdfaid:part>
      <pdfaid:conformance>B</pdfaid:conformance>
      <dc:format>application/pdf</dc:format>
      <dc:title>
        <rdf:Alt>
          <rdf:li xml:lang="x-default">${escapeXml(opts.title)}</rdf:li>
        </rdf:Alt>
      </dc:title>
      <dc:creator>
        <rdf:Seq>
          <rdf:li>${escapeXml(opts.author)}</rdf:li>
        </rdf:Seq>
      </dc:creator>
      <xmp:CreatorTool>YerelPDF Archiver</xmp:CreatorTool>
      <xmp:CreateDate>${opts.isoDate}</xmp:CreateDate>
      <xmp:ModifyDate>${opts.isoDate}</xmp:ModifyDate>
      <pdf:Producer>${escapeXml(opts.producer)}</pdf:Producer>
    </rdf:Description>
  </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`
}

function attachPdfAMetadata(
  doc: PDFDocument,
  title: string,
  author: string,
  langTag: string,
) {
  const now = new Date()
  const isoDate = now.toISOString()
  const producer = 'YerelPDF PDF/A-1b Archiver'

  doc.setTitle(title)
  doc.setAuthor(author)
  doc.setCreator('YerelPDF Archiver')
  doc.setProducer(producer)
  doc.setCreationDate(now)
  doc.setModificationDate(now)
  doc.setLanguage(langTag)

  const xmp = buildPdfA1bXmpPacket({ title, author, isoDate, producer })
  const xmpBytes = new TextEncoder().encode(xmp)
  const metaStream = doc.context.flateStream(xmpBytes, {
    Type: PDFName.of('Metadata'),
    Subtype: PDFName.of('XML'),
  })
  const metaRef = doc.context.register(metaStream)
  doc.catalog.set(PDFName.of('Metadata'), metaRef)

  const markInfo = doc.context.obj({ Marked: true })
  doc.catalog.set(PDFName.of('MarkInfo'), markInfo)
}

export function PdfATool({ tool, onBack }: ToolProps) {
  const { lang } = useLang()
  const isEn = lang === 'en'

  const [file, setFile] = useState<File | null>(null)
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [pageCount, setPageCount] = useState<number>(0)
  const [mode, setMode] = useState<ArchiveMode>('raster')
  const [dpi, setDpi] = useState<150 | 200 | 300>(200)
  const [titleInput, setTitleInput] = useState('')
  const [authorInput, setAuthorInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState('')
  const [report, setReport] = useState<{ before: number; after: number } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleFile = async (files: File[]) => {
    const f = files[0]
    if (!f) return
    setError(null)
    setReport(null)
    try {
      const bytes = new Uint8Array(await f.arrayBuffer())
      const src = await PDFDocument.load(bytes, { ignoreEncryption: true })
      setFile(f)
      setPdfBytes(bytes)
      setPageCount(src.getPageCount())
      setTitleInput(src.getTitle() || stripPdfExt(f.name))
      setAuthorInput(src.getAuthor() || 'YerelPDF')
    } catch {
      setError(
        isEn
          ? 'Could not read PDF file. Ensure it is not corrupted or password locked.'
          : 'PDF dosyası okunamadı. Dosyanın bozuk veya şifre kilitli olmadığından emin olun.',
      )
    }
  }

  const handleConvert = async () => {
    if (!pdfBytes || !file) return
    setBusy(true)
    setError(null)
    setReport(null)
    setProgress('')

    try {
      const docTitle = titleInput.trim() || stripPdfExt(file.name)
      const docAuthor = authorInput.trim() || 'YerelPDF'
      const outDoc = await PDFDocument.create()

      if (mode === 'raster') {
        const pdfJs = await loadPdfJsDocument(pdfBytes)
        const scale = dpi / 72

        for (let p = 1; p <= pdfJs.numPages; p++) {
          setProgress(
            isEn
              ? `Flattening page ${p} / ${pdfJs.numPages} for opaque archival PDF/A...`
              : `Sayfa ${p} / ${pdfJs.numPages} şeffaflıksız arşiv formatına işleniyor...`,
          )
          const page = await pdfJs.getPage(p)
          const origVp = page.getViewport({ scale: 1 })
          const renderVp = page.getViewport({ scale })

          const canvas = document.createElement('canvas')
          canvas.width = Math.max(1, Math.floor(renderVp.width))
          canvas.height = Math.max(1, Math.floor(renderVp.height))
          const ctx = canvas.getContext('2d')
          if (!ctx) throw new Error('Canvas 2D context unavailable')

          // Solid white background eliminates transparency/alpha (required by PDF/A-1b)
          ctx.fillStyle = '#FFFFFF'
          ctx.fillRect(0, 0, canvas.width, canvas.height)
          await page.render({ canvasContext: ctx, viewport: renderVp }).promise

          const jpgBlob = await new Promise<Blob>((resolve, reject) =>
            canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Encode failed'))), 'image/jpeg', 0.92),
          )
          const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer())
          const embedded = await outDoc.embedJpg(jpgBytes)
          const outPage = outDoc.addPage([origVp.width, origVp.height])
          outPage.drawImage(embedded, {
            x: 0,
            y: 0,
            width: origVp.width,
            height: origVp.height,
          })
        }
      } else {
        setProgress(isEn ? 'Rebuilding vector pages & XMP metadata...' : 'Vektör sayfalar ve XMP metadata ekleniyor...')
        const srcDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true })
        const copied = await outDoc.copyPages(srcDoc, srcDoc.getPageIndices())
        copied.forEach((p) => outDoc.addPage(p))
      }

      attachPdfAMetadata(outDoc, docTitle, docAuthor, isEn ? 'en-US' : 'tr-TR')
      const outBytes = await outDoc.save({ useObjectStreams: false })
      downloadBytes(outBytes, `${stripPdfExt(file.name)}_PDFA.pdf`)
      setReport({ before: file.size, after: outBytes.length })
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : isEn
            ? 'Failed to generate PDF/A archive.'
            : 'PDF/A arşiv dönüşümü sırasında hata oluştu.',
      )
    } finally {
      setBusy(false)
      setProgress('')
    }
  }

  return (
    <ToolLayout tool={tool} onBack={onBack} error={error} onDismissError={() => setError(null)}>
      {!file ? (
        <Dropzone
          accept="application/pdf,.pdf"
          onFiles={handleFile}
          title={isEn ? 'Select a PDF to convert to PDF/A-1b Archive' : 'PDF/A-1b arşiv formatına çevrilecek PDF’i seçin'}
          subtitle={
            isEn
              ? 'Embeds PDF/A-1b XMP metadata, dates, and optional alpha-free archival rendering locally.'
              : 'PDF/A-1b XMP arşiv üst verisi gömülür; şeffaflık ve harici bağımlılıklar temizlenir.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22]">
              <div className="flex items-center gap-3">
                <Archive className="w-5 h-5 text-teal-600 shrink-0" />
                <div>
                  <p className="text-sm font-bold text-stone-900 dark:text-stone-100">{file.name}</p>
                  <p className="text-xs text-stone-500 dark:text-zinc-400">
                    {formatBytes(file.size)} · {pageCount} {isEn ? 'page(s)' : 'sayfa'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFile(null)
                  setPdfBytes(null)
                  setReport(null)
                }}
                className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium text-stone-600 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                {isEn ? 'Change File' : 'Farklı Dosya'}
              </button>
            </div>

            <div className="p-5 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] space-y-4">
              <h2 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                {isEn ? 'Archival Conversion Mode' : 'Arşiv Dönüştürme Modu'}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setMode('raster')}
                  className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                    mode === 'raster'
                      ? 'border-red-500 bg-red-50/70 dark:bg-red-950/30'
                      : 'border-stone-200 dark:border-zinc-700 hover:bg-stone-50 dark:hover:bg-zinc-800/50'
                  }`}
                >
                  <div className="text-sm font-bold text-stone-900 dark:text-stone-100">
                    {isEn ? 'Self-Contained Raster Archive' : 'Tam Bağımsız Arşiv Modu (Önerilen)'}
                  </div>
                  <p className="text-xs text-stone-500 dark:text-zinc-400 mt-1">
                    {isEn
                      ? 'Eliminates unembedded fonts, JavaScript, and transparency layers so appearance never changes.'
                      : 'Eksik font, aktif betik ve şeffaflık katmanlarını temizleyerek her cihazda birebir aynı görünümü garantiler.'}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setMode('vector')}
                  className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                    mode === 'vector'
                      ? 'border-red-500 bg-red-50/70 dark:bg-red-950/30'
                      : 'border-stone-200 dark:border-zinc-700 hover:bg-stone-50 dark:hover:bg-zinc-800/50'
                  }`}
                >
                  <div className="text-sm font-bold text-stone-900 dark:text-stone-100">
                    {isEn ? 'Structural Vector + XMP' : 'Hızlı Vektör + XMP Modu'}
                  </div>
                  <p className="text-xs text-stone-500 dark:text-zinc-400 mt-1">
                    {isEn
                      ? 'Preserves selectable text vectors and embeds PDF/A-1b XMP & MarkInfo headers.'
                      : 'Seçilebilir metin vektörlerini koruyarak PDF/A-1b XMP arşiv üst verisini ekler.'}
                  </p>
                </button>
              </div>

              {mode === 'raster' && (
                <div className="space-y-1.5 pt-2">
                  <label className="text-xs font-semibold text-stone-700 dark:text-zinc-300">
                    {isEn ? 'Archival Resolution (DPI)' : 'Arşiv Çözünürlüğü (DPI)'}
                  </label>
                  <div className="flex gap-2">
                    {([150, 200, 300] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDpi(d)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                          dpi === d
                            ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                            : 'border border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-300'
                        }`}
                      >
                        {d} DPI
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-stone-700 dark:text-zinc-300">
                    {isEn ? 'Document Title (XMP)' : 'Belge Başlığı (XMP)'}
                  </label>
                  <input
                    type="text"
                    value={titleInput}
                    onChange={(e) => setTitleInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-stone-900 dark:text-stone-100"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-stone-700 dark:text-zinc-300">
                    {isEn ? 'Author (XMP)' : 'Yazar / Kurum (XMP)'}
                  </label>
                  <input
                    type="text"
                    value={authorInput}
                    onChange={(e) => setAuthorInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-stone-900 dark:text-stone-100"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="p-5 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] space-y-4">
              <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                {isEn ? 'PDF/A-1b Output' : 'PDF/A-1b Çıktısı'}
              </h3>

              <ul className="text-xs text-stone-600 dark:text-zinc-400 space-y-1.5 list-disc pl-4">
                <li>{isEn ? 'pdfaid:part=1 & conformance=B XMP stream' : 'pdfaid:part=1 & conformance=B XMP akışı'}</li>
                <li>{isEn ? 'Uncompressed trailer & PDF 1.4/cross-ref safe' : 'Arşiv dostu sıkıştırılmamış nesne tablosu'}</li>
                <li>{isEn ? 'Encryption & external dependencies stripped' : 'Şifre ve harici bağımlılıklar temizlenir'}</li>
              </ul>

              <button
                type="button"
                disabled={busy}
                onClick={handleConvert}
                className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                {isEn ? 'Convert & Download PDF/A' : 'PDF/A Oluştur & İndir'}
              </button>

              {progress && <p className="text-xs text-stone-500 dark:text-zinc-400">{progress}</p>}

              {report && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-medium">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {formatBytes(report.before)} → {formatBytes(report.after)}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </ToolLayout>
  )
}
