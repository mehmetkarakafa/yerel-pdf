import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Search, X } from 'lucide-react'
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
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-black/45 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-[16px] border border-[var(--paper-hairline-strong)] bg-[var(--paper-surface)] shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--paper-hairline)]">
          <Search className="w-4 h-4 text-[var(--ink-muted)] shrink-0" strokeWidth={1.5} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={ui.searchPlaceholderLong}
            className="w-full bg-transparent text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none text-sm"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-[6px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="py-10 text-center text-sm text-[var(--ink-muted)]">
              {ui.searchNoResults}
            </div>
          ) : (
            results.map((tool, idx) => {
              const active = idx === activeIndex
              const tText = getToolText(tool, lang)
              const toolIndex = String(TOOLS.findIndex((x) => x.id === tool.id) + 1).padStart(2, '0')
              return (
                <button
                  key={tool.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    onSelect(tool.slug)
                    onClose()
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-left transition-colors duration-150 cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--ink-primary)]'
                      : 'hover:bg-[var(--paper-raised)]/60 text-[var(--ink-secondary)]'
                  }`}
                >
                  <span className="w-8 h-8 rounded-[8px] border border-[var(--paper-hairline)] bg-[var(--paper-bg)] text-[var(--ink-secondary)] flex items-center justify-center shrink-0">
                    <ToolIcon name={tool.iconName} className="w-4 h-4" strokeWidth={1.5} />
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono-meta text-[var(--ink-muted)]">
                        {toolIndex}
                      </span>
                      <span className="font-medium text-sm text-[var(--ink-primary)] truncate">
                        {tText.title}
                      </span>
                      {tool.badge && (
                        <span className="px-1.5 py-0.5 text-[10px] font-mono-meta rounded-[4px] bg-[var(--paper-raised)] text-[var(--ink-secondary)]">
                          {tool.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--ink-muted)] truncate">
                      {tText.shortDesc}
                    </p>
                  </div>
                  <ArrowRight
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-[var(--accent)]' : 'text-[var(--ink-muted)]/40'
                    }`}
                    strokeWidth={1.5}
                  />
                </button>
              )
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-[var(--paper-hairline)] bg-[var(--paper-bg)] flex items-center justify-between text-[11px] font-mono-meta text-[var(--ink-muted)]">
          <span>{ui.searchNavigateHint}</span>
          <span>{ui.searchToolsCountLabel(TOOLS.length)}</span>
        </div>
      </div>
    </div>
  )
}
