import { useState } from 'react'
import { PDFDocument } from 'pdf-lib'
import { Download, Eraser, Loader2 } from 'lucide-react'
import { ToolLayout } from '../components/ToolLayout'
import { Dropzone } from '../components/Dropzone'
import { downloadBytes, stripPdfExt } from '../lib/download'
import type { ToolProps } from './types'

interface MetaFields {
  title: string
  author: string
  subject: string
  keywords: string
  creator: string
  producer: string
}

export function MetadataTool({ tool, onBack }: ToolProps) {
  const [file, setFile] = useState<File | null>(null)
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [meta, setMeta] = useState<MetaFields>({
    title: '',
    author: '',
    subject: '',
    keywords: '',
    creator: '',
    producer: '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFile = async (files: File[]) => {
    const f = files[0]
    if (!f) return
    setError(null)
    try {
      const bytes = new Uint8Array(await f.arrayBuffer())
      const doc = await PDFDocument.load(bytes)
      setFile(f)
      setPdfBytes(bytes)
      setMeta({
        title: doc.getTitle() ?? '',
        author: doc.getAuthor() ?? '',
        subject: doc.getSubject() ?? '',
        keywords: doc.getKeywords() ?? '',
        creator: doc.getCreator() ?? '',
        producer: doc.getProducer() ?? '',
      })
    } catch {
      setError('PDF meta verileri okunamadı.')
    }
  }

  const saveWithMeta = async (fields: MetaFields, wipeAll: boolean) => {
    if (!pdfBytes || !file) return
    setBusy(true)
    setError(null)
    try {
      const doc = await PDFDocument.load(pdfBytes)
      doc.setTitle(wipeAll ? '' : fields.title)
      doc.setAuthor(wipeAll ? '' : fields.author)
      doc.setSubject(wipeAll ? '' : fields.subject)
      doc.setKeywords(
        wipeAll
          ? []
          : fields.keywords
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
      )
      doc.setCreator(wipeAll ? '' : fields.creator)
      doc.setProducer(wipeAll ? '' : fields.producer)
      if (wipeAll) {
        const epoch = new Date(0)
        doc.setCreationDate(epoch)
        doc.setModificationDate(epoch)
        setMeta({ title: '', author: '', subject: '', keywords: '', creator: '', producer: '' })
      }
      const out = await doc.save()
      downloadBytes(out, `${stripPdfExt(file.name)}-${wipeAll ? 'temiz' : 'metadata'}.pdf`)
    } catch {
      setError('Metadata güncellenirken hata oluştu.')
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
          title="Gizli meta verileri incelenecek PDF’i seçin"
          buttonLabel="PDF Dosyası Seç"
        />
      ) : (
        <div className="space-y-5">
          <div className="p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold">{file.name}</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => saveWithMeta(meta, true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold cursor-pointer"
              >
                <Eraser className="w-4 h-4" />
                Tüm Gizli Meta Verileri Sıfırla ve İndir
              </button>
              <button
                type="button"
                onClick={() => {
                  setFile(null)
                  setPdfBytes(null)
                }}
                className="px-3 py-2 rounded-xl border border-stone-200 dark:border-zinc-700 text-xs font-semibold cursor-pointer"
              >
                Yeni Dosya
              </button>
            </div>
          </div>

          <div className="p-5 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(
              [
                ['title', 'Başlık (Title)'],
                ['author', 'Yazar (Author)'],
                ['subject', 'Konu (Subject)'],
                ['keywords', 'Anahtar Kelimeler (virgülle)'],
                ['creator', 'Oluşturan Uygulama (Creator)'],
                ['producer', 'Üretici Yazılım (Producer)'],
              ] as const
            ).map(([key, lbl]) => (
              <div key={key}>
                <label className="text-xs font-semibold text-stone-500">{lbl}</label>
                <input
                  type="text"
                  value={meta[key]}
                  onChange={(e) => setMeta((prev) => ({ ...prev, [key]: e.target.value }))}
                  placeholder="(Boş)"
                  className="mt-1 w-full px-3.5 py-2 rounded-xl border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-900 text-sm"
                />
              </div>
            ))}
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => saveWithMeta(meta, false)}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-semibold text-sm cursor-pointer"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            Düzenlenen Meta Verilerle İndir
          </button>
        </div>
      )}
    </ToolLayout>
  )
}
