import { createTidePredictor } from '@neaps/tide-predictor'
import { MEAN_LEVEL, NOAA_SEASONAL_SHARE, SEASONAL_CONSTITUENTS, TIDE_CONSTITUENTS, WIND_GAIN } from './constants.ts'

export const MIN = 60_000
export const HOUR = 3_600_000
export const DAY = 86_400_000
/** ไทยใช้ UTC+7 ตลอดปี — คำนวณเองเพื่อไม่ขึ้นกับการตั้งเวลาของเครื่อง */
const TH = 7 * HOUR
const STEP = 10 * MIN
/** จุดสูง/ต่ำที่ต่างจากข้างเคียงไม่ถึงนี้ถือเป็นการกระเพื่อม ไม่ใช่รอบน้ำ */
const MIN_SWING = 0.04

export type Point = { t: number; level: number }
export type Extreme = Point & { high: boolean }
/** ผลของลมและความกดอากาศตามแบบจำลอง NOAA (เมตร) */
export type Surge = { points: Point[]; cycle: number }
export type Span = { start: number; end: number; peak: number; peakT: number; openStart: boolean; openEnd: boolean }

const tide = createTidePredictor(TIDE_CONSTITUENTS, { offset: MEAN_LEVEL })
const season = createTidePredictor(SEASONAL_CONSTITUENTS)

const lerp = (a: Point, b: Point, t: number) => a.level + ((b.level - a.level) * (t - a.t)) / (b.t - a.t)

/** ไลบรารีปัดเวลาลงเป็นทุก 10 นาที จึงเฉลี่ยระหว่างสองค่าเอง ไม่อย่างนั้นตอนน้ำขึ้นลงเร็วจะคลาดได้ 4 ซม. */
const everyMinute = (p: typeof tide) => (t: number) => {
  const at = (x: number) => ({ t: x, level: p.getWaterLevelAtTime({ time: new Date(x) }).level })
  const a = Math.floor(t / STEP) * STEP
  return a === t ? at(a).level : lerp(at(a), at(a + STEP), t)
}
/** น้ำขึ้นน้ำลงอย่างเดียว เหนือระดับน้ำลงต่ำที่สุด */
export const tideAt = everyMinute(tide)
export const seasonAt = everyMinute(season)

/** น้ำสูงหรือต่ำกว่าปกติของฤดูเท่าไหร่ เมื่อ NOAA บอกว่าลมดันน้ำขึ้น wind เมตร */
export const anomaly = (wind: number, seasonal: number) => WIND_GAIN * (wind - NOAA_SEASONAL_SHARE * seasonal)

/** ข้อมูลลมที่ห่างกันเกินนี้คือช่วงที่ไม่มีข้อมูล (NOAA ให้ทุก 3–6 ชม.) */
const HOLE = 7 * HOUR

/** ต่อค่าลมของวันที่ผ่านไปแล้วไว้หน้าพยากรณ์รอบใหม่ ไม่อย่างนั้นย้อนดูเมื่อวานจะได้น้ำต่ำกว่าที่ท่วมจริงเกือบ 30 ซม. เก็บไว้ 60 วัน */
export function joinSurge(old: Surge | null, latest: Surge): Surge {
  const from = latest.points[0].t
  const past = (old?.points ?? []).filter((p) => p.t < from && p.t > from - 60 * DAY)
  return { cycle: latest.cycle, points: [...past, ...latest.points] }
}

/** ส่วนต่างจากปกติของฤดู ณ เวลา t — พ้นช่วงพยากรณ์แล้วค่อย ๆ กลับสู่ปกติใน 24 ชม. */
export function departureAt(t: number, surge: Surge | null, seasonal = seasonAt(t)): number {
  const p = surge?.points
  if (!p || p.length < 2 || t < p[0].t) return 0
  const last = p[p.length - 1]
  if (t >= last.t) return anomaly(last.level, seasonal) * Math.max(0, 1 - (t - last.t) / DAY)
  const i = p.findIndex((q) => q.t > t)
  if (p[i].t - p[i - 1].t > HOLE) return 0
  return anomaly(lerp(p[i - 1], p[i], t), seasonal)
}

/** ผลของลมจาก NOAA ตอน t ตามพยากรณ์ที่มีอยู่ (null = ไม่ครอบคลุมเวลานั้น) */
export function surgeLevel(t: number, surge: Surge | null): number | null {
  const p = surge?.points ?? []
  const i = p.findIndex((q) => q.t > t)
  return i > 0 && p[i].t - p[i - 1].t <= HOLE ? lerp(p[i - 1], p[i], t) : null
}

