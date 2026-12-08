import Dexie, { type Table } from 'dexie'
// لا تُحفظ صورة الإيصال ولا نص الـ OCR الخام؛ يُحفظ آخر 4 أرقام فقط من رقم العملية
export type Tx = { id?: number; amount: number; title: string; date: string; category: string; method: string; note: string; refLast4?: string }
export const db = new Dexie('mansarifati') as Dexie & { tx: Table<Tx, number> }
db.version(1).stores({ tx: '++id, date, category' })
