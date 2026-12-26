/**
 * น้ำจริงจากเครื่องวัดที่คลองสวี (สถานี "สวี 1" ของ สสน. ส่งค่าทุก 10 นาที)
 *
 * ปลายคลองขึ้นลงตามทะเล เทียบ 29 วันที่ไม่มีน้ำหลาก (24 พ.ย.–26 ธ.ค. 2569) แล้วช้ากว่าทะเลราว 70 นาทีเหมือนที่โรงเรียน
 * และต่ำกว่าระดับที่แอปคำนวณคงที่ 0.56 ม. เพราะใช้ศูนย์วัดคนละแบบ ส่วนที่ต่างจากนี้คือสิ่งที่พยากรณ์พลาดไป
 */
import { DAY, HOUR, levelAt, MIN, type Point, type Surge } from './engine.ts'

export const GAUGE = { id: 845, name: 'คลองสวี', zero: 0.56, lag: 70 }
/** ทะเลต่ำกว่านี้ (เมตร) น้ำในคลองลงไม่สุดตามทะเล เทียบไม่ได้ */
const LOW = 2.6
/** ปรับได้ไม่เกินนี้ (เมตร) กันน้ำหลากจากต้นคลองและเครื่องวัดเสีย ปรับลงน้อยกว่าเพราะบอกต่ำไปอันตรายกว่า */
const UP = 0.2
const DOWN = -0.1
/** กระโดดเกินนี้ใน 10 นาทีคือค่าเสีย */
const SPIKE = 0.15

export type Gauge = { points: Point[]; got: number }
type Row = { datetime: string; value: number | null }

const middle = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1]

export function parseGauge(rows: Row[], got: number): Gauge {
  const all = rows.filter((r) => r.value !== null && Math.abs(r.value) < 9).map((r) => ({ t: Date.parse(`${r.datetime.replace(' ', 'T')}:00+07:00`), level: r.value! }))
  const points = all.filter((p, i) => Math.abs(p.level - middle(all.slice(Math.max(0, i - 2), i + 3).map((q) => q.level))) < SPIKE)
  if (!points.length) throw new Error('เครื่องวัดไม่มีค่า')
  return { points, got }
}

const thaiDay = (t: number) => new Date(t + 7 * HOUR).toISOString().slice(0, 10)

export async function fetchGauge(now: number): Promise<Gauge> {
  const q = new URLSearchParams({ station_type: 'tele_waterlevel', station_id: String(GAUGE.id), start_date: thaiDay(now - DAY), end_date: thaiDay(now) })
  const r = await fetch(`https://api-v3.thaiwater.net/api/v1/thaiwater30/public/waterlevel_graph?${q}`, { signal: AbortSignal.timeout(20_000) })
  if (!r.ok) throw new Error(`ThaiWater ${r.status}`)
  return parseGauge((await r.json()).data.graph_data, now)
}

/** ค่าที่วัดได้แปลงเป็นระดับและเวลาของโรงเรียน */
export const atSchool = (g: Gauge, lag: number): Point[] => g.points.map((p) => ({ t: p.t + (lag - GAUGE.lag) * MIN, level: p.level + GAUGE.zero }))

/** น้ำจริงต่างจากที่คำนวณไว้เท่าไหร่ (เมตร) ทีละค่าที่วัด ใช้เฉพาะตอนที่เทียบได้ */
function misses(g: Gauge, wind: Surge | null): Point[] {
  return g.points.flatMap((p) => {
    const sea = p.t - GAUGE.lag * MIN
    if (wind && sea < wind.points[0].t) return []
    const level = levelAt(sea, wind)
    const miss = p.level + GAUGE.zero - level
    return level < LOW || miss < -0.4 ? [] : [{ t: p.t, level: miss }]
  })
}

/**
 * สิ่งที่พลาดตอนนี้บอกอะไรเกี่ยวกับอีก ms ข้างหน้า: ส่วนหนึ่งหายไปใน 1–2 ชั่วโมง ที่เหลือราว 40% อยู่ถึงวันถัดไป
 * (จาก 29 วันเดียวกัน ปรับแล้วยอดน้ำคลาดเหลือ 4 ซม. เมื่อดูล่วงหน้า 2–5 ชั่วโมง จากเดิม 6 ซม.)
 */
const lasts = (ms: number) => 0.6 * Math.exp(-ms / (1.5 * HOUR)) + 0.4 * Math.min(1, Math.max(0, 1 - (ms - DAY) / (3 * DAY)))

/** ต้องปรับระดับที่โรงเรียนกี่เมตร ณ เวลา t ให้ตรงกับน้ำจริง */
export function gaugeFix(g: Gauge | null, wind: Surge | null, lag: number): (t: number) => number {
  const raw = g ? misses(g, wind) : []
  const fix = raw.map((p) => {
    const near = raw.filter((q) => Math.abs(q.t - p.t) <= 20 * MIN)
    return { t: p.t + (lag - GAUGE.lag) * MIN, level: Math.min(UP, Math.max(DOWN, near.reduce((s, q) => s + q.level, 0) / near.length)) }
  })
  return (t) => {
    const i = fix.findLastIndex((p) => p.t <= t)
    const [a, b] = [fix[i], fix[i + 1]]
    if (a && b && b.t - a.t < 2 * HOUR) return a.level + ((b.level - a.level) * (t - a.t)) / (b.t - a.t)
    const old = a ? a.level * lasts(t - a.t) : 0
    // ค่อย ๆ เข้าหาค่าแรกของช่วงถัดไป เส้นน้ำจะได้ไม่กระโดด
    return b && b.t - t < HOUR ? b.level + ((old - b.level) * (b.t - t)) / HOUR : old
  }
}

const topOf = (p: Point[]) => (p.length ? p.reduce((a, b) => (b.level > a.level ? b : a)) : null)

/** สรุปค่าที่วัดได้ speed = ขึ้น (+) หรือลง (−) ชั่วโมงละกี่ ซม. odd = น้ำในคลองสูงผิดปกติ */
export function reading(g: Gauge, wind: Surge | null) {
  const last = g.points[g.points.length - 1]
  const before = g.points.findLast((p) => p.t <= last.t - 40 * MIN && p.t > last.t - 2 * HOUR)
  const day = Math.floor((last.t + 7 * HOUR) / DAY) * DAY - 7 * HOUR
  const top = topOf(g.points.filter((p) => p.t >= day))!
  const prev = topOf(g.points.filter((p) => p.t < day && p.t >= day - DAY))
  return {
    last, top, prev,
    speed: before ? Math.round(((last.level - before.level) * 100 * HOUR) / (last.t - before.t)) : null,
    odd: (misses(g, wind).at(-1)?.level ?? 0) > 0.3,
  }
}
/** น้ำกำลังขึ้นหรือลง */
export const heading = (speed: number | null) => (speed === null ? '' : Math.abs(speed) < 3 ? 'น้ำทรงตัว' : `น้ำกำลัง${speed > 0 ? 'ขึ้น' : 'ลง'}`)
export const moving = (speed: number | null) => `${heading(speed)}${speed !== null && Math.abs(speed) >= 3 ? `ชั่วโมงละ ${Math.abs(speed)} ซม.` : ''}`
