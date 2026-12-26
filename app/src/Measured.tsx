import { clock, startOfDay, type Surge } from './engine.ts'
import { type Gauge, GAUGE, moving, reading } from './gauge.ts'

type Props = { now: number; gauge: Gauge | null; wind: Surge | null; state: string }

/** น้ำจริงจากเครื่องวัดที่ใกล้และขึ้นลงพร้อมกับโรงเรียน */
export default function Measured({ now, gauge, wind, state }: Props) {
  if (!gauge) return <p>{state === 'error' ? 'ตอนนี้ดึงค่าจากเครื่องวัดไม่ได้ จะลองใหม่ให้เอง ระหว่างนี้ตัวเลขมาจากการคำนวณอย่างเดียว' : 'กำลังดึงค่าจากเครื่องวัด'}</p>
  const { last, top, prev, speed, miss } = reading(gauge, wind)
  const more = prev ? Math.round((top.level - prev.level) * 100) : 0
  const ago = Math.max(1, Math.round((now - last.t) / 60_000))
  return (
    <>
      <p className="gauge"><strong>{last.level.toFixed(2)}<small>ม.</small></strong><b>{moving(speed)}</b></p>
      <p className="fine">{GAUGE.name} อ.สวี วัดเมื่อ {clock(last.t)} น. {ago < 120 ? `(${ago} นาทีก่อน)` : 'หลังจากนั้นเครื่องวัดยังไม่ส่งค่ามา'}</p>
      <dl>
        <div><dt>{startOfDay(top.t) === startOfDay(now) ? 'วันนี้' : 'เมื่อวาน'}วัดได้สูงสุด{prev && <small>{Math.abs(more) < 2 ? 'ใกล้เคียงกับวันก่อนหน้า' : `${more > 0 ? 'สูง' : 'ต่ำ'}กว่าวันก่อนหน้า ${Math.abs(more)} ซม.`}</small>}</dt><dd>{top.level.toFixed(2)} ม. เวลา {clock(top.t)} น.</dd></div>
        {miss !== null && <div><dt>ต่างจากที่คำนวณไว้{miss !== 0 && <small>{miss > 0 ? 'ปรับตัวเลขทุกจุดขึ้นให้แล้ว' : 'ไม่ปรับลง เผื่อไว้ก่อน เพราะคลองมักขึ้นช้ากว่าโรงเรียน'}</small>}</dt><dd>{miss ? `${miss > 0 ? 'สูงกว่า' : 'ต่ำกว่า'} ${Math.abs(miss)} ซม.` : 'ตรงกัน'}</dd></div>}
      </dl>
      {miss !== null && miss > 30 && <p>น้ำในคลองสูงกว่าที่ทะเลจะทำได้มาก อาจมีน้ำหลากจากต้นคลอง ให้ถามเทศบาลหรือ อบต.</p>}
    </>
  )
}
