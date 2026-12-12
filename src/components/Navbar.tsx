import { useEffect, useState } from 'react'
import { Download, FileText, Languages, Moon, Search, Sun } from 'lucide-react'
import { BRAND } from '../config/brand'
import { UI_TEXT, useLang } from '../config/i18n'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

interface NavbarProps {
  dark: boolean
  onToggleDark: () => void
  onOpenSearch: () => void
  onGoHome: () => void
}

export function Navbar({ dark, onToggleDark, onOpenSearch, onGoHome }: NavbarProps) {
  const { lang, toggleLang } = useLang()
  const t = UI_TEXT[lang]
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [offline, setOffline] = useState<boolean>(() => !navigator.onLine)

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault()
      setInstallPrompt(e as BeforeInstallPromptEvent)
    }
    const onOnline = () => setOffline(false)
    const onOffline = () => setOffline(true)
    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  const handleInstall = async () => {
    if (!installPrompt) return
    await installPrompt.prompt()
    const res = await installPrompt.userChoice
    if (res.outcome === 'accepted') {
      setInstallPrompt(null)
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--paper-hairline)] bg-[var(--paper-bg)]/95 backdrop-blur-sm">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-[60px] flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-2.5 text-left cursor-pointer group"
        >
          <span className="w-8 h-8 rounded-[8px] bg-[var(--accent)] text-[var(--accent-ink)] flex items-center justify-center transition-colors duration-150 group-hover:bg-[var(--accent-hover)]">
            <FileText className="w-4 h-4" strokeWidth={1.6} />
          </span>
          <span className="flex items-baseline gap-2.5">
            <span className="text-[17px] font-semibold tracking-[-0.01em] text-[var(--ink-primary)]">
              {BRAND.name}
            </span>
            <span className="text-xs text-[var(--ink-muted)] hidden sm:inline">
              {t.brandSubtitle}
            </span>
          </span>
        </button>

        <div className="flex items-center gap-2">
          <div
            className="hidden md:flex items-center gap-2 px-2.5 py-1 text-xs text-[var(--ink-secondary)] font-mono-meta"
            title={offline ? t.offlineTitle : t.zeroUploadTitle}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                offline ? 'bg-amber-600 dark:bg-amber-400' : 'bg-[var(--accent)]'
              }`}
            />
            <span>{offline ? t.offlineReady : t.brandShortTagline}</span>
          </div>

          {installPrompt && (
            <button
              type="button"
              onClick={handleInstall}
              className="hidden sm:inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-xs font-medium transition-colors duration-150 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>{t.installApp}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSearch}
            className="inline-flex items-center gap-2 h-8 px-3 rounded-[8px] border border-[var(--paper-hairline-strong)] bg-[var(--paper-surface)] hover:bg-[var(--paper-raised)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] text-xs font-medium transition-colors duration-150 cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span className="hidden sm:inline">{t.searchPlaceholderShort}</span>
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono-meta rounded-[5px] bg-[var(--paper-bg)] border border-[var(--paper-hairline)] text-[var(--ink-muted)]">
              Ctrl+K
            </kbd>
          </button>

          <button
            type="button"
            onClick={toggleLang}
            aria-label={t.langSwitchLabel}
            title={t.langSwitchLabel}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[8px] border border-[var(--paper-hairline-strong)] bg-[var(--paper-surface)] hover:bg-[var(--paper-raised)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] text-xs font-mono-meta font-medium transition-colors duration-150 cursor-pointer"
          >
            <Languages className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>{lang.toUpperCase()}</span>
          </button>

          <button
            type="button"
            onClick={onToggleDark}
            aria-label={dark ? t.themeSwitchLight : t.themeSwitchDark}
            className="w-8 h-8 rounded-[8px] border border-[var(--paper-hairline-strong)] bg-[var(--paper-surface)] hover:bg-[var(--paper-raised)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] inline-flex items-center justify-center transition-colors duration-150 cursor-pointer"
          >
            {dark ? <Sun className="w-4 h-4" strokeWidth={1.5} /> : <Moon className="w-4 h-4" strokeWidth={1.5} />}
          </button>
        </div>
      </div>
    </header>
  )
}
