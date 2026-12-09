import { PDFDocument } from 'pdf-lib'

export interface HtmlPdfOptions {
  landscape?: boolean
  marginPt?: number
  fontSizePx?: number
}

/**
 * Strips script tags and inline on* event handlers for safe preview/rendering.
 */
export function sanitizeHtml(raw: string): string {
  return raw
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
}

function buildIsolatedDocumentHtml(
  htmlBody: string,
  opts: { landscape?: boolean; fontSizePx?: number; forPrint?: boolean },
): string {
  const safeBody = sanitizeHtml(htmlBody)
  const fontSize = opts.fontSizePx ?? 13
  const pageRule = opts.landscape ? 'A4 landscape' : 'A4 portrait'
  const paddingCss = opts.forPrint ? '0' : '44px 48px'

  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="UTF-8" />
<style>
  @page { size: ${pageRule}; margin: 14mm; }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: #FFFFFF;
    color: #1C1917;
    font-family: Inter, "Segoe UI", Arial, sans-serif;
    font-size: ${fontSize}px;
    line-height: 1.55;
  }
  .doc-root {
    padding: ${paddingCss};
    width: 100%;
    background: #FFFFFF;
    color: #1C1917;
  }
  h1, h2, h3, h4 {
    color: #111827;
    margin: 0.9em 0 0.45em;
    line-height: 1.25;
  }
  h1 { font-size: 1.75em; border-bottom: 2px solid #E7E5E4; padding-bottom: 0.25em; }
  h2 { font-size: 1.38em; }
  h3 { font-size: 1.15em; }
  p { margin: 0 0 0.7em; }
  ul, ol { margin: 0.4em 0 0.8em; padding-left: 1.5em; }
  li { margin-bottom: 0.25em; }
  blockquote {
    margin: 0.8em 0;
    padding: 0.5em 1em;
    border-left: 3px solid #DC2626;
    background: #FAFAF9;
    color: #44403C;
  }
  pre, code {
    font-family: Consolas, "Courier New", monospace;
    background: #F5F5F4;
    color: #1C1917;
    border-radius: 4px;
  }
  code { padding: 0.12em 0.35em; font-size: 0.9em; }
  pre { padding: 0.8em 1em; overflow-x: auto; font-size: 0.88em; white-space: pre-wrap; }
  hr { border: 0; border-top: 1px solid #D6D3D1; margin: 1.1em 0; }
  table {
    width: 100%;
    border-collapse: collapse;
    margin: 0.8em 0;
    font-size: 0.9em;
    table-layout: auto;
  }
  th, td {
    border: 1px solid #D6D3D1;
    padding: 6px 8px;
    text-align: left;
    vertical-align: top;
    word-break: break-word;
  }
  th {
    background: #F5F5F4;
    font-weight: 700;
    color: #111827;
  }
  tr:nth-child(even) td {
    background: #FAFAF9;
  }
  img { max-width: 100%; height: auto; }
</style>
</head>
<body>
  <div class="doc-root">${safeBody}</div>
</body>
</html>`
}

/**
 * Renders HTML inside an isolated offscreen iframe using classic hex CSS colors
 * (so Tailwind v4 oklch() styles never break html2canvas), captures high-DPI
 * pages, and slices vertically into multi-page A4 PDF bytes via pdf-lib.
 */
export async function htmlToPdfBytes(
  htmlBody: string,
  opts: HtmlPdfOptions = {},
): Promise<Uint8Array> {
  const { default: html2canvas } = await import('html2canvas')
  const landscape = Boolean(opts.landscape)
  const iframeWidth = landscape ? 1123 : 794

  const iframe = document.createElement('iframe')
  iframe.style.position = 'fixed'
  iframe.style.left = '-99999px'
  iframe.style.top = '0'
  iframe.style.width = `${iframeWidth}px`
  iframe.style.height = '1200px'
  iframe.style.border = '0'
  iframe.style.opacity = '0'
  iframe.setAttribute('aria-hidden', 'true')
  document.body.appendChild(iframe)

  try {
    const doc = iframe.contentDocument
    if (!doc) throw new Error('Önizleme çerçevesi oluşturulamadı.')

    doc.open()
    doc.write(buildIsolatedDocumentHtml(htmlBody, { landscape, fontSizePx: opts.fontSizePx }))
    doc.close()

    await new Promise((r) => setTimeout(r, 80))

    const rootEl = doc.body
    const fullHeight = Math.max(rootEl.scrollHeight, doc.documentElement.scrollHeight, 100)
    iframe.style.height = `${fullHeight + 40}px`

    const canvas = await html2canvas(rootEl, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#FFFFFF',
      windowWidth: iframeWidth,
      windowHeight: fullHeight,
    })

    const pdfDoc = await PDFDocument.create()
    const pageW = landscape ? 841.89 : 595.28
    const pageH = landscape ? 595.28 : 841.89
    const margin = opts.marginPt ?? 12

    const availW = pageW - margin * 2
    const availH = pageH - margin * 2
    const slicePxH = Math.max(100, Math.floor((availH / availW) * canvas.width))

    for (let y = 0; y < canvas.height; y += slicePxH) {
      const h = Math.min(slicePxH, canvas.height - y)
      const sliceCanvas = document.createElement('canvas')
      sliceCanvas.width = canvas.width
      sliceCanvas.height = h
      const sctx = sliceCanvas.getContext('2d')!
      sctx.fillStyle = '#FFFFFF'
      sctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height)
      sctx.drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h)

      const blob = await new Promise<Blob>((res, rej) =>
        sliceCanvas.toBlob((b) => (b ? res(b) : rej(new Error('JPEG hatası'))), 'image/jpeg', 0.93),
      )
      const jpg = await pdfDoc.embedJpg(new Uint8Array(await blob.arrayBuffer()))
      const drawW = availW
      const drawH = (h / canvas.width) * availW
      const page = pdfDoc.addPage([pageW, pageH])
      page.drawImage(jpg, {
        x: margin,
        y: pageH - margin - drawH,
        width: drawW,
        height: drawH,
      })
    }

    return pdfDoc.save({ useObjectStreams: true })
  } finally {
    iframe.remove()
  }
}

/**
 * Triggers native browser print-to-PDF inside a clean isolated iframe so the user
 * can save a 100% selectable vector PDF.
 */
export function printHtmlAsVectorPdf(
  htmlBody: string,
  opts: { title: string; landscape?: boolean; fontSizePx?: number },
): void {
  const iframe = document.createElement('iframe')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'
  document.body.appendChild(iframe)

  const doc = iframe.contentDocument
  if (!doc || !iframe.contentWindow) {
    iframe.remove()
    return
  }

  doc.open()
  doc.write(
    buildIsolatedDocumentHtml(htmlBody, {
      landscape: opts.landscape,
      fontSizePx: opts.fontSizePx,
      forPrint: true,
    }).replace('<title>', `<title>${opts.title}`),
  )
  doc.close()

  const win = iframe.contentWindow
  setTimeout(() => {
    win.focus()
    win.print()
    setTimeout(() => iframe.remove(), 1500)
  }, 150)
}
