import { useState } from 'react'
import {
  PDFCheckBox,
  PDFDocument,
  PDFDropdown,
  PDFOptionList,
  PDFRadioGroup,
  PDFTextField,
} from 'pdf-lib'
import {
  CheckCircle2,
  ClipboardEdit,
  Download,
  ExternalLink,
  Loader2,
  RotateCcw,
} from 'lucide-react'
import { ToolLayout } from '../components/ToolLayout'
import { Dropzone } from '../components/Dropzone'
import { useLang } from '../config/i18n'
import { downloadBytes, formatBytes, stripPdfExt } from '../lib/download'
import type { ToolProps } from './types'

type FieldKind = 'text' | 'checkbox' | 'dropdown' | 'radio' | 'optionlist' | 'unknown'

interface ParsedField {
  name: string
  kind: FieldKind
  options?: string[]
  multiline?: boolean
}

type FieldValues = Record<string, string | boolean | string[]>

export function FormFillTool({ tool, onBack }: ToolProps) {
  const { lang } = useLang()
  const isEn = lang === 'en'

  const [file, setFile] = useState<File | null>(null)
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [fields, setFields] = useState<ParsedField[]>([])
  const [initialValues, setInitialValues] = useState<FieldValues>({})
  const [values, setValues] = useState<FieldValues>({})
  const [flatten, setFlatten] = useState(true)
  const [busy, setBusy] = useState(false)
  const [doneSize, setDoneSize] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleFile = async (files: File[]) => {
    const f = files[0]
    if (!f) return
    setError(null)
    setDoneSize(null)
    try {
      const bytes = new Uint8Array(await f.arrayBuffer())
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true })
      const form = doc.getForm()
      const rawFields = form.getFields()

      const parsed: ParsedField[] = []
      const initVals: FieldValues = {}

      for (const field of rawFields) {
        const name = field.getName()
        if (field instanceof PDFTextField) {
          parsed.push({ name, kind: 'text', multiline: field.isMultiline() })
          initVals[name] = field.getText() ?? ''
        } else if (field instanceof PDFCheckBox) {
          parsed.push({ name, kind: 'checkbox' })
          initVals[name] = field.isChecked()
        } else if (field instanceof PDFDropdown) {
          parsed.push({ name, kind: 'dropdown', options: field.getOptions() })
          initVals[name] = field.getSelected()[0] ?? ''
        } else if (field instanceof PDFRadioGroup) {
          parsed.push({ name, kind: 'radio', options: field.getOptions() })
          initVals[name] = field.getSelected() ?? ''
        } else if (field instanceof PDFOptionList) {
          parsed.push({ name, kind: 'optionlist', options: field.getOptions() })
          initVals[name] = field.getSelected()
        } else {
          parsed.push({ name, kind: 'unknown' })
        }
      }

      setFile(f)
      setPdfBytes(bytes)
      setFields(parsed)
      setInitialValues(initVals)
      setValues({ ...initVals })
    } catch {
      setError(
        isEn
          ? 'Could not read PDF form fields. Ensure the file is a valid PDF.'
          : 'PDF form alanları okunamadı. Dosyanın geçerli ve şifresiz bir PDF olduğundan emin olun.',
      )
    }
  }

  const handleExport = async () => {
    if (!pdfBytes || !file) return
    setBusy(true)
    setError(null)
    setDoneSize(null)
    try {
      const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true })
      const form = doc.getForm()

      for (const item of fields) {
        const val = values[item.name]
        try {
          if (item.kind === 'text') {
            const tf = form.getTextField(item.name)
            tf.setText(typeof val === 'string' ? val : '')
          } else if (item.kind === 'checkbox') {
            const cb = form.getCheckBox(item.name)
            if (val) cb.check()
            else cb.uncheck()
          } else if (item.kind === 'dropdown') {
            const dd = form.getDropdown(item.name)
            if (typeof val === 'string' && val) dd.select(val)
          } else if (item.kind === 'radio') {
            const rg = form.getRadioGroup(item.name)
            if (typeof val === 'string' && val) rg.select(val)
          } else if (item.kind === 'optionlist') {
            const ol = form.getOptionList(item.name)
            if (Array.isArray(val) && val.length > 0) ol.select(val)
          }
        } catch {
          // Skip individual incompatible fields gracefully
        }
      }

      if (flatten) {
        try {
          form.flatten()
        } catch {
          // Some malformed PDFs fail appearance flattening; keep filled values intact
        }
      }

      const out = await doc.save({ useObjectStreams: true })
      downloadBytes(out, `${stripPdfExt(file.name)}_form.pdf`)
      setDoneSize(out.length)
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : isEn
            ? 'Failed to save filled PDF.'
            : 'Doldurulmuş PDF kaydedilirken hata oluştu.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <ToolLayout tool={tool} onBack={onBack} error={error} onDismissError={() => setError(null)}>
      {!file ? (
        <Dropzone
          accept="application/pdf,.pdf"
          onFiles={handleFile}
          title={isEn ? 'Select a fillable PDF form' : 'Doldurulacak PDF formunu seçin'}
          subtitle={
            isEn
              ? 'Supports AcroForm text inputs, checkboxes, radio groups, and dropdown lists.'
              : 'Metin alanları, onay kutuları, seçim listeleri ve radyo düğmeleri otomatik algılanır.'
          }
        />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22]">
            <div>
              <p className="text-sm font-bold text-stone-900 dark:text-stone-100">{file.name}</p>
              <p className="text-xs text-stone-500 dark:text-zinc-400">
                {formatBytes(file.size)} ·{' '}
                {isEn ? `${fields.length} form field(s) detected` : `${fields.length} form alanı algılandı`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {fields.length > 0 && (
                <button
                  type="button"
                  onClick={() => setValues({ ...initialValues })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium text-stone-600 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {isEn ? 'Reset' : 'Sıfırla'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setFile(null)
                  setPdfBytes(null)
                  setFields([])
                  setDoneSize(null)
                }}
                className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium text-stone-600 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                {isEn ? 'Change File' : 'Farklı Dosya Seç'}
              </button>
            </div>
          </div>

          {fields.length === 0 ? (
            <div className="p-8 rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 text-center space-y-4">
              <ClipboardEdit className="w-10 h-10 text-amber-600 dark:text-amber-400 mx-auto" />
              <div className="space-y-1 max-w-lg mx-auto">
                <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  {isEn
                    ? 'No interactive AcroForm fields found in this PDF'
                    : 'Bu PDF içinde etkileşimli form alanı (AcroForm) bulunamadı'}
                </h2>
                <p className="text-xs sm:text-sm text-stone-600 dark:text-zinc-400">
                  {isEn
                    ? 'This file looks like a flat or scanned form. You can type text boxes and checkmarks directly on it using the Annotate & Edit tool.'
                    : 'Bu belge düzleştirilmiş veya taranmış bir form olabilir. Sayfanın istediğiniz yerine serbestçe yazı, onay işareti ve imza eklemek için PDF Düzenleyici aracını kullanabilirsiniz.'}
                </p>
              </div>
              <a
                href="#/arac/pdf-duzenle"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold transition-colors"
              >
                <span>{isEn ? 'Open in Annotate & Edit PDF' : 'PDF Düzenleyicide Aç'}</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-3 p-5 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22]">
                <h2 className="text-sm font-bold text-stone-900 dark:text-stone-100 mb-2">
                  {isEn ? 'Form Fields' : 'Form Alanları'}
                </h2>
                <div className="space-y-4 max-h-[540px] overflow-y-auto pr-1">
                  {fields.map((f) => {
                    const val = values[f.name]
                    if (f.kind === 'checkbox') {
                      return (
                        <label
                          key={f.name}
                          className="flex items-center gap-3 p-3 rounded-xl border border-stone-200 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-900/60 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(val)}
                            onChange={(e) => setValues((p) => ({ ...p, [f.name]: e.target.checked }))}
                            className="w-4 h-4 accent-red-600"
                          />
                          <span className="text-sm font-medium text-stone-800 dark:text-stone-200 break-all">
                            {f.name}
                          </span>
                        </label>
                      )
                    }

                    if (f.kind === 'dropdown' || f.kind === 'radio') {
                      return (
                        <div key={f.name} className="space-y-1">
                          <label className="block text-xs font-semibold text-stone-700 dark:text-zinc-300">
                            {f.name}
                          </label>
                          <select
                            value={typeof val === 'string' ? val : ''}
                            onChange={(e) => setValues((p) => ({ ...p, [f.name]: e.target.value }))}
                            className="w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-stone-900 dark:text-stone-100"
                          >
                            <option value="">{isEn ? '— Select —' : '— Seçiniz —'}</option>
                            {(f.options ?? []).map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        </div>
                      )
                    }

                    if (f.kind === 'optionlist') {
                      const selected = Array.isArray(val) ? val[0] ?? '' : ''
                      return (
                        <div key={f.name} className="space-y-1">
                          <label className="block text-xs font-semibold text-stone-700 dark:text-zinc-300">
                            {f.name}
                          </label>
                          <select
                            value={selected}
                            onChange={(e) =>
                              setValues((p) => ({ ...p, [f.name]: e.target.value ? [e.target.value] : [] }))
                            }
                            className="w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-stone-900 dark:text-stone-100"
                          >
                            <option value="">{isEn ? '— Select —' : '— Seçiniz —'}</option>
                            {(f.options ?? []).map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        </div>
                      )
                    }

                    if (f.kind === 'text') {
                      return (
                        <div key={f.name} className="space-y-1">
                          <label className="block text-xs font-semibold text-stone-700 dark:text-zinc-300">
                            {f.name}
                          </label>
                          {f.multiline ? (
                            <textarea
                              rows={3}
                              value={typeof val === 'string' ? val : ''}
                              onChange={(e) => setValues((p) => ({ ...p, [f.name]: e.target.value }))}
                              className="w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-stone-900 dark:text-stone-100"
                            />
                          ) : (
                            <input
                              type="text"
                              value={typeof val === 'string' ? val : ''}
                              onChange={(e) => setValues((p) => ({ ...p, [f.name]: e.target.value }))}
                              className="w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-stone-900 dark:text-stone-100"
                            />
                          )}
                        </div>
                      )
                    }

                    return (
                      <div
                        key={f.name}
                        className="px-3 py-2 rounded-xl bg-stone-50 dark:bg-zinc-900 text-xs text-stone-500 dark:text-zinc-400"
                      >
                        {f.name} ({isEn ? 'Unsupported field type' : 'Desteklenmeyen alan türü'})
                      </div>
                    )
                  })}
                </div>
              </div>

              <div className="space-y-4">
                <div className="p-5 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] space-y-4">
                  <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                    {isEn ? 'Export Settings' : 'Çıktı Ayarları'}
                  </h3>

                  <label className="flex items-start gap-2.5 text-xs text-stone-700 dark:text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={flatten}
                      onChange={(e) => setFlatten(e.target.checked)}
                      className="mt-0.5 accent-red-600"
                    />
                    <span>
                      <strong>{isEn ? 'Flatten Form (Recommended)' : 'Formu Sabitle (Flatten)'}</strong>
                      <span className="block text-stone-500 dark:text-zinc-400 mt-0.5">
                        {isEn
                          ? 'Locks inputs into the page so others cannot edit your answers later.'
                          : 'Doldurduğunuz cevapları sayfaya sabitler, sonradan değiştirilmesini önler.'}
                      </span>
                    </span>
                  </label>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleExport}
                    className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    {busy ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                    {isEn ? 'Save & Download PDF' : 'Formu Kaydet & İndir'}
                  </button>

                  {doneSize !== null && (
                    <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-medium">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>
                        {isEn
                          ? `Downloaded (${formatBytes(doneSize)})`
                          : `Form başarıyla indirildi (${formatBytes(doneSize)})`}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </ToolLayout>
  )
}
