import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, GitCompareArrows, Loader2 } from 'lucide-react'
import { ToolLayout } from '../components/ToolLayout'
import { Dropzone } from '../components/Dropzone'
import { loadPdfJsDocument } from '../lib/pdfjs'
import type { ToolProps } from './types'

interface DiffLine {
  type: 'same' | 'add' | 'del'
  text: string
}

function diffLines(a: string[], b: string[]): DiffLine[] {
  const m = a.length
  const n = b.length
  if (m * n > 200000) {
    // Fallback fast set diff for huge pages
    const setA = new Set(a)
    const setB = new Set(b)
    const out: DiffLine[] = []
    for (const l of a) out.push({ type: setB.has(l) ? 'same' : 'del', text: l })
    for (const l of b) if (!setA.has(l)) out.push({ type: 'add', text: l })
    return out
  }
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0))
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] =
        a[i] === b[j] ? 1 + dp[i + 1][j + 1] : Math.max(dp[i + 1][j], dp[i][j + 1])
    }
  }
  const res: DiffLine[] = []
  let i = 0
  let j = 0
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      res.push({ type: 'same', text: a[i] })
      i++
      j++
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      res.push({ type: 'del', text: a[i] })
      i++
    } else {
      res.push({ type: 'add', text: b[j] })
      j++
    }
  }
  while (i < m) res.push({ type: 'del', text: a[i++] })
  while (j < n) res.push({ type: 'add', text: b[j++] })
  return res
}

async function renderPageCanvas(bytes: Uint8Array, pageNum: number): Promise<HTMLCanvasElement | null> {
  const doc = await loadPdfJsDocument(bytes)
  if (pageNum > doc.numPages) return null
  const page = await doc.getPage(pageNum)
  const vp = page.getViewport({ scale: 1.15 })
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.floor(vp.width))
  canvas.height = Math.max(1, Math.floor(vp.height))
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  await page.render({ canvasContext: ctx, viewport: vp }).promise
  return canvas
}

async function extractLines(bytes: Uint8Array, pageNum: number): Promise<string[]> {
  const doc = await loadPdfJsDocument(bytes)
  if (pageNum > doc.numPages) return []
  const page = await doc.getPage(pageNum)
  const content = await page.getTextContent()
  const items = content.items as unknown as { str: string; transform: number[]; hasEOL?: boolean }[]
  const lines: string[] = []
  let cur = ''
  let lastY: number | null = null
  for (const it of items) {
    const y = Math.round(it.transform?.[5] ?? 0)
    if (lastY !== null && Math.abs(y - lastY) > 4 && cur.trim()) {
      lines.push(cur.trim())
      cur = ''
    }
    cur += (cur && !cur.endsWith(' ') ? ' ' : '') + it.str
    lastY = y
    if (it.hasEOL && cur.trim()) {
      lines.push(cur.trim())
      cur = ''
      lastY = null
    }
  }
  if (cur.trim()) lines.push(cur.trim())
  return lines
}

