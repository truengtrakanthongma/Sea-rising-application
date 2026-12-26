/** แปลงตัวเลขเป็นคำที่คนทั่วไปเข้าใจ */
import type { Extreme, Span } from './engine.ts'

/** ต่ำกว่าระดับที่น้ำเข้าไม่ถึงเท่านี้ถือว่าต้องระวัง (เมตร) */
const NEAR = 0.1
/** ยังไม่มีบันทึกของโรงเรียน ใช้เกณฑ์จากตารางน้ำเกาะมัตโพนทั้งปี */
const VERY_HIGH = 2.85
const HIGH = 2.5

export type Risk = 'flood' | 'watch' | 'ok'

export function riskOf(level: number, limit: number | null): Risk {
  if (limit === null) return level >= VERY_HIGH ? 'watch' : 'ok'
  return level > limit ? 'flood' : level > limit - NEAR ? 'watch' : 'ok'
}

export function wordOf(level: number, limit: number | null) {
  if (limit === null) return level >= VERY_HIGH ? 'น้ำสูงมาก' : level >= HIGH ? 'น้ำสูง' : 'น้ำปกติ'
  return { flood: 'น้ำเข้าโรงเรียน', watch: 'น้ำเกือบถึง', ok: 'น้ำไม่ถึง' }[riskOf(level, limit)]
}

/** ระดับทะเลที่ต่ำกว่านี้เกิดขึ้นบ่อยมาก ถ้าน้ำเข้าตอนนั้น น่าจะเป็นน้ำฝนหรือใส่เวลาผิด */
export const COMMON_LEVEL = HIGH

export const BODY = [
  { cm: 0, label: 'เพิ่งมาถึง' },
  { cm: 10, label: 'ข้อเท้า' },
  { cm: 25, label: 'ครึ่งแข้ง' },
  { cm: 45, label: 'เข่า' },
]
export const bodyWord = (cm: number) =>
  cm < 5 ? 'แค่เปียกพื้น' : cm < 17 ? 'ประมาณข้อเท้า' : cm < 35 ? 'ประมาณครึ่งแข้ง' : cm < 55 ? 'ประมาณเข่า' : 'สูงกว่าเข่า'

export const highest = (x: Extreme[]) => x.filter((e) => e.high).reduce<Extreme | null>((a, b) => (!a || b.level > a.level ? b : a), null)
export const depthCm = (s: Span, limit: number) => Math.max(1, Math.round((s.peak - limit) * 100))
