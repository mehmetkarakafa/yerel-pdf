export interface LanguageOption {
  code: string
  labelTr: string
  labelEn: string
  rtl?: boolean
}

export const TARGET_LANGUAGES: LanguageOption[] = [
  { code: 'tr', labelTr: 'Türkçe', labelEn: 'Turkish' },
  { code: 'en', labelTr: 'İngilizce', labelEn: 'English' },
  { code: 'de', labelTr: 'Almanca', labelEn: 'German' },
  { code: 'fr', labelTr: 'Fransızca', labelEn: 'French' },
  { code: 'es', labelTr: 'İspanyolca', labelEn: 'Spanish' },
  { code: 'it', labelTr: 'İtalyanca', labelEn: 'Italian' },
  { code: 'pt', labelTr: 'Portekizce', labelEn: 'Portuguese' },
  { code: 'ru', labelTr: 'Rusça', labelEn: 'Russian' },
  { code: 'ar', labelTr: 'Arapça', labelEn: 'Arabic', rtl: true },
  { code: 'fa', labelTr: 'Farsça', labelEn: 'Persian', rtl: true },
  { code: 'az', labelTr: 'Azerbaycanca', labelEn: 'Azerbaijani' },
  { code: 'nl', labelTr: 'Felemenkçe', labelEn: 'Dutch' },
  { code: 'pl', labelTr: 'Lehçe', labelEn: 'Polish' },
  { code: 'uk', labelTr: 'Ukraynaca', labelEn: 'Ukrainian' },
  { code: 'el', labelTr: 'Yunanca', labelEn: 'Greek' },
  { code: 'sv', labelTr: 'İsveççe', labelEn: 'Swedish' },
  { code: 'no', labelTr: 'Norveççe', labelEn: 'Norwegian' },
  { code: 'da', labelTr: 'Danca', labelEn: 'Danish' },
  { code: 'fi', labelTr: 'Fince', labelEn: 'Finnish' },
  { code: 'cs', labelTr: 'Çekçe', labelEn: 'Czech' },
  { code: 'ro', labelTr: 'Romence', labelEn: 'Romanian' },
  { code: 'hu', labelTr: 'Macarca', labelEn: 'Hungarian' },
  { code: 'bg', labelTr: 'Bulgarca', labelEn: 'Bulgarian' },
  { code: 'ja', labelTr: 'Japonca', labelEn: 'Japanese' },
  { code: 'ko', labelTr: 'Korece', labelEn: 'Korean' },
  { code: 'zh-CN', labelTr: 'Çince (Basitleştirilmiş)', labelEn: 'Chinese (Simplified)' },
  { code: 'zh-TW', labelTr: 'Çince (Geleneksel)', labelEn: 'Chinese (Traditional)' },
  { code: 'hi', labelTr: 'Hintçe', labelEn: 'Hindi' },
  { code: 'id', labelTr: 'Endonezce', labelEn: 'Indonesian' },
  { code: 'vi', labelTr: 'Vietnamca', labelEn: 'Vietnamese' },
  { code: 'he', labelTr: 'İbranice', labelEn: 'Hebrew', rtl: true },
]

export const SOURCE_LANGUAGES: LanguageOption[] = [
  { code: 'auto', labelTr: 'Otomatik Algıla', labelEn: 'Auto Detect' },
  ...TARGET_LANGUAGES,
]

export function isRtlLanguage(code: string): boolean {
  return Boolean(TARGET_LANGUAGES.find((l) => l.code === code)?.rtl)
}

export function getLanguageLabel(code: string, isEn: boolean): string {
  const found = SOURCE_LANGUAGES.find((l) => l.code === code)
  if (!found) return code
  return isEn ? found.labelEn : found.labelTr
}

export type TranslateProvider = 'auto' | 'libre' | 'openai'

export interface CustomTranslateConfig {
  provider: TranslateProvider
  endpoint: string
  apiKey: string
  model: string
}

async function sleepAbortable(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(timer)
      reject(new DOMException('Aborted', 'AbortError'))
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

async function translateViaGoogleGtx(
  text: string,
  sourceLang: string,
  targetLang: string,
  signal?: AbortSignal,
): Promise<{ translated: string; detectedLang?: string }> {
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(
    sourceLang || 'auto',
  )}&tl=${encodeURIComponent(targetLang)}&dt=t`

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
    },
    body: `q=${encodeURIComponent(text)}`,
    signal,
  })

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`)
  }

  const data = (await res.json()) as unknown[]
  const segments = Array.isArray(data[0]) ? (data[0] as unknown[]) : []
  const translated = segments
    .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
    .join('')
  const detectedLang = typeof data[2] === 'string' ? data[2] : undefined
  return { translated, detectedLang }
}

