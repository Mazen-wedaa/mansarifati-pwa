import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// على GitHub Pages داخل repo: BASE_PATH=/اسم-الـrepo/ (يمرَّر من الـ workflow). محلياً: '/'
const base = process.env.BASE_PATH ?? '/'

export default defineConfig({
  base,
  plugins: [react(), VitePWA({
    strategies: 'injectManifest', srcDir: 'src', filename: 'sw.ts', registerType: 'autoUpdate',
    injectManifest: { globPatterns: ['**/*.{js,css,html,png,wasm,gz,woff2}'], maximumFileSizeToCacheInBytes: 40 * 1024 * 1024 },
    manifest: {
      name: 'منصرفاتي', short_name: 'منصرفاتي', description: 'مصروفاتك بوضوح', lang: 'ar', dir: 'rtl',
      id: base, start_url: base, scope: base, display: 'standalone', background_color: '#FAF9F6', theme_color: '#246B50',
      icons: [
        { src: `${base}icon-192.png`, sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
        { src: `${base}icon-512.png`, sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
      ],
      share_target: {
        action: `${base}share-target`, method: 'POST', enctype: 'multipart/form-data',
        params: { files: [{ name: 'receipt', accept: ['image/*'] }] }
      }
    }
  })]
})
