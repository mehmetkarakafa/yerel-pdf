import { useState } from 'react'
import { PDFDocument as CantooPDFDocument } from '@cantoo/pdf-lib'
import { PDFDocument, degrees } from 'pdf-lib'
import JSZip from 'jszip'
import {
  ArrowDown,
  ArrowUp,
  BookmarkCheck,
  Loader2,
  Play,
  Plus,
  Save,
  Trash2,
  Workflow,
} from 'lucide-react'
import { ToolLayout } from '../components/ToolLayout'
import { Dropzone } from '../components/Dropzone'
import { loadPdfJsDocument } from '../lib/pdfjs'
import { renderTextToPngBytes } from '../lib/canvasText'
import { downloadBlob, downloadBytes, formatBytes, stripPdfExt } from '../lib/download'
import type { ToolProps } from './types'

type StepKind =
  | 'merge'
  | 'rotate'
  | 'page-numbers'
  | 'watermark'
  | 'clean-metadata'
  | 'compress'
  | 'protect'

interface WorkflowStep {
  id: string
  kind: StepKind
  rotateAngle?: 90 | 180 | 270
  numSkipFirst?: boolean
  watermarkText?: string
  watermarkOpacity?: number
  watermarkTiled?: boolean
  compressTargetMb?: number // 0 = balanced
  password?: string
}

interface SavedWorkflow {
  id: string
  name: string
  steps: WorkflowStep[]
}

const STEP_LABELS: Record<StepKind, string> = {
  merge: 'Dosyaları Tek PDF’de Birleştir',
  rotate: 'Sayfaları Döndür',
  'page-numbers': 'Sayfa Numarası Ekle',
  watermark: 'Filigran Ekle',
  'clean-metadata': 'Gizli Meta Verileri Temizle',
  compress: 'Hedef Boyuta Sıkıştır',
  protect: 'AES-256 Şifrele',
}

const RECIPES: { title: string; desc: string; steps: Omit<WorkflowStep, 'id'>[] }[] = [
  {
    title: 'ÖSYM / Başvuru Paketi',
    desc: 'Birleştir → Meta Veri Temizle → < 2 MB Sıkıştır',
    steps: [
      { kind: 'merge' },
      { kind: 'clean-metadata' },
      { kind: 'compress', compressTargetMb: 1.92 },
    ],
  },
  {
    title: 'Gizli Sözleşme Paketi',
    desc: 'Sayfa Numarası → GİZLİ Filigran → Meta Temizle → Şifrele',
    steps: [
      { kind: 'page-numbers', numSkipFirst: false },
      { kind: 'watermark', watermarkText: 'GİZLİ', watermarkOpacity: 0.22, watermarkTiled: false },
      { kind: 'clean-metadata' },
      { kind: 'protect', password: '1234' },
    ],
  },
  {
    title: 'Hızlı Arşiv Temizliği',
    desc: 'Meta Veri Temizle → Dengeli Sıkıştır',
    steps: [{ kind: 'clean-metadata' }, { kind: 'compress', compressTargetMb: 0 }],
  },
]

function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}

async function compressBytes(bytes: Uint8Array, targetMb: number): Promise<Uint8Array> {
  const loaded = await PDFDocument.load(bytes)
  const structural = await loaded.save({ useObjectStreams: true })
  const targetBytes = targetMb > 0 ? targetMb * 1024 * 1024 : Infinity
  if (targetMb > 0 && structural.byteLength <= targetBytes) return structural

  const attempts: [number, number][] =
    targetMb === 0
      ? [[1.3, 0.72]]
      : [
          [1.4, 0.8],
          [1.15, 0.68],
          [0.95, 0.54],
          [0.8, 0.4],
        ]

  let best = structural
  const jsDoc = await loadPdfJsDocument(bytes)
  for (const [scale, q] of attempts) {
    const out = await PDFDocument.create()
    for (let i = 1; i <= jsDoc.numPages; i++) {
      const page = await jsDoc.getPage(i)
      const origVp = page.getViewport({ scale: 1 })
      const vp = page.getViewport({ scale })
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.floor(vp.width))
      canvas.height = Math.max(1, Math.floor(vp.height))
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = '#FFFFFF'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      await page.render({ canvasContext: ctx, viewport: vp }).promise
      const blob = await new Promise<Blob>((res, rej) =>
        canvas.toBlob((b) => (b ? res(b) : rej(new Error('JPEG hatası'))), 'image/jpeg', q),
      )
      const jpg = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()))
      const p = out.addPage([origVp.width, origVp.height])
      p.drawImage(jpg, { x: 0, y: 0, width: origVp.width, height: origVp.height })
    }
    const cand = await out.save({ useObjectStreams: true })
    if (cand.byteLength < best.byteLength) best = cand
    if (targetMb > 0 && cand.byteLength <= targetBytes) return cand
  }
  return best
}

