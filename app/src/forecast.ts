/** สรุปพยากรณ์เป็นคำตอบเดียว: จะเกิดอะไร กี่โมง */
import { SCHOOL_NAME } from './constants.ts'
import { about, aboutDay, DAY, dayFull, dayTime, type Entry, type Extreme, extremes, HOUR, metres, MIN, type Point, relDay, seaTime, series, type Span, spansAbove, spreadOut, startOfDay, type Surge, surgeLevel, wallClock } from './engine.ts'
import { type Gauge, gaugeFix } from './gauge.ts'
import { type Rain, rainLift } from './rain.ts'
import { ADDED, EVENT, LATER_CM, LATEST, MAIN, MAIN_SAID, MAIN_DOOR, OLD_MAIN, PRESET, READ_CM, RENAMED, ROUGH_CM, WAS_UP } from './school.ts'
import { BODY, bodyWord, depthCm, highest, type Risk, riskOf, turnsOf, wordOf } from './status.ts'

/**
 * จุดอื่นในโรงเรียน: up = พื้นสูงกว่าจุดหลักกี่ ซม. (น้ำจึงตื้นกว่าเท่านั้น)
 * rim = ขอบกั้นสูงจากพื้นจุดนั้นกี่ ซม. น้ำต้องล้นขอบก่อนจึงเข้า และขังอยู่แค่ขอบเมื่อน้ำข้างนอกลด
 * keep = พื้นราบ น้ำข้างนอกลดแล้วยังมีน้ำตื้น ๆ ค้างบนพื้นราวเท่านี้ (ซม.)
 * door = น้ำที่จุดนั้นลึกเท่านี้ (ซม.) จะเข้าห้อง
 * yard = ที่โล่ง ไม่มีห้องเก็บของ จึงไม่ใช้คิดว่าต้องยกของในห้องสูงเท่าไหร่
 * pic = แสดงในภาพหน้าแรก ซึ่งมีที่พอสำหรับ 5 จุดนอกจากจุดหลัก
 */
export type Place = { name: string; up: number; rim?: number; keep?: number; door?: number; yard?: boolean; pic?: boolean }
export const MAX_PLACES = 14
/** จุดหนึ่งในน้ำรอบหนึ่ง wet = null คือน้ำไม่ถึง short = น้ำสูงสุดยังต่ำกว่าพื้นหรือขอบกั้นกี่ ซม. */
export type Spot = Place & { wet: { start: number; end: number; cm: number } | null; short?: number }
export const MAX_UP = 100

/** rough = ยังใช้ค่าตั้งต้นที่กะจากภาพ ไม่ใช่ค่าที่วัดจริง */
export type View = { now: number; wind: Surge | null; rain: Rain | null; gauge: Gauge | null; limit: number; lag: number; places: Place[]; rough: boolean }

/** ความลึกสำหรับแสดง บอกเป็นช่วงเสมอ เพราะไม่มีค่าไหนแม่นถึงเซนติเมตร later = ของวันต่อ ๆ ไป ซึ่งคลาดได้มากกว่า */
export const offCm = (rough: boolean, later: boolean) => (later ? LATER_CM : rough ? ROUGH_CM : READ_CM)
export const cmText = (cm: number, rough: boolean, later = false) => {
  const off = offCm(rough, later)
  return `${Math.max(0, cm - off)}–${cm + off}`
}
export const isLater = (t: number, now: number) => startOfDay(t) > startOfDay(now)

/** น้ำที่จุดหลักต้องลึกกว่านี้ (ซม.) น้ำจึงเข้าจุดนั้น */
export const gate = (p: Place) => p.up + (p.rim ?? 0)
/** น้ำสูงเท่านี้ (เมตร) จุดที่ต่ำที่สุดจึงเริ่มมีน้ำ */
export const firstLevel = ({ limit, places }: Pick<View, 'limit' | 'places'>) => limit + Math.min(0, ...places.map(gate)) / 100
/** รอบที่น้ำถึงจุดหลัก start และ end คือตอนที่จุดแรกมีน้ำและจุดสุดท้ายแห้ง */
export const floodSpans = (pts: Point[], v: Pick<View, 'limit' | 'places'>) => spansAbove(pts, firstLevel(v)).filter((s) => s.peak > v.limit)
/** น้ำที่ยังค้างอยู่หลังน้ำข้างนอกลดแล้ว (ซม.) */
export const held = (p: Place) => p.rim ?? p.keep ?? 0
/** คำบอกสถานะของจุดที่ยังมีน้ำค้าง */
export const POOLED = 'น้ำขัง'
/** ค้างเท่าไหร่ และเอาออกอย่างไร ('' = น้ำลดเองจนหมด) */
export const heldText = (p: Place) => (p.rim ? `ขังราว ${p.rim} ซม. ต้องสูบออก` : p.keep ? 'ขังตื้น ๆ ต้องกวาดออก' : '')
/** ชื่อจุดที่น้ำเข้าก่อน ถ้าสูงเท่ากันบอกทุกจุด (รายการต้องเรียงแล้ว) */
export const firstIn = (p: Place[]) => p.filter((x) => gate(x) === gate(p[0])).map((x) => x.name).join('และ')
/** เรียงตามลำดับที่น้ำเข้า */
export const sortPlaces = (p: Place[]) => [...p].sort((a, b) => gate(a) - gate(b))
/** ทุกจุดรวมจุดหลัก เรียงตามลำดับที่น้ำเข้า */
export const withMain = (places: Place[]) => sortPlaces([{ name: MAIN, up: 0, door: MAIN_DOOR }, ...places])
/** น้ำลึก cm ที่จุดนั้นจะเข้าห้องไหม คิดเผื่อค่าคลาดเคลื่อน ('' = จุดนั้นไม่มีห้อง) */
export const doorText = (p: Place, cm: number, rough: boolean, later = false) =>
  !p.door ? '' : cm - offCm(rough, later) >= p.door ? 'น้ำน่าจะเข้าห้อง' : cm + offCm(rough, later) >= p.door ? 'น้ำอาจเข้าห้อง' : 'น้ำไม่น่าเข้าห้อง'
