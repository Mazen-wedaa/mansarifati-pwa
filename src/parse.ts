// محلل إيصالات بنكك: يعتمد على شكل القيم (أرقام/تواريخ/حسابات) وليس على ترتيب الأسطر، فيتحمل أخطاء الـ OCR
const IND = '٠١٢٣٤٥٦٧٨٩'
export const norm = (s: string) =>
  s.replace(/[٠-٩]/g, c => String(IND.indexOf(c))).replace(/[۰-۹]/g, c => String(c.charCodeAt(0) - 0x06f0))

const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const ACC = /(?<!\d)(\d{4})\s*(\d{4})\s*(\d{4})\s*(\d{4})(?!\d)/
const LABEL = /إ?سم\s*المرسل\s*(?:اليه|إليه|ليه)|المرسل\s*(?:اليه|إليه|ليه)/g
const STOP = /الموبايل|التعليق|المبلغ|رقم|N\/A/i
const p2 = (n: string | number) => String(n).padStart(2, '0')

export type Parsed = { amount?: number; date?: string; ref?: string; name?: string }

export function parseLines(raw: string[]): Parsed {
  const lines = raw.map(norm).map(l => l.trim()).filter(Boolean)
  const txt = lines.join('\n')
  const out: Parsed = {}

  const amts = [...txt.matchAll(/(\d{1,3}(?:,\d{3})+|\d+)\.\d{2}(?!\d)/g)]
  if (amts.length) out.amount = parseFloat(amts[amts.length - 1][0].replace(/,/g, ''))
  else {
    const m = txt.match(/(\d{1,3}(?:,\d{3})+|\d+)\s*(?:SDG|جنيه)/i)
    if (m) out.amount = parseFloat(m[1].replace(/,/g, ''))
  }

  const dm = txt.match(/(\d{1,2})[-/ ]([A-Za-z]{3})[A-Za-z]*[-/ ](\d{4})/)
  const nm = txt.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/)
  const tm = txt.match(/(?<!\d)(\d{1,2}):(\d{2})(?::\d{2})?/)
  const mi = dm ? MON.indexOf(dm[2].toLowerCase()) : -1
  const ymd = dm && mi >= 0 ? [dm[3], p2(mi + 1), p2(dm[1])] : nm ? [nm[3], p2(nm[2]), p2(nm[1])] : null
  if (ymd) out.date = `${ymd.join('-')}T${tm ? p2(tm[1]) + ':' + tm[2] : '00:00'}`

  out.ref = txt.match(/(?<![\d,.])\d{9,13}(?![\d,.])/)?.[0]

  // اسم المستلم: الأسطر التي تلي رقم "الى حساب" مباشرة، وتتوقف عند أول حقل آخر (N/A أو رقم أو عنوان حقل)
  let ai = -1
  lines.forEach((l, k) => { if (ACC.test(l)) ai = k })
  if (ai < 0) ai = lines.findIndex(l => /المرسل/.test(l)) - 1
  const parts: string[] = []
  for (let k = ai + 1; ai >= -1 && k < lines.length; k++) {
    const l = lines[k].replace(LABEL, '').trim()
    if (!l) continue
    if (!/[\u0600-\u06FFA-Za-z]/.test(l) || STOP.test(l)) break
    parts.push(l)
  }
  const name = parts.join(' ').replace(/[^\p{L}\s]/gu, '').replace(/\s+/g, ' ').trim()
  if (name) out.name = name
  else {
    const m = txt.match(/(?:^|\n)\s*(?:To|إلى|الى)\s*[:：]\s*(.+)/i)
    if (m) out.name = m[1].trim()
  }
  return out
}
