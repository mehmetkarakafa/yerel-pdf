import { useEffect, useMemo, useState } from 'react'
import { Search, ShieldCheck, Star, Zap } from 'lucide-react'
import { Navbar } from './components/Navbar'
import { CommandSearch } from './components/CommandSearch'
import { ToolIcon } from './components/ToolIcon'
import { BRAND } from './config/brand'
import { CATEGORY_LABELS, getToolBySlug, TOOLS, type ToolCategory, type ToolDef } from './config/tools'
import { MergeTool } from './tools/MergeTool'
import { SplitTool } from './tools/SplitTool'
import { OrganizeTool } from './tools/OrganizeTool'
import { CompressTool } from './tools/CompressTool'
import { ImgToPdfTool } from './tools/ImgToPdfTool'
import { PdfToImgTool } from './tools/PdfToImgTool'
import { IdCardTool } from './tools/IdCardTool'
import { PageNumbersTool } from './tools/PageNumbersTool'
import { WatermarkTool } from './tools/WatermarkTool'
import { CropTool } from './tools/CropTool'
import { MetadataTool } from './tools/MetadataTool'
import { PdfToMarkdownTool } from './tools/PdfToMarkdownTool'
import { ProtectTool } from './tools/ProtectTool'
import { UnlockTool } from './tools/UnlockTool'
import { SignTool } from './tools/SignTool'
import { RedactTool } from './tools/RedactTool'
import { EditTool } from './tools/EditTool'
import { CompareTool } from './tools/CompareTool'
import { NUpTool } from './tools/NUpTool'
import { OcrTool } from './tools/OcrTool'
import { WorkflowTool } from './tools/WorkflowTool'
import { RepairTool } from './tools/RepairTool'
import { WordToPdfTool } from './tools/WordToPdfTool'
import { ExcelToPdfTool } from './tools/ExcelToPdfTool'
import { HtmlToPdfTool } from './tools/HtmlToPdfTool'

function readSlugFromHash(): string | null {
  const hash = window.location.hash
  const m = /^#\/arac\/([a-z0-9-]+)$/.exec(hash)
  return m ? m[1] : null
}

