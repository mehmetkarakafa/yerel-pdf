import { createContext, useContext } from 'react'
import type { ToolDef } from './tools'

export type Lang = 'tr' | 'en'

export const LANG_STORAGE_KEY = 'yerelpdf-lang'

export interface LangContextValue {
  lang: Lang
  setLang: (lang: Lang) => void
  toggleLang: () => void
}

export const LangContext = createContext<LangContextValue>({
  lang: 'tr',
  setLang: () => {},
  toggleLang: () => {},
})

export function useLang() {
  return useContext(LangContext)
}

export const CATEGORY_LABELS_BY_LANG: Record<Lang, Record<'hepsi' | 'duzenle' | 'iyilestir' | 'donustur' | 'gizlilik', string>> = {
  tr: {
    hepsi: 'Hepsi',
    duzenle: 'Düzenle',
    iyilestir: 'İyileştir',
    donustur: 'Dönüştür',
    gizlilik: 'Gizlilik & AI',
  },
  en: {
    hepsi: 'All',
    duzenle: 'Organize & Edit',
    iyilestir: 'Optimize',
    donustur: 'Convert',
    gizlilik: 'Privacy & AI',
  },
}

export const UI_TEXT = {
  tr: {
    brandSubtitle: 'Tarayıcı İçi PDF Stüdyosu',
    brandShortTagline: '%100 Cihaz İçi · Ücretsiz · Çevrimdışı',
    offlineReady: 'Çevrimdışı Hazır',
    offlineTitle: 'İnternet bağlantısı yok, YerelPDF cihazınızda çevrimdışı çalışıyor.',
    zeroUploadTitle: 'Hiçbir dosya sunucuya yüklenmez. Tüm işlemler kendi cihazınızda yapılır.',
    installApp: 'Uygulama Kur',
    searchPlaceholderShort: 'Araç Ara...',
    searchPlaceholderLong: 'Araç ara (ör: birleştir, word, form, tara, pdf/a)...',
    searchNoResults: 'Aramanızla eşleşen araç bulunamadı.',
    searchNavigateHint: '↑↓ Gezin · Enter Seç · Esc Kapat',
    searchToolsCountLabel: (n: number) => `${n} Yerel Araç`,
    allTools: 'Tüm Araçlar',
    localProcessingBadge: '%100 Cihaz İçi İşlem · 0 KB Yükleme',
    close: 'Kapat',
    heroBadge: 'Sıfır Yükleme · Reklamsız · Dosya Boyutu Limiti Yok',
    heroTitle: 'PDF’lerin Cihazından Hiç Çıkmasın.',
    heroSubtitle:
      'Kimlik, sözleşme ve tüm belgelerini doğrudan tarayıcında düzenle. Sunucu yok, üyelik yok, sürpriz ödeme duvarı yok.',
    inlineSearchPlaceholder: 'Ne yapmak istiyorsun? (örn: 2 mb küçült, word, form, tara, pdf/a...)',
    pinnedTools: 'Sabitlenen Araçların',
    toolsReadyLabel: (n: number) => `${n} araç hazır`,
    addFavorite: 'Favorilere ekle',
    addFavoriteTitle: 'Favorilere sabitle',
    removeFavorite: 'Favorilerden çıkar',
    emptySearch: 'Aramanızla eşleşen araç bulunamadı. Filtreleri temizleyip tekrar deneyin.',
    footerNote: 'Tamamen cihaz içi ücretsiz PDF stüdyosu',
    footerOffline: 'İnternet bağlantısı kesilse bile tarayıcınızda çalışmaya devam eder.',
    themeSwitchLight: 'Aydınlık Tema',
    themeSwitchDark: 'Karanlık Tema',
    langSwitchLabel: 'Dili değiştir (TR / EN)',
    defaultDocTitle: 'YerelPDF — %100 Ücretsiz & Gizlilik Odaklı PDF Stüdyosu',
    defaultDocDesc:
      'Dosyaların cihazından hiç çıkmaz. Tarayıcıda %100 yerel ve ücretsiz PDF birleştirme, bölme, hedef boyut sıkıştırma, Word/Excel dönüşümü, form doldurma, OCR ve daha fazlası.',
  },
  en: {
    brandSubtitle: 'In-Browser PDF Studio',
    brandShortTagline: '100% On-Device · Free · Offline',
    offlineReady: 'Offline Ready',
    offlineTitle: 'You are offline—YerelPDF keeps running right on your device.',
    zeroUploadTitle: 'Zero server uploads. Everything runs locally on your own device.',
    installApp: 'Install App',
    searchPlaceholderShort: 'Search Tools...',
    searchPlaceholderLong: 'Search tools (e.g. merge, word, form, scan, pdf/a)...',
    searchNoResults: 'No matching tools found.',
    searchNavigateHint: '↑↓ Navigate · Enter Select · Esc Close',
    searchToolsCountLabel: (n: number) => `${n} Local Tools`,
    allTools: 'All Tools',
    localProcessingBadge: '100% On-Device Processing · 0 KB Upload',
    close: 'Close',
    heroBadge: 'Zero Upload · Ad-Free · No File Size Limit',
    heroTitle: 'Keep Your PDFs Strictly On Your Device.',
    heroSubtitle:
      'Edit IDs, contracts, and private documents right in your browser. No servers, no sign-ups, no surprise paywalls.',
    inlineSearchPlaceholder: 'What do you want to do? (e.g. compress, word, form, scan, pdf/a...)',
    pinnedTools: 'Pinned Tools',
    toolsReadyLabel: (n: number) => `${n} tools ready`,
    addFavorite: 'Add to favorites',
    addFavoriteTitle: 'Pin to favorites',
    removeFavorite: 'Remove from favorites',
    emptySearch: 'No tools match your search. Clear filters and try again.',
    footerNote: '100% free on-device PDF studio',
    footerOffline: 'Continues working in your browser even when internet disconnects.',
    themeSwitchLight: 'Light Theme',
    themeSwitchDark: 'Dark Theme',
    langSwitchLabel: 'Switch language (TR / EN)',
    defaultDocTitle: 'YerelPDF — 100% Free & Privacy-First PDF Studio',
    defaultDocDesc:
      'Your files never leave your device. 100% local and free in-browser PDF merge, split, compress, Word/Excel convert, form fill, scan, OCR, and PDF/A.',
  },
} as const

