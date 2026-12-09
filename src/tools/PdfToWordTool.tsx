import { useState } from 'react'
import JSZip from 'jszip'
import { CheckCircle2, Download, FileText, Loader2 } from 'lucide-react'
import { ToolLayout } from '../components/ToolLayout'
import { Dropzone } from '../components/Dropzone'
import { useLang } from '../config/i18n'
import { loadPdfJsDocument } from '../lib/pdfjs'
import { downloadBlob, formatBytes, stripPdfExt } from '../lib/download'
import type { ToolProps } from './types'

interface ExtractedParagraph {
  text: string
  isHeading: boolean
}

interface ExtractedPage {
  pageNumber: number
  paragraphs: ExtractedParagraph[]
}

function escapeXml(str: string): string {
  // Strip invalid XML 1.0 control characters and escape XML entities
  const safe = str.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
  return safe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function buildDocxXml(pages: ExtractedPage[], includePageBreaks: boolean, isEn: boolean): string {
  const bodyParts: string[] = []

  pages.forEach((page, pIdx) => {
    bodyParts.push(
      `<w:p><w:pPr><w:pStyle w:val="PageLabel"/></w:pPr><w:r><w:t xml:space="preserve">${escapeXml(
        isEn ? `— Page ${page.pageNumber} —` : `— Sayfa ${page.pageNumber} —`,
      )}</w:t></w:r></w:p>`,
    )

    if (page.paragraphs.length === 0) {
      bodyParts.push(
        `<w:p><w:r><w:t xml:space="preserve">${escapeXml(
          isEn
            ? '[No selectable text detected on this page — use OCR if scanned]'
            : '[Bu sayfada seçilebilir metin bulunamadı — tarama ise OCR aracını kullanın]',
        )}</w:t></w:r></w:p>`,
      )
    } else {
      for (const para of page.paragraphs) {
        const styleTag = para.isHeading ? '<w:pPr><w:pStyle w:val="Heading1"/></w:pPr>' : ''
        bodyParts.push(
          `<w:p>${styleTag}<w:r><w:t xml:space="preserve">${escapeXml(para.text)}</w:t></w:r></w:p>`,
        )
      }
    }

    if (includePageBreaks && pIdx < pages.length - 1) {
      bodyParts.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>')
    }
  })

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${bodyParts.join('\n    ')}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/>
    </w:sectPr>
  </w:body>
</w:document>`
}

async function generateDocxBlob(
  pages: ExtractedPage[],
  includePageBreaks: boolean,
  isEn: boolean,
): Promise<Blob> {
  const zip = new JSZip()

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`,
  )

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`,
  )

  zip.file(
    'word/_rels/document.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
  )

  zip.file(
    'word/styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>
        <w:sz w:val="22"/>
      </w:rPr>
    </w:rPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
    <w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="heading 1"/>
    <w:pPr><w:spacing w:before="200" w:after="100"/></w:pPr>
    <w:rPr><w:b/><w:sz w:val="30"/><w:color w:val="1E293B"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="PageLabel">
    <w:name w:val="PageLabel"/>
    <w:pPr><w:spacing w:before="140" w:after="80"/></w:pPr>
    <w:rPr><w:b/><w:sz w:val="18"/><w:color w:val="94A3B8"/></w:rPr>
  </w:style>
</w:styles>`,
  )

  zip.file('word/document.xml', buildDocxXml(pages, includePageBreaks, isEn))

  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  })
}