async function runSinglePipeline(
  initialBytes: Uint8Array,
  steps: WorkflowStep[],
  onProgress: (msg: string) => void,
): Promise<Uint8Array> {
  let current = initialBytes

  for (let idx = 0; idx < steps.length; idx++) {
    const st = steps[idx]
    if (st.kind === 'merge') continue
    onProgress(`Adım ${idx + 1}/${steps.length}: ${STEP_LABELS[st.kind]}...`)

    if (st.kind === 'rotate') {
      const doc = await PDFDocument.load(current)
      const delta = st.rotateAngle || 90
      for (const page of doc.getPages()) {
        page.setRotation(degrees((page.getRotation().angle + delta) % 360))
      }
      current = await doc.save()
    } else if (st.kind === 'page-numbers') {
      const doc = await PDFDocument.load(current)
      const pages = doc.getPages()
      const skip = Boolean(st.numSkipFirst)
      for (let i = 0; i < pages.length; i++) {
        if (skip && i === 0) continue
        const n = skip ? i : i + 1
        const tot = skip ? pages.length - 1 : pages.length
        const stamp = await renderTextToPngBytes({
          text: `${n} / ${tot}`,
          fontSizePt: 11,
          colorHex: '#1C1917',
          opacity: 0.9,
        })
        const png = await doc.embedPng(stamp.pngBytes)
        const { width } = pages[i].getSize()
        pages[i].drawImage(png, {
          x: (width - stamp.widthPt) / 2,
          y: 22,
          width: stamp.widthPt,
          height: stamp.heightPt,
        })
      }
      current = await doc.save()
    } else if (st.kind === 'watermark') {
      const text = (st.watermarkText || 'GİZLİ').trim()
      if (text) {
        const doc = await PDFDocument.load(current)
        const stamp = await renderTextToPngBytes({
          text,
          fontSizePt: st.watermarkTiled ? 26 : 42,
          colorHex: '#DC2626',
          opacity: st.watermarkOpacity ?? 0.24,
          bold: true,
        })
        const png = await doc.embedPng(stamp.pngBytes)
        const rad = (-35 * Math.PI) / 180
        for (const page of doc.getPages()) {
          const { width, height } = page.getSize()
          const centers = st.watermarkTiled
            ? [0.22, 0.5, 0.78].flatMap((rx) => [0.22, 0.5, 0.78].map((ry) => [width * rx, height * ry] as const))
            : ([[width / 2, height / 2]] as const)
          for (const [cx, cy] of centers) {
            const dx = (stamp.widthPt / 2) * Math.cos(rad) - (stamp.heightPt / 2) * Math.sin(rad)
            const dy = (stamp.widthPt / 2) * Math.sin(rad) + (stamp.heightPt / 2) * Math.cos(rad)
            page.drawImage(png, {
              x: cx - dx,
              y: cy - dy,
              width: stamp.widthPt,
              height: stamp.heightPt,
              rotate: degrees(-35),
            })
          }
        }
        current = await doc.save()
      }
    } else if (st.kind === 'clean-metadata') {
      const doc = await PDFDocument.load(current)
      doc.setTitle('')
      doc.setAuthor('')
      doc.setSubject('')
      doc.setKeywords([])
      doc.setCreator('')
      doc.setProducer('')
      doc.setCreationDate(new Date(0))
      doc.setModificationDate(new Date(0))
      current = await doc.save()
    } else if (st.kind === 'compress') {
      current = await compressBytes(current, st.compressTargetMb ?? 1.92)
    } else if (st.kind === 'protect') {
      const pass = (st.password || '').trim()
      if (pass) {
        const doc = await CantooPDFDocument.load(current)
        doc.encrypt({
          userPassword: pass,
          ownerPassword: pass,
          algorithm: 'AES-256',
          permissions: { printing: 'highResolution', copying: false, modifying: false },
        })
        current = await doc.save({ useObjectStreams: false })
      }
    }
  }

  return current
}

