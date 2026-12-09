import { useState } from 'react'
import { PDFDocument } from '@cantoo/pdf-lib'
import { Download, Eye, EyeOff, Loader2, Lock } from 'lucide-react'
import { ToolLayout } from '../components/ToolLayout'
import { Dropzone } from '../components/Dropzone'
import { downloadBytes, stripPdfExt } from '../lib/download'
import type { ToolProps } from './types'

export function ProtectTool({ tool, onBack }: ToolProps) {
  const [file, setFile] = useState<File | null>(null)
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [userPassword, setUserPassword] = useState('')
  const [ownerPassword, setOwnerPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [allowPrint, setAllowPrint] = useState(true)
  const [allowCopy, setAllowCopy] = useState(false)
  const [allowModify, setAllowModify] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFile = async (files: File[]) => {
    const f = files[0]
    if (!f) return
    setError(null)
    try {
      const bytes = new Uint8Array(await f.arrayBuffer())
      await PDFDocument.load(bytes)
      setFile(f)
      setPdfBytes(bytes)
    } catch {
      setError('PDF dosyası okunamadı. Zaten şifreli veya bozuk olabilir.')
    }
  }

  const handleProtect = async () => {
    if (!pdfBytes || !file) return
    if (!userPassword.trim()) {
      setError('Lütfen belge açma şifresi girin.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const doc = await PDFDocument.load(pdfBytes)
      doc.encrypt({
        userPassword: userPassword,
        ownerPassword: ownerPassword.trim() ? ownerPassword : userPassword,
        algorithm: 'AES-256',
        permissions: {
          printing: allowPrint ? 'highResolution' : false,
          copying: allowCopy,
          modifying: allowModify,
          annotating: allowModify,
          fillingForms: allowModify,
          contentAccessibility: true,
          documentAssembly: allowModify,
        },
      })
      const out = await doc.save({ useObjectStreams: false })
      downloadBytes(out, `${stripPdfExt(file.name)}-sifreli.pdf`)
    } catch {
      setError('PDF şifrelenirken bir hata oluştu.')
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
          title="Şifrelenecek PDF dosyasını seçin"
          subtitle="AES-256 şifreleme tamamen tarayıcınızda çalışır — parolanız sunucuya gitmez"
          buttonLabel="PDF Dosyası Seç"
        />
      ) : (
        <div className="space-y-5">
          <div className="p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Lock className="w-4 h-4 text-emerald-600" />
              <p className="text-sm font-semibold">{file.name}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setFile(null)
                setPdfBytes(null)
              }}
              className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-semibold cursor-pointer"
            >
              Yeni Dosya
            </button>
          </div>

          <div className="p-5 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-stone-600 dark:text-zinc-300">
                  Belge Açma Şifresi (Zorunlu)
                </label>
                <div className="mt-1.5 relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={userPassword}
                    onChange={(e) => setUserPassword(e.target.value)}
                    placeholder="PDF açılırken sorulacak şifre"
                    className="w-full pr-10 pl-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-900 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label="Şifreyi göster/gizle"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 dark:hover:text-zinc-200 cursor-pointer"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-stone-600 dark:text-zinc-300">
                  Yönetici Şifresi (Opsiyonel)
                </label>
                <input
                  type={showPass ? 'text' : 'password'}
                  value={ownerPassword}
                  onChange={(e) => setOwnerPassword(e.target.value)}
                  placeholder="Boş bırakılırsa açma şifresi kullanılır"
                  className="mt-1.5 w-full px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-900 text-sm"
                />
              </div>
            </div>

            <div className="pt-2 space-y-2.5 border-t border-stone-100 dark:border-zinc-800">
              <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                Okuyucu İzinleri (AES-256)
              </p>
              <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowPrint}
                  onChange={(e) => setAllowPrint(e.target.checked)}
                  className="w-4 h-4 accent-red-600"
                />
                Yazdırmaya izin ver
              </label>
              <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowCopy}
                  onChange={(e) => setAllowCopy(e.target.checked)}
                  className="w-4 h-4 accent-red-600"
                />
                Metin ve görsel kopyalamaya izin ver
              </label>
              <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowModify}
                  onChange={(e) => setAllowModify(e.target.checked)}
                  className="w-4 h-4 accent-red-600"
                />
                Düzenleme ve form doldurmaya izin ver
              </label>
            </div>
          </div>

          <button
            type="button"
            disabled={busy || !userPassword.trim()}
            onClick={handleProtect}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-semibold text-sm cursor-pointer disabled:cursor-not-allowed"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            {busy ? 'Şifreleniyor...' : 'AES-256 ile Şifrele ve İndir'}
          </button>
        </div>
      )}
    </ToolLayout>
  )
}
