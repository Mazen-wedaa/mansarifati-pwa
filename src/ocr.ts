import { createWorker, type Worker } from 'tesseract.js'
import { norm, parseLines } from './parse'

const B = import.meta.env.BASE_URL
let cb: ((p: number) => void) | undefined
let w: Promise<Worker> | undefined
const worker = () => (w ??= createWorker(['ara', 'eng'], 1, {
  workerPath: `${B}ocr/worker.min.js`, corePath: `${B}ocr/core`, langPath: `${B}ocr/lang`, gzip: true,
  logger: m => { if (m.status === 'recognizing text') cb?.(m.progress) }
}).catch(e => { w = undefined; throw e }))

function otsu(g: Uint8Array) {
  const h = new Array(256).fill(0); g.forEach(v => h[v]++)
  let sum = 0; for (let i = 0; i < 256; i++) sum += i * h[i]
  let wB = 0, sB = 0, best = 0, t = 128
  for (let i = 0; i < 256; i++) {
    wB += h[i]; if (!wB) continue
    const wF = g.length - wB; if (!wF) break
    sB += i * h[i]
    const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) ** 2
    if (v > best) { best = v; t = i }
  }
  return t
}

// نص أبيض على خلفية خضراء متدرجة -> نص أسود على أبيض، مع حذف خطوط الإطارات الطويلة
async function preprocess(blob: Blob) {
  const bmp = await createImageBitmap(blob)
  const k = bmp.width < 1000 ? 1400 / bmp.width : 1
  const W = Math.round(bmp.width * k), H = Math.round(bmp.height * k)
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const x = c.getContext('2d', { willReadFrequently: true })!
  x.drawImage(bmp, 0, 0, W, H)
  const img = x.getImageData(0, 0, W, H), d = img.data
  const g = new Uint8Array(W * H)
  for (let i = 0; i < g.length; i++) g[i] = 0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2]
  const t = otsu(g)
  let above = 0; for (let i = 0; i < g.length; i++) if (g[i] > t) above++
  const brightIsInk = above < g.length / 2
  const ink = new Uint8Array(W * H)
  for (let i = 0; i < g.length; i++) ink[i] = (brightIsInk ? g[i] > t : g[i] <= t) ? 1 : 0
  const strip = (len: number, horiz: boolean) => {
    const outer = horiz ? H : W, inner = horiz ? W : H
    for (let a = 0; a < outer; a++) {
      let run = 0
      for (let b = 0; b <= inner; b++) {
        if (b < inner && ink[horiz ? a * W + b : b * W + a]) run++
        else { if (run > len) for (let j = 1; j <= run; j++) ink[horiz ? a * W + b - j : (b - j) * W + a] = 0; run = 0 }
      }
    }
  }
  strip(W * 0.5, true); strip(W * 0.08, false)
  for (let i = 0; i < g.length; i++) { const v = ink[i] ? 0 : 255; d[4 * i] = d[4 * i + 1] = d[4 * i + 2] = v; d[4 * i + 3] = 255 }
  x.putImageData(img, 0, 0)
  return c
}

type Word = { text: string; bbox: { x0: number; y0: number; x1: number; y1: number } }
// عمود القيم (يسار الإيصال) فقط، مع إعادة بناء الأسطر من إحداثيات الكلمات
function valueLines(words: Word[], W: number) {
  const v = words.filter(o => o.text.trim() && (o.bbox.x0 + o.bbox.x1) / 2 < W * 0.62).map(o => ({
    t: norm(o.text.trim()), x: (o.bbox.x0 + o.bbox.x1) / 2, y: (o.bbox.y0 + o.bbox.y1) / 2, h: o.bbox.y1 - o.bbox.y0
  })).sort((a, b) => a.y - b.y)
  const rows: (typeof v)[] = []
  for (const o of v) {
    const r = rows[rows.length - 1]
    if (r && Math.abs(o.y - r[0].y) < Math.max(o.h, r[0].h) * 0.6) r.push(o); else rows.push([o])
  }
  return rows.map(r => {
    const ar = r.some(o => /[\u0600-\u06FF]/.test(o.t))
    r.sort((a, b) => (ar ? b.x - a.x : a.x - b.x))
    return r.map(o => o.t).join(' ')
  })
}

export async function readReceipt(blob: Blob, onProgress?: (p: number) => void) {
  cb = onProgress
  const c = await preprocess(blob)
  const { data } = await (await worker()).recognize(c)
  return { parsed: parseLines(valueLines(data.words as Word[], c.width)), confidence: data.confidence }
}

export const parseText = (s: string) => parseLines(s.split('\n'))
