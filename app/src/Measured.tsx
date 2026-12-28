import { clock, HOUR, relDay, startOfDay, type Surge } from './engine.ts'
import { type Gauge, moving, reading } from './gauge.ts'

type Props = { now: number; gauge: Gauge | null; wind: Surge | null; state: string }

/** เทียบน้ำทะเลจริงกับที่คำนวณ เครื่องวัดอยู่คนละที่กับโรงเรียน จึงบอกก่อนเสมอว่าใช้ทำอะไร */
export default function Measured({ now, gauge, wind, state }: Props) {
  const real = gauge && reading(gauge, wind)
  const more = real?.prev ? Math.round((real.top.level - real.prev.level) * 100) : 0
  return (
    <>
      <p>ตัวเลขของโรงเรียน<b>ไม่ได้วัดจากคลองสวี</b> แต่คำนวณจากตารางน้ำปากน้ำชุมพร ลม และฝน คลองสวีใช้ดูแค่ว่าทะเลจริงสูงกว่าที่คำนวณไหม ถ้าสูงกว่า แอปบวกเพิ่มให้ทุกจุด</p>
      {!real ? <p>{state === 'error' ? 'ตอนนี้ดึงค่าจากเครื่องวัดไม่ได้ จะลองใหม่ให้เอง ระหว่างนี้ตัวเลขมาจากการคำนวณอย่างเดียว' : 'กำลังดึงค่าจากเครื่องวัด'}</p> : (
        <dl>
          {real.miss && <div><dt>น้ำจริงเทียบกับที่คำนวณ<small>{startOfDay(real.miss.t) !== startOfDay(now) && `${relDay(real.miss.t, now)} `}{clock(real.miss.t)} น. {real.miss.cm > 0 ? 'บวกเพิ่มให้แล้ว' : real.miss.cm < 0 ? 'ปรับลงให้เฉพาะช่วงน้ำสูงสุดของรอบนี้' : ''}</small></dt><dd>{real.miss.cm ? `${real.miss.cm > 0 ? 'สูงกว่า' : 'ต่ำกว่า'} ${Math.abs(real.miss.cm)} ซม.` : 'ตรงกัน'}</dd></div>}
          <div><dt>คลองสวี {clock(real.last.t)} น.<small>{now - real.last.t < 2 * HOUR ? moving(real.speed) : state === 'error' ? 'หลังจากนั้นแอปดึงค่าไม่ได้ จะลองใหม่ให้เอง' : 'หลังจากนั้นยังไม่ส่งค่ามา'}</small></dt><dd>{real.last.level.toFixed(2)} ม.</dd></div>
          <div><dt>สูงสุด{startOfDay(real.top.t) === startOfDay(now) ? 'วันนี้' : 'เมื่อวาน'} {clock(real.top.t)} น.{real.prev && <small>{Math.abs(more) < 2 ? 'ใกล้เคียงกับวันก่อนหน้า' : `${more > 0 ? 'สูง' : 'ต่ำ'}กว่าวันก่อนหน้า ${Math.abs(more)} ซม.`}</small>}</dt><dd>{real.top.level.toFixed(2)} ม.</dd></div>
        </dl>
      )}
      {real?.miss && real.miss.cm > 30 && <p>น้ำที่คลองสวีสูงกว่าที่ทะเลจะทำได้มาก อาจเป็นน้ำหลากจากต้นคลอง แอปจึงบวกเพิ่มไม่เกิน 20 ซม. ให้ถามเทศบาลหรือ อบต. ว่าแถวโรงเรียนมีน้ำหลากไหม</p>}
      <details>
        <summary>ทำไมใช้คลองสวีซึ่งอยู่ไกล</summary>
        <p>ที่ปากน้ำชุมพรยังไม่พบเครื่องวัดที่เปิดค่าสดให้ดู เครื่องในตัวเมืองชุมพรอยู่ใกล้กว่า แต่ส่งค่าชั่วโมงละครั้งและขึ้นลงตามทะเลได้ไม่ดีเท่า คลองสวีห่างจากปากน้ำชุมพรราว 30 กม. และส่งค่าทุก 10 นาที</p>
        <p>ใช้เทียบได้เพราะทะเลแถบนี้ขึ้นลงไปด้วยกัน คลองสวีกับหลังสวนห่างกันราว 30 กม. แต่น้ำขึ้นสูงสุดแต่ละวันสูงต่ำตามกัน คลาดกันราว 3 ซม. (เทียบ 22 วัน)</p>
      </details>
    </>
  )
}
