import type { ReactNode } from 'react'
import { AlertCircle, ArrowLeft } from 'lucide-react'
import type { ToolDef } from '../config/tools'
import { getToolText, UI_TEXT, useLang } from '../config/i18n'
import { ToolIcon } from './ToolIcon'

interface ToolLayoutProps {
  tool: ToolDef
  onBack: () => void
  error?: string | null
  onDismissError?: () => void
  children: ReactNode
}

export function ToolLayout({
  tool,
  onBack,
  error,
  onDismissError,
  children,
}: ToolLayoutProps) {
  const { lang } = useLang()
  const ui = UI_TEXT[lang]
  const tText = getToolText(tool, lang)

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 h-8 px-3 rounded-[8px] border border-[var(--paper-hairline-strong)] bg-[var(--paper-surface)] hover:bg-[var(--paper-raised)] text-xs font-medium text-[var(--ink-primary)] transition-colors duration-150 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[var(--ink-secondary)]" strokeWidth={1.5} />
          <span>{ui.allTools}</span>
        </button>

        <div className="inline-flex items-center gap-2 text-xs font-mono-meta text-[var(--ink-muted)]">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
          <span>{ui.localProcessingBadge}</span>
        </div>
      </div>

      <div className="flex items-start gap-4 pb-6 mb-6 border-b border-[var(--paper-hairline)]">
        <div className="w-11 h-11 rounded-[10px] border border-[var(--paper-hairline-strong)] bg-[var(--paper-surface)] text-[var(--ink-secondary)] flex items-center justify-center shrink-0">
          <ToolIcon name={tool.iconName} className="w-5 h-5" strokeWidth={1.5} />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-editorial text-2xl sm:text-3xl font-normal tracking-[-0.02em] text-[var(--ink-primary)] leading-tight">
              {tText.title}
            </h1>
            {tool.badge && (
              <span className="px-2 py-0.5 text-[11px] font-mono-meta rounded-[5px] bg-[var(--paper-raised)] border border-[var(--paper-hairline)] text-[var(--ink-secondary)]">
                {tool.badge}
              </span>
            )}
          </div>
          <p className="mt-1.5 text-sm text-[var(--ink-secondary)] max-w-2xl">
            {tText.shortDesc}
          </p>
        </div>
      </div>

      {error && (
        <div className="mb-5 flex items-start justify-between gap-3 p-4 rounded-[12px] border border-red-300/80 dark:border-red-900/70 bg-red-50/80 dark:bg-red-950/35 text-red-900 dark:text-red-200 text-sm">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
            <span>{error}</span>
          </div>
          {onDismissError && (
            <button
              type="button"
              onClick={onDismissError}
              className="text-xs font-medium underline cursor-pointer shrink-0"
            >
              {ui.close}
            </button>
          )}
        </div>
      )}

      {children}
    </div>
  )
}