function ToolCard({
  tool,
  isFav,
  onToggleFav,
  onOpen,
}: {
  tool: ToolDef
  isFav: boolean
  onToggleFav: (id: string) => void
  onOpen: (slug: string) => void
}) {
  return (
    <div
      onClick={() => onOpen(tool.slug)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onOpen(tool.slug)
        }
      }}
      className="group relative rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] p-5 hover:border-red-400/80 dark:hover:border-red-500/70 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between"
    >
      <div>
        <div className="flex items-start justify-between gap-2 mb-3.5">
          <span
            className={`w-11 h-11 rounded-xl flex items-center justify-center ${tool.accentBg} ${tool.accentText} group-hover:scale-105 transition-transform`}
          >
            <ToolIcon name={tool.iconName} className="w-5 h-5" />
          </span>

          <div className="flex items-center gap-1.5">
            {tool.badge && (
              <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 border border-red-200/70 dark:border-red-900/60">
                {tool.badge}
              </span>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onToggleFav(tool.id)
              }}
              aria-label={isFav ? 'Favorilerden çıkar' : 'Favorilere ekle'}
              title={isFav ? 'Favorilerden çıkar' : 'Favorilere sabitle'}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                isFav
                  ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/40'
                  : 'text-stone-300 dark:text-zinc-600 hover:text-amber-500 hover:bg-stone-100 dark:hover:bg-zinc-800'
              }`}
            >
              <Star className={`w-4 h-4 ${isFav ? 'fill-amber-400' : ''}`} />
            </button>
          </div>
        </div>

        <h3 className="text-base font-bold text-stone-900 dark:text-stone-100 group-hover:text-red-600 dark:group-hover:text-red-400 transition-colors">
          {tool.title}
        </h3>
        <p className="mt-1.5 text-xs sm:text-sm text-stone-500 dark:text-zinc-400 leading-relaxed">
          {tool.shortDesc}
        </p>
      </div>
    </div>
  )
}

export function App() {
  const [activeSlug, setActiveSlug] = useState<string | null>(() => readSlugFromHash())
  const [dark, setDark] = useState<boolean>(() => localStorage.getItem('yerelpdf-theme') === 'dark')
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('yerelpdf-favs')
      return raw ? JSON.parse(raw) : []
    } catch {
      return []
    }
  })
  const [category, setCategory] = useState<'hepsi' | ToolCategory>('hepsi')
  const [inlineQuery, setInlineQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('yerelpdf-theme', dark ? 'dark' : 'light')
  }, [dark])

  useEffect(() => {
    localStorage.setItem('yerelpdf-favs', JSON.stringify(favorites))
  }, [favorites])

  useEffect(() => {
    const onHash = () => setActiveSlug(readSlugFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const openTool = (slug: string) => {
    window.location.hash = `#/arac/${slug}`
    setActiveSlug(slug)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const goHome = () => {
    window.location.hash = '#/'
    setActiveSlug(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const toggleFav = (id: string) => {
    setFavorites((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const activeTool = activeSlug ? getToolBySlug(activeSlug) : undefined

  useEffect(() => {
    const defaultTitle = 'YerelPDF — %100 Ücretsiz & Gizlilik Odaklı PDF Stüdyosu'
    const defaultDesc =
      'Dosyaların cihazından hiç çıkmaz. Tarayıcıda %100 yerel ve ücretsiz PDF birleştirme, bölme, hedef boyut sıkıştırma, kimlik PDF, OCR ve daha fazlası.'
    document.title = activeTool ? `${activeTool.title} | YerelPDF` : defaultTitle
    const metaDesc = document.querySelector('meta[name="description"]')
    if (metaDesc) {
      metaDesc.setAttribute('content', activeTool ? activeTool.shortDesc : defaultDesc)
    }
  }, [activeTool])

  const favoriteTools = useMemo(
    () => TOOLS.filter((t) => favorites.includes(t.id)),
    [favorites],
  )

  const filteredTools = useMemo(() => {
    const q = inlineQuery.trim().toLocaleLowerCase('tr-TR')
    return TOOLS.filter((t) => {
      const catOk = category === 'hepsi' || t.category === category
      if (!catOk) return false
      if (!q) return true
      return (
        t.title.toLocaleLowerCase('tr-TR').includes(q) ||
        t.shortDesc.toLocaleLowerCase('tr-TR').includes(q) ||
        t.keywords.some((k) => k.toLocaleLowerCase('tr-TR').includes(q))
      )
    })
  }, [category, inlineQuery])

  const renderToolView = (tool: ToolDef) => {
    const props = { tool, onBack: goHome }
    switch (tool.id) {
      case 'merge':
        return <MergeTool {...props} />
      case 'split':
        return <SplitTool {...props} />
      case 'organize':
        return <OrganizeTool {...props} />
      case 'compress':
        return <CompressTool {...props} />
      case 'img-to-pdf':
        return <ImgToPdfTool {...props} />
      case 'pdf-to-img':
        return <PdfToImgTool {...props} />
      case 'id-card':
        return <IdCardTool {...props} />
      case 'page-numbers':
        return <PageNumbersTool {...props} />
      case 'watermark':
        return <WatermarkTool {...props} />
      case 'crop':
        return <CropTool {...props} />
      case 'metadata':
        return <MetadataTool {...props} />
      case 'pdf-to-md':
        return <PdfToMarkdownTool {...props} />
      case 'protect':
        return <ProtectTool {...props} />
      case 'unlock':
        return <UnlockTool {...props} />
      case 'sign':
        return <SignTool {...props} />
      case 'redact':
        return <RedactTool {...props} />
      case 'edit':
        return <EditTool {...props} />
      case 'compare':
        return <CompareTool {...props} />
      case 'nup':
        return <NUpTool {...props} />
      case 'ocr':
        return <OcrTool {...props} />
      case 'workflow':
        return <WorkflowTool {...props} />
      case 'repair':
        return <RepairTool {...props} />
      case 'word-to-pdf':
        return <WordToPdfTool {...props} />
      case 'excel-to-pdf':
        return <ExcelToPdfTool {...props} />
      case 'html-to-pdf':
        return <HtmlToPdfTool {...props} />
      default:
        return null
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        dark={dark}
        onToggleDark={() => setDark((d) => !d)}
        onOpenSearch={() => setSearchOpen(true)}
        onGoHome={goHome}
      />

      <main className="flex-1">
        {activeTool ? (
          renderToolView(activeTool)
        ) : (
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
            <section className="text-center max-w-3xl mx-auto space-y-4">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                <ShieldCheck className="w-4 h-4" />
                <span>Sıfır Yükleme · Reklamsız · Dosya Boyutu Limiti Yok</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-stone-900 dark:text-stone-100 leading-[1.15]">
                PDF’lerin Cihazından Hiç Çıkmasın.
              </h1>

              <p className="text-sm sm:text-lg text-stone-600 dark:text-zinc-400">
                Kimlik, sözleşme ve tüm belgelerini doğrudan tarayıcında düzenle. Sunucu yok, üyelik yok, sürpriz ödeme duvarı yok.
              </p>

              <div className="pt-2 max-w-xl mx-auto">
                <div className="relative">
                  <Search className="w-4 h-4 text-stone-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={inlineQuery}
                    onChange={(e) => setInlineQuery(e.target.value)}
                    placeholder="Ne yapmak istiyorsun? (örn: 2 mb küçült, kimlik, birleştir, markdown...)"
                    className="w-full pl-11 pr-4 py-3 rounded-2xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-[#181B22] text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 shadow-xs focus:outline-none focus:border-red-500"
                  />
                </div>
              </div>
            </section>

            {favoriteTools.length > 0 && !inlineQuery.trim() && (
              <section className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-stone-800 dark:text-stone-200">
                  <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
                  <span>Sabitlenen Araçların</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {favoriteTools.map((tool) => (
                    <ToolCard
                      key={`fav-${tool.id}`}
                      tool={tool}
                      isFav
                      onToggleFav={toggleFav}
                      onOpen={openTool}
                    />
                  ))}
                </div>
              </section>
            )}

            <section className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {(Object.keys(CATEGORY_LABELS) as ('hepsi' | ToolCategory)[]).map((cat) => {
                    const active = category === cat
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                            : 'bg-white dark:bg-[#181B22] border border-stone-200 dark:border-zinc-800 text-stone-600 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800'
                        }`}
                      >
                        {CATEGORY_LABELS[cat]}
                      </button>
                    )
                  })}
                </div>

                <span className="text-xs font-medium text-stone-500 dark:text-zinc-400 inline-flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-amber-500" />
                  {filteredTools.length} araç hazır
                </span>
              </div>

              {filteredTools.length === 0 ? (
                <div className="p-12 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#181B22] text-center text-sm text-stone-500 dark:text-zinc-400">
                  Aramanızla eşleşen araç bulunamadı. Filtreleri temizleyip tekrar deneyin.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {filteredTools.map((tool) => (
                    <ToolCard
                      key={tool.id}
                      tool={tool}
                      isFav={favorites.includes(tool.id)}
                      onToggleFav={toggleFav}
                      onOpen={openTool}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      <footer className="border-t border-stone-200 dark:border-zinc-800 py-6 mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-stone-500 dark:text-zinc-400">
          <span>
            <strong className="text-stone-800 dark:text-stone-200">{BRAND.name}</strong> — {BRAND.footerNote}
          </span>
          <span>İnternet bağlantısı kesilse bile tarayıcınızda çalışmaya devam eder.</span>
        </div>
      </footer>

      <CommandSearch
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelect={openTool}
      />
    </div>
  )
}

export default App