/** ความลึกที่จุดนั้น เมื่อจุดหลักลึก depth ซม. (0 = น้ำไม่ถึง) */
export const deepAt = (p: Place, depth: number) => (depth - gate(p) > 0.5 ? Math.round(depth - p.up) : 0)

/** ลมมรสุมทำให้น้ำสูงขึ้นได้ถึงเท่านี้ (เมตร) ถ้าไม่มีข้อมูลลมจึงห้ามบอกว่าน้ำไม่ถึง */
export const WIND_MAX = 0.35
export const LOW_ONLY = `${MAIN} แห้ง แต่จุดที่ต่ำกว่ามีน้ำ`
export const NO_WIND = 'ยังบอกไม่ได้ เพราะยังไม่มีข้อมูลลม'

/** เส้นน้ำมีจุดทุกเท่านี้ */
const STEP = 10 * MIN

/** short = คำบนปุ่ม */
type Step = { t: number; text: string; short: string; note?: string }

/** น้ำที่โรงเรียนตามเวลาจริงที่โรงเรียน ทุก 10 นาที = ทะเลตอนที่ seaTime บอก + น้ำฝนที่ยังระบายไม่หมด ปรับตามเครื่องวัดจริง แล้วหักส่วนที่แผ่ออกไปทั่วพื้นที่ (เมตร) */
export function schoolSeries({ wind, rain, gauge, lag }: Pick<View, 'wind' | 'rain' | 'gauge' | 'lag'>, start: number, end: number): Point[] {
  const lift = rainLift(rain, lag)
  const fix = gaugeFix(gauge, wind, lag)
  const sea = series(start - lag * MIN, end + 2 * STEP, wind)
  return Array.from({ length: Math.floor((end - start) / STEP) + 1 }, (_, n) => {
    const t = start + n * STEP
    const k = (seaTime(t, lag) - sea[0].t) / STEP
    const [a, b] = [sea[Math.floor(k)], sea[Math.floor(k) + 1]]
    const level = a.level + (b.level - a.level) * (k % 1) + lift(t).mid / 100 + fix(t)
    return { t, level: level - spreadOut(level) }
  })
}

/** น้ำขึ้น (+) หรือลง (−) ชั่วโมงละกี่ ซม. ตอน t ช้ากว่า STILL ตาคนมองไม่เห็นว่าขึ้นหรือลง */
export const speedAt = (pts: Point[], t: number) => {
  const i = Math.min(pts.length - 2, Math.max(0, Math.floor((t - pts[0].t) / STEP)))
  return Math.round(((pts[i + 1].level - pts[i].level) * 100 * HOUR) / STEP)
}
export const STILL = 3

/** ลดจากจุดสูงสุดเกินนี้ (เมตร) จึงบอกว่ากำลังลด ก่อนนั้นคนที่ยืนดูยังไม่เห็นความต่าง */
const SEEN = 0.01

/** น้ำรอบนี้เริ่มลงให้เห็นตอนไหน */
export const fallsAt = (pts: Point[], s: Pick<Span, 'peak' | 'peakT'>) => spansAbove(pts, s.peak - SEEN).find((x) => x.end > s.peakT)?.end ?? s.peakT
/** น้ำขึ้นสูงสุดตอน t (จุดหนึ่งบนเส้น) แล้วเริ่มลงให้เห็นตอนไหน */
export const fallsFrom = (pts: Point[], t: number) => fallsAt(pts, { peakT: t, peak: pts[Math.round((t - pts[0].t) / STEP)].level })

