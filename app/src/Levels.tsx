import { about, DAY, type Point, relDay } from './engine.ts'
import { cmText, deepAt, isLater, NO_WIND, type Place, wetSpans } from './forecast.ts'
import { MAIN } from './school.ts'

/** เต็มแถบ = กี่ ซม. */
const FULL = 40
const pct = (cm: number) => `${Math.min(100, (cm / FULL) * 100)}%`

type Props = {
  now: number
  pts: Point[]
  limit: number
  places: Place[]
  rough: boolean
  /** ความลึกที่ลานตอนที่กำลังดู (ซม.) */
  depth: number
  /** กำลังดูวันต่อ ๆ ไป */
  later: boolean
  pooled: string[]
  /** ยังไม่มีข้อมูลลม จึงบอกไม่ได้ว่ารอบหน้าน้ำไม่ถึง */
  blind: boolean
}

/** ระดับน้ำทุกจุดในโรงเรียนตอนที่กำลังดู เรียงจากพื้นต่ำไปสูง พร้อมรอบที่กำลังจะมา */
export default function Levels({ now, pts, limit, places, rough, depth, later, pooled, blind }: Props) {
  const all: Place[] = [{ name: MAIN, up: 0 }, ...places].sort((a, b) => a.up - b.up)
  return (
    <>
      <ul className="levels">
        {all.map((p) => {
          const cm = deepAt(p, depth)
          const spans = wetSpans(pts, limit, p)
          const inside = spans.find((s) => s.start <= now && s.end > now)
          const next = spans.find((s) => s.start > now && s.start < now + 7 * DAY)
          const trapped = p.rim ? `ขังราว ${p.rim} ซม. ต้องสูบออก` : ''
          return (
            <li key={p.name} className={cm ? 'wet' : ''}>
              <b>{p.name}</b>
              <strong>{cm ? <>{cmText(cm, rough, later)}<small>ซม.</small></> : pooled.includes(p.name) ? 'น้ำขัง' : 'แห้ง'}</strong>
              <i><s style={{ width: pct(cm) }} />{next && !blind && <u style={{ left: pct(next.cm) }} />}</i>
              {inside ? <span>น้ำจะลดราว {about(inside.end)} น.{trapped && ` แต่${trapped}`}</span> : pooled.includes(p.name) && <span>น้ำข้างนอกลดแล้ว แต่ยัง{trapped}</span>}
              <span>{blind ? (next ? `${relDay(next.start, now)}น้ำน่าจะเข้า แต่บอกความลึกไม่ได้ เพราะยังไม่มีข้อมูลลม` : `รอบหน้า${NO_WIND}`)
                : next ? `${relDay(next.start, now)} ${about(next.start)}–${about(next.end)} น. ลึกสุด ${cmText(next.cm, rough, isLater(next.start, now))} ซม.` : `7 วันนี้น้ำไม่น่าถึง${inside ? 'อีก' : ''}`}</span>
            </li>
          )
        })}
      </ul>
      <p className="fine">แถบฟ้าคือน้ำที่เวลานี้ ขีดแดงคือจุดที่น้ำจะขึ้นถึงในรอบหน้า เต็มแถบคือ {FULL} ซม.</p>
    </>
  )
}
