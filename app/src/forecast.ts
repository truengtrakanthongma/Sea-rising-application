/** สรุปพยากรณ์เป็นคำตอบเดียว: จะเกิดอะไร กี่โมง */
import { SCHOOL_NAME } from './constants.ts'
import { about, clock, DAY, dayFull, type Extreme, extremes, HOUR, metres, MIN, type Point, relDay, series, type Span, spansAbove, startOfDay, type Surge, wallClock } from './engine.ts'
import { type Gauge, GAUGE, gaugeFix, moving, reading } from './gauge.ts'
import { type Rain, rainLift } from './rain.ts'
import { EVENT, LATER_CM, MAIN, PRESET, READ_CM, ROUGH_CM } from './school.ts'
import { bodyWord, depthCm, highest, type Risk, riskOf, wordOf } from './status.ts'

/**
 * จุดอื่นในโรงเรียน: up = พื้นสูงกว่าจุดหลักกี่ ซม. (น้ำจึงตื้นกว่าเท่านั้น)
 * rim = ขอบกั้นสูงจากพื้นจุดนั้นกี่ ซม. น้ำต้องล้นขอบก่อนจึงเข้า และขังอยู่แค่ขอบเมื่อน้ำข้างนอกลด
 * pic = แสดงในภาพหน้าแรก ซึ่งมีที่พอสำหรับ 3 จุดนอกจากลาน
 */
export type Place = { name: string; up: number; rim?: number; pic?: boolean }
export const MAX_PLACES = 8
export const MAX_UP = 100

/** rough = ยังใช้ค่าตั้งต้นที่กะจากภาพ ไม่ใช่ค่าที่วัดจริง */
export type View = { now: number; wind: Surge | null; rain: Rain | null; gauge: Gauge | null; limit: number; lag: number; places: Place[]; rough: boolean }

/** ความลึกสำหรับแสดง บอกเป็นช่วงเสมอ เพราะไม่มีค่าไหนแม่นถึงเซนติเมตร later = ของวันต่อ ๆ ไป ซึ่งคลาดได้มากกว่า */
export const cmText = (cm: number, rough: boolean, later = false) => {
  const off = later ? LATER_CM : rough ? ROUGH_CM : READ_CM
  return `${Math.max(0, cm - off)}–${cm + off}`
}
export const isLater = (t: number, now: number) => startOfDay(t) > startOfDay(now)

/** น้ำที่จุดหลักต้องลึกกว่านี้ (ซม.) น้ำจึงเข้าจุดนั้น */
export const gate = (p: Place) => p.up + (p.rim ?? 0)
/** ความลึกที่จุดนั้น เมื่อลานลึก depth ซม. (0 = น้ำไม่ถึง) */
export const deepAt = (p: Place, depth: number) => (depth - gate(p) > 0.5 ? Math.round(depth - p.up) : 0)

/** ลมมรสุมทำให้น้ำสูงขึ้นได้ถึงเท่านี้ (เมตร) ถ้าไม่มีข้อมูลลมจึงห้ามบอกว่าน้ำไม่ถึง */
const WIND_MAX = 0.35
export const NO_WIND = 'ยังบอกไม่ได้ เพราะยังไม่มีข้อมูลลม'

/** short = คำบนปุ่ม */
type Step = { t: number; text: string; short: string; note?: string }

/** น้ำที่โรงเรียนตามเวลาจริงที่โรงเรียน = ทะเลเมื่อ lag นาทีก่อน + น้ำฝนที่ยังระบายไม่หมด แล้วปรับตามเครื่องวัดจริง (เมตร) */
export function schoolSeries({ wind, rain, gauge, lag }: Pick<View, 'wind' | 'rain' | 'gauge' | 'lag'>, start: number, end: number): Point[] {
  const lift = rainLift(rain, lag)
  const fix = gaugeFix(gauge, wind, lag)
  return series(start - lag * MIN, end - lag * MIN, wind).map((p) => {
    const t = p.t + lag * MIN
    return { t, level: p.level + lift(t).mid / 100 + fix(t) }
  })
}

