# YerelPDF — %100 Ücretsiz, Reklamsız & Tarayıcı İçi PDF Stüdyosu

**Canlı Kullan:** https://mehmetkarakafa.github.io/yerel-pdf/

YerelPDF, belgelerinizi hiçbir üçüncü taraf sunucuya yüklemeden doğrudan kendi tarayıcınızda (WebAssembly + JavaScript + Web Worker) işleyen açık kaynaklı bir PDF stüdyosudur. Dosya boyutu sınırı, günlük görev limiti, üyelik duvarı ve reklam içermez; PWA desteği sayesinde internet olmadan da çalışır.

## Öne Çıkan Özellikler
- **%100 Cihaz İçi İşlem (Zero-Upload):** Belgeleriniz bilgisayarınızdan veya telefonunuzdan asla çıkmaz.
- **31 Ücretsiz Araç:** Birleştirme, bölme, hedef boyuta sıkıştırma, kimlik PDF, şifreleme, imza, gerçek karartma, OCR, form doldurma, iş akışı, PDF/A, sınırsız PDF çeviri ve Office dönüşümleri.
- **Çevrimdışı PWA & Çift Dil (TR/EN):** Chrome/Edge veya mobilden uygulama gibi kurulabilir; tek tıkla Türkçe / İngilizce arayüz desteği sunar.
- **Hızlı UX:** `Ctrl+K` anında arama, favori araç sabitleme ve Karanlık/Aydınlık tema.

## Tüm 31 Araç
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
26. **PDF Form Doldur** (AcroForm alanları, onay kutuları, listeler & tek tıkla flatten)
27. **PDF → Word (.docx)** (sayfa düzeni & UTF-8 Türkçe uyumlu gerçek OpenXML `.docx`)
28. **PDF’den Görsel Ayıkla** (gömülü fotoğraf ve grafikleri tekli PNG veya ZIP olarak çıkar)
29. **Belge Tara (Kamera → PDF)** (web kamerası veya mobil kamera + netleştirme/S-B tarama filtresi)
30. **PDF → PDF/A (Arşiv)** (ISO PDF/A-1b XMP arşiv üst verisi & şeffaflık temizleme)
31. **PDF Çevir (Tüm Diller)** (sınırsız sayfa & MB, 30+ dil, çift dilli mod, PDF/Word/Markdown çıktı ve opsiyonel yerel API)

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