export const TOOL_EN: Record<
  string,
  {
    title: string
    shortDesc: string
    categoryLabel: string
    keywords: string[]
  }
> = {
  merge: {
    title: 'Merge PDF',
    shortDesc: 'Combine multiple PDFs in any order and preview pages before exporting.',
    categoryLabel: 'Organize & Edit',
    keywords: ['merge', 'combine', 'join', 'append', 'pdf'],
  },
  split: {
    title: 'Split PDF',
    shortDesc: 'Extract specific page ranges or split every page into a ZIP archive.',
    categoryLabel: 'Organize & Edit',
    keywords: ['split', 'extract', 'pages', 'range', 'zip'],
  },
  organize: {
    title: 'Organize & Rotate Pages',
    shortDesc: 'Reorder, rotate 90°/180°, duplicate, or delete pages with drag-friendly controls.',
    categoryLabel: 'Organize & Edit',
    keywords: ['organize', 'rotate', 'delete', 'reorder', 'pages'],
  },
  compress: {
    title: 'Compress PDF',
    shortDesc: 'Shrink file size with smart compression modes right in your browser.',
    categoryLabel: 'Optimize',
    keywords: ['compress', 'reduce', 'size', 'shrink', 'mb'],
  },
  'img-to-pdf': {
    title: 'Image → PDF',
    shortDesc: 'Convert JPG, PNG, and WebP photos into a clean A4 or original-size PDF.',
    categoryLabel: 'Convert',
    keywords: ['jpg', 'png', 'webp', 'image', 'photo', 'pdf'],
  },
  'pdf-to-img': {
    title: 'PDF → Image (PNG/JPG)',
    shortDesc: 'Render PDF pages at custom DPI into crisp PNG or JPG files and download as ZIP.',
    categoryLabel: 'Convert',
    keywords: ['pdf', 'png', 'jpg', 'render', 'image', 'zip'],
  },
  'id-card': {
    title: 'ID Front & Back Joiner',
    shortDesc: 'Combine front and back ID/card photos side-by-side or stacked onto one A4 sheet.',
    categoryLabel: 'Convert',
    keywords: ['id', 'card', 'front', 'back', 'passport', 'a4'],
  },
  'page-numbers': {
    title: 'Add Page Numbers',
    shortDesc: 'Stamp customizable page numbers with format, position, and font size.',
    categoryLabel: 'Organize & Edit',
    keywords: ['page', 'number', 'numbering', 'footer', 'header'],
  },
  watermark: {
    title: 'Add Watermark',
    shortDesc: 'Place diagonal or centered text watermarks with custom opacity and color.',
    categoryLabel: 'Security & Sign',
    keywords: ['watermark', 'stamp', 'draft', 'confidential'],
  },
  crop: {
    title: 'Crop PDF Margins',
    shortDesc: 'Trim whitespace margins visually per millimeter across all or selected pages.',
    categoryLabel: 'Organize & Edit',
    keywords: ['crop', 'trim', 'margin', 'cut'],
  },
  metadata: {
    title: 'Edit Metadata & Scrub Privacy',
    shortDesc: 'Edit or wipe author, producer, title, and software traces in one click.',
    categoryLabel: 'Security & Sign',
    keywords: ['metadata', 'exif', 'author', 'title', 'privacy'],
  },
  'pdf-to-md': {
    title: 'PDF → Markdown / Text',
    shortDesc: 'Extract clean headings and paragraphs into .md or .txt files ready for notes.',
    categoryLabel: 'Convert',
    keywords: ['markdown', 'text', 'txt', 'md', 'extract'],
  },
  protect: {
    title: 'Password Protect PDF',
    shortDesc: 'Lock PDFs with a password locally using RC4/128-bit encryption—no upload needed.',
    categoryLabel: 'Security & Sign',
    keywords: ['password', 'encrypt', 'lock', 'protect', 'security'],
  },
  unlock: {
    title: 'Unlock PDF',
    shortDesc: 'Remove password protection from authorized PDFs and save an unlocked copy.',
    categoryLabel: 'Security & Sign',
    keywords: ['unlock', 'decrypt', 'password', 'remove'],
  },
  sign: {
    title: 'Sign PDF',
    shortDesc: 'Draw, upload, or type a wet-ink signature and place it anywhere on the page.',
    categoryLabel: 'Security & Sign',
    keywords: ['sign', 'signature', 'esig', 'draw'],
  },
  redact: {
    title: 'Redact PDF (Irreversible)',
    shortDesc: 'Permanently burn black boxes over sensitive text and rasterize the page cleanly.',
    categoryLabel: 'Security & Sign',
    keywords: ['redact', 'censor', 'hide', 'mask', 'privacy'],
  },
  edit: {
    title: 'Annotate & Edit PDF',
    shortDesc: 'Add freehand ink, text notes, highlights, rectangles, and checkmarks onto pages.',
    categoryLabel: 'Organize & Edit',
    keywords: ['edit', 'annotate', 'draw', 'text', 'highlight'],
  },
  compare: {
    title: 'Compare PDFs Side by Side',
    shortDesc: 'Inspect two PDF versions side by side or overlay pixel diffs to spot changes.',
    categoryLabel: 'Organize & Edit',
    keywords: ['compare', 'diff', 'overlay', 'version'],
  },
  nup: {
    title: 'N-Up Booklet Layout',
    shortDesc: 'Arrange 2, 4, or 6 pages onto a single A4 sheet to save paper when printing.',
    categoryLabel: 'Optimize',
    keywords: ['nup', 'grid', 'booklet', '2up', '4up', 'print'],
  },
  ocr: {
    title: 'OCR — Make Scans Searchable',
    shortDesc: 'Extract Turkish and English text from scanned PDFs and photos offline.',
    categoryLabel: 'Convert',
    keywords: ['ocr', 'tesseract', 'scan', 'recognize', 'text'],
  },
  workflow: {
    title: 'Batch Workflow Pipeline',
    shortDesc: 'Chain Rotate, Crop, Watermark, Page Numbers, Compress, and Lock in one run.',
    categoryLabel: 'Optimize',
    keywords: ['workflow', 'pipeline', 'batch', 'automation'],
  },
  repair: {
    title: 'Repair Corrupted PDF',
    shortDesc: 'Rebuild broken cross-reference tables or rescue pages from damaged PDFs.',
    categoryLabel: 'Optimize',
    keywords: ['repair', 'fix', 'corrupt', 'recover', 'rescue'],
  },
  'word-to-pdf': {
    title: 'Word (.docx) → PDF',
    shortDesc: 'Convert .docx documents locally into clean printable PDFs with Turkish support.',
    categoryLabel: 'Convert',
    keywords: ['word', 'docx', 'document', 'convert', 'pdf'],
  },
  'excel-to-pdf': {
    title: 'Excel (.xlsx/.csv) → PDF',
    shortDesc: 'Turn spreadsheets and CSV tables into crisp landscape or portrait PDF tables.',
    categoryLabel: 'Convert',
    keywords: ['excel', 'xlsx', 'csv', 'spreadsheet', 'table', 'pdf'],
  },
  'html-to-pdf': {
    title: 'HTML / Markdown → PDF',
    shortDesc: 'Transform HTML or Markdown text into a styled PDF with live preview.',
    categoryLabel: 'Convert',
    keywords: ['html', 'markdown', 'md', 'web', 'code', 'pdf'],
  },
  'form-fill': {
    title: 'Fill PDF Forms',
    shortDesc: 'Fill AcroForm text fields, checkboxes, dropdowns, and flatten answers in one click.',
    categoryLabel: 'Organize & Edit',
    keywords: ['form', 'acroform', 'fill', 'checkbox', 'flatten'],
  },
  'pdf-to-word': {
    title: 'PDF → Word (.docx)',
    shortDesc: 'Export PDF text per page cleanly into a standard editable .docx Word file.',
    categoryLabel: 'Convert',
    keywords: ['pdf', 'word', 'docx', 'export', 'convert'],
  },
  'extract-images': {
    title: 'Extract Images from PDF',
    shortDesc: 'Pull embedded photos and graphics straight out of any PDF and download as ZIP.',
    categoryLabel: 'Convert',
    keywords: ['extract', 'images', 'photos', 'png', 'zip', 'assets'],
  },
  'scan-to-pdf': {
    title: 'Scan Document (Camera → PDF)',
    shortDesc: 'Capture documents with your camera, apply B&W/contrast filters, and export A4 PDF.',
    categoryLabel: 'Convert',
    keywords: ['scan', 'camera', 'webcam', 'document', 'filter', 'pdf'],
  },
  'pdf-a': {
    title: 'PDF → PDF/A (Archive)',
    shortDesc: 'Convert documents into long-term archival PDF/A-1b files with embedded XMP metadata.',
    categoryLabel: 'Optimize',
    keywords: ['pdfa', 'pdf/a', 'archive', 'iso', 'xmp', 'compliance'],
  },
  'translate-pdf': {
    title: 'Translate PDF (All Languages)',
    shortDesc: 'Translate PDFs of any page count or file size into 30+ languages and export as PDF, Word, or bilingual.',
    categoryLabel: 'Convert',
    keywords: ['translate', 'translator', 'language', 'multilingual', 'bilingual', 'pdf', 'unlimited'],
  },
}

export function getToolText(tool: ToolDef, lang: Lang) {
  if (lang === 'en') {
    const en = TOOL_EN[tool.id]
    if (en) {
      return {
        title: en.title,
        shortDesc: en.shortDesc,
        categoryLabel: en.categoryLabel,
        keywords: en.keywords,
      }
    }
  }
  return {
    title: tool.title,
    shortDesc: tool.shortDesc,
    categoryLabel: tool.categoryLabel,
    keywords: tool.keywords,
  }
}