/** น้ำขึ้นลงหนึ่งรอบ มีสี่เวลาเสมอ: เริ่มเข้า สูงสุด เริ่มลง ลดหมด ถ้าน้ำไม่ถึงจุดไหนเลย เวลาแรกคือเริ่มขึ้น เวลาสุดท้ายคือต่ำสุด */
export type Tide = { peakT: number; peak: number; wet: boolean; steps: Step[] }
export function tidesOf(pts: Point[], turns: Extreme[], v: Pick<View, 'now' | 'limit' | 'places' | 'rough'>): Tide[] {
  const waves = spansAbove(pts, firstLevel(v))
  const out: Tide[] = []
  turns.forEach((x, i) => {
    if (!x.high) return
    const [low, next] = [turns[i - 1], turns[i + 1]]
    const wave = waves.find((s) => s.start <= x.t && s.end >= x.t)
    // รอบที่ปลายเส้น ยังไม่รู้เวลาครบ
    if (wave ? wave.openStart || wave.openEnd : !low || !next) return
    const peakT = wave?.peakT ?? x.t
    // น้ำขึ้นสองยอดโดยไม่แห้งคั่น นับเป็นรอบเดียว
    if (out.some((o) => o.peakT === peakT)) return
    const falls = { t: Math.min(fallsFrom(pts, peakT), (wave ?? { end: next.t }).end), text: 'น้ำเริ่มลง', short: 'เริ่มลง' }
    const level = `ระดับ ${metres(wave?.peak ?? x.level)} เมตร`
    out.push({ peakT, peak: wave?.peak ?? x.level, wet: Boolean(wave), steps: wave ? [
      { t: wave.start, text: 'น้ำเริ่มเข้า', short: 'เริ่มเข้า', note: firstIn(withMain(v.places)) },
      { t: peakT, text: 'น้ำสูงสุด', short: 'สูงสุด', note: wave.peak > v.limit ? `${MAIN} ลึกราว ${deepText(wave, v)}` : level },
      falls,
      { t: wave.end, text: 'น้ำลดหมด', short: 'ลดหมด' },
    ] : [
      { t: low.t, text: 'น้ำเริ่มขึ้น', short: 'เริ่มขึ้น' },
      { t: peakT, text: 'น้ำขึ้นสูงสุด', short: 'สูงสุด', note: level },
      falls,
      { t: next.t, text: 'น้ำลงต่ำสุด', short: 'ต่ำสุด' },
    ] })
  })
  return out
}
/** ความลึกสูงสุดที่จุดหลัก */
const deepText = (s: Span, { now, limit, rough }: Pick<View, 'now' | 'limit' | 'rough'>) => {
  const cm = depthCm(s, limit)
  return `${cmText(cm, rough, isLater(s.peakT, now))} ซม. (${bodyWord(cm)})`
}
/** รอบที่น้ำสูงสุดใกล้ t ที่สุด */
export const tideNear = (tides: Tide[], t: number) => tides.reduce((a, b) => (Math.abs(b.peakT - t) < Math.abs(a.peakT - t) ? b : a))

/**
 * แถวเวลาใต้ภาพ: รอบของวันนี้และพรุ่งนี้เสมอ น้ำของวันนี้ลดหมดแล้วก็ยังอยู่จนเที่ยงคืน
 * (28 ธ.ค. 2569 พอน้ำลดหมด 15:30 น. แถวนี้เคยเปลี่ยนเป็นของพรุ่งนี้ทันที ครูจึงถามว่าตัดเวลาเริ่มขึ้นและเริ่มลงออกทำไม)
 * main = รอบที่คำตอบพูดถึง ถ้าไกลกว่าพรุ่งนี้จึงมีอีกแถว
 */
export function rowsOf(tides: Tide[], now: number, main: Tide): Tide[] {
  const today = startOfDay(now)
  /** บางวันน้ำขึ้นสองครั้ง ใช้ครั้งที่สูงกว่า */
  const on = (d: number) => tides.filter((x) => startOfDay(x.peakT) === d).reduce<Tide | null>((a, b) => (!a || b.peak > a.peak ? b : a), null)
  // น้ำขึ้นช้าลงวันละราว 50 นาที บางวันจึงไม่มีน้ำขึ้นสูงสุดเลย ใช้รอบถัดไป
  const first = on(today) ?? tides.find((x) => x.peakT > now) ?? main
  const second = [on(today + DAY), ...tides].find((x) => x && x.peakT > first.peakT) ?? main
  return [...new Set([first, second, main])].sort((a, b) => a.peakT - b.peakT)
}

