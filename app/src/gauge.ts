/**
 * น้ำจริงจากเครื่องวัดที่คลองสวี (สถานี "สวี 1" ของ สสน. ส่งค่าทุก 10 นาที) ใช้เทียบว่าทะเลจริงต่างจากที่คำนวณไหม
 *
 * ที่ปากน้ำชุมพรยังไม่พบเครื่องวัดที่เปิดค่าสด สะพานเทศบาล 2 ในตัวเมืองอยู่ใกล้กว่า (10 กม.) แต่ส่งชั่วโมงละครั้งและตามทะเลได้ไม่ดีเท่า
 * (23 วัน ยอดน้ำคลาดจากที่คำนวณ 11 ซม. สวี 7 ซม.) สวีอยู่ไกล 30 กม. ก็ยังใช้ได้ เพราะทะเลแถบนี้ขึ้นลงไปด้วยกัน
 * ยอดน้ำรายวันของสวีกับหลังสวนซึ่งห่างกัน 31 กม. คลาดกันแค่ 3 ซม.
 *
 * ปลายคลองขึ้นลงตามทะเล เทียบ 29 วันที่ไม่มีน้ำหลาก (24 พ.ย.–26 ธ.ค. 2569) แล้วช้ากว่าทะเลราว 70 นาทีเหมือนที่โรงเรียน
 * และต่ำกว่าระดับที่แอปคำนวณคงที่ 0.56 ม. เพราะใช้ศูนย์วัดคนละแบบ ส่วนที่ต่างจากนี้คือสิ่งที่พยากรณ์พลาดไป
 */
import { DAY, HOUR, levelAt, MIN, type Point, seaTime, share, spreadOut, type Surge, tideOf } from './engine.ts'

export const GAUGE = { id: 845, name: 'คลอง\u2060สวี', zero: 0.56, lag: 70 }
/** ทะเลต่ำกว่านี้ (เมตร) น้ำในคลองลงไม่สุดตามทะเล เทียบไม่ได้ */
const LOW = 2.6
/** ปรับขึ้นได้ไม่เกินนี้ (เมตร) กันน้ำหลากจากต้นคลองและเครื่องวัดเสีย */
const UP = 0.2
/** ปรับลงได้ไม่เกินนี้ (เมตร) และต่ำกว่าที่คำนวณไม่ถึง USUAL ถือว่าปกติ ไม่ปรับ */
const DOWN = 0.12
const USUAL = 0.03
/** ปรับลงเต็มที่ตอนน้ำสูงสุด และเริ่มปรับเมื่อทะเลต่ำกว่าจุดสูงสุดเท่านี้ (เมตร) ต้องเกิน 1.5 เท่าของ DOWN เส้นน้ำจึงยังขึ้นตลอดจนถึงจุดสูงสุด */
const NEAR = 0.2
/** ทะเลลดจากจุดสูงสุดของรอบเกินนี้ (เมตร) ถือว่าเป็นขาลง */
const EBB = 0.05
/** ขาลงคลองระบายช้ากว่าทะเล จึงสูงกว่าที่คำนวณได้ถึงเท่านี้ (เมตร) ทั้งที่ทะเลไม่ได้สูงขึ้น (สูงสุดที่พบใน 21 วัน) */
const SLOW = 0.1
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

const lastOf = (g: Gauge) => g.points[g.points.length - 1].t

/** ยังไม่ต้องถามใหม่: เครื่องวัดส่งค่าทุก 10 นาที และช้าราว 10 นาที ถามก่อนนั้นได้ค่าเดิม */
export const isRecent = (g: Gauge, now: number) => now - g.got < 5 * MIN || now - lastOf(g) < 20 * MIN

/** เลือกชุดที่ค่าล่าสุดใหม่กว่า ไม่เกิน 1 วัน */
export const latestGauge = (now: number, ...all: (Gauge | null | undefined)[]) =>
  all.reduce<Gauge | null>((a, b) => (b && now - lastOf(b) < DAY && (!a || lastOf(b) > lastOf(a)) ? b : a), null)

