import type { CSSProperties } from 'react'
import { about, clock, DAY, MIN, type Point, relDay, type Span } from './engine.ts'
import { cmText, doorText, fallsAt, heldText, isLater, lasting, NO_WIND, offCm, type Place, placeRound, wetSpans, withMain } from './forecast.ts'
import { MAIN, MAIN_SAID, MAIN_PATH } from './school.ts'

type Props = {
  now: number
  pts: Point[]
  limit: number
  places: Place[]
  rough: boolean
  /** ยังไม่มีข้อมูลลม จึงบอกไม่ได้ว่าน้ำไม่ถึง */
  blind: boolean
  /** น้ำรอบที่ดู */
  wave: Span
  /** มีรอบถัดไปใน 7 วัน ให้บอกของแต่ละจุดด้วย */
  ahead?: boolean
}

/** ทุกช่วงของน้ำรอบหนึ่งที่ทุกจุด: เข้า สูงสุด เริ่มลง แห้ง และความลึกทุกครึ่งชั่วโมง */
export default function PlaceTimes({ now, pts, limit, places, rough, blind, wave, ahead }: Props) {
  const later = isLater(wave.peakT, now)
  const falls = fallsAt(pts, wave)
  const rows = withMain(places).map((p) => ({ p, ...placeRound(pts, limit, p, wave) }))
  /** แท่งสูงเต็มที่คือกี่ ซม. เท่ากันทุกจุดจึงเทียบกันได้ */
  const full = Math.max(30, ...rows.flatMap((r) => r.slots.map((s) => s.cm)))

  return (
    <ol className="rounds">
      {rows.map(({ p, wet, short, slots, marks }, i) => {
        const near = short < offCm(rough, later)
        const next = ahead && wetSpans(pts, limit, p).find((s) => s.start > wave.end && s.start < now + 7 * DAY)
        const room = !blind && wet && doorText(p, wet.cm, rough, later)
        return (
          <li key={p.name} id={`place${i}`} tabIndex={-1} className={wet ? undefined : 'dry'}>
            <h3>{i + 1}. {p.name}</h3>
            {wet && (
              <>
                <dl className="four">
                  <div><dt>น้ำเข้า</dt><dd>{about(wet.start)}</dd></div>
                  <div><dt>สูงสุด</dt><dd>{about(wet.peakT)}</dd></div>
                  <div><dt>เริ่มลง</dt><dd>{about(Math.min(falls, wet.end))}</dd></div>
                  <div><dt>{p.rim ? 'ต่ำกว่าสัน' : p.keep ? 'ลดหมด' : 'แห้ง'}</dt><dd>{about(wet.end)}</dd></div>
                </dl>
                <ol className="bars" style={{ '--n': slots.length } as CSSProperties} aria-label={`ความลึกที่${p.name}ทุกครึ่งชั่วโมง`}>
                  {slots.map((s) => (
                    <li key={s.t} aria-current={Math.abs(now - s.t) < 15 * MIN ? 'time' : undefined}>
                      <b>{s.cm || '–'}</b>
                      <i className={s.still ? 'still' : undefined} style={{ height: `${(s.cm / full) * 60}px` }} />
                      <span><time>{clock(s.t)}</time></span>
                    </li>
                  ))}
                </ol>
                <p>ลึกสุด <b>{cmText(wet.cm, rough, later)} ซม.</b> ท่วมนาน {lasting(Math.round((wet.end - wet.start) / (10 * MIN)) * 10 * MIN)}</p>
                {marks.map((m) => <p key={m.label}>ลึกถึง{m.label} {m.end === null ? `ตั้งแต่ ${about(m.start)} น.` : `${about(m.start)}–${about(m.end)} น.`}</p>)}
                {room && <p>{room} {wet.cm < p.door! ? 'ต่ำ' : 'สูง'}กว่าพื้นห้องราว {Math.abs(p.door! - wet.cm)} ซม.</p>}
                {heldText(p) && <p>น้ำข้างนอกลดแล้วยัง{heldText(p)}</p>}
              </>
            )}
            {!wet && <p>{blind ? NO_WIND : `${near ? 'น้ำอาจถึง ที่คาดไว้ต่ำกว่า' : 'น้ำไม่น่าถึง ยังต่ำกว่า'}${p.rim ? 'สันกั้น' : 'พื้น'}ราว ${Math.max(1, Math.round(short))} ซม.`}</p>}
            {ahead && !blind && <p>{next ? `รอบหน้า ${relDay(next.start, now)} ${about(next.start)}–${about(next.end)} น. ลึกสุด ${cmText(next.cm, rough, isLater(next.peakT, now))} ซม.` : `7 วันข้างหน้าน้ำไม่น่าถึง${wet ? 'อีก' : ''}`}</p>}
            <p className="fine">{p.name === MAIN ? `นับจากพื้นดิน ลานสีแดงหน้าห้องสูงกว่านั้นราว ${MAIN_PATH} ซม.` : `พื้น${p.up < 0 ? 'ต่ำ' : 'สูง'}กว่า${MAIN_SAID} ราว ${Math.abs(p.up)} ซม.${p.rim ? ` มีสันกั้นสูง ${p.rim} ซม. น้ำต้องล้นสันก่อนจึงเข้า` : ''}`}</p>
          </li>
        )
      })}
    </ol>
  )
}
