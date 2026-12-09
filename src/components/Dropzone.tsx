import { useRef, useState } from 'react'
import { UploadCloud, Lock } from 'lucide-react'

interface DropzoneProps {
  accept: string
  multiple?: boolean
  onFiles: (files: File[]) => void
  title?: string
  subtitle?: string
  buttonLabel?: string
  compact?: boolean
}

export function Dropzone({
  accept,
  multiple = false,
  onFiles,
  title = 'Dosyanızı buraya sürükleyip bırakın',
  subtitle = 'veya cihazınızdan seçin — dosya boyutu ve adet sınırı yok',
  buttonLabel = 'Dosya Seç',
  compact = false,
}: DropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    onFiles(Array.from(fileList))
    if (inputRef.current) {
      inputRef.current.value = ''
    }
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        handleFiles(e.dataTransfer.files)
      }}
      onClick={() => inputRef.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          inputRef.current?.click()
        }
      }}
      className={`group rounded-2xl border-2 border-dashed transition-all cursor-pointer text-center ${
        compact ? 'p-6' : 'p-10 sm:p-14'
      } ${
        dragging
          ? 'border-red-500 bg-red-50/70 dark:bg-red-950/30 scale-[1.005]'
          : 'border-stone-300 dark:border-zinc-700 bg-white dark:bg-[#181B22] hover:border-red-400 dark:hover:border-red-500/70 hover:bg-stone-50/60 dark:hover:bg-zinc-900/50'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />

      <div className="flex flex-col items-center gap-3">
        <div className="w-14 h-14 rounded-2xl bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 flex items-center justify-center group-hover:scale-105 transition-transform">
          <UploadCloud className="w-7 h-7" />
        </div>

        <div className="space-y-1">
          <p className="text-base sm:text-lg font-semibold text-stone-900 dark:text-stone-100">
            {title}
          </p>
          <p className="text-xs sm:text-sm text-stone-500 dark:text-zinc-400">{subtitle}</p>
        </div>

        <span className="mt-1 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 group-hover:bg-red-700 text-white font-semibold text-sm shadow-xs transition-colors">
          {buttonLabel}
        </span>

        <span className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
          <Lock className="w-3.5 h-3.5" />
          Sunucuya yüklenmez — doğrudan tarayıcınızda işlenir
        </span>
      </div>
    </div>
  )
}