export function CompareTool({ tool, onBack }: ToolProps) {
  const [fileA, setFileA] = useState<{ file: File; bytes: Uint8Array; pages: number } | null>(null)
  const [fileB, setFileB] = useState<{ file: File; bytes: Uint8Array; pages: number } | null>(null)
  const [pageNum, setPageNum] = useState(1)
  const [tab, setTab] = useState<'visual' | 'text'>('visual')
  const [busy, setBusy] = useState(false)
  const [imgA, setImgA] = useState<string | null>(null)
  const [imgB, setImgB] = useState<string | null>(null)
  const [imgDiff, setImgDiff] = useState<string | null>(null)
  const [diffPct, setDiffPct] = useState<number>(0)
  const [textDiff, setTextDiff] = useState<DiffLine[]>([])
  const [error, setError] = useState<string | null>(null)

  const pickFile = async (which: 'A' | 'B', files: File[]) => {
    const f = files[0]
    if (!f) return
    setError(null)
    try {
      const bytes = new Uint8Array(await f.arrayBuffer())
      const doc = await loadPdfJsDocument(bytes)
      const entry = { file: f, bytes, pages: doc.numPages }
      if (which === 'A') setFileA(entry)
      else setFileB(entry)
      setPageNum(1)
    } catch {
      setError(`"${f.name}" okunamadı.`)
    }
  }

  useEffect(() => {
    if (!fileA || !fileB) return
    let cancelled = false
    const run = async () => {
      setBusy(true)
      try {
        const [cA, cB, linesA, linesB] = await Promise.all([
          renderPageCanvas(fileA.bytes, pageNum),
          renderPageCanvas(fileB.bytes, pageNum),
          extractLines(fileA.bytes, pageNum),
          extractLines(fileB.bytes, pageNum),
        ])
        if (cancelled) return

        setImgA(cA ? cA.toDataURL('image/jpeg', 0.9) : null)
        setImgB(cB ? cB.toDataURL('image/jpeg', 0.9) : null)
        setTextDiff(diffLines(linesA, linesB))

        if (cA && cB) {
          const w = Math.max(cA.width, cB.width)
          const h = Math.max(cA.height, cB.height)
          const dCanvas = document.createElement('canvas')
          dCanvas.width = w
          dCanvas.height = h
          const dCtx = dCanvas.getContext('2d')!
          dCtx.fillStyle = '#FFFFFF'
          dCtx.fillRect(0, 0, w, h)
          dCtx.globalAlpha = 0.28
          dCtx.drawImage(cB, 0, 0)
          dCtx.globalAlpha = 1

          const aData = cA.getContext('2d')!.getImageData(0, 0, cA.width, cA.height).data
          const bData = cB.getContext('2d')!.getImageData(0, 0, cB.width, cB.height).data
          const outImg = dCtx.getImageData(0, 0, w, h)
          const o = outImg.data
          let changed = 0
          const total = w * h

          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              const idxOut = (y * w + x) * 4
              const inA = x < cA.width && y < cA.height
              const inB = x < cB.width && y < cB.height
              const iA = inA ? (y * cA.width + x) * 4 : -1
              const iB = inB ? (y * cB.width + x) * 4 : -1
              const rA = iA >= 0 ? aData[iA] : 255
              const gA = iA >= 0 ? aData[iA + 1] : 255
              const bA = iA >= 0 ? aData[iA + 2] : 255
              const rB = iB >= 0 ? bData[iB] : 255
              const gB = iB >= 0 ? bData[iB + 1] : 255
              const bB = iB >= 0 ? bData[iB + 2] : 255

              if (Math.abs(rA - rB) + Math.abs(gA - gB) + Math.abs(bA - bB) > 45) {
                changed++
                o[idxOut] = 239
                o[idxOut + 1] = 68
                o[idxOut + 2] = 68
                o[idxOut + 3] = 255
              }
            }
          }
          dCtx.putImageData(outImg, 0, 0)
          setImgDiff(dCanvas.toDataURL('image/png'))
          setDiffPct(Number(((changed / total) * 100).toFixed(2)))
        } else {
          setImgDiff(null)
          setDiffPct(100)
        }
      } catch {
        if (!cancelled) setError('Sayfa karşılaştırması yapılamadı.')
      } finally {
        if (!cancelled) setBusy(false)
      }
    }
    run()
    return () => {
      cancelled = true
    }
  }, [fileA, fileB, pageNum])

  const maxPages = Math.max(fileA?.pages ?? 0, fileB?.pages ?? 0)

  return (
    <ToolLayout tool={tool} onBack={onBack} error={error} onDismissError={() => setError(null)}>
      {!fileA || !fileB ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-2">
            <p className="text-sm font-semibold">1. Belge A (Eski Sürüm)</p>
            {fileA ? (
              <div className="p-5 rounded-2xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/30 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold">{fileA.file.name}</p>
                  <p className="text-xs text-stone-500">{fileA.pages} sayfa hazır</p>
                </div>
                <button
                  type="button"
                  onClick={() => setFileA(null)}
                  className="text-xs font-semibold text-red-600 cursor-pointer"
                >
                  Değiştir
                </button>
              </div>
            ) : (
              <Dropzone
                compact
                accept=".pdf,application/pdf"
                onFiles={(f) => pickFile('A', f)}
                title="Eski Sürüm PDF"
                buttonLabel="Belge A Seç"
              />
            )}
          </div>

          <div className="space-y-2">
            <p className="text-sm font-semibold">2. Belge B (Yeni Sürüm)</p>
            {fileB ? (
              <div className="p-5 rounded-2xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/30 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold">{fileB.file.name}</p>
                  <p className="text-xs text-stone-500">{fileB.pages} sayfa hazır</p>
                </div>
                <button
                  type="button"
                  onClick={() => setFileB(null)}
                  className="text-xs font-semibold text-red-600 cursor-pointer"
                >
                  Değiştir
                </button>
              </div>
            ) : (
              <Dropzone
                compact
                accept=".pdf,application/pdf"
                onFiles={(f) => pickFile('B', f)}
                title="Yeni Sürüm PDF"
                buttonLabel="Belge B Seç"
              />
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTab('visual')}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer ${
                  tab === 'visual'
                    ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                    : 'bg-stone-100 dark:bg-zinc-800'
                }`}
              >
                Görsel Fark
              </button>
              <button
                type="button"
                onClick={() => setTab('text')}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer ${
                  tab === 'text'
                    ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                    : 'bg-stone-100 dark:bg-zinc-800'
                }`}
              >
                Metin Farkı
              </button>
              <span className="ml-2 px-2.5 py-1 rounded-full bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 text-xs font-semibold inline-flex items-center gap-1">
                <GitCompareArrows className="w-3.5 h-3.5" />
                %{diffPct} piksel farkı
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pageNum <= 1}
                onClick={() => setPageNum((p) => p - 1)}
                className="p-2 rounded-lg border border-stone-200 dark:border-zinc-700 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-semibold px-1">
                Sayfa {pageNum} / {maxPages}
              </span>
              <button
                type="button"
                disabled={pageNum >= maxPages}
                onClick={() => setPageNum((p) => p + 1)}
                className="p-2 rounded-lg border border-stone-200 dark:border-zinc-700 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setFileA(null)
                  setFileB(null)
                }}
                className="ml-2 px-3 py-2 rounded-xl border border-stone-200 dark:border-zinc-700 text-xs font-semibold cursor-pointer"
              >
                Yeni Karşılaştırma
              </button>
            </div>
          </div>

          {busy ? (
            <div className="p-14 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] flex flex-col items-center gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-red-600" />
              <p className="text-sm text-stone-500">Sayfalar karşılaştırılıyor...</p>
            </div>
          ) : tab === 'visual' ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(
                [
                  [`Belge A (${fileA.file.name})`, imgA],
                  ['Değişiklik Haritası (Kırmızı)', imgDiff],
                  [`Belge B (${fileB.file.name})`, imgB],
                ] as const
              ).map(([lbl, url]) => (
                <div
                  key={lbl}
                  className="rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] p-3 space-y-2"
                >
                  <p className="text-xs font-semibold truncate text-stone-600 dark:text-zinc-300">{lbl}</p>
                  {url ? (
                    <img src={url} alt={lbl} className="w-full rounded-lg border border-stone-100 dark:border-zinc-800" />
                  ) : (
                    <div className="aspect-[3/4] rounded-lg bg-stone-100 dark:bg-zinc-900 flex items-center justify-center text-xs text-stone-400">
                      Bu sayfada içerik yok
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] p-4 font-mono text-xs space-y-1 max-h-[540px] overflow-y-auto">
              {textDiff.length === 0 ? (
                <p className="text-stone-400">Bu sayfada çıkarılabilir metin bulunamadı.</p>
              ) : (
                textDiff.map((ln, idx) => (
                  <div
                    key={idx}
                    className={`px-2.5 py-1 rounded ${
                      ln.type === 'add'
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200'
                        : ln.type === 'del'
                          ? 'bg-red-50 dark:bg-red-950/50 text-red-800 dark:text-red-200 line-through'
                          : 'text-stone-600 dark:text-zinc-400'
                    }`}
                  >
                    <span className="mr-2 font-bold">
                      {ln.type === 'add' ? '+' : ln.type === 'del' ? '-' : ' '}
                    </span>
                    {ln.text}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </ToolLayout>
  )
}
