export type ToolCategory = 'duzenle' | 'iyilestir' | 'donustur' | 'gizlilik'

export interface ToolDef {
  id: string
  slug: string
  title: string
  shortDesc: string
  category: ToolCategory
  categoryLabel: string
  keywords: string[]
  badge?: string
  iconName:
    | 'Combine'
    | 'Scissors'
    | 'LayoutGrid'
    | 'Minimize2'
    | 'ImagePlus'
    | 'Images'
    | 'IdCard'
    | 'Hash'
    | 'Stamp'
    | 'Crop'
    | 'ShieldCheck'
    | 'FileCode2'
    | 'Lock'
    | 'Unlock'
    | 'PenTool'
    | 'EyeOff'
    | 'Edit3'
    | 'GitCompareArrows'
    | 'BookOpen'
    | 'ScanText'
    | 'Workflow'
    | 'Wrench'
    | 'FileType2'
    | 'Table2'
    | 'Globe'
  accentBg: string
  accentText: string
}

export const CATEGORY_LABELS: Record<'hepsi' | ToolCategory, string> = {
  hepsi: 'Hepsi',
  duzenle: 'Düzenle',
  iyilestir: 'İyileştir',
  donustur: 'Dönüştür',
  gizlilik: 'Gizlilik & AI',
}