export const levelAt = (t: number, surge: Surge | null) => {
  const s = seasonAt(t)
  return tideAt(t) + s + departureAt(t, surge, s)
}

export function series(start: number, end: number, surge: Surge | null): Point[] {
  const range = { start: new Date(start), end: new Date(end), timeFidelity: STEP / 1000 }
  const s = season.getTimelinePrediction(range)
  return tide.getTimelinePrediction(range).map((p, i) => {
    const t = p.time.getTime()
    return { t, level: p.level + s[i].level + departureAt(t, surge, s[i].level) }
  })
}

/** หาเวลาน้ำขึ้นสูงสุด/ลงต่ำสุด สลับกันไป ตัดการกระเพื่อมเล็ก ๆ ออก */
export function extremes(pts: Point[]): Extreme[] {
  const out: Extreme[] = []
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, b, c] = [pts[i - 1].level, pts[i].level, pts[i + 1].level]
    const high = b > a && b >= c
    if (!high && !(b < a && b <= c)) continue
    // จุดยอดของพาราโบลาผ่านสามจุด ให้เวลาละเอียดกว่าช่วงตัวอย่าง
    const k = a - 2 * b + c
    const d = k === 0 ? 0 : (a - c) / (2 * k)
    out.push({ t: pts[i].t + d * STEP, level: b - ((a - c) * d) / 4, high })
  }
  for (;;) {
    let at = -1
    let min = MIN_SWING
    for (let i = 0; i < out.length - 1; i++) {
      const d = Math.abs(out[i].level - out[i + 1].level)
      if (d < min) [min, at] = [d, i]
    }
    if (at < 0) return out
    // ตัดคู่ที่ต่างกันน้อยที่สุดออกทั้งคู่ ลำดับสูง-ต่ำจึงยังสลับกันอยู่
    out.splice(at, 2)
  }
}

/* ---------- เวลาที่น้ำทะเลใช้เดินทางเข้าออกโรงเรียน ---------- */

/**
 * ตอนสูงสุดน้ำช้ากว่าทะเล lag นาที ขาขึ้นมาเร็วกว่านั้น ช้าเพียงส่วนนี้ของ lag (70 → 62 นาที)
 * ความลึกหน้าอาคาร 2 จากกล้องวงจรปิด 27 ธ.ค. 2569: 10:54 น. 1–5 ซม. 11:36 น. ราว 21 ซม. 11:53 น. ราว 24 ซม.
 * 60 นาทีตรงกับสองเวลาแรก แต่ 11:53 น. สูงเกินจริงราว 3 ซม. เพราะน้ำขึ้นช้าลงเมื่อเริ่มล้นเข้าพื้นที่ราบกว้าง 62 นาทีคลาดรวมน้อยกว่า
 */
const RISE = 8 / 9
export const riseLag = (lag: number) => Math.round(lag * RISE)
/** ก่อนน้ำสูงสุดเท่านี้ เริ่มช้าลงจนเต็ม lag */
const RISE_EASE = 2.5 * HOUR
/**
 * ขาลงตามทะเลเร็วกว่ามาก ช้าเหลือเพียงส่วนนี้ของ lag (70 → 30 นาที)
 * วัดจากกล้องวงจรปิด 26 ธ.ค. 2569 เวลา 13:37–14:46 น. น้ำข้างนอกลดราว 20 ซม. ถ้าช้า 70 นาทีตลอดจะลดแค่ 11 ซม.
 * 27 ธ.ค. 2569 เวลา 13:37–14:22 น. ลดราว 4 ซม. เร็วกว่าที่คิดไว้ จึงให้เริ่มลดเร็วขึ้น
 */
const EBB = 3 / 7
export const ebbLag = (lag: number) => Math.round(lag * EBB)
/** หลังน้ำสูงสุดเริ่มลดเร็วขึ้นเมื่อผ่านไปเท่านี้ และใช้เวลาเท่านี้จึงลดเร็วเต็มที่ */
const EBB_WAIT = 10 * MIN
const EBB_EASE = 40 * MIN
export const share = (x: number) => Math.min(1, Math.max(0, x))

const known = new Map<number, Extreme[]>()
/** น้ำขึ้นน้ำลงสุดรอบวันที่ t อยู่ ไม่รวมลม ผลจึงไม่ขยับตามพยากรณ์ และบันทึกเก่าแปลความได้เท่าเดิมเสมอ */
function tideTurns(t: number): Extreme[] {
  const day = Math.floor(t / DAY)
  if (!known.has(day)) known.set(day, extremes(series((day - 2) * DAY, (day + 1) * DAY + 8 * HOUR, null)))
  return known.get(day)!
}

