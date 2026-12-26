/** สรุปพยากรณ์เป็นคำตอบเดียว: จะเกิดอะไร กี่โมง */
import { SCHOOL_NAME } from './constants.ts'
import { clock, DAY, dayFull, type Extreme, extremes, HOUR, metres, MIN, type Point, relDay, series, type Span, spansAbove, startOfDay, type Surge } from './engine.ts'
import { bodyWord, depthCm, highest, type Risk, riskOf, wordOf } from './status.ts'

/** จุดอื่นในโรงเรียน: up = พื้นสูงกว่าจุดหลักกี่ ซม. (น้ำจึงตื้นกว่าเท่านั้น) */
export type Place = { name: string; up: number }
export const MAX_PLACES = 3
export const MAX_UP = 100

export type View = { now: number; wind: Surge | null; limit: number | null; lag: number; places: Place[] }

/** short = คำบนปุ่ม */
type Step = { t: number; text: string; short: string; note?: string }

/** น้ำที่โรงเรียนมาช้ากว่าทะเล lag นาที */
export const schoolSpans = (pts: Point[], limit: number | null, lag: number): Span[] =>
  limit === null ? [] : spansAbove(pts, limit).map((s) => ({ ...s, start: s.start + lag * MIN, end: s.end + lag * MIN, peakT: s.peakT + lag * MIN }))

/** คำตอบหลักของหน้า: จะเกิดอะไร เมื่อไหร่ */
function answer({ now, limit }: View, turns: Extreme[], floods: Span[]): { risk: Risk; title: string; detail: string; steps: Step[]; flood: Span | null } {
  const next = turns.filter((x) => x.t > now)
  const flood = floods.find((s) => s.end > now && s.start < now + 7 * DAY)
  if (flood && limit !== null) {
    const cm = depthCm(flood, limit)
    const inside = flood.start <= now
    return {
      risk: 'flood',
      flood,
      detail: `ลึกสุด ${cm} ซม. (${bodyWord(cm)})`,
      title: inside ? 'น้ำน่าจะเข้าโรงเรียนแล้ว' : `${relDay(flood.start, now)} น้ำจะเข้าโรงเรียน`,
      steps: [
        { t: flood.start, text: 'น้ำเริ่มเข้า', short: 'เริ่มเข้า' },
        { t: flood.peakT, text: 'น้ำสูงสุด', short: 'สูงสุด', note: `ลึกประมาณ ${cm} ซม. (${bodyWord(cm)})` },
        { t: flood.end, text: 'น้ำลดหมด', short: 'ลดหมด' },
      ],
    }
  }
  // ช่วง 36 ชั่วโมงข้างหน้าคือสิ่งที่คนอยากรู้ตอนเปิดแอป
  const soon = highest(next.filter((x) => x.t < now + 36 * HOUR)) ?? next.find((x) => x.high)!
  const low = next.find((x) => !x.high && x.t > soon.t)!
  const risk = riskOf(soon.level, limit)
  return {
    risk,
    flood: null,
    detail: `ทะเลสูงสุด ${metres(soon.level)} เมตร`,
    title: limit !== null && risk === 'ok' ? '7 วันนี้น้ำไม่ถึงโรงเรียน' : `${relDay(soon.t, now)} ${wordOf(soon.level, limit)}`,
    steps: [
      { t: soon.t, text: 'น้ำขึ้นสูงสุด', short: 'สูงสุด', note: `ทะเลสูง ${metres(soon.level)} เมตร` },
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

/** แต่ละจุดในน้ำท่วมรอบนี้ เข้า–ลดกี่โมง ลึกสุดเท่าไหร่ (null = น้ำไม่ถึง) */
export function placeFloods(pts: Point[], { limit, lag, places }: View, flood: Span | null) {
  if (limit === null || !flood) return []
  return places.map((p) => {
    const at = limit + p.up / 100
    const wet = schoolSpans(pts, at, lag).filter((s) => s.start >= flood.start && s.end <= flood.end)
    return { ...p, wet: wet.length ? { start: wet[0].start, end: wet[wet.length - 1].end, cm: Math.max(...wet.map((s) => depthCm(s, at))) } : null }
  })
}

/** ค่าที่แชร์ไปกับลิงก์ เช่น #t=2.850&lag=30&p=สนาม~10 */
export function toHash({ limit, lag, places }: Pick<View, 'limit' | 'lag' | 'places'>) {
  if (limit === null) return ''
  const q = new URLSearchParams({ t: limit.toFixed(3), lag: String(lag) })
  if (places.length) q.set('p', places.map((p) => `${p.name}~${p.up}`).join('|'))
  return `#${q}`
}

export function fromHash(hash: string): Pick<View, 'lag' | 'places'> & { limit: number } | null {
  const q = new URLSearchParams(hash.slice(1))
  const limit = Number(q.get('t'))
  const lag = Number(q.get('lag'))
  if (!q.get('t') || !(Math.abs(limit) < 5)) return null
  const places = (q.get('p') ?? '').split('|').map((s) => {
    const [name, up] = s.split('~')
    return { name: name.trim().slice(0, 20), up: up ? Number(up) : NaN }
  })
  const good = places.filter((p, i) => p.name && p.up >= 0 && p.up <= MAX_UP && places.findIndex((q) => q.name === p.name) === i)
  return { limit, lag: lag >= 0 && lag <= 360 ? lag : 0, places: sortPlaces(good.slice(0, MAX_PLACES)) }
}

export const sortPlaces = (p: Place[]) => [...p].sort((a, b) => a.up - b.up)

export function compute(v: View) {
  const today = startOfDay(v.now)
  const pts = series(today - DAY, today + 9 * DAY, v.wind)
  // เวลาที่โรงเรียน ช้ากว่าทะเล lag นาที
  const turns = extremes(pts).map((x) => ({ ...x, t: x.t + v.lag * MIN }))
  const floods = schoolSpans(pts, v.limit, v.lag)
  const a = answer(v, turns, floods)
  return { today, pts, turns, floods, legs: legsFrom(turns, v.now), ...a, spots: placeFloods(pts, v, a.flood) }
}

/** ข้อความสำหรับส่งต่อใน LINE */
export function summary(v: View) {
  const { title, steps, spots, legs } = compute(v)
  const at = (t: number) => `${relDay(t, v.now)} ${clock(t)} น.`
  return [
    `น้ำทะเลหนุน ${SCHOOL_NAME}`,
    `(ดูเมื่อ ${dayFull(v.now)} ${clock(v.now)} น.)`,
    '',
    title,
    ...steps.map((s) => `• ${relDay(s.t, v.now)} ${clock(s.t)} น. ${s.text}${s.note ? ` ${s.note}` : ''}`),
    ...spots.map((s) => `• ${s.name}: ${s.wet ? `${clock(s.wet.start)}–${clock(s.wet.end)} น. ลึกสุด ${s.wet.cm} ซม.` : 'น้ำไม่น่าถึง'}`),
    '',
    'น้ำขึ้นลงรอบต่อไป',
    ...legs.slice(0, 3).map((l) => `• น้ำ${l.up ? 'ขึ้น' : 'ลง'} ${at(l.from)} ถึง ${at(l.to)}`),
    '',
    'เป็นค่าคาดการณ์ ถ้าฝนตกหนัก น้ำอาจสูงกว่านี้',
  ].join('\n')
}
