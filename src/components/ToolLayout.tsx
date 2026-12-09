import type { ReactNode } from 'react'
import { ArrowLeft, ShieldCheck, AlertCircle } from 'lucide-react'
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
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-[#181B22] hover:bg-stone-100 dark:hover:bg-zinc-800 text-sm font-medium text-stone-700 dark:text-zinc-200 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          {ui.allTools}
        </button>

        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300 text-xs font-medium">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>{ui.localProcessingBadge}</span>
        </div>
      </div>

      <div className="flex items-start gap-4 mb-6">
        <div
          className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${tool.accentBg} ${tool.accentText}`}
        >
          <ToolIcon name={tool.iconName} className="w-6 h-6" />
        </div>
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
              {tText.title}
            </h1>
            {tool.badge && (
              <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-red-100 dark:bg-red-950/70 text-red-700 dark:text-red-300">
                {tool.badge}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm sm:text-base text-stone-600 dark:text-zinc-400">
            {tText.shortDesc}
          </p>
        </div>
      </div>

      {error && (
        <div className="mb-5 flex items-start justify-between gap-3 p-4 rounded-xl border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200 text-sm">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          {onDismissError && (
            <button
              type="button"
              onClick={onDismissError}
              className="text-xs font-semibold underline cursor-pointer shrink-0"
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
