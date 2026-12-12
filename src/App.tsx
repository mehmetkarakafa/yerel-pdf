import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, FileText, Search, Star } from 'lucide-react'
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

const TOOL_INDEX_MAP = new Map<string, string>(
  TOOLS.map((t, idx) => [t.id, String(idx + 1).padStart(2, '0')]),
)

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
  const indexNum = TOOL_INDEX_MAP.get(tool.id) ?? '00'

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
      className="group rounded-[12px] border border-[var(--paper-hairline)] bg-[var(--paper-surface)] p-5 hover:border-[var(--accent)] hover:bg-[var(--paper-surface)] transition-[background-color,border-color] duration-150 cursor-pointer flex flex-col justify-between text-left"
    >
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5">
            <span className="text-[11px] font-mono-meta text-[var(--ink-muted)]">
              {indexNum}
            </span>
            <span className="text-[var(--ink-secondary)] group-hover:text-[var(--accent)] transition-colors duration-150">
              <ToolIcon name={tool.iconName} className="w-[18px] h-[18px]" strokeWidth={1.5} />
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {tool.badge && (
              <span className="px-1.5 py-0.5 text-[10px] font-mono-meta rounded-[5px] bg-[var(--paper-raised)] text-[var(--ink-secondary)]">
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
              className={`p-1 rounded-[6px] transition-colors duration-150 cursor-pointer ${
                isFav
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-[var(--ink-muted)]/50 hover:text-[var(--ink-primary)]'
              }`}
            >
              <Star
                className={`w-3.5 h-3.5 ${isFav ? 'fill-amber-500 dark:fill-amber-400' : ''}`}
                strokeWidth={1.5}
              />
            </button>
          </div>
        </div>

        <h3 className="text-[15px] font-medium text-[var(--ink-primary)] group-hover:text-[var(--accent)] transition-colors duration-150 leading-snug">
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

  const categoryCounts = useMemo(() => {
    const counts: Record<'hepsi' | ToolCategory, number> = {
      hepsi: TOOLS.length,
      duzenle: 0,
      iyilestir: 0,
      donustur: 0,
      gizlilik: 0,
    }
    for (const t of TOOLS) {
      counts[t.category] += 1
    }
    return counts
  }, [])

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

  const workbenchSteps =
    lang === 'tr'
      ? [
          { num: '01', label: 'Birleştir', detail: '2 belge → tek PDF', slug: 'birlestir' },
          { num: '02', label: 'Sansürle', detail: 'Hassas alan gizle', slug: 'sansurle' },
          { num: '03', label: 'Sıkıştır', detail: 'Hedef < 2 MB', slug: 'sikistir' },
        ]
      : [
          { num: '01', label: 'Merge', detail: '2 files → 1 PDF', slug: 'birlestir' },
          { num: '02', label: 'Redact', detail: 'Mask private fields', slug: 'sansurle' },
          { num: '03', label: 'Compress', detail: 'Target < 2 MB', slug: 'sikistir' },
        ]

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
            <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 sm:pt-14 pb-12 space-y-12 animate-craft-rise">
              {/* Asymmetric Editorial Hero */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                <div className="lg:col-span-7 space-y-5">
                  <div className="flex items-center gap-2 text-xs font-mono-meta text-[var(--ink-muted)]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
                    <span>
                      {ui.heroBadge} · {ui.searchToolsCountLabel(TOOLS.length)}
                    </span>
                  </div>

                  <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[52px] font-normal tracking-[-0.025em] text-[var(--ink-primary)] leading-[1.06]">
                    {ui.heroTitle}
                  </h1>

                  <p className="text-base text-[var(--ink-secondary)] max-w-[34rem] leading-relaxed">
                    {ui.heroSubtitle}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => openTool('birlestir')}
                      className="inline-flex items-center gap-2 h-11 px-5 rounded-[10px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-sm font-medium transition-colors duration-150 cursor-pointer"
                    >
                      <span>{lang === 'tr' ? 'PDF Birleştir' : 'Merge PDF'}</span>
                      <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                    </button>

                    <button
                      type="button"
                      onClick={() => openTool('kimlik-pdf')}
                      className="inline-flex items-center gap-2 h-11 px-4 rounded-[10px] border border-[var(--paper-hairline-strong)] bg-[var(--paper-surface)] hover:bg-[var(--paper-raised)] text-[var(--ink-primary)] text-sm font-medium transition-colors duration-150 cursor-pointer"
                    >
                      <span>{lang === 'tr' ? 'Kimlik PDF' : 'ID Card PDF'}</span>
                    </button>
                  </div>

                  <div className="pt-2 max-w-lg">
                    <div className="relative flex items-center h-11 rounded-[10px] border border-[var(--paper-hairline-strong)] bg-[var(--paper-surface)] focus-within:border-[var(--accent)] transition-colors duration-150">
                      <Search
                        className="w-4 h-4 text-[var(--ink-muted)] ml-3.5 shrink-0"
                        strokeWidth={1.5}
                      />
                      <input
                        type="text"
                        value={inlineQuery}
                        onChange={(e) => setInlineQuery(e.target.value)}
                        placeholder={ui.inlineSearchPlaceholder}
                        className="w-full h-full px-3 bg-transparent text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
                      />
                      <kbd className="hidden sm:inline-block mr-2.5 px-1.5 py-0.5 text-[10px] font-mono-meta rounded-[5px] bg-[var(--paper-bg)] border border-[var(--paper-hairline)] text-[var(--ink-muted)] shrink-0">
                        Ctrl+K
                      </kbd>
                    </div>
                  </div>
                </div>

                {/* Layered Archival Document Desk Preview */}
                <div className="lg:col-span-5">
                  <div className="relative">
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 translate-x-2 translate-y-2 rounded-[14px] border border-[var(--paper-hairline)] bg-[var(--paper-raised)]/60"
                    />
                    <div className="relative rounded-[14px] border border-[var(--paper-hairline-strong)] bg-[var(--paper-surface)] p-5 space-y-4">
                      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--paper-hairline)]">
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText
                            className="w-4 h-4 text-[var(--ink-secondary)] shrink-0"
                            strokeWidth={1.5}
                          />
                          <span className="font-mono-meta text-xs text-[var(--ink-primary)] truncate">
                            sozlesme_2026.pdf
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 text-[11px] font-mono-meta text-[var(--ink-muted)]">
                          <span>{lang === 'tr' ? '4 sayfa' : '4 pages'}</span>
                          <span className="inline-flex items-center gap-1 text-[var(--accent)]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
                            {lang === 'tr' ? '0 KB ağ' : '0 KB net'}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-2">
                        {workbenchSteps.map((step) => (
                          <button
                            key={step.num}
                            type="button"
                            onClick={() => openTool(step.slug)}
                            className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-[9px] border border-[var(--paper-hairline)] bg-[var(--paper-bg)]/60 hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] text-left transition-colors duration-150 cursor-pointer group"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="font-mono-meta text-[11px] text-[var(--ink-muted)]">
                                {step.num}
                              </span>
                              <span className="text-sm font-medium text-[var(--ink-primary)] group-hover:text-[var(--accent)] transition-colors duration-150">
                                {step.label}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-xs font-mono-meta text-[var(--ink-muted)]">
                                {step.detail}
                              </span>
                              <ArrowRight
                                className="w-3.5 h-3.5 text-[var(--ink-muted)] group-hover:text-[var(--accent)] transition-colors duration-150"
                                strokeWidth={1.5}
                              />
                            </div>
                          </button>
                        ))}
                      </div>

                      <div className="pt-2 border-t border-[var(--paper-hairline)] flex items-center justify-between text-[11px] font-mono-meta text-[var(--ink-muted)]">
                        <span>{lang === 'tr' ? 'Yerel RAM' : 'Local RAM'}</span>
                        <span>{lang === 'tr' ? 'Çevrimdışı PWA' : 'Offline PWA'}</span>
                        <span>{lang === 'tr' ? 'Reklamsız' : 'Ad-free'}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Pinned Favorites */}
              {favoriteTools.length > 0 && !inlineQuery.trim() && (
                <section className="space-y-4">
                  <div className="flex items-center gap-2 text-sm font-medium text-[var(--ink-primary)]">
                    <Star
                      className="w-4 h-4 text-amber-600 dark:text-amber-400 fill-amber-500 dark:fill-amber-400"
                      strokeWidth={1.5}
                    />
                    <span>{ui.pinnedTools}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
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

              {/* Indexed Tool Directory */}
              <section className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--paper-hairline)]">
                  <div className="flex flex-wrap items-center gap-1 -mb-px">
                    {(Object.keys(catLabels) as ('hepsi' | ToolCategory)[]).map((cat) => {
                      const active = category === cat
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setCategory(cat)}
                          className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs sm:text-sm font-medium border-b-2 transition-colors duration-150 cursor-pointer ${
                            active
                              ? 'border-[var(--accent)] text-[var(--ink-primary)]'
                              : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                          }`}
                        >
                          <span>{catLabels[cat]}</span>
                          <span className="text-[11px] font-mono-meta text-[var(--ink-muted)]">
                            {categoryCounts[cat]}
                          </span>
                        </button>
                      )
                    })}
                  </div>

                  <span className="pb-2 text-xs font-mono-meta text-[var(--ink-muted)]">
                    {filteredTools.length} / {TOOLS.length}
                  </span>
                </div>

                {filteredTools.length === 0 ? (
                  <div className="p-12 rounded-[12px] border border-[var(--paper-hairline)] bg-[var(--paper-surface)] text-center text-sm text-[var(--ink-muted)]">
                    {ui.emptySearch}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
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

        <footer className="border-t border-[var(--paper-hairline)] py-6 mt-12">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
            <span>
              <strong className="font-medium text-[var(--ink-primary)]">{BRAND.name}</strong> —{' '}
              {ui.footerNote}
            </span>
            <span className="font-mono-meta">
              {ui.searchToolsCountLabel(TOOLS.length)} · {ui.footerOffline}
            </span>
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