/** คำตอบหลักของหน้า: จะเกิดอะไร เมื่อไหร่ main = น้ำรอบที่พูดถึง */
type Answer = { risk: Risk; title: string; detail: string; main: Tide; flood: Span | null; spots: Spot[] }
function answer(v: View, pts: Point[], turns: Extreme[], floods: Span[], tides: Tide[]): Answer {
  const { now, wind, limit, places } = v
  const next = turns.filter((x) => x.t > now)
  const flood = floods.find((s) => s.end > now && s.start < now + 7 * DAY)
  if (flood) {
    const deep = deepText(flood, v)
    const inside = flood.start <= now
    const falls = fallsAt(pts, flood)
    return {
      risk: 'flood',
      flood,
      main: tideNear(tides, flood.peakT),
      spots: placeFloods(pts, { limit, places: withMain(places) }, flood),
      detail: !inside ? `${MAIN} ลึกสุดราว ${deep}` : now > flood.peakT ? `น่าจะ${now < falls ? `เริ่มลงราว ${about(falls)} น. และ` : ''}ลดหมดทุกจุดราว ${about(flood.end)} น.` : `สูงสุดราว ${about(flood.peakT)} น. ${MAIN} ลึกราว ${deep}`,
      title: inside ? (now > flood.peakT ? (now < falls ? 'น้ำในโรงเรียนทรงตัว' : 'น้ำในโรงเรียนกำลังลด') : 'น้ำน่าจะเข้าโรงเรียนแล้ว') : `${relDay(flood.start, now)} น้ำจะเข้าโรงเรียน`,
    }
  }
  // ช่วง 36 ชั่วโมงข้างหน้าคือสิ่งที่คนอยากรู้ตอนเปิดแอป
  const soon = highest(next.filter((x) => x.t < now + 36 * HOUR)) ?? next.find((x) => x.high)!
  const first = firstLevel(v)
  const blind = !wind && soon.level > limit - WIND_MAX
  const near = riskOf(soon.level, limit, first)
  /** จุดต่ำจะมีน้ำตอนไหน ถ้าไกลกว่า 36 ชั่วโมง บอกเมื่อก่อนหน้านั้นไม่มีอะไรต้องระวัง */
  const dip = places.flatMap((p) => wetSpans(pts, limit, p)).filter((s) => s.end > now && s.start < now + (near === 'ok' ? 7 * DAY : 36 * HOUR)).sort((a, b) => a.start - b.start)[0]
  const spots = dip && !blind ? lowFloods(pts, v, startOfDay(dip.peakT)) : []
  const main = tideNear(tides, spots.length ? dip.peakT : soon.t)
  /** ครั้งที่สูงที่สุดใน 7 วัน */
  const far = highest(next.filter((x) => x.t < now + 7 * DAY)) ?? soon
  if (!blind && !spots.length && near === 'ok') {
    // ไม่มีข้อมูลลมและวันหลัง ๆ น้ำสูง ห้ามบอกว่าทั้ง 7 วันน้ำไม่ถึง
    if (!wind && far.level > limit - WIND_MAX) return { risk: 'watch', flood: null, spots, main, title: 'วันนี้และพรุ่งนี้น้ำไม่ถึงโรงเรียน', detail: 'หลังจากนั้นยังบอกไม่ได้ เพราะไม่มีข้อมูลลม' }
    const over = drained(tides, now)
    const close = riskOf(far.level, limit, first) !== 'ok'
    return {
      risk: 'ok', flood: null, spots, main,
      title: over ? 'วันนี้น้ำลดหมดแล้ว' : `7 วันนี้น้ำไม่${close ? 'น่า' : ''}ถึงโรงเรียน`,
      detail: `${over ? '7 วันข้างหน้าน้ำไม่น่าถึง ' : ''}${close ? `${relDay(far.t, now)} น้ำเกือบถึง ` : over ? '' : 'น้ำ'}สูงสุด ${metres(far.level)} เมตร${over || close ? '' : ` ${relDay(far.t, now)}`}`,
    }
  }
  const risk = blind || spots.length ? 'watch' : near
  return {
    risk,
    flood: null,
    spots,
    main,
    detail: spots.length ? `${spots.map((s) => s.name).join(', ')} ราว ${about(Math.min(...spots.map((s) => s.wet!.start)))}–${about(Math.max(...spots.map((s) => s.wet!.end)))} น.` : blind ? `ไม่มีข้อมูลลม ซึ่งอาจทำให้น้ำสูงขึ้นอีก ${Math.round(WIND_MAX * 100)} ซม.` : `สูงสุดราว ${about(soon.t)} น. อาจมีน้ำตื้น ๆ ตรง${firstIn(withMain(places))}`,
    title: spots.length ? (dip.start <= now ? LOW_ONLY : `${relDay(dip.start, now)} น้ำจะท่วมเฉพาะจุดต่ำ`) : blind ? 'ยังบอกไม่ได้ว่าน้ำจะถึงไหม' : `${relDay(soon.t, now)} ${wordOf(soon.level, limit, first)}`,
  }
}
/** น้ำของวันนี้ที่เข้าโรงเรียนแล้วลดหมดแล้ว */
const drained = (tides: Tide[], now: number) => tides.filter((x) => x.wet && startOfDay(x.peakT) === startOfDay(now) && x.steps[3].t <= now).pop()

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

