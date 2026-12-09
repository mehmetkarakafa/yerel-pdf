import { useState } from 'react'
import { PDFDocument as CantooPDFDocument } from '@cantoo/pdf-lib'
import { PDFDocument } from 'pdf-lib'
import { Download, Eye, EyeOff, Info, Loader2, Unlock } from 'lucide-react'
import { ToolLayout } from '../components/ToolLayout'
import { Dropzone } from '../components/Dropzone'
import { loadPdfJsDocument } from '../lib/pdfjs'
import { downloadBytes, stripPdfExt } from '../lib/download'
import type { ToolProps } from './types'

export function UnlockTool({ tool, onBack }: ToolProps) {
  const [file, setFile] = useState<File | null>(null)
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleFile = async (files: File[]) => {
    const f = files[0]
    if (!f) return
    setError(null)
    setNotice(null)
    setPassword('')
    try {
      const bytes = new Uint8Array(await f.arrayBuffer())
      setFile(f)
      setPdfBytes(bytes)
    } catch {
      setError('Dosya okunamadı.')
    }
  }

  const handleUnlock = async () => {
    if (!pdfBytes || !file) return
    setBusy(true)
    setError(null)
    setNotice(null)

    try {
      // Primary path: native vector unlock via @cantoo/pdf-lib
      const src = await CantooPDFDocument.load(pdfBytes, { password })
      const clean = await CantooPDFDocument.create()
      const copied = await clean.copyPages(src, src.getPageIndices())
      for (const p of copied) clean.addPage(p)
      const out = await clean.save()
      downloadBytes(out, `${stripPdfExt(file.name)}-kilitsiz.pdf`)
      setNotice('Şifre koruması vektörel kalite korunarak kalıcı olarak kaldırıldı.')
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : ''
      if (msg.includes('password') && !msg.includes('algorithm')) {
        setError('Girilen şifre hatalı.')
        setBusy(false)
        return
      }
      // Fallback via PDF.js if encryption handler variant is unsupported by @cantoo/pdf-lib
      try {
        const jsDoc = await loadPdfJsDocument(pdfBytes, password)
        const outDoc = await PDFDocument.create()
        for (let i = 1; i <= jsDoc.numPages; i++) {
          const page = await jsDoc.getPage(i)
          const origVp = page.getViewport({ scale: 1 })
          const vp = page.getViewport({ scale: 2 })
          const canvas = document.createElement('canvas')
          canvas.width = Math.max(1, Math.floor(vp.width))
          canvas.height = Math.max(1, Math.floor(vp.height))
          const ctx = canvas.getContext('2d')
          if (!ctx) throw new Error('Canvas hatası')
          ctx.fillStyle = '#FFFFFF'
          ctx.fillRect(0, 0, canvas.width, canvas.height)
          await page.render({ canvasContext: ctx, viewport: vp }).promise
          const blob = await new Promise<Blob>((res, rej) =>
            canvas.toBlob((b) => (b ? res(b) : rej(new Error('JPEG hatası'))), 'image/jpeg', 0.92),
          )
          const jpg = await outDoc.embedJpg(new Uint8Array(await blob.arrayBuffer()))
          const newPage = outDoc.addPage([origVp.width, origVp.height])
          newPage.drawImage(jpg, { x: 0, y: 0, width: origVp.width, height: origVp.height })
        }
        const outBytes = await outDoc.save()
        downloadBytes(outBytes, `${stripPdfExt(file.name)}-kilitsiz.pdf`)
        setNotice(
          'Özel şifreleme varyantı nedeniyle sayfalar 2× çözünürlükte görsel olarak yeniden oluşturulup kilit kaldırıldı.',
        )
      } catch (err2) {
        const name = (err2 as { name?: string })?.name || ''
        if (name === 'PasswordException') {
          setError('Girilen şifre hatalı.')
        } else {
          setError('PDF kilidi açılamadı. Şifreyi kontrol edin.')
        }
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <ToolLayout tool={tool} onBack={onBack} error={error} onDismissError={() => setError(null)}>
      {!file ? (
        <Dropzone
          accept=".pdf,application/pdf"
          onFiles={handleFile}
          title="Kilidi açılacak şifreli PDF’i seçin"
          subtitle="Şifreniz cihazınızdan hiç çıkmaz"
          buttonLabel="PDF Dosyası Seç"
        />
      ) : (
        <div className="space-y-5">
          <div className="p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Unlock className="w-4 h-4 text-teal-600" />
              <p className="text-sm font-semibold">{file.name}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setFile(null)
                setPdfBytes(null)
                setNotice(null)
              }}
              className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-semibold cursor-pointer"
            >
              Yeni Dosya
            </button>
          </div>

          <div className="p-5 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] space-y-3">
            <label className="text-xs font-semibold text-stone-600 dark:text-zinc-300">
              Belge Şifresi (Kısıtlamalı PDF ise boş bırakılabilir)
            </label>
            <div className="relative max-w-md">
              <input
                type={showPass ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleUnlock()
                }}
                placeholder="PDF parolasını yazın"
                className="w-full pr-10 pl-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-900 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                aria-label="Şifreyi göster/gizle"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {notice && (
            <div className="flex items-start gap-2.5 p-4 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 text-sm">
              <Info className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={handleUnlock}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-semibold text-sm cursor-pointer"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            {busy ? 'Kilit Açılıyor...' : 'Kilidi Aç ve İndir'}
          </button>
        </div>
      )}
    </ToolLayout>
  )
}
