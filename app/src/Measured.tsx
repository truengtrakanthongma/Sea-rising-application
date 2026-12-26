import { clock, startOfDay, type Surge } from './engine.ts'
import { atSchool, type Gauge, GAUGE, gaugeFix, moving, reading } from './gauge.ts'
import { MAIN } from './school.ts'

type Props = { now: number; gauge: Gauge | null; wind: Surge | null; limit: number; lag: number; state: string }

/** น้ำจริงจากเครื่องวัดที่ใกล้และขึ้นลงพร้อมกับโรงเรียน */
export default function Measured({ now, gauge, wind, limit, lag, state }: Props) {
  if (!gauge) return <p>{state === 'error' ? 'ตอนนี้ดึงค่าจากเครื่องวัดไม่ได้ จะลองใหม่ให้เอง ระหว่างนี้ตัวเลขมาจากการคำนวณอย่างเดียว' : 'กำลังดึงค่าจากเครื่องวัด'}</p>
  const { last, top, prev, speed, odd } = reading(gauge, wind)
  const real = atSchool(gauge, lag)
  const yard = Math.round((real[real.length - 1].level - limit) * 100)
  const fix = Math.round(gaugeFix(gauge, wind, lag)(real[real.length - 1].t) * 100)
  const more = prev ? Math.round((top.level - prev.level) * 100) : 0
  const ago = Math.max(1, Math.round((now - last.t) / 60_000))
  return (
    <>
      <p className="gauge"><strong>{last.level.toFixed(2)}<small>ม.</small></strong><b>{moving(speed)}</b></p>
      <p className="fine">{GAUGE.name} อ.สวี วัดเมื่อ {clock(last.t)} น. {ago < 120 ? `(${ago} นาทีก่อน)` : 'หลังจากนั้นเครื่องวัดยังไม่ส่งค่ามา'}</p>
      <dl>
        <div><dt>{startOfDay(top.t) === startOfDay(now) ? 'วันนี้' : 'เมื่อวาน'}วัดได้สูงสุด{prev && <small>{Math.abs(more) < 2 ? 'ใกล้เคียงกับวันก่อนหน้า' : `${more > 0 ? 'สูง' : 'ต่ำ'}กว่าวันก่อนหน้า ${Math.abs(more)} ซม.`}</small>}</dt><dd>{top.level.toFixed(2)} ม. เวลา {clock(top.t)} น.</dd></div>
        <div><dt>เทียบเป็นน้ำที่{MAIN}</dt><dd>{yard > 0 ? `ลึกราว ${yard} ซม.` : `ต่ำกว่าพื้น ${Math.max(1, -yard)} ซม.`}</dd></div>
        <div><dt>ต่างจากที่คำนวณไว้<small>ปรับตัวเลขทุกจุดตามนี้แล้ว</small></dt><dd>{fix ? `${fix > 0 ? '+' : '−'}${Math.abs(fix)} ซม.` : 'ตรงกัน'}</dd></div>
      </dl>
      {odd && <p>น้ำในคลองสูงกว่าที่ทะเลจะทำได้มาก อาจมีน้ำหลากจากต้นคลอง ให้ถามเทศบาลหรือ อบต.</p>}
    </>
  )
}