async function translateViaMyMemory(
  text: string,
  sourceLang: string,
  targetLang: string,
  signal?: AbortSignal,
): Promise<{ translated: string; detectedLang?: string }> {
  const src = sourceLang === 'auto' ? 'en' : sourceLang
  const chunks: string[] = []
  let cursor = ''

  for (const part of text.split(/(\s+)/)) {
    if (cursor.length + part.length > 420 && cursor.trim()) {
      chunks.push(cursor)
      cursor = part
    } else {
      cursor += part
    }
  }
  if (cursor) chunks.push(cursor)

  const out: string[] = []
  for (const chunk of chunks) {
    if (!chunk.trim()) {
      out.push(chunk)
      continue
    }
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
      chunk,
    )}&langpair=${encodeURIComponent(`${src}|${targetLang}`)}`
    const res = await fetch(url, { signal })
    if (!res.ok) throw new Error(`MyMemory HTTP ${res.status}`)
    const json = (await res.json()) as {
      responseStatus?: number
      responseData?: { translatedText?: string }
    }
    const piece = json.responseData?.translatedText
    if (!piece) throw new Error('MyMemory empty response')
    out.push(piece)
  }

  return { translated: out.join(''), detectedLang: src }
}

async function translateViaLibre(
  text: string,
  sourceLang: string,
  targetLang: string,
  config: CustomTranslateConfig,
  signal?: AbortSignal,
): Promise<{ translated: string; detectedLang?: string }> {
  const base = config.endpoint.trim().replace(/\/$/, '')
  if (!base) throw new Error('LibreTranslate endpoint URL required')

  const payload: Record<string, string> = {
    q: text,
    source: sourceLang || 'auto',
    target: targetLang,
    format: 'text',
  }
  if (config.apiKey.trim()) payload.api_key = config.apiKey.trim()

  const res = await fetch(`${base}/translate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  })
  if (!res.ok) throw new Error(`LibreTranslate HTTP ${res.status}`)
  const data = (await res.json()) as {
    translatedText?: string
    detectedLanguage?: { language?: string }
  }
  return {
    translated: data.translatedText ?? text,
    detectedLang: data.detectedLanguage?.language,
  }
}