/** ค่าที่วัดได้แปลงเป็นระดับและเวลาของโรงเรียน ขาลงในโรงเรียนลดเร็วกว่าในคลอง จึงหักส่วนที่ต่างกันออก */
export const atSchool = (points: Point[], wind: Surge | null, lag: number): Point[] => points.map((p) => {
  const t = p.t + (lag - GAUGE.lag) * MIN
  const [sea, late] = [seaTime(t, lag), t - lag * MIN]
  const w = wind && late >= wind.points[0].t ? wind : null
  const level = p.level + GAUGE.zero + (sea === late ? 0 : levelAt(sea, w) - levelAt(late, w))
  return { t, level: level - spreadOut(level) }
})

/** น้ำจริงต่างจากที่คำนวณไว้เท่าไหร่ (เมตร) เฉลี่ยรอบละ 40 นาที ใช้เฉพาะตอนที่เทียบได้ */
function misses(g: Gauge, wind: Surge | null): (Point & { ebb: boolean })[] {
  const all = g.points.flatMap((p) => {
    const late = p.t - GAUGE.lag * MIN
    if (wind && late < wind.points[0].t) return []
    const sea = levelAt(late, wind)
    return [{ t: p.t, sea, level: p.level + GAUGE.zero - sea }]
  })
  const raw = all.filter((p) => p.sea >= LOW && p.level >= -0.4)
    .map((p) => ({ t: p.t, level: p.level, ebb: all.some((q) => q.t < p.t && p.t - q.t < 7 * HOUR && q.sea > p.sea + EBB) }))
  return raw.map((p) => {
    const near = raw.filter((q) => q.ebb === p.ebb && Math.abs(q.t - p.t) <= 20 * MIN)
    return { ...p, level: near.reduce((s, q) => s + q.level, 0) / near.length }
  })
}

/**
 * สิ่งที่พลาดตอนนี้บอกอะไรเกี่ยวกับอีก ms ข้างหน้า: ราว 40% เป็นของทะเลจริง อยู่ถึงวันถัดไป ที่เหลือเป็นจังหวะเฉพาะของคลอง หายไปใน 1–2 ชั่วโมง
 * (เทียบ 22 วัน ยอดน้ำคลาดจากเดิม 6 ซม. เหลือ 4 ซม. ตอนใกล้น้ำสูงสุด 5 ซม. ก่อนหน้านั้น 1–2 ชั่วโมง และ 5.5 ซม. ก่อนหน้านั้น 1 วัน)
 */
const lasts = (ms: number) => 0.6 * Math.exp(-ms / (1.5 * HOUR)) + 0.4 * Math.min(1, Math.max(0, 1 - (ms - DAY) / (3 * DAY)))

/**
 * น้ำสูงสุดในคลองต่ำกว่าที่คำนวณ ปรับลงกี่เมตร (0 หรือติดลบ) เฉพาะรอบน้ำนี้ ไม่ส่งต่อถึงวันถัดไป
 * รอให้ใกล้น้ำสูงสุดก่อน เพราะขาขึ้นคลองมักช้ากว่าโรงเรียน และบอกต่ำไปอันตรายกว่าบอกสูงไป
 * (26 ธ.ค. 2569 ถ้าปรับลงตั้งแต่ขาขึ้น แอปจะบอกว่าน้ำล้นเข้าอาคาร 5 ตอน 12:20 น. ทั้งที่วิดีโอ 12:05 น. น้ำล้นเข้ามา 3–5 ซม. แล้ว)
 * 27 ธ.ค. 2569 คลองต่ำกว่าที่คำนวณราว 8 ซม. กล้องในโรงเรียนก็เห็นน้ำต่ำกว่าที่แอปบอก
 * ขาขึ้นปรับตามระดับ ไม่ใช่ตามเวลา ตอนที่ปรับตามเวลา น้ำสูงสุดของวันที่ 27 กับ 28 ธ.ค. เลื่อนมาเร็วไป 40–50 นาที ทั้งที่เครื่องวัดยังขึ้นอยู่
 */
