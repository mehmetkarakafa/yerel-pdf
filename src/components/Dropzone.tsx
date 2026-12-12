import { useRef, useState } from 'react'
import { Lock, Upload } from 'lucide-react'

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
      className={`group rounded-[14px] border border-dashed transition-[background-color,border-color] duration-150 cursor-pointer text-center ${
        compact ? 'p-6' : 'p-10 sm:p-12'
      } ${
        dragging
          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
          : 'border-[var(--paper-hairline-strong)] bg-[var(--paper-surface)] hover:border-[var(--accent)] hover:bg-[var(--paper-raised)]/50'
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
        <div className="w-11 h-11 rounded-[10px] border border-[var(--paper-hairline-strong)] bg-[var(--paper-bg)] text-[var(--ink-secondary)] flex items-center justify-center transition-colors duration-150 group-hover:text-[var(--accent)]">
          <Upload className="w-5 h-5" strokeWidth={1.5} />
        </div>

        <div className="space-y-1">
          <p className="text-base font-medium text-[var(--ink-primary)]">
            {title}
          </p>
          <p className="text-xs sm:text-sm text-[var(--ink-secondary)]">{subtitle}</p>
        </div>

        <span className="mt-1 inline-flex items-center gap-2 h-10 px-5 rounded-[10px] bg-[var(--accent)] group-hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] font-medium text-sm transition-colors duration-150">
          {buttonLabel}
        </span>

        <span className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-mono-meta text-[var(--ink-muted)]">
          <Lock className="w-3.5 h-3.5 text-[var(--accent)]" strokeWidth={1.5} />
          Sunucuya yüklenmez — doğrudan tarayıcınızda işlenir
        </span>
      </div>
    </div>
  )
}
