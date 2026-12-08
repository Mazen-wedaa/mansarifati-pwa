import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  Wallet, ImagePlus, Plus, Trash2, X, WifiOff, TrendingUp, TrendingDown, ScanLine,
  ShoppingBasket, Bus, Receipt, HeartPulse, GraduationCap, Utensils, ShoppingBag, Users, Ellipsis
} from 'lucide-react'
import { db } from './db'
import { readReceipt } from './ocr'
import '@fontsource/ibm-plex-sans-arabic/400.css'
import '@fontsource/ibm-plex-sans-arabic/600.css'
import '@fontsource/ibm-plex-sans-arabic/700.css'
import './style.css'

const CATS = {
  groceries: ['بقالة', ShoppingBasket], transport: ['مواصلات', Bus], bills: ['فواتير', Receipt],
  health: ['صحة', HeartPulse], education: ['تعليم', GraduationCap], food: ['طعام', Utensils],
  shopping: ['تسوق', ShoppingBag], family: ['عائلة', Users], other: ['أخرى', Ellipsis]
} as const
type Cat = keyof typeof CATS
type Draft = { amount: string; title: string; date: string; category: Cat; method: string; note: string; ref?: string; auto?: number }

const sdg = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 2 })
const ym = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
const nowLocal = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16) }
const blank = (): Draft => ({ amount: '', title: '', date: nowLocal(), category: 'other', method: 'بنكك', note: '' })
const fmtDate = (s: string) => new Date(s).toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'short', year: 'numeric' })