async function translateViaOpenAI(
  text: string,
  sourceLang: string,
  targetLang: string,
  config: CustomTranslateConfig,
  signal?: AbortSignal,
): Promise<{ translated: string; detectedLang?: string }> {
  const base = (config.endpoint.trim() || 'http://localhost:11434').replace(/\/$/, '')
  const targetName = getLanguageLabel(targetLang, true)
  const sourceHint =
    sourceLang && sourceLang !== 'auto' ? ` from ${getLanguageLabel(sourceLang, true)}` : ''

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  if (config.apiKey.trim()) {
    headers.Authorization = `Bearer ${config.apiKey.trim()}`
  }

  const res = await fetch(`${base}/v1/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: config.model.trim() || 'llama3.2',
      temperature: 0.1,
      messages: [
        {
          role: 'system',
          content: `You are a professional translator. Translate the user text${sourceHint} strictly into ${targetName} (${targetLang}). Preserve all paragraph breaks exactly and output ONLY the translated text with no commentary or quotes.`,
        },
        { role: 'user', content: text },
      ],
    }),
    signal,
  })

  if (!res.ok) throw new Error(`OpenAI/Ollama HTTP ${res.status}`)
  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[]
  }
  const translated = data.choices?.[0]?.message?.content?.trim()
  if (!translated) throw new Error('Empty LLM response')
  return { translated }
}

export async function translateText(
  text: string,
  sourceLang: string,
  targetLang: string,
  config: CustomTranslateConfig,
  signal?: AbortSignal,
): Promise<{ translated: string; detectedLang?: string }> {
  if (!text.trim()) return { translated: text }
  if (sourceLang !== 'auto' && sourceLang === targetLang) {
    return { translated: text, detectedLang: sourceLang }
  }

  if (config.provider === 'libre') {
    return translateViaLibre(text, sourceLang, targetLang, config, signal)
  }

  if (config.provider === 'openai') {
    return translateViaOpenAI(text, sourceLang, targetLang, config, signal)
  }

  const delays = [1000, 2500, 5000]
  let lastErr: unknown = null

  for (let attempt = 0; attempt <= delays.length; attempt++) {
    try {
      return await translateViaGoogleGtx(text, sourceLang, targetLang, signal)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') throw err
      lastErr = err
      if (attempt < delays.length) {
        await sleepAbortable(delays[attempt], signal)
      }
    }
  }

  if (sourceLang !== 'auto') {
    try {
      return await translateViaMyMemory(text, sourceLang, targetLang, signal)
    } catch (fallbackErr) {
      if (fallbackErr instanceof DOMException && fallbackErr.name === 'AbortError') {
        throw fallbackErr
      }
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error('Translation failed')
}

function splitLongParagraph(text: string, maxLen = 1800): string[] {
  if (text.length <= maxLen) return [text]
  const sentences = text.split(/(?<=[.!?])\s+/)
  const parts: string[] = []
  let current = ''

  for (const s of sentences) {
    if (current && current.length + s.length + 1 > maxLen) {
      parts.push(current.trim())
      current = s
    } else {
      current = current ? `${current} ${s}` : s
    }
  }
  if (current.trim()) parts.push(current.trim())

  const finalParts: string[] = []
  for (const p of parts) {
    if (p.length <= maxLen) {
      finalParts.push(p)
    } else {
      for (let i = 0; i < p.length; i += maxLen) {
        finalParts.push(p.slice(i, i + maxLen))
      }
    }
  }
  return finalParts
}

export async function translateParagraphs(
  paragraphs: string[],
  opts: {
    sourceLang: string
    targetLang: string
    config: CustomTranslateConfig
    delayMs?: number
    signal?: AbortSignal
    waitIfPaused?: () => Promise<void>
    onDetectedLang?: (lang: string) => void
  },
): Promise<string[]> {
  if (paragraphs.length === 0) return []
  const results = new Array<string>(paragraphs.length).fill('')
  const delayMs = opts.delayMs ?? 120

  const longIndices = new Set<number>()
  const batches: number[][] = []
  let curBatch: number[] = []
  let curChars = 0

  paragraphs.forEach((p, idx) => {
    const clean = p.trim()
    if (!clean) {
      results[idx] = ''
      return
    }
    if (clean.length > 1800) {
      if (curBatch.length > 0) {
        batches.push(curBatch)
        curBatch = []
        curChars = 0
      }
      longIndices.add(idx)
      batches.push([idx])
      return
    }

    if (curBatch.length > 0 && curChars + clean.length + 2 > 2800) {
      batches.push(curBatch)
      curBatch = []
      curChars = 0
    }
    curBatch.push(idx)
    curChars += clean.length + 2
  })
  if (curBatch.length > 0) batches.push(curBatch)

  for (let bIdx = 0; bIdx < batches.length; bIdx++) {
    if (opts.signal?.aborted) throw new DOMException('Aborted', 'AbortError')
    if (opts.waitIfPaused) await opts.waitIfPaused()

    const batch = batches[bIdx]

    if (batch.length === 1 && longIndices.has(batch[0])) {
      const idx = batch[0]
      const pieces = splitLongParagraph(paragraphs[idx], 1800)
      const translatedPieces: string[] = []
      for (const piece of pieces) {
        if (opts.waitIfPaused) await opts.waitIfPaused()
        const res = await translateText(
          piece,
          opts.sourceLang,
          opts.targetLang,
          opts.config,
          opts.signal,
        )
        if (res.detectedLang) opts.onDetectedLang?.(res.detectedLang)
        translatedPieces.push(res.translated.trim())
        if (delayMs > 0) await sleepAbortable(delayMs, opts.signal)
      }
      results[idx] = translatedPieces.join(' ')
    } else if (batch.length === 1) {
      const idx = batch[0]
      const res = await translateText(
        paragraphs[idx],
        opts.sourceLang,
        opts.targetLang,
        opts.config,
        opts.signal,
      )
      if (res.detectedLang) opts.onDetectedLang?.(res.detectedLang)
      results[idx] = res.translated.trim()
    } else {
      const joined = batch.map((idx) => paragraphs[idx].replace(/\n+/g, ' ').trim()).join('\n\n')
      const res = await translateText(
        joined,
        opts.sourceLang,
        opts.targetLang,
        opts.config,
        opts.signal,
      )
      if (res.detectedLang) opts.onDetectedLang?.(res.detectedLang)

      const splitParts = res.translated
        .split(/\n\s*\n/)
        .map((s) => s.trim())
        .filter((s) => s.length > 0)

      if (splitParts.length === batch.length) {
        batch.forEach((origIdx, j) => {
          results[origIdx] = splitParts[j]
        })
      } else {
        // Fallback 1-by-1 so paragraph alignment never drifts
        for (const origIdx of batch) {
          if (opts.waitIfPaused) await opts.waitIfPaused()
          const singleRes = await translateText(
            paragraphs[origIdx],
            opts.sourceLang,
            opts.targetLang,
            opts.config,
            opts.signal,
          )
          if (singleRes.detectedLang) opts.onDetectedLang?.(singleRes.detectedLang)
          results[origIdx] = singleRes.translated.trim()
          if (delayMs > 0) await sleepAbortable(delayMs, opts.signal)
        }
      }
    }

    if (delayMs > 0 && bIdx < batches.length - 1) {
      await sleepAbortable(delayMs, opts.signal)
    }
  }

  return results
}