export function WorkflowTool({ tool, onBack }: ToolProps) {
  const [files, setFiles] = useState<File[]>([])
  const [steps, setSteps] = useState<WorkflowStep[]>(
    RECIPES[0].steps.map((s) => ({ ...s, id: uid() })),
  )
  const [saved, setSaved] = useState<SavedWorkflow[]>(() => {
    try {
      const raw = localStorage.getItem('yerelpdf-workflows')
      return raw ? JSON.parse(raw) : []
    } catch {
      return []
    }
  })
  const [saveName, setSaveName] = useState('')
  const [busy, setBusy] = useState(false)
  const [statusLog, setStatusLog] = useState('')
  const [error, setError] = useState<string | null>(null)

  const addStep = (kind: StepKind) => {
    const defaults: WorkflowStep = {
      id: uid(),
      kind,
      rotateAngle: 90,
      numSkipFirst: false,
      watermarkText: 'GİZLİ',
      watermarkOpacity: 0.24,
      watermarkTiled: false,
      compressTargetMb: 1.92,
      password: '',
    }
    setSteps((prev) => [...prev, defaults])
  }

  const updateStep = (id: string, patch: Partial<WorkflowStep>) => {
    setSteps((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)))
  }

  const moveStep = (idx: number, dir: -1 | 1) => {
    setSteps((prev) => {
      const t = idx + dir
      if (t < 0 || t >= prev.length) return prev
      const copy = [...prev]
      ;[copy[idx], copy[t]] = [copy[t], copy[idx]]
      return copy
    })
  }

  const removeStep = (id: string) => {
    setSteps((prev) => prev.filter((s) => s.id !== id))
  }

  const saveWorkflow = () => {
    if (!saveName.trim() || steps.length === 0) return
    const next: SavedWorkflow[] = [
      { id: uid(), name: saveName.trim(), steps },
      ...saved.filter((w) => w.name !== saveName.trim()),
    ]
    setSaved(next)
    localStorage.setItem('yerelpdf-workflows', JSON.stringify(next))
    setSaveName('')
  }

  const runWorkflow = async () => {
    if (files.length === 0 || steps.length === 0) return
    setBusy(true)
    setError(null)
    setStatusLog('İş akışı başlatılıyor...')

    try {
      const hasMerge = steps.some((s) => s.kind === 'merge')
      if (hasMerge) {
        setStatusLog('Adım: PDF dosyaları birleştiriliyor...')
        const merged = await PDFDocument.create()
        for (const f of files) {
          const src = await PDFDocument.load(new Uint8Array(await f.arrayBuffer()))
          const copied = await merged.copyPages(src, src.getPageIndices())
          for (const p of copied) merged.addPage(p)
        }
        const mergedBytes = await merged.save()
        const finalBytes = await runSinglePipeline(mergedBytes, steps, setStatusLog)
        downloadBytes(finalBytes, 'is-akisi-sonuc.pdf')
      } else if (files.length === 1) {
        const bytes = new Uint8Array(await files[0].arrayBuffer())
        const finalBytes = await runSinglePipeline(bytes, steps, setStatusLog)
        downloadBytes(finalBytes, `${stripPdfExt(files[0].name)}-is-akisi.pdf`)
      } else {
        const zip = new JSZip()
        for (let i = 0; i < files.length; i++) {
          const f = files[i]
          const bytes = new Uint8Array(await f.arrayBuffer())
          const out = await runSinglePipeline(bytes, steps, (m) =>
            setStatusLog(`Dosya ${i + 1}/${files.length} (${f.name}) · ${m}`),
          )
          zip.file(`${stripPdfExt(f.name)}-islenmis.pdf`, out)
        }
        const blob = await zip.generateAsync({ type: 'blob' })
        downloadBlob(blob, 'toplu-is-akisi.zip')
      }
      setStatusLog('Tüm adımlar başarıyla tamamlandı!')
    } catch {
      setError('İş akışı yürütülürken hata oluştu. Şifreli PDF veya hatalı parametre olmadığından emin olun.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <ToolLayout tool={tool} onBack={onBack} error={error} onDismissError={() => setError(null)}>
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {RECIPES.map((r) => (
            <button
              key={r.title}
              type="button"
              onClick={() => setSteps(r.steps.map((s) => ({ ...s, id: uid() })))}
              className="p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] hover:border-red-400 text-left transition-all cursor-pointer"
            >
              <div className="flex items-center gap-2 text-sm font-bold text-stone-900 dark:text-stone-100">
                <Workflow className="w-4 h-4 text-red-600 shrink-0" />
                {r.title}
              </div>
              <p className="mt-1 text-xs text-stone-500 dark:text-zinc-400">{r.desc}</p>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-4">
            <div className="p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold">İş Akışı Adımları ({steps.length})</p>
                <span className="text-xs text-emerald-600 font-semibold">Sınırsız & Ücretsiz</span>
              </div>

              {steps.length === 0 ? (
                <p className="text-xs text-stone-400 py-4 text-center">
                  Aşağıdan adım ekleyerek kendi otomasyonunu oluştur.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {steps.map((st, idx) => (
                    <div
                      key={st.id}
                      className="p-3 rounded-xl border border-stone-200 dark:border-zinc-700 bg-stone-50/70 dark:bg-zinc-900/60 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs sm:text-sm font-semibold">
                          {idx + 1}. {STEP_LABELS[st.kind]}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveStep(idx, -1)}
                            className="p-1 rounded hover:bg-stone-200 dark:hover:bg-zinc-700 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === steps.length - 1}
                            onClick={() => moveStep(idx, 1)}
                            className="p-1 rounded hover:bg-stone-200 dark:hover:bg-zinc-700 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeStep(st.id)}
                            className="p-1 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {st.kind === 'rotate' && (
                        <div className="flex gap-2">
                          {([90, 180, 270] as const).map((deg) => (
                            <button
                              key={deg}
                              type="button"
                              onClick={() => updateStep(st.id, { rotateAngle: deg })}
                              className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                                st.rotateAngle === deg
                                  ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                                  : 'bg-white dark:bg-zinc-800 border border-stone-200 dark:border-zinc-700'
                              }`}
                            >
                              {deg}°
                            </button>
                          ))}
                        </div>
                      )}

                      {st.kind === 'page-numbers' && (
                        <label className="flex items-center gap-2 text-xs cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(st.numSkipFirst)}
                            onChange={(e) => updateStep(st.id, { numSkipFirst: e.target.checked })}
                            className="w-3.5 h-3.5 accent-red-600"
                          />
                          İlk sayfayı (kapağı) atla
                        </label>
                      )}

                      {st.kind === 'watermark' && (
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={st.watermarkText ?? ''}
                            onChange={(e) => updateStep(st.id, { watermarkText: e.target.value })}
                            placeholder="Filigran metni"
                            className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs"
                          />
                          <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(st.watermarkTiled)}
                              onChange={(e) => updateStep(st.id, { watermarkTiled: e.target.checked })}
                              className="w-3.5 h-3.5 accent-red-600"
                            />
                            3×3 Desen
                          </label>
                        </div>
                      )}

                      {st.kind === 'compress' && (
                        <div className="flex flex-wrap gap-1.5">
                          {(
                            [
                              [0.95, '< 1 MB'],
                              [1.92, '< 2 MB (ÖSYM)'],
                              [4.85, '< 5 MB (UYAP)'],
                              [0, 'Dengeli'],
                            ] as const
                          ).map(([mb, lbl]) => (
                            <button
                              key={lbl}
                              type="button"
                              onClick={() => updateStep(st.id, { compressTargetMb: mb })}
                              className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                                st.compressTargetMb === mb
                                  ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                                  : 'bg-white dark:bg-zinc-800 border border-stone-200 dark:border-zinc-700'
                              }`}
                            >
                              {lbl}
                            </button>
                          ))}
                        </div>
                      )}

                      {st.kind === 'protect' && (
                        <input
                          type="password"
                          value={st.password ?? ''}
                          onChange={(e) => updateStep(st.id, { password: e.target.value })}
                          placeholder="Belge açılış şifresi girin"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs"
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-2 border-t border-stone-100 dark:border-zinc-800">
                <p className="text-xs font-semibold text-stone-500 mb-2">Adım Ekle:</p>
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(STEP_LABELS) as StepKind[]).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => addStep(k)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 hover:bg-stone-100 dark:hover:bg-zinc-800 text-xs font-medium cursor-pointer"
                    >
                      <Plus className="w-3 h-3 text-red-600" />
                      {STEP_LABELS[k]}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  placeholder="Tarife ad verip tarayıcıya kaydet (ör: Fatura Paketi)"
                  className="flex-1 px-3 py-2 rounded-xl border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-900 text-xs sm:text-sm"
                />
                <button
                  type="button"
                  disabled={!saveName.trim() || steps.length === 0}
                  onClick={saveWorkflow}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-semibold disabled:opacity-40 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  Kaydet
                </button>
              </div>

              {saved.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {saved.map((w) => (
                    <div
                      key={w.id}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-stone-100 dark:bg-zinc-800 text-xs font-medium"
                    >
                      <button
                        type="button"
                        onClick={() => setSteps(w.steps.map((s) => ({ ...s, id: uid() })))}
                        className="inline-flex items-center gap-1 hover:text-red-600 cursor-pointer"
                      >
                        <BookmarkCheck className="w-3.5 h-3.5 text-emerald-600" />
                        {w.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = saved.filter((x) => x.id !== w.id)
                          setSaved(next)
                          localStorage.setItem('yerelpdf-workflows', JSON.stringify(next))
                        }}
                        className="text-stone-400 hover:text-red-500 ml-1 cursor-pointer"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <Dropzone
              compact
              accept=".pdf,application/pdf"
              multiple
              onFiles={(picked) => setFiles((prev) => [...prev, ...picked])}
              title="İşlenecek PDF dosyalarını ekleyin"
              subtitle="Birleştir yoksa çoklu dosyalar ZIP olarak indirilir"
              buttonLabel="PDF Dosyaları Seç"
            />

            {files.length > 0 && (
              <div className="rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] divide-y divide-stone-100 dark:divide-zinc-800">
                {files.map((f, idx) => (
                  <div key={`${f.name}-${idx}`} className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                    <span className="truncate font-medium">
                      {f.name} <span className="text-stone-400">({formatBytes(f.size)})</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-red-500 hover:underline ml-2 shrink-0 cursor-pointer"
                    >
                      Kaldır
                    </button>
                  </div>
                ))}
              </div>
            )}

            {statusLog && (
              <div className="p-3.5 rounded-xl bg-stone-100 dark:bg-zinc-900 text-xs font-medium text-stone-700 dark:text-zinc-300">
                {statusLog}
              </div>
            )}

            <button
              type="button"
              disabled={busy || files.length === 0 || steps.length === 0}
              onClick={runWorkflow}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-45 text-white font-semibold text-sm cursor-pointer disabled:cursor-not-allowed"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              {busy ? 'İş Akışı Çalışıyor...' : 'İş Akışını Başlat ve İndir'}
            </button>
          </div>
        </div>
      </div>
    </ToolLayout>
  )
}