/** ทุกช่วงที่จุดนั้นมีน้ำ ไม่ว่าจุดหลักจะท่วมหรือไม่ */
export const wetSpans = (pts: Point[], limit: number, p: Place) => spansAbove(pts, limit + gate(p) / 100).map((s) => ({ ...s, cm: depthCm(s, limit + p.up / 100) }))

/** แต่ละจุดในช่วงน้ำที่เลือก เข้า–ลดกี่โมง ลึกสุดเท่าไหร่ (null = น้ำไม่ถึง) */
const placesWhen = (pts: Point[], { limit, places }: Pick<View, 'limit' | 'places'>, pick: (s: Span) => boolean): Spot[] =>
  places.map((p) => {
    const s = wetSpans(pts, limit, p).filter(pick)
    return { ...p, wet: s.length ? { start: s[0].start, end: s[s.length - 1].end, cm: Math.max(...s.map((x) => x.cm)) } : null }
  })

/** น้ำสูงสุดของรอบนั้นยังต่ำกว่าพื้นหรือขอบกั้นของจุดนี้กี่ ซม. */
export const shortOf = (p: Place, wave: Span, limit: number) => gate(p) - (wave.peak - limit) * 100

/** ตารางของแต่ละจุดบอกความลึกทุกเท่านี้ */
const SLOT = 30 * MIN

/** ทุกช่วงของน้ำรอบหนึ่งที่จุดหนึ่ง wave = น้ำรอบนั้น นับตั้งแต่จุดที่ต่ำที่สุดเริ่มมีน้ำจนแห้ง */
export function placeRound(pts: Point[], limit: number, p: Place, wave: Span) {
  /** ช่วงที่น้ำที่จุดนี้ลึกเกิน cm ในรอบนี้ */
  const over = (cm: number) => spansAbove(pts, limit + (p.up + cm) / 100).filter((s) => s.end > wave.start && s.start < wave.end)
  const wet = over(p.rim ?? 0)
  const top = wet.length ? wet.reduce((a, b) => (b.peak > a.peak ? b : a)) : null
  const [start, end] = top ? [wet[0].start, wet[wet.length - 1].end] : [0, 0]
  const depth = (t: number) => {
    const i = Math.min(pts.length - 2, Math.max(0, Math.floor((t - pts[0].t) / STEP)))
    return (pts[i].level + (pts[i + 1].level - pts[i].level) * ((t - pts[i].t) / STEP) - limit) * 100
  }
  const first = Math.floor(wave.start / SLOT)
  return {
    /** null = น้ำไม่ถึง */
    wet: top && { start, end, peakT: top.peakT, cm: depthCm(top, limit + p.up / 100) },
    short: shortOf(p, wave, limit),
    /** ความลึกทุกครึ่งชั่วโมง still = น้ำที่ขังอยู่หลังน้ำข้างนอกลดแล้ว */
    slots: Array.from({ length: Math.ceil(wave.end / SLOT) - first + 1 }, (_, i) => {
      const t = (first + i) * SLOT
      const now = deepAt(p, depth(t))
      const still = !now && top !== null && t >= end && held(p) > 0
      return { t, cm: still ? held(p) : now, still }
    }),
    /** ช่วงที่ลึกถึงข้อเท้า ครึ่งแข้ง เข่า end = null คือขังอยู่จนกว่าจะเอาออก */
    marks: BODY.slice(1).flatMap((b) => {
      const s = over(Math.max(b.cm, p.rim ?? 0))
      return s.length ? [{ label: b.label, start: s[0].start, end: b.cm <= (p.rim ?? 0) ? null : s[s.length - 1].end }] : []
    }),
  }
}

/** น้ำทุกรอบที่เลือกดูได้ ตั้งแต่เมื่อวาน (ถ้ามีข้อมูลลมของรอบนั้น) ถึงอีก 7 วัน ถ้าข้างหน้าน้ำไม่ถึงจุดไหนเลย ใช้น้ำขึ้นครั้งที่สูงที่สุด (start = end) บอกว่ายังห่างแค่ไหน */
export function roundsOf(pts: Point[], turns: Extreme[], v: Pick<View, 'now' | 'wind' | 'limit' | 'lag' | 'places'>): Span[] {
  const all = spansAbove(pts, firstLevel(v)).filter((s) => !s.openStart && s.start < v.now + 7 * DAY && (s.end > v.now || known(s.peakT, v)))
  const top = all.some((s) => s.end > v.now) ? null : highest(turns.filter((x) => x.t > v.now && x.t < v.now + 7 * DAY))
  return top ? [...all, { start: top.t, end: top.t, peakT: top.t, peak: top.level, openStart: false, openEnd: false }] : all
}

