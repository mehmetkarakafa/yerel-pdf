import { useEffect, useState } from 'react'
import { Download, FileText, Languages, Moon, Search, ShieldCheck, Sun, WifiOff } from 'lucide-react'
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
    <header className="sticky top-0 z-40 border-b border-stone-200 dark:border-zinc-800 bg-white/90 dark:bg-[#14171D]/90 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-2.5 text-left group cursor-pointer"
        >
          <span className="w-9 h-9 rounded-xl bg-red-600 text-white flex items-center justify-center shadow-xs group-hover:bg-red-700 transition-colors">
            <FileText className="w-5 h-5" />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="text-lg font-bold tracking-tight text-stone-900 dark:text-stone-100">
              {BRAND.name}
            </span>
            <span className="text-[11px] font-medium text-stone-500 dark:text-zinc-400 hidden sm:inline">
              {t.brandSubtitle}
            </span>
          </span>
        </button>

        <div className="flex items-center gap-2 sm:gap-2.5">
          {offline ? (
            <div
              className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/70 text-amber-700 dark:text-amber-300 text-xs font-medium"
              title={t.offlineTitle}
            >
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
              <span>{t.offlineReady}</span>
            </div>
          ) : (
            <div
              className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300 text-xs font-medium"
              title={t.zeroUploadTitle}
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>{t.brandShortTagline}</span>
            </div>
          )}

          {installPrompt && (
            <button
              type="button"
              onClick={handleInstall}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {t.installApp}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSearch}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-900 hover:bg-stone-100 dark:hover:bg-zinc-800 text-stone-600 dark:text-zinc-300 text-sm transition-colors cursor-pointer"
          >
            <Search className="w-4 h-4" />
            <span className="hidden sm:inline">{t.searchPlaceholderShort}</span>
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[11px] font-mono rounded bg-white dark:bg-zinc-800 border border-stone-200 dark:border-zinc-700 text-stone-500 dark:text-zinc-400">
              Ctrl+K
            </kbd>
          </button>

          <button
            type="button"
            onClick={toggleLang}
            aria-label={t.langSwitchLabel}
            title={t.langSwitchLabel}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-stone-100 dark:hover:bg-zinc-800 text-stone-700 dark:text-zinc-200 text-xs font-bold transition-colors cursor-pointer"
          >
            <Languages className="w-3.5 h-3.5" />
            <span>{lang.toUpperCase()}</span>
          </button>

          <button
            type="button"
            onClick={onToggleDark}
            aria-label={dark ? t.themeSwitchLight : t.themeSwitchDark}
            className="p-2 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-stone-100 dark:hover:bg-zinc-800 text-stone-700 dark:text-zinc-200 transition-colors cursor-pointer"
          >
            {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </header>
  )
}