/** คำตอบหลักของหน้า: จะเกิดอะไร เมื่อไหร่ */
function answer({ now, wind, limit, rough }: View, turns: Extreme[], floods: Span[]): { risk: Risk; title: string; detail: string; steps: Step[]; flood: Span | null } {
  const next = turns.filter((x) => x.t > now)
  const flood = floods.find((s) => s.end > now && s.start < now + 7 * DAY)
  if (flood) {
    const cm = depthCm(flood, limit)
    const deep = `${cmText(cm, rough, isLater(flood.peakT, now))} ซม. (${bodyWord(cm)})`
    const inside = flood.start <= now
    return {
      risk: 'flood',
      flood,
      detail: !inside ? `${MAIN} ลึกสุดราว ${deep}` : now > flood.peakT ? `${MAIN} น่าจะแห้งราว ${about(flood.end)} น.` : `สูงสุดราว ${about(flood.peakT)} น. ${MAIN} ลึกราว ${deep}`,
      title: inside ? (now > flood.peakT ? 'น้ำในโรงเรียนกำลังลด' : 'น้ำน่าจะเข้าโรงเรียนแล้ว') : `${relDay(flood.start, now)} น้ำจะเข้าโรงเรียน`,
      steps: [
        { t: flood.start, text: 'น้ำเริ่มเข้า', short: 'เริ่มเข้า' },
        { t: flood.peakT, text: 'น้ำสูงสุด', short: 'สูงสุด', note: `${MAIN} ลึกราว ${deep}` },
        { t: flood.end, text: 'น้ำลดหมด', short: 'ลดหมด' },
      ],
    }
  }
  // ช่วง 36 ชั่วโมงข้างหน้าคือสิ่งที่คนอยากรู้ตอนเปิดแอป
  const soon = highest(next.filter((x) => x.t < now + 36 * HOUR)) ?? next.find((x) => x.high)!
  const low = next.find((x) => !x.high && x.t > soon.t)!
  const blind = !wind && soon.level > limit - WIND_MAX
  const risk = blind ? 'watch' : riskOf(soon.level, limit)
  return {
    risk,
    flood: null,
    detail: blind ? `ไม่มีข้อมูลลม ซึ่งอาจทำให้น้ำสูงขึ้นอีก ${Math.round(WIND_MAX * 100)} ซม.` : `น้ำสูงสุด ${metres(soon.level)} เมตร`,
    title: blind ? 'ยังบอกไม่ได้ว่าน้ำจะถึงไหม' : risk === 'ok' ? '7 วันนี้น้ำไม่ถึงโรงเรียน' : `${relDay(soon.t, now)} ${wordOf(soon.level, limit)}`,
    steps: [
      { t: soon.t, text: 'น้ำขึ้นสูงสุด', short: 'สูงสุด', note: `ระดับ ${metres(soon.level)} เมตร` },
      { t: low.t, text: 'น้ำลงต่ำสุด', short: 'ต่ำสุด' },
    ],
  }
}

/** ช่วงน้ำขึ้นหรือลงหนึ่งช่วง ตั้งแต่จุดกลับตัวหนึ่งถึงอีกจุด */
export type Leg = { up: boolean; from: number; to: number; change: number }

/** ช่วงที่กำลังเป็นอยู่ และช่วงถัดไป */
export function legsFrom(turns: Extreme[], now: number, count = 4): Leg[] {
  return turns.slice(1)
    .map((b, i) => ({ up: b.high, from: turns[i].t, to: b.t, change: Math.abs(b.level - turns[i].level) }))
    .filter((l) => l.to > now)
    .slice(0, count)
}

export const lasting = (ms: number) => {
  const m = Math.max(1, Math.round(ms / MIN))
  return [m >= 60 && `${Math.floor(m / 60)} ชม.`, m % 60 > 0 && `${m % 60} นาที`].filter(Boolean).join(' ')
}

/** ทุกช่วงที่จุดนั้นมีน้ำ ไม่ว่าลานจะท่วมหรือไม่ */
export const wetSpans = (pts: Point[], limit: number, p: Place) => spansAbove(pts, limit + gate(p) / 100).map((s) => ({ ...s, cm: depthCm(s, limit + p.up / 100) }))

/** แต่ละจุดในน้ำท่วมรอบนี้ เข้า–ลดกี่โมง ลึกสุดเท่าไหร่ (null = น้ำไม่ถึง) */
export function placeFloods(pts: Point[], { limit, places }: Pick<View, 'limit' | 'places'>, flood: Span | null) {
  if (!flood) return []
  return places.map((p) => {
    // จุดที่ต่ำกว่าลานมีน้ำก่อนและหลังลาน จึงนับทุกช่วงที่คาบเกี่ยวกัน
    const wet = wetSpans(pts, limit, p).filter((s) => s.end > flood.start && s.start < flood.end)
    return { ...p, wet: wet.length ? { start: wet[0].start, end: wet[wet.length - 1].end, cm: Math.max(...wet.map((s) => s.cm)) } : null }
  })
}