/** น้ำท่วมรอบนี้ จุดที่ต่ำกว่าจุดหลักมีน้ำก่อนและนานกว่า จึงนับทุกช่วงที่คาบเกี่ยวกัน */
export const placeFloods = (pts: Point[], v: Pick<View, 'limit' | 'places'>, flood: Span | null) =>
  flood ? placesWhen(pts, v, (s) => s.end > flood.start && s.start < flood.end).map((s) => ({ ...s, short: shortOf(s, flood, v.limit) })) : []

/** จุดที่มีน้ำในวันนั้น ใช้กับวันที่จุดหลักแห้งแต่จุดที่ต่ำกว่ามีน้ำ */
export const lowFloods = (pts: Point[], v: Pick<View, 'limit' | 'places'>, day: number) =>
  placesWhen(pts, v, (s) => s.peakT >= day && s.peakT < day + DAY).filter((s) => s.wet)

/** มีข้อมูลลมของน้ำที่โรงเรียนตอน t */
export const known = (t: number, { wind, lag }: Pick<View, 'wind' | 'lag'>) => surgeLevel(seaTime(t, lag), wind) !== null

/** ยังไม่มีพยากรณ์ลมของเวลานั้น และลมอาจดันน้ำขึ้นมาถึงโรงเรียนได้ */
export const windCould = (x: Extreme, { wind, limit, lag }: Pick<View, 'wind' | 'limit' | 'lag'>) =>
  x.level <= limit && x.level > limit - WIND_MAX && !(wind && wind.points[wind.points.length - 1].t >= x.t - lag * MIN)

/** น้ำรอบที่ต้องเตรียมรับ: รอบนี้จนกว่าจะสูงสุด หลังจากนั้นคือรอบถัดไป (ภายใน 7 วัน) */
export const toFace = (floods: Span[], now: number) => floods.find((s) => s.peakT > now && s.start < now + 7 * DAY) ?? null

/** ควรยกของสูงกี่ ซม. ในน้ำรอบนี้: จุดที่ลึกที่สุด เผื่อค่าคลาดเคลื่อน ฝน และคลื่น blind = ไม่มีข้อมูลลม ต้องเผื่อลมด้วย */
export function liftCm(flood: Span | null, spots: Spot[], { limit }: Pick<View, 'limit'>, blind = false) {
  const deepest = Math.max(0, flood ? depthCm(flood, limit) : 0, ...spots.map((s) => (s.yard ? 0 : s.wet?.cm ?? 0)))
  return Math.max(50, Math.ceil((deepest + LATER_CM + (blind ? WIND_MAX * 100 : 0) + 25) / 10) * 10)
}

/** เทียบกับวันที่น้ำท่วม 26 ธ.ค. 2569 */
export function versus(peak: number, brief = false) {
  const d = Math.round((peak - EVENT.peak) * 100)
  if (Math.abs(d) < 2) return brief ? 'ใกล้เคียงกัน' : `ใกล้เคียงวันที่ ${EVENT.name}`
  return `${d > 0 ? 'สูงกว่า' : 'ต่ำกว่า'}${brief ? '' : `วันที่ ${EVENT.name} อยู่`} ${Math.abs(d)} ซม.`
}

/** ยังเป็นจุดตั้งต้นครบ ไม่มีใครแก้ */
const isPreset = (places: Place[]) => places.length === PRESET.places.length && places.every((p) => PRESET.places.some((q) => q.name === p.name && q.up === p.up && q.rim === p.rim))

/** ค่าที่แชร์ไปกับลิงก์ เช่น #l=2.850&lag=30&p=สนาม~10 (p=* คือจุดตั้งต้น รุ่นก่อนใช้ t ซึ่งนับจากจุดหลักเดิม) */
export function toHash({ limit, lag, places }: Pick<View, 'limit' | 'lag' | 'places'>) {
  const q = new URLSearchParams({ l: limit.toFixed(3), lag: String(lag) })
  if (isPreset(places)) q.set('p', '*')
  else if (places.length) q.set('p', places.map((p) => [p.name, p.up, ...(p.rim ? [p.rim] : [])].join('~')).join('|'))
  return `#${q}`
}

export function fromHash(hash: string): Pick<View, 'limit' | 'lag' | 'places'> | null {
  const q = new URLSearchParams(hash.slice(1))
  const raw = q.get('l') ?? q.get('t')
  const limit = Number(raw)
  const minutes = Number(q.get('lag'))
  const lag = minutes >= 0 && minutes <= 360 ? minutes : 0
  if (!raw || !(Math.abs(limit) < 5)) return null
  if (!q.has('l')) return { limit: Math.round(limit * 1000 - OLD_MAIN.up * 10) / 1000, lag, places: PRESET.places }
  if (q.get('p') === '*') return { limit, lag, places: PRESET.places }
  const places = (q.get('p') ?? '').split('|').map((s) => {
    const [raw, up, rim] = s.split('~')
    const name = raw.trim().slice(0, 20)
    const own = PRESET.places.find((p) => p.name === name)
    return { name, up: up ? Number(up) : NaN, ...(Number(rim) > 0 && Number(rim) <= MAX_UP ? { rim: Number(rim) } : {}), ...(own?.keep ? { keep: own.keep } : {}), ...(own?.door ? { door: own.door } : {}), ...(own?.yard ? { yard: true } : {}), ...(own?.pic ? { pic: true } : {}) }
  })
  const good = places.filter((p, i) => p.name && Math.abs(p.up) <= MAX_UP && places.findIndex((q) => q.name === p.name) === i)
  return { limit, lag, places: renewed(good.slice(0, MAX_PLACES)) }
}

