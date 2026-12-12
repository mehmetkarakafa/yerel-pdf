import { useEffect, useMemo, useState } from 'react'
import { Search, Star } from 'lucide-react'
import { Navbar } from './components/Navbar'
import { CommandSearch } from './components/CommandSearch'
import { ToolIcon } from './components/ToolIcon'
import { BRAND } from './config/brand'
import {
  CATEGORY_LABELS_BY_LANG,
  getToolText,
  LANG_STORAGE_KEY,
  LangContext,
  UI_TEXT,
  type Lang,
} from './config/i18n'
import { getToolBySlug, TOOLS, type ToolCategory, type ToolDef } from './config/tools'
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
import { FormFillTool } from './tools/FormFillTool'
import { PdfToWordTool } from './tools/PdfToWordTool'
import { ExtractImagesTool } from './tools/ExtractImagesTool'
import { ScanToPdfTool } from './tools/ScanToPdfTool'
import { PdfATool } from './tools/PdfATool'
import { TranslatePdfTool } from './tools/TranslatePdfTool'

function readSlugFromHash(): string | null {
  const hash = window.location.hash
  const m = /^#\/arac\/([a-z0-9-]+)$/.exec(hash)
  return m ? m[1] : null
}

function ToolCard({
  tool,
  lang,
  isFav,
  onToggleFav,
  onOpen,
}: {
  tool: ToolDef
  lang: Lang
  isFav: boolean
  onToggleFav: (id: string) => void
  onOpen: (slug: string) => void
}) {
  const ui = UI_TEXT[lang]
  const tText = getToolText(tool, lang)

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
      className="group rounded-2xl border border-[var(--paper-hairline)] bg-[var(--paper-surface)] p-5 shadow-xs hover:shadow-md hover:-translate-y-0.5 hover:border-[var(--accent)]/40 transition-all duration-150 cursor-pointer flex flex-col justify-between text-left"
    >
      <div>
        <div className="flex items-start justify-between gap-2 mb-3.5">
          <span
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${tool.accentBg} ${tool.accentText}`}
          >
            <ToolIcon name={tool.iconName} className="w-5 h-5" strokeWidth={1.8} />
          </span>

          <div className="flex items-center gap-1.5">
            {tool.badge && (
              <span className="px-2 py-0.5 text-[10px] font-semibold rounded-md bg-[var(--accent-soft)] text-[var(--accent)]">
                {tool.badge}
              </span>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onToggleFav(tool.id)
              }}
              aria-label={isFav ? ui.removeFavorite : ui.addFavorite}
              title={isFav ? ui.removeFavorite : ui.addFavoriteTitle}
              className={`p-1 rounded-lg transition-all duration-150 cursor-pointer ${
                isFav
                  ? 'opacity-100 text-amber-500 dark:text-amber-400'
                  : 'opacity-0 group-hover:opacity-100 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Star
                className={`w-4 h-4 ${isFav ? 'fill-amber-500 dark:fill-amber-400' : ''}`}
                strokeWidth={1.6}
              />
            </button>
          </div>
        </div>

        <h3 className="text-[15px] font-semibold text-[var(--ink-primary)] group-hover:text-[var(--accent)] transition-colors duration-150 leading-snug">
          {tText.title}
        </h3>
        <p className="mt-1.5 text-[13px] text-[var(--ink-secondary)] leading-relaxed">
          {tText.shortDesc}
        </p>
      </div>
    </div>
  )
}