/** ควรยกของสูงกี่ ซม. ในน้ำรอบนี้: จุดที่ลึกที่สุด เผื่อค่าคลาดเคลื่อน ฝน และคลื่น blind = ไม่มีข้อมูลลม ต้องเผื่อลมด้วย */
export function liftCm(flood: Span | null, spots: ReturnType<typeof placeFloods>, { limit }: Pick<View, 'limit'>, blind = false) {
  const deepest = Math.max(0, flood ? depthCm(flood, limit) : 0, ...spots.map((s) => s.wet?.cm ?? 0))
  return Math.max(50, Math.ceil((deepest + LATER_CM + (blind ? WIND_MAX * 100 : 0) + 25) / 10) * 10)
}

/** เทียบกับวันที่น้ำท่วม 26 ธ.ค. 2569 */
export function versus(peak: number, brief = false) {
  const d = Math.round((peak - EVENT.peak) * 100)
  if (Math.abs(d) < 2) return brief ? 'ใกล้เคียงกัน' : `ใกล้เคียงวันที่ ${EVENT.name}`
  return `${d > 0 ? 'สูงกว่า' : 'ต่ำกว่า'}${brief ? '' : `วันที่ ${EVENT.name} อยู่`} ${Math.abs(d)} ซม.`
}

/** ค่าที่แชร์ไปกับลิงก์ เช่น #t=2.850&lag=30&p=สนาม~10 */
export function toHash({ limit, lag, places }: Pick<View, 'limit' | 'lag' | 'places'>) {
  const q = new URLSearchParams({ t: limit.toFixed(3), lag: String(lag) })
  if (places.length) q.set('p', places.map((p) => [p.name, p.up, ...(p.rim ? [p.rim] : [])].join('~')).join('|'))
  return `#${q}`
}

export function fromHash(hash: string): Pick<View, 'limit' | 'lag' | 'places'> | null {
  const q = new URLSearchParams(hash.slice(1))
  const limit = Number(q.get('t'))
  const lag = Number(q.get('lag'))
  if (!q.get('t') || !(Math.abs(limit) < 5)) return null
  const places = (q.get('p') ?? '').split('|').map((s) => {
    const [raw, up, rim] = s.split('~')
    const name = raw.trim().slice(0, 20)
    return { name, up: up ? Number(up) : NaN, ...(Number(rim) > 0 && Number(rim) <= MAX_UP ? { rim: Number(rim) } : {}), ...(PRESET.places.some((p) => p.name === name && p.pic) ? { pic: true } : {}) }
  })
  const good = places.filter((p, i) => p.name && Math.abs(p.up) <= MAX_UP && places.findIndex((q) => q.name === p.name) === i)
  return { limit, lag: lag >= 0 && lag <= 360 ? lag : 0, places: sortPlaces(good.slice(0, MAX_PLACES)) }
}

/** น้ำที่โรงเรียนสูงสุดตอน t ช้ากว่าทะเลกี่นาที (null = ก่อนหน้านั้นทะเลไม่ได้ขึ้นสูงสุด) */
export function peakLag(t: number, wind: Surge | null): number | null {
  const high = extremes(series(t - 12 * HOUR, t + 12 * HOUR, wind)).filter((x) => x.high && x.t <= t + HOUR / 2).at(-1)
  return high && t - high.t <= 4 * HOUR ? Math.max(0, Math.round((t - high.t) / MIN)) : null
}

export const sortPlaces = (p: Place[]) => [...p].sort((a, b) => a.up - b.up)

let last: { key: unknown[]; pts: Point[]; turns: Extreme[] } | null = null
/** เส้นน้ำ 10 วัน คำนวณใหม่เมื่อข้ามวันหรือได้ข้อมูลใหม่เท่านั้น หน้าจอจึงเดินตามเวลาจริงได้โดยเครื่องไม่หนืด */
function curve(v: View, today: number) {
  const key = [today, v.wind, v.rain, v.gauge, v.lag]
  if (!last || last.key.some((k, i) => k !== key[i])) {
    const pts = schoolSeries(v, today - DAY, today + 9 * DAY)
    last = { key, pts, turns: extremes(pts) }
  }
  return last
}

