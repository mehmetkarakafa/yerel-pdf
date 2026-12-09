import { FileText, Moon, Search, ShieldCheck, Sun } from 'lucide-react'
import { BRAND } from '../config/brand'

interface NavbarProps {
  dark: boolean
  onToggleDark: () => void
  onOpenSearch: () => void
  onGoHome: () => void
}

export function Navbar({ dark, onToggleDark, onOpenSearch, onGoHome }: NavbarProps) {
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
              Tarayıcı İçi PDF Stüdyosu
            </span>
          </span>
        </button>

        <div className="flex items-center gap-2 sm:gap-3">
          <div
            className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300 text-xs font-medium"
            title="Hiçbir dosya sunucuya yüklenmez. Tüm işlemler kendi cihazınızda yapılır."
          >
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>{BRAND.shortTagline}</span>
          </div>

          <button
            type="button"
            onClick={onOpenSearch}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-900 hover:bg-stone-100 dark:hover:bg-zinc-800 text-stone-600 dark:text-zinc-300 text-sm transition-colors cursor-pointer"
          >
            <Search className="w-4 h-4" />
            <span className="hidden sm:inline">Araç Ara...</span>
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[11px] font-mono rounded bg-white dark:bg-zinc-800 border border-stone-200 dark:border-zinc-700 text-stone-500 dark:text-zinc-400">
              Ctrl+K
            </kbd>
          </button>

          <button
            type="button"
            onClick={onToggleDark}
            aria-label={dark ? 'Aydınlık Tema' : 'Karanlık Tema'}
            className="p-2 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-stone-100 dark:hover:bg-zinc-800 text-stone-700 dark:text-zinc-200 transition-colors cursor-pointer"
          >
            {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </header>
  )
}
