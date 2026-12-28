import { type CSSProperties, useState } from 'react'
import { about, DAY, HOUR, type Point, relDay, type Span, startOfDay } from './engine.ts'
import { cmText, deepAt, doorText, gate, held, heldText, isLater, NO_WIND, type Place, POOLED, wetSpans, withMain } from './forecast.ts'
import { MAIN, MAIN_PATH } from './school.ts'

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
}

/** ถังน้ำของทุกจุด สเกลเดียวกันทุกถัง เรียงตามลำดับที่น้ำเข้า แตะแล้วเห็นรายละเอียดใต้แถวนั้น */
export default function Levels({ now, t, pts, limit, places, rough, depth, left, blind, wave }: Props) {
  const [open, setOpen] = useState('')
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
        {rows.flatMap(({ p, cm, inside, next, goal }, i) => {
          const pooled = !cm && left[p.name] === POOLED
          const peak = goal && cmText(goal.cm, rough, isLater(goal.peakT, now))
          const isOpen = open === p.name
          /** รอบนี้น้ำไม่ถึง ใช้ถังเตี้ย ขีด 10 ซม. ยังตรงกับถังอื่น */
          const short = !cm && !goal && !pooled
          const trapped = heldText(p)
          return [
            <li key={p.name} className={cm ? 'wet' : undefined}>
              <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? '' : p.name)}>
                <b>{i + 1}. {p.name.replace(/ (?=\d)/g, '\u00a0')}</b>
                <strong>{cm ? <>{cmText(cm, rough, isLater(t, now))}<small> ซม.</small></> : left[p.name] ?? (depth > gate(p) ? 'เปียกพื้น' : 'แห้ง')}</strong>
                <i className={short ? 'short' : undefined}>
                  <s className={pooled ? 'still' : undefined} style={{ height: pct(cm || (pooled ? held(p) : 0)) }} />
                  {goal && <u className={goal.cm > full * 0.76 ? 'under' : undefined} style={{ bottom: pct(goal.cm) }}><em><span className="sr">{t < goal.peakT ? 'จะขึ้นถึง' : 'เคยขึ้นถึง'} </span>{peak}</em></u>}
                </i>
                <span>{inside ? `ลด ${about(inside.end)}` : blind ? 'ยังบอกไม่ได้' : goal ? `${day(goal.start) || 'เข้า '}${about(goal.start)}` : next ? relDay(next.start, now) : 'น้ำไม่ถึง'}</span>
              </button>
            </li>,
            isOpen && (
              <li key={`${p.name}+`} className="more">
                <h3>{p.name}</h3>
                <p>{p.name === MAIN ? `นับจากพื้นดิน ลานสีแดงหน้าห้องสูงกว่านั้นราว ${MAIN_PATH} ซม.` : `พื้น${p.up < 0 ? 'ต่ำ' : 'สูง'}กว่า${MAIN} ราว ${Math.abs(p.up)} ซม.${p.rim ? ` มีสันกั้นสูง ${p.rim} ซม. น้ำต้องล้นสันก่อนจึงเข้า` : ''}`}</p>
                {inside && <p>น้ำเข้าราว {about(inside.start)} น. ลึกสุดราว {about(inside.peakT)} น. <b>{cmText(inside.cm, rough, isLater(inside.peakT, now))} ซม.</b> {doorText(p, inside.cm, rough, isLater(inside.peakT, now))} แล้วลดราว {about(inside.end)} น.{trapped && ` แต่${trapped}`}</p>}
                {pooled && !inside && <p>{p.rim ? `น้ำข้างนอกลดแล้ว ถ้ายังไม่ได้สูบออก น่าจะขังราว ${p.rim} ซม.` : 'น้ำข้างนอกลดแล้ว แต่พื้นยังมีน้ำตื้น ๆ ต้องกวาดออก'}</p>}
                <p>{blind ? (next ? `${relDay(next.start, now)}น้ำน่าจะเข้า แต่บอกความลึกไม่ได้ เพราะยังไม่มีข้อมูลลม` : `รอบหน้า${NO_WIND}`)
                  : next ? <>{inside && 'รอบหน้า '}{relDay(next.start, now)} น้ำเข้าราว {about(next.start)} น. ลึกสุดราว {about(next.peakT)} น. <b>{cmText(next.cm, rough, isLater(next.peakT, now))} ซม.</b> {doorText(p, next.cm, rough, isLater(next.peakT, now))} แล้วลดราว {about(next.end)} น.{trapped && ` แต่${trapped}`}</> : `7 วันนี้น้ำไม่น่าถึง${inside ? 'อีก' : ''}`}</p>
              </li>
            ),
          ]
        })}
      </ol>
      <p className="fine">เรียงตามลำดับที่น้ำเข้า ข้อ 1 ท่วมก่อน ถังทุกใบสูง {full} ซม. เท่ากัน แตะที่จุดเพื่อดูรายละเอียด</p>
    </>
  )
}