/** รอบน้ำที่ t อยู่ (เวลาทะเล): น้ำสูงสุดของรอบ และน้ำต่ำสุดถัดไป */
export function tideOf(t: number) {
  const turns = tideTurns(t)
  const i = turns.findLastIndex((x, n) => x.high && (turns[n - 1]?.t ?? -Infinity) <= t)
  return { high: turns[i] as Extreme | undefined, low: turns[i + 1] as Extreme | undefined }
}

/** น้ำที่โรงเรียนตอน t คือน้ำทะเลตอนไหน */
export function seaTime(t: number, lagMin: number): number {
  const lag = lagMin * MIN
  const turns = tideTurns(t)
  const i = turns.findLastIndex((x) => x.high && x.t + lag <= t)
  const high = turns[i]
  if (!high) return t - lag
  const [low, next] = [turns[i + 1], turns[i + 2]]
  const fast = share((t - high.t - lag - EBB_WAIT) / EBB_EASE)
  // น้ำลงต่ำสุดแล้วค่อย ๆ กลับไปช้าเท่าขาขึ้น ก่อนน้ำรอบใหม่มา
  const back = low ? share((t - low.t - lag * EBB) / Math.max(2 * HOUR, lag)) : 0
  const rise = back * (next ? share((next.t + lag - t) / RISE_EASE) : 1)
  return t - lag * (1 - (1 - EBB) * Math.min(fast, 1 - back) - (1 - RISE) * rise)
}

/**
 * น้ำที่โรงเรียนสูงถึงเท่านี้ (เมตร = 24 ซม. ที่หน้าอาคาร 2) แล้วแผ่เข้าใต้อาคาร 4 และข้ามถนน จึงขึ้นช้าลงมาก เหลือส่วนนี้ของที่ทะเลขึ้น
 * กล้องวงจรปิด 27 ธ.ค. 2569: ทะเลขึ้นอีกราว 14 ซม. ระหว่าง 11:53 ถึง 13:37 น. แต่หน้าอาคาร 2 ขึ้นแค่จากราว 24 เป็น 28 ซม.
 */
const WIDE = 3.33
const WIDE_SHARE = 0.25
/** หักไม่เกินที่เคยเห็นจริง (เมตร) ถ้าทะเลสูงกว่าวันนั้นมาก ยังไม่รู้ว่าน้ำจะแผ่ออกได้อีกไหม จึงบอกสูงไว้ก่อน */
const WIDE_MAX = 0.12
/** น้ำที่โรงเรียนต่ำกว่าระดับที่คิดจากทะเลเท่าไหร่ เพราะแผ่ออกไปทั่วพื้นที่ */
export const spreadOut = (level: number) => Math.min(WIDE_MAX, (1 - WIDE_SHARE) * Math.max(0, level - WIDE))
/** ความลึกที่หน้าอาคาร 2 ซึ่งน้ำเริ่มแผ่ออก (ซม.) */
export const wideCm = (limit: number) => Math.round((WIDE - limit) * 100)

/** ช่วงเวลาที่น้ำสูงกว่าระดับที่กำหนด */
export function spansAbove(pts: Point[], limit: number): Span[] {
  const out: Span[] = []
  let cur: Span | null = null
  const cross = (a: Point, b: Point) => a.t + ((limit - a.level) / (b.level - a.level)) * (b.t - a.t)
  pts.forEach((p, i) => {
    if (p.level > limit) {
      if (!cur) {
        const start = i ? cross(pts[i - 1], p) : p.t
        cur = { start, end: p.t, peak: p.level, peakT: p.t, openStart: i === 0, openEnd: false }
      }
      if (p.level > cur.peak) [cur.peak, cur.peakT] = [p.level, p.t]
      cur.end = p.t
    } else if (cur) {
      cur.end = cross(pts[i - 1], p)
      out.push(cur)
      cur = null
    }
  })
  if (cur) out.push({ ...(cur as Span), openEnd: true })
  return out
}

/* ---------- บันทึกน้ำที่โรงเรียน → ระดับทะเลที่น้ำเริ่มเข้าโรงเรียน ---------- */

