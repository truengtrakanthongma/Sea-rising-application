import type { CSSProperties } from 'react'
import { about, DAY, HOUR, type Point, relDay, type Span, startOfDay } from './engine.ts'
import { cmText, deepAt, gate, held, isLater, offCm, type Place, POOLED, shortOf, wetSpans, withMain } from './forecast.ts'

type Props = {
  now: number
  /** เวลาที่กำลังดู */
  t: number
  pts: Point[]
  limit: number
  places: Place[]
  rough: boolean
  /** ความลึกที่จุดหลักตอนที่กำลังดู (ซม.) */
  depth: number
  /** สถานะของจุดที่น้ำเพิ่งลดไป */
  left: Record<string, string>
  /** ยังไม่มีข้อมูลลม จึงบอกไม่ได้ว่ารอบหน้าน้ำไม่ถึง */
  blind: boolean
  /** น้ำรอบที่เส้นประบอก */
  wave?: Span
  /** แตะถังที่เท่าไหร่ */
  onPick: (i: number) => void
}

/** ถังน้ำของทุกจุด สเกลเดียวกันทุกถัง เรียงตามลำดับที่น้ำเข้า แตะแล้วไปที่ทุกช่วงเวลาของจุดนั้น */
export default function Levels({ now, t, pts, limit, places, rough, depth, left, blind, wave, onPick }: Props) {
  const rows = withMain(places).map((p) => {
    const spans = wetSpans(pts, limit, p)
    const inside = spans.find((s) => s.start <= t && s.end > t)
    const next = spans.find((s) => s.start > t && s.start < t + 7 * DAY)
    // เส้นประบอกเฉพาะรอบนี้ รอบที่ไกลกว่านั้นบอกเป็นวันที่
    const goal = inside ?? (!blind && next && next.start < t + 36 * HOUR ? next : undefined)
    return { p, cm: deepAt(p, depth), inside, next, goal }
  })
  const most = Math.max(...rows.map((r) => Math.max(r.cm, r.goal?.cm ?? 0)))
  /** เต็มถัง = กี่ ซม. */
  const full = most > 38 ? Math.ceil((most + 2) / 20) * 20 : 40
  const pct = (cm: number) => `${Math.min(100, (cm / full) * 100)}%`
  const day = (x: number) => (startOfDay(x) === startOfDay(t) ? '' : `${relDay(x, now)} `)

  return (
    <>
      <p className="keys">
        <span className="fill">น้ำ{t === now ? 'ตอนนี้' : 'เวลานั้น'}</span>
        {wave && (wave.start <= t || !blind) && <span className="dash">{t < wave.peakT ? 'จะขึ้นถึง' : 'เคยขึ้นถึง'} ({day(wave.peakT)}{about(wave.peakT)} น.)</span>}
      </p>
      <ol className="levels" style={{ '--ten': `${1320 / full}px` } as CSSProperties}>
        {rows.map(({ p, cm, inside, next, goal }, i) => {
          const pooled = !cm && left[p.name] === POOLED
          const peak = goal && cmText(goal.cm, rough, isLater(goal.peakT, now))
          /** รอบนี้น้ำไม่ถึง ใช้ถังเตี้ย ขีด 10 ซม. ยังตรงกับถังอื่น */
          const short = !cm && !goal && !pooled
          /** น้ำสูงสุดของรอบนี้ห่างจากพื้นไม่เกินที่พยากรณ์คลาดได้ */
          const near = wave && shortOf(p, wave, limit) < offCm(rough, isLater(wave.peakT, now))
          return (
            <li key={p.name} className={cm ? 'wet' : undefined}>
              <button type="button" onClick={() => onPick(i)}>
                <b>{i + 1}. {p.name.replace(/ (?=\d)/g, '\u00a0')}</b>
                <strong>{cm ? <>{cmText(cm, rough, isLater(t, now))}<small> ซม.</small></> : left[p.name] ?? (depth > gate(p) ? 'เปียกพื้น' : 'แห้ง')}</strong>
                <i className={short ? 'short' : undefined}>
                  <s className={pooled ? 'still' : undefined} style={{ height: pct(cm || (pooled ? held(p) : 0)) }} />
                  {goal && <u className={goal.cm > full * 0.76 ? 'under' : undefined} style={{ bottom: pct(goal.cm) }}><em><span className="sr">{t < goal.peakT ? 'จะขึ้นถึง' : 'เคยขึ้นถึง'} </span>{peak}</em></u>}
                </i>
                <span>{inside ? `ลด ${about(inside.end)}` : blind ? 'ยังบอกไม่ได้' : goal ? `${day(goal.start) || 'เข้า '}${about(goal.start)}` : next ? relDay(next.start, now) : near ? 'อาจถึง' : 'น้ำไม่ถึง'}</span>
              </button>
            </li>
          )
        })}
      </ol>
      <p className="fine">เรียงตามลำดับที่น้ำเข้า ข้อ 1 ท่วมก่อน ถังทุกใบสูง {full} ซม. เท่ากัน แตะที่จุดเพื่อดูทุกช่วงเวลาของจุดนั้น</p>
    </>
  )
}
