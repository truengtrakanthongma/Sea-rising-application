/**
 * ฝนและลมรายชั่วโมงจาก Open-Meteo (หลายแบบจำลอง ไม่ต้องใช้ key) และน้ำฝนที่ค้างในโรงเรียน
 *
 * ตอนทะเลหนุน น้ำฝนไหลออกได้ช้าเท่ากับที่น้ำทะเลไหลเข้า จึงใช้เวลาเดียวกับ lag:
 *   d(น้ำฝนค้าง)/dt = ฝนที่ไหลมารวม − น้ำฝนค้าง / lag
 */
import { HOUR, MIN } from './engine.ts'
import { RAIN_CM_PER_10MM, WEATHER_AT } from './school.ts'

/** ช่อง i คือชั่วโมงที่เริ่มตอน t0 + i ชั่วโมง · mm แยกตามแบบจำลอง · from = ทิศที่ลมพัดมา (องศา) */
export type Rain = { t0: number; mm: number[][]; wind: number[]; gust: number[]; from: number[]; got: number }

const MODELS = ['ecmwf_ifs025', 'gfs_global', 'icon_global']

type Hourly = { time: number[] } & Record<string, (number | null)[]>

const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0)

export function parseRain(hourly: Hourly, got: number): Rain {
  const hours = hourly.time.map((_, i) => i)
  const of = (name: string) => MODELS.map((m) => hourly[`${name}_${m}`]).filter((v) => v?.some((x) => x !== null))
  const at = (all: (number | null)[][], i: number) => all.map((v) => v[i]).filter((x) => x !== null && x !== undefined)
  const rain = of('precipitation')
  if (!rain.length) throw new Error('ไม่มีข้อมูลฝน')
  const [wind, gust, from] = ['wind_speed_10m', 'wind_gusts_10m', 'wind_direction_10m'].map(of)
  return {
    // Open-Meteo ให้ฝนสะสมของชั่วโมงก่อนหน้าเวลาที่ระบุ
    t0: hourly.time[0] * 1000 - HOUR,
    // แบบจำลองที่พยากรณ์สั้นกว่า ใช้ค่าเฉลี่ยของตัวที่เหลือแทน
    // บางแบบจำลองให้ค่าติดลบเล็กน้อยจากการปัดเศษ
    mm: rain.map((v) => hours.map((i) => Math.max(0, v[i] ?? mean(at(rain, i))))),
    wind: hours.map((i) => mean(at(wind, i))),
    gust: hours.map((i) => Math.max(0, ...at(gust, i))),
    from: hours.map((i) => at(from, i)[0] ?? 0),
    got,
  }
}

export async function fetchRain(now: number): Promise<Rain> {
  const q = new URLSearchParams({
    latitude: String(WEATHER_AT.lat), longitude: String(WEATHER_AT.lon), models: MODELS.join(','),
    hourly: 'precipitation,wind_speed_10m,wind_gusts_10m,wind_direction_10m',
    timeformat: 'unixtime', timezone: 'GMT', past_days: '2', forecast_days: '8',
  })
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`, { signal: AbortSignal.timeout(20_000) })
  if (!r.ok) throw new Error(`Open-Meteo ${r.status}`)
  return parseRain((await r.json()).hourly, now)
}

/** น้ำฝนทำให้น้ำในโรงเรียนสูงขึ้นกี่ ซม. ตอน t: mid = เฉลี่ยทุกแบบจำลอง hi = แบบจำลองที่ฝนมากสุด */
export function rainLift(rain: Rain | null, lag: number): (t: number) => { mid: number; hi: number } {
  if (!rain) return () => ({ mid: 0, hi: 0 })
  const tau = Math.max(30, lag) * MIN
  const after = (held: number, mm: number, ms: number) => {
    const k = Math.exp(-ms / tau)
    return held * k + (mm / HOUR) * tau * (1 - k)
  }
  // น้ำที่ค้างเมื่อจบแต่ละชั่วโมง (มม.)
  const ends = rain.mm.map((m) => {
    let held = 0
    return m.map((mm) => (held = after(held, mm, HOUR)))
  })
  return (t) => {
    const i = Math.floor((t - rain.t0) / HOUR)
    if (i < 0) return { mid: 0, hi: 0 }
    const n = Math.min(i, rain.mm[0].length)
    const cm = rain.mm.map((m, k) => (after(ends[k][n - 1] ?? 0, m[n] ?? 0, t - rain.t0 - n * HOUR) * RAIN_CM_PER_10MM) / 10)
    return { mid: mean(cm), hi: Math.max(...cm) }
  }
}

/** ฝนและลมระหว่าง start ถึง end (null = อยู่นอกช่วงพยากรณ์) */
export function weather(rain: Rain | null, start: number, end: number) {
  if (!rain) return null
  const a = Math.round((start - rain.t0) / HOUR)
  const b = Math.max(a + 1, Math.round((end - rain.t0) / HOUR))
  if (a < 0 || b > rain.mm[0].length) return null
  const totals = rain.mm.map((m) => m.slice(a, b).reduce((x, y) => x + y, 0))
  const hourly = Array.from({ length: b - a }, (_, i) => mean(rain.mm.map((m) => m[a + i])))
  const top = hourly.indexOf(Math.max(...hourly))
  const windy = rain.wind.slice(a, b)
  const w = a + windy.indexOf(Math.max(...windy))
  return {
    mm: mean(totals), lo: Math.min(...totals), hi: Math.max(...totals),
    wettest: rain.t0 + (a + top) * HOUR,
    wind: rain.wind[w], from: rain.from[w], gust: Math.max(...rain.gust.slice(a, b)),
  }
}

/** เกณฑ์ฝนใน 24 ชั่วโมงของกรมอุตุนิยมวิทยา */
export const rainWord = (mm: number) => (mm < 0.1 ? 'ไม่มีฝน' : mm <= 10 ? 'ฝนเล็กน้อย' : mm <= 35 ? 'ฝนปานกลาง' : mm <= 90 ? 'ฝนหนัก' : 'ฝนหนักมาก')

const SIDES = ['เหนือ', 'ตะวันออกเฉียงเหนือ', 'ตะวันออก', 'ตะวันออกเฉียงใต้', 'ใต้', 'ตะวันตกเฉียงใต้', 'ตะวันตก', 'ตะวันตกเฉียงเหนือ']
export const side = (deg: number) => SIDES[Math.round(deg / 45) % 8]