export function compute(v: View) {
  const today = startOfDay(v.now)
  const { pts, turns } = curve(v, today)
  const floods = spansAbove(pts, v.limit)
  const a = answer(v, turns, floods)
  // น้ำยังท่วมอยู่ คนก็ต้องรู้รอบถัดไปด้วย
  const later = a.flood && a.flood.start <= v.now ? floods.find((s) => s.start > v.now && s.start < v.now + 7 * DAY) : undefined
  const blind = !v.wind && turns.some((x) => x.high && x.t > v.now && x.t < v.now + 7 * DAY && x.level > v.limit - WIND_MAX)
  return { today, pts, turns, floods, later, blind, legs: legsFrom(turns, v.now), ...a, spots: placeFloods(pts, v, a.flood) }
}

/** น้ำท่วมหนึ่งรอบในบรรทัดเดียว */
export const roundText = (f: Span, { now, limit, rough }: Pick<View, 'now' | 'limit' | 'rough'>) =>
  `${relDay(f.start, now)} ราว ${about(f.start)}–${about(f.end)} น. สูงสุด ${about(f.peakT)} น. ${MAIN} ลึกราว ${cmText(depthCm(f, limit), rough, isLater(f.peakT, now))} ซม.`

/** ข้อความสำหรับส่งต่อใน LINE */
export function summary(v: View) {
  const { title, steps, spots, legs, flood, later, pts, blind } = compute(v)
  // น้ำกำลังลดแล้ว คนอยากรู้รอบหน้ามากกว่า
  const list = later && flood && v.now > flood.peakT ? placeFloods(pts, v, later) : spots
  const dry = list.filter((s) => !s.wet).map((s) => s.name)
  const each = [
    ...list.filter((s) => s.wet).map((s) => `• ${s.name} ลึกสุดราว ${cmText(s.wet!.cm, v.rough, isLater(s.wet!.start, v.now))} ซม. (${about(s.wet!.start)}–${about(s.wet!.end)} น.)${s.rim ? ' แล้วน้ำขัง' : ''}`),
    ...(dry.length ? [`• ${blind ? NO_WIND : 'น้ำไม่น่าถึง'}: ${dry.join(', ')}`] : []),
  ]
  const at = (t: number) => `${relDay(t, v.now)} ${clock(t)} น.`
  const real = v.gauge && reading(v.gauge, v.wind)
  return [
    `น้ำทะเลหนุน ${SCHOOL_NAME}`,
    `(ดูเมื่อ ${dayFull(v.now)} ${wallClock(v.now)} น.)`,
    '',
    title,
    ...(real ? [`เครื่องวัดจริงที่${GAUGE.name} ${clock(real.last.t)} น. ${moving(real.speed)}`] : []),
    ...(flood && startOfDay(flood.peakT) !== EVENT.day ? [`น้ำจะ${versus(flood.peak)}`] : []),
    ...steps.map((s) => `• ${relDay(s.t, v.now)} ราว ${about(s.t)} น. ${s.text}${s.note ? ` ${s.note}` : ''}`),
    ...(list === spots ? each : []),
    ...(later ? ['', `รอบต่อไป: ${roundText(later, v)}`, `น้ำจะ${versus(later.peak)}`, ...(list === spots ? [] : each)] : []),
    '',
    ...(blind ? ['ตอนนี้ไม่มีข้อมูลลม น้ำจริงอาจสูงกว่านี้ได้ถึง 35 ซม.', ''] : []),
    'น้ำขึ้นเมื่อไหร่ ลงเมื่อไหร่',
    ...legs.slice(0, 3).map((l) => `• น้ำ${l.up ? 'ขึ้น' : 'ลง'} ${at(l.from)} ถึง ${at(l.to)}`),
    ...(flood ? ['', `ก่อนน้ำมา: ยกของสูงอย่างน้อย ${liftCm(later ?? flood, later ? placeFloods(pts, v, later) : spots, v, blind)} ซม. และตัดไฟชั้นล่าง`, 'ตอนน้ำท่วม: ให้เด็กอยู่นอกน้ำ ขอความช่วยเหลือโทร 1784'] : []),
    '',
    v.rain ? 'เป็นค่าคาดการณ์ รวมฝนตามพยากรณ์แล้ว ถ้าตกหนักกว่านั้น น้ำจะสูงกว่านี้' : 'เป็นค่าคาดการณ์ ยังไม่รวมฝน ถ้าฝนตกหนัก น้ำจะสูงกว่านี้',
  ].join('\n')
}
