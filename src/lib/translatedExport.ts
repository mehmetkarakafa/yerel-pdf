import JSZip from 'jszip'
import { PDFDocument } from 'pdf-lib'
import { printHtmlAsVectorPdf } from './htmlPdf'

export interface TranslatedParagraph {
  original: string
  translated: string
  isHeading: boolean
}

export interface TranslatedPage {
  pageNumber: number
  paragraphs: TranslatedParagraph[]
  ocrUsed?: boolean
  empty?: boolean
}

function escapeXml(str: string): string {
  const safe = str.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
  return safe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const lines: string[] = []
  const tokens = text.split(/(\s+)/)
  let current = ''

  for (const tok of tokens) {
    if (!tok) continue
    const candidate = current + tok
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate
      continue
    }

    if (current.trim()) {
      lines.push(current.trimEnd())
      current = tok.trimStart()
    } else {
      current = tok
    }

    // Handle very long single words or spaceless CJK/Thai runs
    while (ctx.measureText(current).width > maxWidth && current.length > 1) {
      let lo = 1
      let hi = current.length
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2)
        if (ctx.measureText(current.slice(0, mid)).width <= maxWidth) lo = mid
        else hi = mid - 1
      }
      const cut = Math.max(1, lo)
      lines.push(current.slice(0, cut))
      current = current.slice(cut)
    }
  }

  if (current.trim()) {
    lines.push(current.trimEnd())
  }
  return lines.length > 0 ? lines : ['']
}

/**
 * Renders unlimited pages using ONE reusable 150-DPI A4 offscreen canvas.
 * Flushes each finished sheet into pdf-lib so memory remains constant for 1-1000+ pages.
 */