/** depth = ความลึกที่จุดวัดของโรงเรียน (ซม.) 0 คือน้ำเพิ่งมาถึง · wind = ผลของลมจาก NOAA ตอนนั้น (null = ไม่มีข้อมูล ถือว่าปกติของฤดู) · rain = น้ำฝนที่ค้างตอนนั้น · gauge = ที่ปรับตามเครื่องวัดจริงตอนนั้น (ซม.) */
/** base = จุดที่ depth นับจากพื้น บันทึกรุ่นก่อนไม่มีค่านี้ */
export type Entry = { id: string; t: number; depth: number; base?: string; note: string; wind: number | null; rain?: number; gauge?: number }

export const seaDuring = (e: Entry, lagMin: number) => {
  const t = seaTime(e.t, lagMin)
  const s = seasonAt(t)
  const level = tideAt(t) + s + (e.wind === null ? 0 : anomaly(e.wind, s)) + ((e.rain ?? 0) + (e.gauge ?? 0)) / 100
  return level - spreadOut(level)
}

/** ค่ากลางของทุกบันทึก และครึ่งหนึ่งของช่วงที่บันทึกต่างกัน (เมตร) */
export function calibrate(entries: Entry[], lagMin: number): { level: number; spread: number } | null {
  if (!entries.length) return null
  const v = entries.map((e) => seaDuring(e, lagMin) - e.depth / 100).sort((a, b) => a - b)
  const m = v.length >> 1
  return { level: v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2, spread: (v[v.length - 1] - v[0]) / 2 }
}

/* ---------- วันเวลาแบบไทย ---------- */

const DOW = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์']
export const DOW_SHORT = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.']
const MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']
const MON_FULL = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม']

const th = (t: number) => new Date(t + TH)
export const startOfDay = (t: number) => Math.floor((t + TH) / DAY) * DAY - TH
export const thaiHour = (t: number) => th(t).getUTCHours()
/** ชั่วโมงแบบมีทศนิยม เช่น 13.5 = 13:30 */
export const hourOf = (t: number) => (t - startOfDay(t)) / HOUR
export const thaiDow = (t: number) => th(t).getUTCDay()
export const thaiDate = (t: number) => th(t).getUTCDate()
export const clock = (t: number) => th(Math.round(t / MIN) * MIN).toISOString().slice(11, 16)
/** เวลาตอนนี้ ไม่ปัดขึ้น จึงตรงกับนาฬิกาของผู้ใช้ */
export const wallClock = (t: number, seconds = false) => th(t).toISOString().slice(11, seconds ? 19 : 16)
/** เวลาน้ำท่วมคลาดได้หลายนาทีอยู่แล้ว ปัดเป็น 5 นาทีเพื่อไม่ให้ดูแม่นเกินจริง */
export const round5 = (t: number) => Math.round(t / (5 * MIN)) * 5 * MIN
export const about = (t: number) => clock(round5(t))
export const dayShort = (t: number) => `${DOW_SHORT[thaiDow(t)]} ${thaiDate(t)} ${MON[th(t).getUTCMonth()]}`
export const dayFull = (t: number) => `วัน${DOW[thaiDow(t)]}ที่ ${thaiDate(t)} ${MON[th(t).getUTCMonth()]} ${th(t).getUTCFullYear() + 543}`
export const monthName = (t: number) => `${MON_FULL[th(t).getUTCMonth()]} ${th(t).getUTCFullYear() + 543}`
export const monthStart = (t: number, add = 0) => Date.UTC(th(t).getUTCFullYear(), th(t).getUTCMonth() + add, 1) - TH
export const relDay = (t: number, now: number) => {
  const d = Math.round((startOfDay(t) - startOfDay(now)) / DAY)
  return d === 0 ? 'วันนี้' : d === 1 ? 'พรุ่งนี้' : d === -1 ? 'เมื่อวาน' : dayShort(t)
}
/** วันและเวลาอย่างที่บอกผู้ใช้ ปัดก่อนแล้วจึงดูว่าเป็นวันไหน ไม่อย่างนั้น 23:59 น. ของพรุ่งนี้กลายเป็น "พรุ่งนี้ 00:00 น." ซึ่งเร็วไปหนึ่งวัน */
export const aboutDay = (t: number, now: number) => relDay(round5(t), now)
export const dayTime = (t: number, now: number) => `${aboutDay(t, now)} ${about(t)} น.`
/** ค่าจาก <input type="datetime-local"> ถือเป็นเวลาไทยเสมอ */
export const fromInput = (s: string) => Date.parse(`${s}:00+07:00`)

export const metres = (v: number) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}`
export const cm = (v: number) => Math.round(Math.abs(v) * 100)
