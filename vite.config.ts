import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      manifest: {
        name: 'YerelPDF — Gizlilik Odaklı PDF Stüdyosu',
        short_name: 'YerelPDF',
        description:
          'Dosyaların cihazından hiç çıkmaz. %100 ücretsiz, reklamsız ve çevrimdışı PDF stüdyosu.',
        theme_color: '#DC2626',
        background_color: '#FAFAF9',
        display: 'standalone',
        start_url: './',
        scope: './',
        lang: 'tr',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,mjs,css,html,ico,png,svg,wasm}'],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/(cdn\.jsdelivr\.net|tessdata\.projectnaptha\.com)\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'tesseract-lang-cache',
              expiration: {
                maxEntries: 20,
                maxAgeSeconds: 60 * 60 * 24 * 90,
              },
            },
          },
        ],
      },
    }),
  ],
  optimizeDeps: {
    exclude: ['pdfjs-dist'],
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('@cantoo/pdf-lib')) return 'vendor-cantoo'
          if (id.includes('pdf-lib')) return 'vendor-pdflib'
          if (id.includes('pdfjs-dist')) return 'vendor-pdfjs'
          if (id.includes('jszip')) return 'vendor-jszip'
          if (id.includes('mammoth')) return 'vendor-mammoth'
          if (id.includes('xlsx')) return 'vendor-xlsx'
          if (id.includes('tesseract.js')) return 'vendor-tesseract'
          if (id.includes('react') || id.includes('lucide-react')) return 'vendor-react'
        },
      },
    },
  },
})