export default function App() {
  const txs = useLiveQuery(() => db.tx.orderBy('date').reverse().toArray(), [])
  const [draft, setDraft] = useState<Draft | null>(null)
  const [errs, setErrs] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState<number | null>(null)
  const [fail, setFail] = useState('')
  const [online, setOnline] = useState(navigator.onLine)
  const file = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false)
    addEventListener('online', on); addEventListener('offline', off)
    return () => { removeEventListener('online', on); removeEventListener('offline', off) }
  }, [])

  async function importImage(blob: Blob) {
    setFail(''); setBusy(0)
    try {
      const { parsed: p, confidence } = await readReceipt(blob, setBusy)
      setErrs({})
      setDraft({ ...blank(), amount: p.amount ? String(p.amount) : '', title: p.name ?? '', date: p.date ?? nowLocal(), ref: p.ref, auto: Math.round(confidence) })
    } catch { setFail('تعذّرت قراءة الصورة. جرّب لقطة أوضح أو أضف المصروف يدوياً.') }
    finally { setBusy(null) }
  }

  useEffect(() => { // صورة واصلة من قائمة المشاركة
    if (!location.search.includes('shared=1')) return
    history.replaceState(null, '', import.meta.env.BASE_URL)
    caches.open('mansarifati-shared').then(async c => {
      const r = await c.match('shared-receipt')
      if (r) { await c.delete('shared-receipt'); importImage(await r.blob()) }
    })
  }, [])

  async function save() {
    if (!draft) return
    const amount = parseFloat(draft.amount.replace(/,/g, ''))
    const e: Record<string, string> = {}
    if (!(amount > 0)) e.amount = 'أدخل مبلغاً صحيحاً'
    if (!draft.title.trim()) e.title = 'اسم المستلم أو الجهة مطلوب'
    if (!draft.date) e.date = 'التاريخ مطلوب'
    setErrs(e)
    if (Object.keys(e).length) return
    await db.tx.add({ amount, title: draft.title.trim(), date: draft.date, category: draft.category, method: draft.method, note: draft.note, refLast4: draft.ref?.slice(-4) })
    setDraft(null)
  }

  const now = new Date(), cur = ym(now), prev = ym(new Date(now.getFullYear(), now.getMonth() - 1, 1))
  const all = txs ?? []
  const month = all.filter(t => t.date.startsWith(cur))
  const total = month.reduce((s, t) => s + t.amount, 0)
  const prevTotal = all.filter(t => t.date.startsWith(prev)).reduce((s, t) => s + t.amount, 0)
  const change = prevTotal ? Math.round(((total - prevTotal) / prevTotal) * 100) : null
  const monthName = now.toLocaleDateString('ar-EG-u-nu-latn', { month: 'long' })
  const set = (k: keyof Draft, v: string) => setDraft(d => d && { ...d, [k]: v })

  return (
    <div className="wrap">
      <header>
        <Wallet size={26} color="#246B50" />
        <div><h1>منصرفاتي</h1><small>مصروفاتك بوضوح</small></div>
        <span className={'pill' + (online ? '' : ' off')}>{online ? 'متصل' : 'غير متصل'}</span>
      </header>

      {!online && <div className="note"><WifiOff size={14} style={{ verticalAlign: -2 }} /> أنت غير متصل. تقدر تضيف وتعدّل مصروفاتك كالمعتاد، وكل شيء محفوظ على هذا الجهاز.</div>}

      <section className="hero">
        <p>مصروفات {monthName}</p>
        <div className="big"><bdi className="num">{sdg(total)}</bdi> <small style={{ fontSize: 16 }}>SDG</small></div>
        <p>
          <bdi>{month.length}</bdi> عملية
          {change !== null && <> · {change >= 0 ? <TrendingUp size={14} style={{ verticalAlign: -2 }} /> : <TrendingDown size={14} style={{ verticalAlign: -2 }} />} <bdi>{Math.abs(change)}%</bdi> عن الشهر الماضي</>}
        </p>
        <div className="acts">
          <button className="btn light" onClick={() => file.current?.click()} disabled={busy !== null}><ImagePlus size={18} /> شارك إيصال بنكك</button>
          <button className="btn ghost" onClick={() => { setErrs({}); setDraft(blank()) }}><Plus size={18} /> إضافة مصروف</button>
        </div>
        <input ref={file} type="file" accept="image/*" hidden onChange={e => { const f = e.target.files?.[0]; if (f) importImage(f); e.target.value = '' }} />
      </section>

      {busy !== null && (
        <div className="card" style={{ padding: 16 }}>
          <div style={{ marginBottom: 8 }}><ScanLine size={16} style={{ verticalAlign: -3 }} /> جاري قراءة الإيصال على جهازك…</div>
          <div className="bar"><i style={{ width: `${Math.max(busy, 0.05) * 100}%` }} /></div>
        </div>
      )}
      {fail && <div className="note" style={{ background: '#FBE9E5', color: 'var(--err)' }}>{fail}</div>}

      <section>
        <h2 style={{ fontSize: 16, margin: '0 0 8px' }}>آخر العمليات</h2>
        <div className="card">
          {txs === undefined ? <div className="empty">…</div> : all.length === 0 ? (
            <div className="empty">لا توجد عمليات بعد.<br />ابدأ بمشاركة إيصال بنكك أو أضف أول مصروف.</div>
          ) : all.slice(0, 20).map(t => {
            const [label, Icon] = CATS[(t.category as Cat) in CATS ? (t.category as Cat) : 'other']
            return (
              <div className="row" key={t.id}>
                <span className="ico"><Icon size={20} /></span>
                <div className="t"><b>{t.title}</b><small>{label} · {fmtDate(t.date)}</small></div>
                <span className="amt"><bdi className="num">{sdg(t.amount)}</bdi> SDG</span>
                <button className="icon-btn" aria-label="حذف" onClick={() => confirm('حذف هذه العملية؟') && db.tx.delete(t.id!)}><Trash2 size={18} /></button>
              </div>
            )
          })}
        </div>
      </section>

      <footer style={{ color: 'var(--mu)', fontSize: 12, textAlign: 'center' }}>بياناتك محفوظة على هذا الجهاز. المزامنة السحابية غير مفعّلة.</footer>

      {draft && (
        <div className="sheet-bg" onClick={() => setDraft(null)}>
          <div className="sheet" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center' }}>
              <h2 style={{ fontSize: 18, margin: 0, flex: 1 }}>{draft.auto !== undefined ? 'مراجعة بيانات الإيصال' : 'إضافة مصروف'}</h2>
              <button className="icon-btn" aria-label="إغلاق" onClick={() => setDraft(null)}><X size={20} /></button>
            </div>
            {draft.auto !== undefined && (
              <div className="note">
                استخراج تلقائي من الصورة تم على جهازك (ثقة القراءة <bdi>{draft.auto}%</bdi>). راجع كل حقل قبل الحفظ، خصوصاً الاسم.
                {draft.ref && <><br />رقم العملية: <bdi>{draft.ref}</bdi> — يُحفظ آخر 4 أرقام فقط، ولا تُحفظ الصورة.</>}
              </div>
            )}
            <label>المبلغ (SDG) *<input inputMode="decimal" value={draft.amount} onChange={e => set('amount', e.target.value)} />{errs.amount && <span className="e">{errs.amount}</span>}</label>
            <label>المستلم أو الجهة *<input value={draft.title} onChange={e => set('title', e.target.value)} />{errs.title && <span className="e">{errs.title}</span>}</label>
            <label>التاريخ *<input type="datetime-local" value={draft.date} onChange={e => set('date', e.target.value)} />{errs.date && <span className="e">{errs.date}</span>}</label>
            <label>التصنيف<select value={draft.category} onChange={e => set('category', e.target.value)}>{Object.entries(CATS).map(([k, [n]]) => <option key={k} value={k}>{n}</option>)}</select></label>
            <label>طريقة الدفع<input value={draft.method} onChange={e => set('method', e.target.value)} /></label>
            <label>ملاحظات (اختياري)<textarea rows={2} value={draft.note} onChange={e => set('note', e.target.value)} /></label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 10 }}>
              <button className="btn ghost" onClick={() => setDraft(null)}>إلغاء</button>
              <button className="btn" onClick={save}>{draft.auto !== undefined ? 'تأكيد وحفظ' : 'حفظ'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
