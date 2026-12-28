import { type FormEvent, useState } from 'react'
import { MAX_PLACES, MAX_UP, type Place, sortPlaces } from './forecast.ts'
import { MAIN, MAIN_SAID } from './school.ts'
import Scene, { Sky } from './Scene.tsx'

const IDEAS = ['โรงอาหาร', 'ห้องพักครู', 'สนามกีฬา']

/** จุดอื่นที่พื้นสูงหรือต่ำกว่าจุดหลัก */
export default function Places({ places, setPlaces }: { places: Place[]; setPlaces: (p: Place[]) => void }) {
  const [name, setName] = useState('')
  const [low, setLow] = useState(false)
  const [up, setUp] = useState('')
  const [error, setError] = useState('')

  function add(e: FormEvent) {
    e.preventDefault()
    const n = name.trim()
    if (!n) return setError('เลือกหรือพิมพ์ชื่อจุดก่อน')
    if (places.some((p) => p.name === n)) return setError('มีจุดนี้แล้ว')
    if (!up) return setError(`ใส่ก่อนว่าน้ำ${low ? 'ลึก' : 'ตื้น'}กว่า${MAIN}กี่เซนติเมตร`)
    if (Number(up) > MAX_UP) return setError(`ใส่ได้ไม่เกิน ${MAX_UP} ซม.`)
    setPlaces(sortPlaces([...places, { name: n, up: low ? 0 - Number(up) : Number(up) }]))
    setName('')
    setUp('')
    setError('')
  }

  return (
    <section>
      <h2>พื้นจุดอื่นในโรงเรียน</h2>
      <p>เทียบกับพื้น{MAIN_SAID} มีได้ {MAX_PLACES} จุด ถ้าเต็มแล้วให้ลบจุดเดิมก่อน</p>
      {places.length > 0 && <div className="card"><Sky hour={10} /><Scene depth={0} places={places} rough label="น้ำเสมอพื้น" /></div>}
      <ul className="log">
        {places.map((p) => (
          <li key={p.name}>
            <span><b>{p.name}</b><small>น้ำ{p.up < 0 ? 'ลึก' : 'ตื้น'}กว่า{MAIN_SAID} อยู่ {Math.abs(p.up)} ซม.{p.rim ? ` มีสันกั้นสูง ${p.rim} ซม.` : p.keep ? ' น้ำลดแล้วยังขังตื้น ๆ' : ''}</small></span>
            <button type="button" onClick={() => setPlaces(places.filter((x) => x !== p))} aria-label={`ลบ ${p.name}`}>ลบ</button>
          </li>
        ))}
      </ul>
      {places.length < MAX_PLACES && (
        <details>
          <summary>เพิ่มจุด</summary>
          <form onSubmit={add} noValidate>
            <fieldset>
              <legend>จุดไหน</legend>
              <div className="ideas">
                {IDEAS.filter((n) => !places.some((p) => p.name === n)).map((n) => (
                  <button type="button" key={n} aria-pressed={name === n} onClick={() => setName(n)}>{n}</button>
                ))}
              </div>
              <input id="place" maxLength={20} value={name} onChange={(e) => setName(e.target.value.replace(/[~|]/g, ''))} placeholder="หรือพิมพ์ชื่อเอง" aria-label="ชื่อจุด" />
            </fieldset>
            <fieldset>
              <legend>เทียบกับ{MAIN}</legend>
              <div className="choices">
                <button type="button" aria-pressed={!low} onClick={() => setLow(false)}><b>น้ำตื้นกว่า</b></button>
                <button type="button" aria-pressed={low} onClick={() => setLow(true)}><b>น้ำลึกกว่า</b></button>
              </div>
            </fieldset>
            <fieldset>
              <legend>{low ? 'ลึก' : 'ตื้น'}กว่ากี่ ซม.</legend>
              <p>วัดสองจุดเวลาใกล้กันแล้วลบกัน เช่น {MAIN_SAID} ลึก 25 จุดนี้ {low ? 35 : 5} ให้ใส่ {low ? 10 : 20}</p>
              <input id="up" inputMode="numeric" value={up} onChange={(e) => setUp(e.target.value.replace(/\D/g, '').slice(0, 3))} placeholder="เช่น 20" aria-label={`น้ำ${low ? 'ลึก' : 'ตื้น'}กว่า${MAIN}กี่เซนติเมตร`} />
            </fieldset>
            {error && <p className="error" role="alert">{error}</p>}
            <button type="submit" className="main">เพิ่มจุดนี้</button>
          </form>
        </details>
      )}
    </section>
  )
}
