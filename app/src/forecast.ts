/** สรุปพยากรณ์เป็นคำตอบเดียว: จะเกิดอะไร กี่โมง */
import { SCHOOL_NAME } from './constants.ts'
import { clock, DAY, dayFull, type Extreme, extremes, HOUR, metres, MIN, type Point, relDay, series, type Span, spansAbove, startOfDay, type Surge } from './engine.ts'
import { bodyWord, depthCm, highest, type Risk, riskOf, wordOf } from './status.ts'

export type View = { now: number; wind: Surge | null; limit: number | null; lag: number }

type Step = { t: number; text: string; note?: string }

/** น้ำที่โรงเรียนมาช้ากว่าทะเล lag นาที */
export const schoolSpans = (pts: Point[], limit: number | null, lag: number): Span[] =>
  limit === null ? [] : spansAbove(pts, limit).map((s) => ({ ...s, start: s.start + lag * MIN, end: s.end + lag * MIN, peakT: s.peakT + lag * MIN }))

/** คำตอบหลักของหน้า: จะเกิดอะไร เมื่อไหร่ */
function answer({ now, limit }: View, turns: Extreme[], floods: Span[]): { risk: Risk; title: string; steps: Step[] } {
  const next = turns.filter((x) => x.t > now)
  const flood = floods.find((s) => s.end > now && s.start < now + 7 * DAY)
  if (flood && limit !== null) {
    const cm = depthCm(flood, limit)
    const inside = flood.start <= now
    return {
      risk: 'flood',
      title: inside ? 'ตอนนี้น้ำน่าจะเข้าโรงเรียนแล้ว' : `${relDay(flood.start, now)} น้ำจะเข้าโรงเรียน`,
      steps: [
        { t: flood.start, text: 'น้ำเริ่มเข้า' },
        { t: flood.peakT, text: 'น้ำสูงสุด', note: `ลึกประมาณ ${cm} ซม. (${bodyWord(cm)})` },
        { t: flood.end, text: 'น้ำลดหมด' },
      ],
    }
  }
  // ช่วง 36 ชั่วโมงข้างหน้าคือสิ่งที่คนอยากรู้ตอนเปิดแอป
  const soon = highest(next.filter((x) => x.t < now + 36 * HOUR)) ?? next.find((x) => x.high)!
  const low = next.find((x) => !x.high && x.t > soon.t)!
  const risk = riskOf(soon.level, limit)
  return {
    risk,
    title: limit !== null && risk === 'ok' ? '7 วันนี้น้ำไม่ถึงโรงเรียน' : `${relDay(soon.t, now)} ${wordOf(soon.level, limit)}`,
    steps: [
      { t: soon.t, text: 'น้ำขึ้นสูงสุด', note: `ทะเลสูง ${metres(soon.level)} เมตร` },
      { t: low.t, text: 'น้ำลงต่ำสุด' },
    ],
  }
}

export function compute(v: View) {
  const today = startOfDay(v.now)
  const pts = series(today - DAY, today + 9 * DAY, v.wind)
  const turns = extremes(pts)
  const floods = schoolSpans(pts, v.limit, v.lag)
  return { today, pts, turns, floods, ...answer(v, turns, floods) }
}

/** ข้อความสำหรับส่งต่อใน LINE */
export function summary(v: View) {
  const { title, steps } = compute(v)
  return [
    `น้ำทะเลหนุน ${SCHOOL_NAME}`,
    `(ดูเมื่อ ${dayFull(v.now)} ${clock(v.now)} น.)`,
    '',
    title,
    ...steps.map((s) => `• ${relDay(s.t, v.now)} ${clock(s.t)} น. ${s.text}${s.note ? ` ${s.note}` : ''}`),
    '',
    'เป็นค่าคาดการณ์ ถ้าฝนตกหนัก น้ำอาจสูงกว่านี้',
  ].join('\n')
}