export function App() {
  const [activeSlug, setActiveSlug] = useState<string | null>(() => readSlugFromHash())
  const [dark, setDark] = useState<boolean>(() => localStorage.getItem('yerelpdf-theme') === 'dark')
  const [lang, setLang] = useState<Lang>(() =>
    localStorage.getItem(LANG_STORAGE_KEY) === 'en' ? 'en' : 'tr',
  )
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
    document.documentElement.lang = lang
    localStorage.setItem(LANG_STORAGE_KEY, lang)
  }, [lang])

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

  const ui = UI_TEXT[lang]
  const catLabels = CATEGORY_LABELS_BY_LANG[lang]

  useEffect(() => {
    const loc = activeTool ? getToolText(activeTool, lang) : null
    document.title = loc ? `${loc.title} | YerelPDF` : ui.defaultDocTitle
    const metaDesc = document.querySelector('meta[name="description"]')
    if (metaDesc) {
      metaDesc.setAttribute('content', loc ? loc.shortDesc : ui.defaultDocDesc)
    }
  }, [activeTool, lang, ui.defaultDocTitle, ui.defaultDocDesc])

  const favoriteTools = useMemo(
    () => TOOLS.filter((t) => favorites.includes(t.id)),
    [favorites],
  )

  const filteredTools = useMemo(() => {
    const locale = lang === 'tr' ? 'tr-TR' : 'en-US'
    const q = inlineQuery.trim().toLocaleLowerCase(locale)
    return TOOLS.filter((t) => {
      const catOk = category === 'hepsi' || t.category === category
      if (!catOk) return false
      if (!q) return true
      const loc = getToolText(t, lang)
      return (
        loc.title.toLocaleLowerCase(locale).includes(q) ||
        loc.shortDesc.toLocaleLowerCase(locale).includes(q) ||
        loc.keywords.some((k) => k.toLocaleLowerCase(locale).includes(q)) ||
        t.title.toLocaleLowerCase('tr-TR').includes(q) ||
        t.keywords.some((k) => k.toLocaleLowerCase('tr-TR').includes(q))
      )
    })
  }, [category, inlineQuery, lang])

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
      case 'form-fill':
        return <FormFillTool {...props} />
      case 'pdf-to-word':
        return <PdfToWordTool {...props} />
      case 'extract-images':
        return <ExtractImagesTool {...props} />
      case 'scan-to-pdf':
        return <ScanToPdfTool {...props} />
      case 'pdf-a':
        return <PdfATool {...props} />
      case 'translate-pdf':
        return <TranslatePdfTool {...props} />
      default:
        return null
    }
  }

  return (
    <LangContext.Provider
      value={{
        lang,
        setLang,
        toggleLang: () => setLang((prev) => (prev === 'tr' ? 'en' : 'tr')),
      }}
    >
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
            <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-12 space-y-6 animate-craft-rise">
              {/* Compact Category & Search Toolbar */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {(Object.keys(catLabels) as ('hepsi' | ToolCategory)[]).map((cat) => {
                    const active = category === cat
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors duration-150 cursor-pointer ${
                          active
                            ? 'bg-[var(--accent)] text-[var(--accent-ink)] shadow-xs'
                            : 'bg-[var(--paper-surface)] border border-[var(--paper-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--paper-hairline-strong)]'
                        }`}
                      >
                        {catLabels[cat]}
                      </button>
                    )
                  })}
                </div>

                <div className="relative flex items-center w-full md:w-72 h-10 rounded-xl border border-[var(--paper-hairline-strong)] bg-[var(--paper-surface)] focus-within:border-[var(--accent)] transition-colors duration-150">
                  <Search
                    className="w-4 h-4 text-[var(--ink-muted)] ml-3 shrink-0"
                    strokeWidth={1.6}
                  />
                  <input
                    type="text"
                    value={inlineQuery}
                    onChange={(e) => setInlineQuery(e.target.value)}
                    placeholder={ui.inlineSearchPlaceholder}
                    className="w-full h-full px-2.5 bg-transparent text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
                  />
                </div>
              </div>

              {/* Pinned Favorites */}
              {favoriteTools.length > 0 && !inlineQuery.trim() && (
                <section className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                    <Star
                      className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 fill-amber-500 dark:fill-amber-400"
                      strokeWidth={1.6}
                    />
                    <span>{ui.pinnedTools}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {favoriteTools.map((tool) => (
                      <ToolCard
                        key={`fav-${tool.id}`}
                        tool={tool}
                        lang={lang}
                        isFav
                        onToggleFav={toggleFav}
                        onOpen={openTool}
                      />
                    ))}
                  </div>
                </section>
              )}

              {/* Tool Card Grid */}
              <section>
                {filteredTools.length === 0 ? (
                  <div className="p-12 rounded-2xl border border-[var(--paper-hairline)] bg-[var(--paper-surface)] text-center text-sm text-[var(--ink-muted)]">
                    {ui.emptySearch}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {filteredTools.map((tool) => (
                      <ToolCard
                        key={tool.id}
                        tool={tool}
                        lang={lang}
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

        <footer className="border-t border-[var(--paper-hairline)] py-5 mt-8">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 text-center text-xs text-[var(--ink-muted)]">
            {BRAND.name} · {lang === 'tr' ? '%100 Tarayıcı İçi' : '100% Client-Side'}
          </div>
        </footer>

        <CommandSearch
          open={searchOpen}
          onClose={() => setSearchOpen(false)}
          onSelect={openTool}
        />
      </div>
    </LangContext.Provider>
  )
}

export default App