/** จุดตั้งต้นที่เก็บไว้ในเครื่องหรือในลิงก์ก่อนแก้ตามกล้อง ใช้ความสูงใหม่และเติมจุดที่ครูบอกเพิ่ม จุดที่คนตั้งเองไม่แตะ */
export function renewed(places: Place[]) {
  const stale = (p: Place) => Boolean(WAS_UP[p.name]?.includes(p.up))
  const now = places.map((p) => (stale(p) ? PRESET.places.find((q) => q.name === (RENAMED[p.name] ?? p.name))! : p))
  const none = (names: string[]) => !now.some((p) => names.includes(p.name))
  // จุดที่เพิ่มทีหลังบอกไม่ได้ว่ารายการนี้มาจากชุดแรก
  const add = [...(now.some((p) => p.name in WAS_UP && !LATEST.includes(p.name)) && none(ADDED) ? ADDED : []), ...(places.some(stale) ? LATEST.filter((n) => none([n])) : [])]
  return sortPlaces(add.length ? [...PRESET.places.filter((p) => add.includes(p.name)), ...now].slice(0, MAX_PLACES) : now)
}

/** บันทึกรุ่นก่อนนับความลึกจากลานอาคาร 4 */
export const fromOldEntry = (e: Entry): Entry =>
  e.base === MAIN ? e : { ...e, depth: e.depth + OLD_MAIN.up, base: MAIN, note: e.note || `วัดที่${OLD_MAIN.name} ได้ ${e.depth} ซม.` }

/** จุดที่ผู้ใช้เคยเพิ่มเองในรุ่นก่อน ต่อท้ายจุดตั้งต้นชุดใหม่ */
export function withOldPlaces(old: Place[]) {
  const known = [MAIN, 'สนามหน้าอาคาร 5', 'หน้าห้องสหกรณ์', ...PRESET.places.map((p) => p.name)]
  const extra = old.filter((p) => !known.includes(p.name)).map((p) => ({ ...p, up: p.up + OLD_MAIN.up }))
  return extra.length ? sortPlaces([...PRESET.places, ...extra.slice(0, MAX_PLACES - PRESET.places.length)]) : PRESET.places
}

/** น้ำที่โรงเรียนสูงสุดตอน t ช้ากว่าทะเลกี่นาที (null = ก่อนหน้านั้นทะเลไม่ได้ขึ้นสูงสุด) */
export function peakLag(t: number, wind: Surge | null): number | null {
  const high = extremes(series(t - 12 * HOUR, t + 12 * HOUR, wind)).filter((x) => x.high && x.t <= t + HOUR / 2).at(-1)
  return high && t - high.t <= 4 * HOUR ? Math.max(0, Math.round((t - high.t) / MIN)) : null
}

let last: { key: unknown[]; pts: Point[]; turns: Extreme[] } | null = null
/** เส้นน้ำ 10 วัน คำนวณใหม่เมื่อข้ามวันหรือได้ข้อมูลใหม่เท่านั้น หน้าจอจึงเดินตามเวลาจริงได้โดยเครื่องไม่หนืด */
function curve(v: View, today: number) {
  const key = [today, v.wind, v.rain, v.gauge, v.lag]
  if (!last || last.key.some((k, i) => k !== key[i])) {
    const pts = schoolSeries(v, today - DAY, today + 9 * DAY)
    last = { key, pts, turns: turnsOf(pts) }
  }
  return last
}

export function compute(v: View) {
  const today = startOfDay(v.now)
  const { pts, turns } = curve(v, today)
  const floods = floodSpans(pts, v)
  const tides = tidesOf(pts, turns, v)
  const { main, ...a } = answer(v, pts, turns, floods, tides)
  // น้ำยังท่วมอยู่ คนก็ต้องรู้รอบถัดไปด้วย
  const later = a.flood && a.flood.start <= v.now ? floods.find((s) => s.start > v.now && s.start < v.now + 7 * DAY) : undefined
  const blind = !v.wind && turns.some((x) => x.high && x.t > v.now && x.t < v.now + 7 * DAY && x.level > v.limit - WIND_MAX)
  /** ช่วงของวันนี้ที่ผ่านไปแล้ว ไม่นับขาลงที่เริ่มตั้งแต่เมื่อวาน */
  const done = legsFrom(turns, today, 9).filter((l) => l.to <= v.now && (l.up || l.from >= today))
  return { today, pts, turns, tides, floods, later, blind, legs: legsFrom(turns, v.now), done, rows: rowsOf(tides, v.now, main), steps: main.steps, over: drained(tides, v.now), ...a }
}

