// ينسخ محرك OCR وملفات اللغة إلى public/ocr ليعمل كل شيء أوفلاين (بدون CDN)
import { mkdirSync, readdirSync, copyFileSync } from 'node:fs'
import { join } from 'node:path'
const out = 'public/ocr'
mkdirSync(join(out, 'core'), { recursive: true }); mkdirSync(join(out, 'lang'), { recursive: true })
copyFileSync('node_modules/tesseract.js/dist/worker.min.js', join(out, 'worker.min.js'))
for (const f of readdirSync('node_modules/tesseract.js-core'))
  if (/^tesseract-core.*\.(js|wasm)$/.test(f)) copyFileSync(join('node_modules/tesseract.js-core', f), join(out, 'core', f))
const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)])
for (const l of ['ara', 'eng']) {
  const f = walk(`node_modules/@tesseract.js-data/${l}`).filter(p => p.endsWith(`${l}.traineddata.gz`))
    .sort((a, b) => /best/.test(b) - /best/.test(a))[0]
  if (!f) throw new Error(`ملف اللغة ${l} غير موجود`)
  copyFileSync(f, join(out, 'lang', `${l}.traineddata.gz`))
}
console.log('OCR assets ready in public/ocr')
