import { about, DAY, type Point, relDay } from './engine.ts'
import { cmText, deepAt, doorText, gate, heldText, isLater, NO_WIND, type Place, POOLED, wetSpans, withMain } from './forecast.ts'
import { MAIN, MAIN_PATH } from './school.ts'

/** เต็มแถบ = กี่ ซม. */
const FULL = 40
const pct = (cm: number) => `${Math.min(100, (cm / FULL) * 100)}%`

type Props = {
  now: number
  pts: Point[]
  limit: number
  places: Place[]
  rough: boolean
  /** ความลึกที่จุดหลักตอนที่กำลังดู (ซม.) */
  depth: number
  /** กำลังดูวันต่อ ๆ ไป */
  later: boolean
  /** สถานะของจุดที่น้ำเพิ่งลดไป */
  left: Record<string, string>
  /** ยังไม่มีข้อมูลลม จึงบอกไม่ได้ว่ารอบหน้าน้ำไม่ถึง */
  blind: boolean
}

/** ระดับน้ำทุกจุดในโรงเรียนตอนที่กำลังดู เรียงตามลำดับที่น้ำเข้า พร้อมรอบที่กำลังจะมา */
export default function Levels({ now, pts, limit, places, rough, depth, later, left, blind }: Props) {
  return (
    <>
      <p>เรียงตามลำดับที่น้ำเข้า ข้อ 1 ท่วมก่อน {MAIN} นับจากพื้นดิน ทางเดินกระเบื้องสูงกว่านั้นราว {MAIN_PATH} ซม.</p>
      <ol className="levels">
        {withMain(places).map((p, i) => {
          const cm = deepAt(p, depth)
          const spans = wetSpans(pts, limit, p)
          const inside = spans.find((s) => s.start <= now && s.end > now)
          const next = spans.find((s) => s.start > now && s.start < now + 7 * DAY)
          /** น้ำกำลังท่วมและยังไม่ถึงจุดสูงสุด */
          const rising = inside && inside.peakT > now ? inside : null
          const goal = rising ?? (blind ? null : next)
          const trapped = heldText(p)
          return (
            <li key={p.name} className={cm ? 'wet' : ''}>
              <b>{i + 1}. {p.name}</b>
              <strong>{cm ? <>{cmText(cm, rough, later)}<small>ซม.</small></> : left[p.name] ?? (depth > gate(p) ? 'แค่เปียกพื้น' : 'แห้ง')}</strong>
              <i><s style={{ width: pct(cm) }} />{goal && <u style={{ left: pct(goal.cm) }} />}</i>
              {inside ? <span>{rising && `จะลึกสุด ${cmText(rising.cm, rough)} ซม. ราว ${about(rising.peakT)} น. ${doorText(p, rising.cm, rough)} `}น้ำจะลดราว {about(inside.end)} น.{trapped && ` แต่${trapped}`}</span> : left[p.name] === POOLED && <span>{p.rim ? `น้ำข้างนอกลดแล้ว ถ้ายังไม่ได้สูบออก น่าจะขังราว ${p.rim} ซม.` : 'น้ำข้างนอกลดแล้ว แต่พื้นยังมีน้ำตื้น ๆ ต้องกวาดออก'}</span>}
              <span>{blind ? (next ? `${relDay(next.start, now)}น้ำน่าจะเข้า แต่บอกความลึกไม่ได้ เพราะยังไม่มีข้อมูลลม` : `รอบหน้า${NO_WIND}`)
                : next ? `${relDay(next.start, now)} ${about(next.start)}–${about(next.end)} น. ลึกสุด ${cmText(next.cm, rough, isLater(next.start, now))} ซม. ${doorText(p, next.cm, rough, isLater(next.start, now))}` : `7 วันนี้น้ำไม่น่าถึง${inside ? 'อีก' : ''}`}</span>
            </li>
          )
        })}
      </ol>
      <p className="fine">แถบฟ้าคือน้ำที่เวลานี้ ขีดแดงคือจุดที่น้ำจะขึ้นถึงในรอบหน้า เต็มแถบคือ {FULL} ซม.</p>
    </>
  )
}