export async function buildTranslatedPdfBytes(
  pages: TranslatedPage[],
  opts: {
    layout: 'translated' | 'bilingual'
    rtl: boolean
    isEn: boolean
    fontSizePx?: number
    onProgress?: (done: number, total: number) => void
  },
): Promise<Uint8Array> {
  const PAGE_PX_W = 1240
  const PAGE_PX_H = 1754
  const MARGIN_X = 96
  const TOP_Y = 92
  const BOTTOM_Y = PAGE_PX_H - 92
  const CONTENT_W = PAGE_PX_W - MARGIN_X * 2
  const BASE_FONT = opts.fontSizePx ?? 24 // ~11.5pt at 150 DPI
  const FONT_FAMILY = '"Segoe UI", "Noto Sans", "DejaVu Sans", Arial, sans-serif'

  const canvas = document.createElement('canvas')
  canvas.width = PAGE_PX_W
  canvas.height = PAGE_PX_H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D bağlamı oluşturulamadı.')

  const pdfDoc = await PDFDocument.create()
  const A4_W = 595.28
  const A4_H = 841.89

  let cursorY = TOP_Y
  let hasContentOnSheet = false
  let sheetNumber = 0

  const resetSheet = () => {
    ctx.direction = opts.rtl ? 'rtl' : 'ltr'
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, PAGE_PX_W, PAGE_PX_H)
    cursorY = TOP_Y
    hasContentOnSheet = false
  }

  const flushSheet = async () => {
    if (!hasContentOnSheet && sheetNumber > 0) return
    sheetNumber++
    ctx.save()
    ctx.direction = 'ltr'
    ctx.font = `500 18px ${FONT_FAMILY}`
    ctx.fillStyle = '#9CA3AF'
    ctx.textAlign = 'center'
    ctx.fillText(`— ${sheetNumber} —`, PAGE_PX_W / 2, PAGE_PX_H - 42)
    ctx.restore()

    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Canvas encoding error'))),
        'image/jpeg',
        0.88,
      ),
    )
    const jpg = await pdfDoc.embedJpg(new Uint8Array(await blob.arrayBuffer()))
    const page = pdfDoc.addPage([A4_W, A4_H])
    page.drawImage(jpg, { x: 0, y: 0, width: A4_W, height: A4_H })

    resetSheet()
    // Yield to UI thread to keep app responsive during massive PDFs
    await new Promise((r) => setTimeout(r, 0))
  }

  const drawX = opts.rtl ? PAGE_PX_W - MARGIN_X : MARGIN_X

  const drawTextBlock = async (
    text: string,
    style: {
      fontSize: number
      bold?: boolean
      italic?: boolean
      color: string
      lineHeight: number
      spaceAfter: number
      indentX?: number
      barColor?: string
    },
  ) => {
    const indent = style.indentX ?? 0
    ctx.font = `${style.italic ? 'italic ' : ''}${style.bold ? '700 ' : '400 '}${style.fontSize}px ${FONT_FAMILY}`
    const lines = wrapCanvasText(ctx, text, CONTENT_W - indent)
    ctx.fillStyle = style.color
    ctx.textBaseline = 'top'
    ctx.direction = opts.rtl ? 'rtl' : 'ltr'
    ctx.textAlign = opts.rtl ? 'right' : 'left'

    const xPos = opts.rtl ? drawX - indent : drawX + indent

    for (let i = 0; i < lines.length; i++) {
      if (cursorY + style.lineHeight > BOTTOM_Y) {
        await flushSheet()
        ctx.font = `${style.italic ? 'italic ' : ''}${style.bold ? '700 ' : '400 '}${style.fontSize}px ${FONT_FAMILY}`
        ctx.fillStyle = style.color
        ctx.textBaseline = 'top'
        ctx.direction = opts.rtl ? 'rtl' : 'ltr'
        ctx.textAlign = opts.rtl ? 'right' : 'left'
      }

      if (style.barColor) {
        ctx.fillStyle = style.barColor
        const barX = opts.rtl ? PAGE_PX_W - MARGIN_X - 4 : MARGIN_X
        ctx.fillRect(barX, cursorY + 2, 4, style.lineHeight - 4)
        ctx.fillStyle = style.color
      }

      ctx.fillText(lines[i], xPos, cursorY)
      cursorY += style.lineHeight
      hasContentOnSheet = true
    }

    cursorY += style.spaceAfter
  }

  resetSheet()

  for (let pIdx = 0; pIdx < pages.length; pIdx++) {
    const p = pages[pIdx]
    opts.onProgress?.(pIdx + 1, pages.length)

    if (cursorY + 64 > BOTTOM_Y) {
      await flushSheet()
    }

    // Subtle page divider badge
    if (pIdx > 0) {
      cursorY += 8
    }
    await drawTextBlock(
      opts.isEn ? `Page ${p.pageNumber}` : `Sayfa ${p.pageNumber}`,
      {
        fontSize: 19,
        bold: true,
        color: '#64748B',
        lineHeight: 28,
        spaceAfter: 12,
      },
    )

    if (p.paragraphs.length === 0) {
      await drawTextBlock(
        opts.isEn
          ? '[No text detected on this page]'
          : '[Bu sayfada metin algılanamadı]',
        {
          fontSize: BASE_FONT - 2,
          italic: true,
          color: '#94A3B8',
          lineHeight: Math.round((BASE_FONT - 2) * 1.45),
          spaceAfter: 18,
        },
      )
      continue
    }

    for (const para of p.paragraphs) {
      if (opts.layout === 'bilingual' && para.original.trim()) {
        ctx.save()
        ctx.direction = 'ltr'
        const origText = para.original
        ctx.font = `italic 400 ${Math.max(18, BASE_FONT - 4)}px ${FONT_FAMILY}`
        const origLines = wrapCanvasText(ctx, origText, CONTENT_W - 18)
        const lineH = Math.round(Math.max(18, BASE_FONT - 4) * 1.4)
        for (const ol of origLines) {
          if (cursorY + lineH > BOTTOM_Y) {
            ctx.restore()
            await flushSheet()
            ctx.save()
            ctx.direction = 'ltr'
            ctx.font = `italic 400 ${Math.max(18, BASE_FONT - 4)}px ${FONT_FAMILY}`
          }
          ctx.fillStyle = '#CBD5E1'
          ctx.fillRect(MARGIN_X, cursorY + 2, 4, lineH - 4)
          ctx.fillStyle = '#64748B'
          ctx.textBaseline = 'top'
          ctx.textAlign = 'left'
          ctx.fillText(ol, MARGIN_X + 16, cursorY)
          cursorY += lineH
          hasContentOnSheet = true
        }
        ctx.restore()
        cursorY += 6
      }

      if (para.isHeading) {
        await drawTextBlock(para.translated, {
          fontSize: BASE_FONT + 7,
          bold: true,
          color: '#0F172A',
          lineHeight: Math.round((BASE_FONT + 7) * 1.32),
          spaceAfter: 14,
        })
      } else {
        await drawTextBlock(para.translated, {
          fontSize: BASE_FONT,
          color: '#1E293B',
          lineHeight: Math.round(BASE_FONT * 1.5),
          spaceAfter: opts.layout === 'bilingual' ? 22 : 14,
          indentX: opts.layout === 'bilingual' ? 16 : 0,
          barColor: opts.layout === 'bilingual' ? '#EF4444' : undefined,
        })
      }
    }
  }

  if (hasContentOnSheet || pdfDoc.getPageCount() === 0) {
    await flushSheet()
  }

  return pdfDoc.save({ useObjectStreams: true })
}

