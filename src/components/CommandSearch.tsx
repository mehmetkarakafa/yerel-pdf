import { useEffect, useMemo, useRef, useState } from 'react'
import { Search, X, ArrowRight } from 'lucide-react'
import { TOOLS, type ToolDef } from '../config/tools'
import { getToolText, UI_TEXT, useLang } from '../config/i18n'
import { ToolIcon } from './ToolIcon'

interface CommandSearchProps {
  open: boolean
  onClose: () => void
  onSelect: (slug: string) => void
}

export function CommandSearch({ open, onClose, onSelect }: CommandSearchProps) {
  const { lang } = useLang()
  const ui = UI_TEXT[lang]
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setQuery('')
      setActiveIndex(0)
      setTimeout(() => inputRef.current?.focus(), 20)
    }
  }, [open])

  const results: ToolDef[] = useMemo(() => {
    const locale = lang === 'tr' ? 'tr-TR' : 'en-US'
    const q = query.trim().toLocaleLowerCase(locale)
    if (!q) return TOOLS
    return TOOLS.filter((t) => {
      const trText = t
      const locText = getToolText(t, lang)
      return (
        locText.title.toLocaleLowerCase(locale).includes(q) ||
        locText.shortDesc.toLocaleLowerCase(locale).includes(q) ||
        locText.categoryLabel.toLocaleLowerCase(locale).includes(q) ||
        locText.keywords.some((k) => k.toLocaleLowerCase(locale).includes(q)) ||
        trText.title.toLocaleLowerCase('tr-TR').includes(q) ||
        trText.keywords.some((k) => k.toLocaleLowerCase('tr-TR').includes(q))
      )
    })
  }, [query, lang])

  useEffect(() => {
    setActiveIndex(0)
  }, [results.length])

  if (!open) return null

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((prev) => (results.length ? (prev + 1) % results.length : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((prev) => (results.length ? (prev - 1 + results.length) % results.length : 0))
    } else if (e.key === 'Enter' && results[activeIndex]) {
      e.preventDefault()
      onSelect(results[activeIndex].slug)
      onClose()
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-black/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-[#181B22] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-stone-200 dark:border-zinc-800">
          <Search className="w-5 h-5 text-stone-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={ui.searchPlaceholderLong}
            className="w-full bg-transparent text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none text-sm sm:text-base"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="py-10 text-center text-sm text-stone-500 dark:text-zinc-400">
              {ui.searchNoResults}
            </div>
          ) : (
            results.map((tool, idx) => {
              const active = idx === activeIndex
              const tText = getToolText(tool, lang)
              return (
                <button
                  key={tool.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    onSelect(tool.slug)
                    onClose()
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-red-50 dark:bg-red-950/40 text-stone-900 dark:text-white'
                      : 'hover:bg-stone-50 dark:hover:bg-zinc-800/50 text-stone-700 dark:text-zinc-300'
                  }`}
                >
                  <span
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${tool.accentBg} ${tool.accentText}`}
                  >
                    <ToolIcon name={tool.iconName} className="w-4 h-4" />
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm truncate">{tText.title}</span>
                      {tool.badge && (
                        <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-stone-200/80 dark:bg-zinc-700 text-stone-700 dark:text-zinc-200">
                          {tool.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-stone-500 dark:text-zinc-400 truncate">
                      {tText.shortDesc}
                    </p>
                  </div>
                  <ArrowRight className={`w-4 h-4 shrink-0 ${active ? 'text-red-600' : 'text-stone-300 dark:text-zinc-600'}`} />
                </button>
              )
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-900/60 flex items-center justify-between text-[11px] text-stone-500 dark:text-zinc-400">
          <span>{ui.searchNavigateHint}</span>
          <span>{ui.searchToolsCountLabel(TOOLS.length)}</span>
        </div>
      </div>
    </div>
  )
}
