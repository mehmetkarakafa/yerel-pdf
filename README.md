# YerelPDF — %100 Ücretsiz, Reklamsız & Tarayıcı İçi PDF Stüdyosu

**Canlı Kullan:** https://mehmetkarakafa.github.io/yerel-pdf/

YerelPDF, belgelerinizi hiçbir üçüncü taraf sunucuya yüklemeden doğrudan kendi tarayıcınızda (WebAssembly + JavaScript + Web Worker) işleyen açık kaynaklı bir PDF stüdyosudur. Dosya boyutu sınırı, günlük görev limiti, üyelik duvarı ve reklam içermez; PWA desteği sayesinde internet olmadan da çalışır.

## Öne Çıkan Özellikler
- **%100 Cihaz İçi İşlem (Zero-Upload):** Belgeleriniz bilgisayarınızdan veya telefonunuzdan asla çıkmaz.
- **25 Ücretsiz Araç:** Birleştirme, bölme, hedef boyuta sıkıştırma, kimlik PDF, şifreleme, imza, gerçek karartma, OCR, iş akışı ve Office dönüşümleri.
- **Çevrimdışı PWA:** Chrome/Edge veya mobilden uygulama gibi kurulabilir, internet kesilse de çalışır.
- **Hızlı UX:** `Ctrl+K` anında arama, favori araç sabitleme ve Karanlık/Aydınlık tema.

## Tüm 25 Araç
1. **PDF Birleştir**
2. **PDF Böl & Ayıkla** (tek PDF veya ayrı dosyalar ZIP)
3. **Sayfa Düzenle & Döndür**
4. **Akıllı PDF Sıkıştır** (`< 1 MB`, `< 2 MB ÖSYM`, `< 5 MB UYAP`, `< 10 MB`, özel MB)
5. **Görsel → PDF** (JPG, PNG, WebP)
6. **PDF → Görsel** (150/200/300 DPI JPG/PNG & ZIP)
7. **Kimlik Ön-Arka A4 PDF** (siyah-beyaz fotokopi modu & başvuru filigranı)
8. **Sayfa Numarası Ekle**
9. **Filigran Ekle** (Türkçe karakter tam destekli, tekli veya 3×3 çapraz desen)
10. **PDF Kırp**
11. **Metadata Görüntüle & Temizle**
12. **PDF → Markdown & LLM** (kelime ve token sayacı ile)
13. **PDF Şifrele** (`AES-256` parola + izin kontrolü)
14. **PDF Kilidini Aç**
15. **PDF İmzala** (çiz, yaz veya arka plansız görsel yükle)
16. **Bilgi Karart (Gerçek Sansür)** (piksel seviyesinde kalıcı siyahlaştırma)
17. **PDF Düzenleyici** (metin, fosforlu vurgu, kutu, kalem, görsel)
18. **PDF Karşılaştır** (piksel farkı haritası + satır satır metin farkı)
19. **Kitapçık / N-Up & Ters Sıra** (2-Up, 4-Up, ters sıralama)
20. **OCR PDF (Türkçe Metin Tanıma)** (`Tesseract.js` WASM — aranabilir PDF & `.txt`)
21. **Görsel İş Akışı (Pipeline)** (ücretsiz otomasyon zinciri + tarife kaydetme + toplu ZIP)
22. **PDF Onar & Kurtar** (yapısal + derin görsel kurtarma)
23. **Word (.docx) → PDF**
24. **Excel / CSV → PDF** (`XLSX`, `XLS`, `CSV`)
25. **HTML / Markdown → PDF** (canlı önizleme + vektör yazdırma)

## Teknoloji Yığını
- **Arayüz:** React 19, TypeScript, Vite 6, Tailwind CSS v4, Lucide Icons, `vite-plugin-pwa`
- **PDF & Belge Motorları:** `pdf-lib`, `@cantoo/pdf-lib`, `pdfjs-dist`, `tesseract.js`, `mammoth`, `xlsx`, `html2canvas`, `jszip`

## Yerel Geliştirme

```bash
npm install
npm run dev
```

Üretim derlemesi için:

```bash
npm run build
```

## Lisans
[MIT](LICENSE)