export async function buildTranslatedDocxBlob(
  pages: TranslatedPage[],
  opts: {
    layout: 'translated' | 'bilingual'
    rtl: boolean
    isEn: boolean
  },
): Promise<Blob> {
  const zip = new JSZip()
  const bidiTag = opts.rtl ? '<w:bidi/>' : ''

  const bodyParts: string[] = []
  pages.forEach((page, pIdx) => {
    bodyParts.push(
      `<w:p><w:pPr><w:pStyle w:val="PageLabel"/></w:pPr><w:r><w:t xml:space="preserve">${escapeXml(
        opts.isEn ? `— Page ${page.pageNumber} —` : `— Sayfa ${page.pageNumber} —`,
      )}</w:t></w:r></w:p>`,
    )

    for (const para of page.paragraphs) {
      if (opts.layout === 'bilingual' && para.original.trim()) {
        bodyParts.push(
          `<w:p><w:pPr><w:pStyle w:val="OriginalSource"/></w:pPr><w:r><w:t xml:space="preserve">${escapeXml(
            para.original,
          )}</w:t></w:r></w:p>`,
        )
      }
      const pStyle = para.isHeading ? '<w:pStyle w:val="Heading1"/>' : ''
      const pPr = pStyle || bidiTag ? `<w:pPr>${pStyle}${bidiTag}</w:pPr>` : ''
      bodyParts.push(
        `<w:p>${pPr}<w:r><w:t xml:space="preserve">${escapeXml(para.translated)}</w:t></w:r></w:p>`,
      )
    }

    if (pIdx < pages.length - 1) {
      bodyParts.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>')
    }
  })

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
  <w:style w:type="paragraph" w:styleId="OriginalSource">
    <w:name w:val="OriginalSource"/>
    <w:pPr><w:spacing w:before="80" w:after="40"/></w:pPr>
    <w:rPr><w:i/><w:sz w:val="19"/><w:color w:val="64748B"/></w:rPr>
  </w:style>
</w:styles>`,
  )

  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${bodyParts.join('\n    ')}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/>
    </w:sectPr>
  </w:body>
</w:document>`,
  )

  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  })
}

export function buildTranslatedMarkdown(
  pages: TranslatedPage[],
  opts: { layout: 'translated' | 'bilingual'; isEn: boolean },
): string {
  return pages
    .map((p) => {
      const header = `## ${opts.isEn ? 'Page' : 'Sayfa'} ${p.pageNumber}\n\n`
      if (p.paragraphs.length === 0) {
        return `${header}_(${opts.isEn ? 'No text detected' : 'Metin algılanamadı'})_\n`
      }
      const body = p.paragraphs
        .map((para) => {
          const tText = para.isHeading ? `### ${para.translated}` : para.translated
          if (opts.layout === 'bilingual' && para.original.trim()) {
            return `> ${para.original}\n\n${tText}`
          }
          return tText
        })
        .join('\n\n')
      return `${header}${body}`
    })
    .join('\n\n---\n\n')
}

export function printTranslatedVectorPdf(
  pages: TranslatedPage[],
  opts: { title: string; layout: 'translated' | 'bilingual'; rtl: boolean; isEn: boolean },
): void {
  const dirAttr = opts.rtl ? ' dir="rtl"' : ''
  const html = pages
    .map((p) => {
      const pageLabel = `<p style="font-size:11px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:0.06em;margin-top:18px;">${escapeHtml(
        opts.isEn ? `Page ${p.pageNumber}` : `Sayfa ${p.pageNumber}`,
      )}</p>`
      const items = p.paragraphs
        .map((para) => {
          const origBlock =
            opts.layout === 'bilingual' && para.original.trim()
              ? `<blockquote dir="ltr" style="font-size:0.9em;color:#64748b;">${escapeHtml(para.original)}</blockquote>`
              : ''
          const trTag = para.isHeading
            ? `<h2${dirAttr}>${escapeHtml(para.translated)}</h2>`
            : `<p${dirAttr}>${escapeHtml(para.translated)}</p>`
          return `${origBlock}${trTag}`
        })
        .join('')
      return `${pageLabel}${items}<hr/>`
    })
    .join('')

  printHtmlAsVectorPdf(html, { title: opts.title, fontSizePx: 13 })
}