/** น้ำท่วมหนึ่งรอบในบรรทัดเดียว */
export const roundText = (f: Span, { now, limit, rough }: Pick<View, 'now' | 'limit' | 'rough'>) =>
  `${relDay(f.start, now)} ราว ${about(f.start)}–${about(f.end)} น. สูงสุด ${about(f.peakT)} น. ${MAIN_SAID} ลึกราว ${cmText(depthCm(f, limit), rough, isLater(f.peakT, now))} ซม.`

/** ข้อความสำหรับส่งต่อใน LINE */
export function summary(v: View) {
  const { title, detail, risk, steps, over, spots, legs, flood, later, pts, blind } = compute(v)
  // น้ำกำลังลดแล้ว คนอยากรู้รอบหน้ามากกว่า แต่ถ้ายังขึ้นอยู่ ต้องยกของให้พ้นรอบนี้ก่อน
  const past = later && flood && v.now > flood.peakT ? later : null
  const list = past ? placeFloods(pts, { limit: v.limit, places: withMain(v.places) }, past) : spots
  const round = past ?? flood
  /** จุดที่น้ำไม่ถึง near = ห่างจากพื้นไม่เกินที่พยากรณ์คลาดได้ */
  const dry = (near: boolean) => list.filter((s) => !s.wet && s.short! < offCm(v.rough, isLater(round!.peakT, v.now)) === near).map((s) => s.name)
  const each = [
    ...list.filter((s) => s.wet).map((s) => `• ${s.name} ลึกสุดราว ${cmText(s.wet!.cm, v.rough, isLater(s.wet!.start, v.now))} ซม. (${about(s.wet!.start)}–${about(s.wet!.end)} น.)${held(s) ? ' แล้วน้ำขัง' : ''}${s.door && s.wet!.start > v.now ? ` ${doorText(s, s.wet!.cm, v.rough, isLater(s.wet!.start, v.now))}` : ''}`),
    ...(blind ? [{ word: NO_WIND, at: [...dry(true), ...dry(false)] }] : [{ word: 'น้ำอาจถึง', at: dry(true) }, { word: 'น้ำไม่น่าถึง', at: dry(false) }]).filter((x) => x.at.length).map((x) => `• ${x.word}: ${x.at.join(', ')}`),
  ]
  return [
    `น้ำทะเลหนุน ${SCHOOL_NAME}`,
    `(ดูเมื่อ ${dayFull(v.now)} ${wallClock(v.now)} น.)`,
    '',
    title,
    ...(risk === 'ok' ? [detail] : []),
    ...(flood && startOfDay(flood.peakT) !== EVENT.day ? [`น้ำจะ${versus(flood.peak)}`] : []),
    // น้ำของวันนี้ลดหมดแล้วก็ยังบอกว่าเข้าและลดกี่โมง
    ...[...(over?.steps ?? []), ...steps].map((s) => `• ${aboutDay(s.t, v.now)} ราว ${about(s.t)} น. ${s.text}${s.note ? ` ${s.note}` : ''}`),
    ...(list === spots ? each : []),
    ...(later ? ['', `รอบต่อไป: ${roundText(later, v)}`, `น้ำจะ${versus(later.peak)}`, ...(list === spots ? [] : each)] : []),
    '',
    ...(blind ? ['ตอนนี้ไม่มีข้อมูลลม น้ำจริงอาจสูงกว่านี้ได้ถึง 35 ซม.', ''] : []),
    'น้ำขึ้นเมื่อไหร่ ลงเมื่อไหร่',
    ...legs.slice(0, 3).map((l) => `• น้ำ${l.up ? 'ขึ้น' : 'ลง'} ${dayTime(l.up ? l.from : fallsFrom(pts, l.from), v.now)} ถึง ${dayTime(l.to, v.now)}`),
    ...(flood ? ['', `ก่อนน้ำมา: ยกของสูงอย่างน้อย ${liftCm(past ?? flood, list, v, blind)} ซม. และตัดไฟชั้นล่าง`, 'ตอนน้ำท่วม: ให้เด็กอยู่นอกน้ำ ขอความช่วยเหลือโทร 1784'] : []),
    '',
    v.rain ? 'เป็นค่าคาดการณ์ รวมฝนตามพยากรณ์แล้ว ถ้าตกหนักกว่านั้น น้ำจะสูงกว่านี้' : 'เป็นค่าคาดการณ์ ยังไม่รวมฝน ถ้าฝนตกหนัก น้ำจะสูงกว่านี้',
  ].join('\n')
}
