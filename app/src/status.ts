/** แปลงตัวเลขเป็นคำที่คนทั่วไปเข้าใจ */
import { DAY, type Extreme, extremes, MIN, type Point, round5, type Span } from './engine.ts'

/** ต่ำกว่าระดับที่น้ำเข้าไม่ถึงเท่านี้ถือว่าต้องระวัง (เมตร) */
const NEAR = 0.1

export type Risk = 'flood' | 'watch' | 'ok'

/** first = น้ำสูงเท่านี้จุดที่ต่ำที่สุดจึงเริ่มมีน้ำ ต่ำกว่า limit ได้ */
export function riskOf(level: number, limit: number, first = limit): Risk {
  return level > limit ? 'flood' : level > first - NEAR ? 'watch' : 'ok'
}

export function wordOf(level: number, limit: number, first = limit) {
  return { flood: 'น้ำเข้าโรงเรียน', watch: level > first ? 'ท่วมเฉพาะจุดต่ำ' : 'น้ำเกือบถึง', ok: 'น้ำไม่ถึง' }[riskOf(level, limit, first)]
}

/** ระดับทะเลที่ต่ำกว่านี้เกิดขึ้นบ่อยมาก ถ้าน้ำเข้าตอนนั้น น่าจะเป็นน้ำฝนหรือใส่เวลาผิด */
export const COMMON_LEVEL = 2.5

export const BODY = [
  { cm: 0, label: 'เพิ่งมาถึง' },
  { cm: 10, label: 'ข้อเท้า' },
  { cm: 25, label: 'ครึ่งแข้ง' },
  { cm: 45, label: 'เข่า' },
]
export const bodyWord = (cm: number) =>
  cm < 5 ? 'แค่เปียกพื้น' : cm < 17 ? 'ประมาณข้อเท้า' : cm < 35 ? 'ประมาณครึ่งแข้ง' : cm < 55 ? 'ประมาณเข่า' : 'สูงกว่าเข่า'

export const highest = (x: Extreme[]) => x.filter((e) => e.high).reduce<Extreme | null>((a, b) => (!a || b.level > a.level ? b : a), null)
const best = (p: Point[]) => p.reduce((a, b) => (b.level > a.level ? b : a))
/**
 * เวลาน้ำขึ้นสูงสุดและลงต่ำสุดอย่างที่บอกผู้ใช้ ทุกหน้าใช้ชุดนี้ เวลาเดียวกันจึงไม่กลายเป็น 14:06 น. ที่หนึ่งและ 14:10 น. อีกที่หนึ่ง
 * สูงสุดคือจุดที่สูงที่สุดบนเส้น เหมือน peakT ของช่วงน้ำท่วม ต่ำสุดปัดเป็น 5 นาที
 */
export const turnsOf = (pts: Point[]): Extreme[] =>
  extremes(pts).map((x) => ({ ...x, t: x.high ? best(pts.filter((p) => Math.abs(p.t - x.t) <= 10 * MIN)).t : round5(x.t) }))
/** น้ำสูงสุดของวันที่เริ่มตอน d บางวันจุดสูงสุดเลยเที่ยงคืนไปเล็กน้อย จึงใช้ระดับที่สูงที่สุดในวันนั้นแทน */
export const topOf = (pts: Point[], turns: Extreme[], d: number): Extreme =>
  highest(turns.filter((x) => x.t >= d && x.t < d + DAY)) ?? { ...best(pts.filter((p) => p.t >= d && p.t < d + DAY)), high: true }
export const depthCm = (s: Span, limit: number) => Math.max(1, Math.round((s.peak - limit) * 100))

/** ช่วงของวัน ใช้เลือกสีท้องฟ้า h = ชั่วโมงแบบมีทศนิยม */
export const PHASES = ['night', 'dawn', 'day', 'dusk'] as const
export const phaseOf = (h: number) => (h < 5.2 || h >= 18.7 ? 'night' : h < 7 ? 'dawn' : h < 17 ? 'day' : 'dusk')