function shortfall(all: Point[], lag: number): (t: number) => number {
  return (t) => {
    const { high, low } = tideOf(t - lag * MIN)
    if (!high) return 0
    const top = high.t + GAUGE.lag * MIN
    const seen = all.filter((p) => p.t >= top - 1.5 * HOUR && p.t <= top + HOUR / 2)
    // เห็นไม่ถึงครึ่งชั่วโมง ยังไม่พอจะปรับลง
    if (seen.length < 4) return 0
    const miss = seen.reduce((s, p) => s + p.level, 0) / seen.length + USUAL
    if (miss >= 0) return 0
    const late = t - lag * MIN
    const tide = levelAt(late, null)
    // ขาลงค่อย ๆ เลิกปรับก่อนน้ำลงต่ำสุด เส้นน้ำจะได้ไม่กระโดดตอนเริ่มรอบใหม่
    const on = late < high.t ? share(1 - (high.level - tide) / NEAR) : low ? share((tide - low.level) / (2 * NEAR)) : 1
    return Math.max(-DOWN, miss) * on * on * (3 - 2 * on)
  }
}

/**
 * ต้องปรับระดับที่โรงเรียนกี่เมตร ณ เวลา t ให้ตรงกับน้ำจริง (+ ขึ้น − ลง)
 * เทียบยอดน้ำ 22 วัน ปรับขึ้นอย่างเดียวคลาดเฉลี่ย 0 ซม. จึงปรับขึ้นได้ตลอด แต่ปรับลงเฉพาะเมื่อเห็นน้ำสูงสุดแล้ว ดู shortfall
 * ใช้ขาขึ้นกับตอนน้ำสูงสุดเป็นหลัก ขาลงนับเฉพาะส่วนที่เกิน SLOW ไม่อย่างนั้นคลองที่ระบายช้าจะดันตัวเลขของวันถัดไปขึ้นไปด้วย
 */
export function gaugeFix(g: Gauge | null, wind: Surge | null, lag: number): (t: number) => number {
  const all = g ? misses(g, wind) : []
  const line = (ebb: boolean) => {
    const fix = all.filter((p) => p.ebb === ebb).map((p) => ({ t: p.t + (lag - GAUGE.lag) * MIN, level: Math.min(UP, Math.max(0, p.level - (ebb ? SLOW : 0))) }))
    return (t: number) => {
      const i = fix.findLastIndex((p) => p.t <= t)
      const [a, b] = [fix[i], fix[i + 1]]
      if (a && b && b.t - a.t < 2 * HOUR) return a.level + ((b.level - a.level) * (t - a.t)) / (b.t - a.t)
      const old = a ? a.level * lasts(t - a.t) : 0
      // ค่อย ๆ เข้าหาค่าแรกของช่วงถัดไป เส้นน้ำจะได้ไม่กระโดด
      return b && b.t - t < HOUR ? b.level + ((old - b.level) * (b.t - t)) / HOUR : old
    }
  }
  const [rise, fall, short] = [line(false), line(true), shortfall(all, lag)]
  return (t) => Math.max(rise(t), fall(t)) + short(t)
}

const topOf = (p: Point[]) => (p.length ? p.reduce((a, b) => (b.level > a.level ? b : a)) : null)

/** สรุปค่าที่วัดได้ speed = ขึ้น (+) หรือลง (−) ชั่วโมงละกี่ ซม. miss = ครั้งล่าสุดที่เทียบได้ ต่างจากที่คำนวณกี่ ซม. (null = เทียบไม่ได้) */
export function reading(g: Gauge, wind: Surge | null) {
  const last = g.points[g.points.length - 1]
  const before = g.points.findLast((p) => p.t <= last.t - 40 * MIN && p.t > last.t - 2 * HOUR)
  const day = Math.floor((last.t + 7 * HOUR) / DAY) * DAY - 7 * HOUR
  const top = topOf(g.points.filter((p) => p.t >= day))!
  const prev = topOf(g.points.filter((p) => p.t < day && p.t >= day - DAY))
  const miss = misses(g, wind).findLast((p) => !p.ebb || p.level > SLOW)
  return {
    last, top, prev,
    speed: before ? Math.round(((last.level - before.level) * 100 * HOUR) / (last.t - before.t)) : null,
    miss: miss ? { t: miss.t, cm: Math.round(miss.level * 100) } : null,
  }
}
/** น้ำกำลังขึ้นหรือลงเร็วแค่ไหน */
export const moving = (speed: number | null) => (speed === null ? '' : Math.abs(speed) < 3 ? 'น้ำทรงตัว' : `น้ำกำลัง${speed > 0 ? 'ขึ้น' : 'ลง'}ชั่วโมงละ ${Math.abs(speed)} ซม.`)