export const TOOLS: ToolDef[] = [
  {
    id: 'merge',
    slug: 'pdf-birlestir',
    title: 'PDF Birleştir',
    shortDesc: 'Birden fazla PDF dosyasını sürükleyip sırala, saniyeler içinde tek PDF olarak birleştir.',
    category: 'duzenle',
    categoryLabel: 'Düzenle',
    keywords: ['birleştir', 'merge', 'ekle', 'tek dosya', 'topla'],
    iconName: 'Combine',
    accentBg: 'bg-red-50 dark:bg-red-950/50',
    accentText: 'text-red-600 dark:text-red-400',
  },
  {
    id: 'split',
    slug: 'pdf-bol',
    title: 'PDF Böl & Ayıkla',
    shortDesc: 'Sayfaları görsel olarak seç veya aralık gir; tek PDF ya da ayrı dosyalar (ZIP) olarak al.',
    category: 'duzenle',
    categoryLabel: 'Düzenle',
    keywords: ['böl', 'ayır', 'ayıkla', 'split', 'extract', 'sayfa'],
    iconName: 'Scissors',
    accentBg: 'bg-orange-50 dark:bg-orange-950/50',
    accentText: 'text-orange-600 dark:text-orange-400',
  },
  {
    id: 'organize',
    slug: 'sayfa-duzenle',
    title: 'Sayfa Düzenle & Döndür',
    shortDesc: 'Sayfaları sürükleyip yer değiştir, 90° döndür veya istemediklerini tek tıkla sil.',
    category: 'duzenle',
    categoryLabel: 'Düzenle',
    keywords: ['düzenle', 'döndür', 'sil', 'sırala', 'rotate', 'organize'],
    iconName: 'LayoutGrid',
    accentBg: 'bg-amber-50 dark:bg-amber-950/50',
    accentText: 'text-amber-600 dark:text-amber-400',
  },
  {
    id: 'compress',
    slug: 'pdf-sikistir',
    title: 'Akıllı PDF Sıkıştır',
    shortDesc: 'ÖSYM (< 2 MB), UYAP (< 5 MB) veya özel MB hedefine göre boyut düşür.',
    category: 'iyilestir',
    categoryLabel: 'İyileştir',
    keywords: ['sıkıştır', 'küçült', 'boyut', 'ösym', 'uyap', '2 mb', '5 mb', 'compress'],
    badge: 'TR Özel',
    iconName: 'Minimize2',
    accentBg: 'bg-emerald-50 dark:bg-emerald-950/50',
    accentText: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    id: 'img-to-pdf',
    slug: 'gorsel-pdf',
    title: 'Görsel → PDF',
    shortDesc: 'JPG, PNG veya WebP görsellerini A4 ya da orijinal boyutta tek PDF belgesine çevir.',
    category: 'donustur',
    categoryLabel: 'Dönüştür',
    keywords: ['jpg', 'png', 'webp', 'resim', 'fotoğraf', 'pdf yap', 'dönüştür'],
    iconName: 'ImagePlus',
    accentBg: 'bg-sky-50 dark:bg-sky-950/50',
    accentText: 'text-sky-600 dark:text-sky-400',
  },
  {
    id: 'pdf-to-img',
    slug: 'pdf-gorsel',
    title: 'PDF → Görsel (JPG / PNG)',
    shortDesc: 'PDF sayfalarını yüksek çözünürlüklü (150–300 DPI) görsellere dönüştür ve ZIP indir.',
    category: 'donustur',
    categoryLabel: 'Dönüştür',
    keywords: ['pdf jpg', 'pdf png', 'görsel', 'resim çıkar', 'dpi'],
    iconName: 'Images',
    accentBg: 'bg-cyan-50 dark:bg-cyan-950/50',
    accentText: 'text-cyan-600 dark:text-cyan-400',
  },
  {
    id: 'id-card',
    slug: 'kimlik-pdf',
    title: 'Kimlik Ön-Arka A4 PDF',
    shortDesc: 'Kimlik veya ehliyet ön/arka yüzünü siyah-beyaz fotokopi ve filigranla tek A4 PDF yap.',
    category: 'donustur',
    categoryLabel: 'Dönüştür',
    keywords: ['kimlik', 'ehliyet', 'ön arka', 'a4', 'fotokopi', 'pasaport', 'kart'],
    badge: 'TR Özel',
    iconName: 'IdCard',
    accentBg: 'bg-rose-50 dark:bg-rose-950/50',
    accentText: 'text-rose-600 dark:text-rose-400',
  },
  {
    id: 'page-numbers',
    slug: 'sayfa-numarasi',
    title: 'Sayfa Numarası Ekle',
    shortDesc: 'Konum, format, başlangıç numarası ve kapak sayfası atlama seçeneğiyle numaralandır.',
    category: 'duzenle',
    categoryLabel: 'Düzenle',
    keywords: ['sayfa numarası', 'numaralandır', 'altbilgi', 'üstbilgi', 'page number'],
    iconName: 'Hash',
    accentBg: 'bg-indigo-50 dark:bg-indigo-950/50',
    accentText: 'text-indigo-600 dark:text-indigo-400',
  },
  {
    id: 'watermark',
    slug: 'filigran',
    title: 'Filigran Ekle',
    shortDesc: 'GİZLİ, KOPYADIR veya özel Türkçe metin filigranını tekli ya da çapraz desenle ekle.',
    category: 'gizlilik',
    categoryLabel: 'Gizlilik & AI',
    keywords: ['filigran', 'watermark', 'gizli', 'damga', 'başvuru'],
    iconName: 'Stamp',
    accentBg: 'bg-teal-50 dark:bg-teal-950/50',
    accentText: 'text-teal-600 dark:text-teal-400',
  },
  {
    id: 'crop',
    slug: 'pdf-kirp',
    title: 'PDF Kırp',
    shortDesc: 'Canlı önizleme üzerinde üst, alt, sol ve sağ kenar boşluklarını milimetrik kırp.',
    category: 'iyilestir',
    categoryLabel: 'İyileştir',
    keywords: ['kırp', 'crop', 'kenar boşluğu', 'kes'],
    iconName: 'Crop',
    accentBg: 'bg-lime-50 dark:bg-lime-950/50',
    accentText: 'text-lime-700 dark:text-lime-400',
  },
  {
    id: 'metadata',
    slug: 'metadata-temizle',
    title: 'Metadata Görüntüle & Temizle',
    shortDesc: 'Belgedeki gizli yazar, yazılım ve tarih meta verilerini incele veya tek tıkla sıfırla.',
    category: 'gizlilik',
    categoryLabel: 'Gizlilik & AI',
    keywords: ['metadata', 'gizlilik', 'yazar', 'exif', 'temizle', 'sıfırla'],
    iconName: 'ShieldCheck',
    accentBg: 'bg-emerald-50 dark:bg-emerald-950/50',
    accentText: 'text-emerald-700 dark:text-emerald-400',
  },
  {
    id: 'pdf-to-md',
    slug: 'pdf-markdown',
    title: 'PDF → Markdown & LLM',
    shortDesc: 'PDF metnini başlıkları koruyarak Markdown’a çevir; kelime ve LLM token sayısını gör.',
    category: 'gizlilik',
    categoryLabel: 'Gizlilik & AI',
    keywords: ['markdown', 'md', 'metin çıkar', 'llm', 'chatgpt', 'claude', 'token', 'yapay zeka'],
    badge: 'LLM',
    iconName: 'FileCode2',
    accentBg: 'bg-slate-100 dark:bg-slate-800/70',
    accentText: 'text-slate-700 dark:text-slate-300',
  },
  {
    id: 'protect',
    slug: 'pdf-sifrele',
    title: 'PDF Şifrele',
    shortDesc: 'Belgene açılış şifresi ve yazdırma/kopyalama/düzenleme izinleri koy.',
    category: 'gizlilik',
    categoryLabel: 'Gizlilik & AI',
    keywords: ['şifre', 'şifrele', 'koru', 'parola', 'kilit', 'aes', 'izin'],
    badge: 'AES',
    iconName: 'Lock',
    accentBg: 'bg-emerald-50 dark:bg-emerald-950/50',
    accentText: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    id: 'unlock',
    slug: 'pdf-kilit-ac',
    title: 'PDF Kilidini Aç',
    shortDesc: 'Bildigin şifreyle PDF belgesindeki parola korumasını kalıcı olarak kaldır.',
    category: 'gizlilik',
    categoryLabel: 'Gizlilik & AI',
    keywords: ['kilit aç', 'şifre kaldır', 'parola sil', 'unlock', 'kilitli'],
    iconName: 'Unlock',
    accentBg: 'bg-teal-50 dark:bg-teal-950/50',
    accentText: 'text-teal-600 dark:text-teal-400',
  },
  {
    id: 'sign',
    slug: 'imzala-pdf',
    title: 'PDF İmzala',
    shortDesc: 'Parmağınla/fareyle imza çiz, yaz veya görsel yükle; doğrudan sayfaya yerleştir.',
    category: 'gizlilik',
    categoryLabel: 'Gizlilik & AI',
    keywords: ['imza', 'imzala', 'e-imza', 'el yazısı', 'onay'],
    iconName: 'PenTool',
    accentBg: 'bg-blue-50 dark:bg-blue-950/50',
    accentText: 'text-blue-600 dark:text-blue-400',
  },
  {
    id: 'redact',
    slug: 'bilgi-karart',
    title: 'Bilgi Karart (Gerçek Sansür)',
    shortDesc: 'Seçili alanları piksel düzeyinde kalıcı karart; TC/IBAN asla kopyalanamaz.',
    category: 'gizlilik',
    categoryLabel: 'Gizlilik & AI',
    keywords: ['karart', 'sansür', 'gizle', 'redact', 'tc', 'iban', 'kalıcı sil'],
    badge: 'Güvenli',
    iconName: 'EyeOff',
    accentBg: 'bg-zinc-100 dark:bg-zinc-800/80',
    accentText: 'text-zinc-800 dark:text-zinc-200',
  },
  {
    id: 'edit',
    slug: 'pdf-duzenle',
    title: 'PDF Düzenleyici',
    shortDesc: 'Metin, fosforlu vurgu, kutu, serbest çizim ve görsel ekleyerek PDF düzenle.',
    category: 'duzenle',
    categoryLabel: 'Düzenle',
    keywords: ['düzenle', 'metin ekle', 'vurgula', 'çiz', 'kalem', 'not', 'edit'],
    badge: 'Yeni',
    iconName: 'Edit3',
    accentBg: 'bg-red-50 dark:bg-red-950/50',
    accentText: 'text-red-600 dark:text-red-400',
  },
  {
    id: 'compare',
    slug: 'pdf-karsilastir',
    title: 'PDF Karşılaştır',
    shortDesc: 'İki PDF sürümünü yan yana görsel piksel farkı ve satır satır metin farkıyla kıyasla.',
    category: 'iyilestir',
    categoryLabel: 'İyileştir',
    keywords: ['karşılaştır', 'fark', 'diff', 'compare', 'kıyasla', 'sürüm'],
    iconName: 'GitCompareArrows',
    accentBg: 'bg-amber-50 dark:bg-amber-950/50',
    accentText: 'text-amber-700 dark:text-amber-400',
  },
  {
    id: 'nup',
    slug: 'nup-yazdir',
    title: 'Kitapçık / N-Up & Ters Sıra',
    shortDesc: 'Tek sayfaya 2 veya 4 slayt/sayfa sığdır ya da sayfa sırasını ters çevir.',
    category: 'duzenle',
    categoryLabel: 'Düzenle',
    keywords: ['kitapçık', 'n-up', '2 sayfa', '4 sayfa', 'slayt', 'ters sıra', 'yazdır'],
    badge: 'Öğrenci',
    iconName: 'BookOpen',
    accentBg: 'bg-sky-50 dark:bg-sky-950/50',
    accentText: 'text-sky-600 dark:text-sky-400',
  },
  {
    id: 'ocr',
    slug: 'ocr-pdf',
    title: 'OCR PDF (Türkçe Metin Tanıma)',
    shortDesc: 'Taranmış PDF ve görselleri aranabilir PDF veya kopyalanabilir metne dönüştür.',
    category: 'iyilestir',
    categoryLabel: 'İyileştir',
    keywords: ['ocr', 'metin tanıma', 'taranmış', 'aranabilir', 'türkçe', 'resimden yazı'],
    badge: 'AI / TR',
    iconName: 'ScanText',
    accentBg: 'bg-emerald-50 dark:bg-emerald-950/50',
    accentText: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    id: 'workflow',
    slug: 'is-akisi',
    title: 'Görsel İş Akışı (Pipeline)',
    shortDesc: 'Birleştir, filigran ekle, < 2 MB sıkıştır ve şifrele adımlarını zincirle; toplu çalıştır.',
    category: 'duzenle',
    categoryLabel: 'Düzenle',
    keywords: ['iş akışı', 'workflow', 'pipeline', 'otomasyon', 'toplu', 'zincir'],
    badge: 'Ücretsiz',
    iconName: 'Workflow',
    accentBg: 'bg-red-50 dark:bg-red-950/50',
    accentText: 'text-red-600 dark:text-red-400',
  },
  {
    id: 'repair',
    slug: 'pdf-onar',
    title: 'PDF Onar & Kurtar',
    shortDesc: 'Açılmayan veya bozuk PDF dosyalarını yapısal veya derin görsel kurtarma ile onar.',
    category: 'iyilestir',
    categoryLabel: 'İyileştir',
    keywords: ['onar', 'tamir', 'bozuk', 'kurtar', 'repair', 'açılmıyor'],
    iconName: 'Wrench',
    accentBg: 'bg-orange-50 dark:bg-orange-950/50',
    accentText: 'text-orange-600 dark:text-orange-400',
  },
  {
    id: 'word-to-pdf',
    slug: 'word-pdf',
    title: 'Word (.docx) → PDF',
    shortDesc: 'Word belgelerini tarayıcıda önizle; doğrudan PDF indir veya vektör PDF yazdır.',
    category: 'donustur',
    categoryLabel: 'Dönüştür',
    keywords: ['word', 'docx', 'belge', 'dönüştür', 'pdf yap'],
    badge: 'Office',
    iconName: 'FileType2',
    accentBg: 'bg-blue-50 dark:bg-blue-950/50',
    accentText: 'text-blue-600 dark:text-blue-400',
  },
  {
    id: 'excel-to-pdf',
    slug: 'excel-pdf',
    title: 'Excel / CSV → PDF',
    shortDesc: 'XLSX, XLS ve CSV tablolarını sayfa seçerek temiz A4 PDF tablolara çevir.',
    category: 'donustur',
    categoryLabel: 'Dönüştür',
    keywords: ['excel', 'xlsx', 'xls', 'csv', 'tablo', 'dönüştür'],
    badge: 'Office',
    iconName: 'Table2',
    accentBg: 'bg-emerald-50 dark:bg-emerald-950/50',
    accentText: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    id: 'html-to-pdf',
    slug: 'html-pdf',
    title: 'HTML / Markdown → PDF',
    shortDesc: 'HTML veya Markdown metnini canlı önizleme ile anında şık bir PDF belgesine dönüştür.',
    category: 'donustur',
    categoryLabel: 'Dönüştür',
    keywords: ['html', 'markdown', 'md', 'web', 'kod', 'dönüştür'],
    iconName: 'Globe',
    accentBg: 'bg-indigo-50 dark:bg-indigo-950/50',
    accentText: 'text-indigo-600 dark:text-indigo-400',
  },
]

export function getToolBySlug(slug: string): ToolDef | undefined {
  return TOOLS.find((t) => t.slug === slug)
}