export function PdfToWordTool({ tool, onBack }: ToolProps) {
  const { lang } = useLang()
  const isEn = lang === 'en'

  const [file, setFile] = useState<File | null>(null)
  const [pages, setPages] = useState<ExtractedPage[]>([])
  const [pageBreaks, setPageBreaks] = useState(true)
  const [busy, setBusy] = useState(false)
  const [doneSize, setDoneSize] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleFile = async (files: File[]) => {
    const f = files[0]
    if (!f) return
    setBusy(true)
    setError(null)
    setDoneSize(null)
    setPages([])

    try {
      const bytes = new Uint8Array(await f.arrayBuffer())
      const pdf = await loadPdfJsDocument(bytes)
      const extracted: ExtractedPage[] = []

      for (let p = 1; p <= pdf.numPages; p++) {
        const page = await pdf.getPage(p)
        const content = await page.getTextContent()

        interface LineBucket {
          y: number
          avgH: number
          items: { x: number; str: string; w: number; h: number }[]
        }

        const buckets: LineBucket[] = []

        for (const raw of content.items) {
          if (!('str' in raw)) continue
          const txt = raw.str
          if (!txt) continue
          const x = raw.transform[4]
          const y = raw.transform[5]
          const h = Math.abs(raw.height || raw.transform[0] || 11)
          const w = Math.abs(raw.width || 0)

          let bucket = buckets.find((b) => Math.abs(b.y - y) <= 3.5)
          if (!bucket) {
            bucket = { y, avgH: h, items: [] }
            buckets.push(bucket)
          }
          bucket.items.push({ x, str: txt, w, h })
          bucket.avgH = Math.max(bucket.avgH, h)
        }

        buckets.sort((a, b) => b.y - a.y)

        const paragraphs: ExtractedParagraph[] = []
        for (const b of buckets) {
          b.items.sort((a, c) => a.x - c.x)
          let line = ''
          let prevEnd = -Infinity
          for (const it of b.items) {
            if (prevEnd > -Infinity && it.x - prevEnd > 2.5 && !line.endsWith(' ') && !it.str.startsWith(' ')) {
              line += ' '
            }
            line += it.str
            prevEnd = it.x + it.w
          }
          const clean = line.replace(/\s+/g, ' ').trim()
          if (clean) {
            paragraphs.push({
              text: clean,
              isHeading: b.avgH >= 15 && clean.length <= 90,
            })
          }
        }

        extracted.push({ pageNumber: p, paragraphs })
      }

      setFile(f)
      setPages(extracted)
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : isEn
            ? 'Failed to read PDF text.'
            : 'PDF metni okunurken hata oluştu.',
      )
    } finally {
      setBusy(false)
    }
  }

  const totalParagraphs = pages.reduce((acc, p) => acc + p.paragraphs.length, 0)

  const handleDownloadDocx = async () => {
    if (!file || pages.length === 0) return
    setBusy(true)
    setError(null)
    try {
      const blob = await generateDocxBlob(pages, pageBreaks, isEn)
      downloadBlob(blob, `${stripPdfExt(file.name)}.docx`)
      setDoneSize(blob.size)
    } catch {
      setError(isEn ? 'Could not build .docx file.' : '.docx dosyası oluşturulurken hata oluştu.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <ToolLayout tool={tool} onBack={onBack} error={error} onDismissError={() => setError(null)}>
      {!file ? (
        <div className="space-y-4">
          <Dropzone
            accept="application/pdf,.pdf"
            onFiles={handleFile}
            title={isEn ? 'Select a PDF to convert to Word (.docx)' : 'Word (.docx) belgesine dönüştürülecek PDF’i seçin'}
            subtitle={
              isEn
                ? 'Generates a standard OpenXML .docx file offline right inside your browser.'
                : 'Tamamen tarayıcı içinde, Türkçe karakter uyumlu gerçek .docx belgesi üretilir.'
            }
          />
          {busy && (
            <div className="flex items-center justify-center gap-2 text-sm text-stone-600 dark:text-zinc-300 py-4">
              <Loader2 className="w-4 h-4 animate-spin text-red-600" />
              <span>{isEn ? 'Extracting PDF text & layout...' : 'PDF metni ve sayfa düzeni ayrıştırılıyor...'}</span>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22]">
              <div className="flex items-center gap-2.5">
                <FileText className="w-5 h-5 text-blue-600 shrink-0" />
                <div>
                  <p className="text-sm font-bold text-stone-900 dark:text-stone-100">{file.name}</p>
                  <p className="text-xs text-stone-500 dark:text-zinc-400">
                    {pages.length} {isEn ? 'page(s)' : 'sayfa'} · {totalParagraphs}{' '}
                    {isEn ? 'lines/paragraphs' : 'satır/paragraf'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setFile(null)
                  setPages([])
                  setDoneSize(null)
                }}
                className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium text-stone-600 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                {isEn ? 'Change File' : 'Farklı Dosya Seç'}
              </button>
            </div>

            <div className="p-5 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] max-h-[500px] overflow-y-auto space-y-5">
              {pages.map((p) => (
                <div key={p.pageNumber} className="space-y-1.5 pb-4 border-b last:border-b-0 border-stone-100 dark:border-zinc-800">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                    {isEn ? `Page ${p.pageNumber}` : `Sayfa ${p.pageNumber}`}
                  </div>
                  {p.paragraphs.length === 0 ? (
                    <p className="text-xs italic text-stone-400">
                      {isEn ? 'No selectable text on this page.' : 'Bu sayfada seçilebilir metin yok.'}
                    </p>
                  ) : (
                    p.paragraphs.map((para, idx) => (
                      <p
                        key={idx}
                        className={
                          para.isHeading
                            ? 'text-base font-bold text-stone-900 dark:text-stone-100 pt-1'
                            : 'text-sm text-stone-700 dark:text-zinc-300 leading-relaxed'
                        }
                      >
                        {para.text}
                      </p>
                    ))
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div className="p-5 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] space-y-4">
              <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                {isEn ? 'Word (.docx) Options' : 'Word (.docx) Ayarları'}
              </h3>

              <label className="flex items-start gap-2.5 text-xs text-stone-700 dark:text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pageBreaks}
                  onChange={(e) => setPageBreaks(e.target.checked)}
                  className="mt-0.5 accent-red-600"
                />
                <span>
                  {isEn
                    ? 'Insert page breaks between PDF pages'
                    : 'Her PDF sayfası arasına Word sayfa sonu (Page Break) ekle'}
                </span>
              </label>

              <button
                type="button"
                disabled={busy}
                onClick={handleDownloadDocx}
                className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                {isEn ? 'Download .docx' : 'Word (.docx) İndir'}
              </button>

              {doneSize !== null && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-medium">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {isEn
                      ? `Word file ready (${formatBytes(doneSize)})`
                      : `.docx indirildi (${formatBytes(doneSize)})`}
                  </span>
                </div>
              )}

              <p className="text-[11px] text-stone-500 dark:text-zinc-400 leading-relaxed">
                {isEn
                  ? 'Note: Extracts text blocks cleanly into Word. Scanned image-only PDFs should be processed with the OCR tool first.'
                  : 'Not: Metin akışı ve başlık hiyerarşisi Word formatına aktarılır. Tarama PDF’ler için önce OCR aracını kullanın.'}
              </p>
            </div>
          </div>
        </div>
      )}
    </ToolLayout>
  )
}
