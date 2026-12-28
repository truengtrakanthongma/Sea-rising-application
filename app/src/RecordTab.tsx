import { type FormEvent, useState } from 'react'
import { calibrate, clock, dayShort, ebbLag, type Entry, fromInput, MIN, riseLag, seaDuring, seaTime, surgeLevel } from './engine.ts'
import { held, peakLag, type View, withMain } from './forecast.ts'
import { gaugeFix } from './gauge.ts'
import { fetchPastSurge } from './noaa.ts'
import Places from './Places.tsx'
import { rainLift } from './rain.ts'
import { MAIN, MAIN_SAID } from './school.ts'
import { Child, K, Marks, Sky, Staff, Water } from './Scene.tsx'
import { BODY, COMMON_LEVEL } from './status.ts'
import { newId } from './useLocalStorage.ts'

type Props = View & {
  entries: Entry[]
  setEntries: (e: Entry[]) => void
  setLag: (n: number) => void
  setPlaces: (p: View['places']) => void
  fromShare: boolean
  onDone: () => void
  toast: (s: string) => void
}

const current = () => Date.now()
const sorted = (e: Entry[]) => [...e].sort((a, b) => b.t - a.t)

export default function RecordTab({ entries, setEntries, wind, rain, gauge, lag, setLag, places, setPlaces, fromShare, onDone, toast }: Props) {
  const spots = withMain(places)
  const [where, setWhere] = useState(MAIN)
  const [peak, setPeak] = useState(false)
  const [depth, setDepth] = useState(0)
  const [other, setOther] = useState(false)
  const [when, setWhen] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [doubt, setDoubt] = useState<{ entry: Entry; late: number } | null>(null)
  const [removed, setRemoved] = useState<Entry | null>(null)

  function commit(entry: Entry, late = lag) {
    if (late !== lag) setLag(late)
    setEntries(sorted([...entries, entry]))
    setDoubt(null)
    toast('บันทึกแล้ว แอปปรับคำเตือนให้แล้ว')
    onDone()
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (other && !when) return setError('เลือกวันและเวลาก่อน')
    const t = other ? fromInput(when) : current()
    if (t > current() + MIN) return setError('เวลานี้ยังมาไม่ถึง เลือกเวลาที่ผ่านมาแล้ว')
    const spot = spots.find((p) => p.name === where) ?? spots[0]
    // น้ำขังไม่บอกระดับน้ำข้างนอก
    if (held(spot) && depth <= held(spot)) return setError(`น้ำที่${spot.name} ต้องลึกเกิน ${held(spot)} ซม. ถ้าไม่เกินนี้อาจเป็นน้ำขัง ใช้คำนวณไม่ได้`)
    const late = peak ? peakLag(t, wind) : lag
    if (late === null) return setError('ช่วง 4 ชั่วโมงก่อนเวลานี้ทะเลไม่ได้ขึ้นสูงสุด ตรวจเวลาอีกครั้ง หรือเอาเครื่องหมายออก')
    setBusy(true)
    const sea = seaTime(t, late)
    const blown = (await fetchPastSurge(sea).catch(() => null)) ?? surgeLevel(sea, wind)
    setBusy(false)
    const entry: Entry = { id: newId(), t, depth: depth + spot.up, base: MAIN, note: spot.up ? `วัดที่${spot.name} ได้ ${depth} ซม.` : '', wind: blown, rain: Math.round(rainLift(rain, late)(t).mid * 10) / 10, gauge: Math.round(gaugeFix(gauge, wind, late)(t) * 1000) / 10 }
    // บันทึกผิดครั้งเดียวทำให้แอปเตือนผิดทุกวัน จึงถามก่อน
    if (calibrate([entry], late)!.level < COMMON_LEVEL) setDoubt({ entry, late })
    else commit(entry, late)
  }

  return (
    <>
      <section>
        <h1>บันทึกน้ำเข้าโรงเรียน</h1>
        <p><b>หลังน้ำลด</b> วัดคราบน้ำที่ขาม้านั่งสีฟ้า อาคาร 5 จากพื้นถึงคราบ แล้วใส่เวลาที่น้ำสูงสุด</p>
        <p><b>ตอนน้ำท่วม</b> ปักไม้หรือท่อไว้ก่อนที่{MAIN_SAID} ตรงที่กล้องวงจรปิดเห็น ทำเครื่องหมายทุก 5 ซม. จากพื้นดิน แล้วอ่านจากกล้อง ไม่ต้องลงน้ำ</p>
        <form onSubmit={save} noValidate>
          <fieldset>
            <legend>วัดที่ไหน</legend>
            <div className="ideas">
              {spots.map((p) => <button type="button" key={p.name} aria-pressed={where === p.name} onClick={() => setWhere(p.name)}>{p.name}</button>)}
            </div>
            {where === MAIN && <p>วัดจากพื้นดินหน้าอาคาร ไม่ใช่จากลานสีแดงหน้าห้อง</p>}
          </fieldset>
          <fieldset>
            <legend>น้ำสูงแค่ไหน</legend>
            <div className="measure">
            <div className="card"><Sky hour={10} /><svg viewBox="0 0 140 260" preserveAspectRatio="xMidYMax slice" role="img" aria-label={`ภาพน้ำลึก ${depth} เซนติเมตร เทียบกับนักเรียนสูง 120 เซนติเมตร`}>
              <g transform="translate(41 246)"><Staff /></g>
              <g transform="translate(90 246)"><Child /></g>
              <Water y={Math.max(4, 246 - depth * K)} width={140} glide />
              <g transform="translate(41 246)"><Marks /></g>
              <path d="M-2 246h144v16H-2z" fill="url(#g-ground)" /><path className="edge" d="M-2 246h144" />
            </svg></div>
            <div className="choices">
              {BODY.map((b) => (
                <button type="button" key={b.cm} aria-pressed={depth === b.cm} onClick={() => setDepth(b.cm)}>
                  <b>{b.label}</b>{b.cm} ซม.
                </button>
              ))}
            </div>
            </div>
            <div className="stepper">
              <button type="button" onClick={() => setDepth(Math.max(0, depth - 1))} aria-label="ลด 1 เซนติเมตร">−</button>
              <label>
                <input id="depth" inputMode="numeric" value={depth} style={{ width: `calc(${String(depth).length}ch + 6px)` }} onFocus={(e) => e.target.select()} onChange={(e) => setDepth(Math.min(300, Number(e.target.value.replace(/\D/g, ''))))} aria-label="ความลึกเป็นเซนติเมตร" />
                ซม.
              </label>
              <button type="button" onClick={() => setDepth(Math.min(300, depth + 1))} aria-label="เพิ่ม 1 เซนติเมตร">+</button>
            </div>
          </fieldset>
          <fieldset>
            <legend>เมื่อไหร่</legend>
            <div className="choices">
              <button type="button" aria-pressed={!other} onClick={() => setOther(false)}><b>ตอนนี้</b></button>
              <button type="button" aria-pressed={other} onClick={() => setOther(true)}><b>เวลาอื่น</b></button>
            </div>
            {other && <input id="when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} aria-label="วันและเวลาที่น้ำเข้า" />}
            <label className="check"><input type="checkbox" checked={peak} onChange={(e) => setPeak(e.target.checked)} /><span><b>เป็นตอนที่น้ำสูงสุด</b><small>แอปจะคิดให้เองว่าน้ำมาช้ากว่าทะเลกี่นาที</small></span></label>
          </fieldset>
          {error && <p className="error" role="alert">{error}</p>}
          {doubt ? (
            <div className="doubt" role="alert">
              <p><b>แน่ใจไหม</b> {dayShort(doubt.entry.t)} {clock(doubt.entry.t)} น. น้ำทะเลไม่ได้สูง ถ้าเป็นน้ำฝนไม่ต้องบันทึก เพราะแอปจะเตือนผิด</p>
              <button type="button" className="main" onClick={() => setDoubt(null)}>กลับไปแก้</button>
              <button type="button" onClick={() => commit(doubt.entry, doubt.late)}>เป็นน้ำทะเลจริง บันทึกเลย</button>
            </div>
          ) : (
            <button type="submit" className="main" disabled={busy}>{busy ? 'กำลังบันทึก…' : 'บันทึก'}</button>
          )}
        </form>
      </section>

      <Places places={places} setPlaces={setPlaces} />

      <section>
        <h2>ที่บันทึกไว้</h2>
        {!entries.length && <p>{fromShare ? 'ตอนนี้ใช้ข้อมูลจากลิงก์ที่มีคนส่งให้' : 'ยังไม่มี ตอนนี้ใช้ค่าที่กะจากภาพวันที่ 26 และ 27 ธ.ค.'}</p>}
        <ul className="log">
          {entries.map((e) => (
            <li key={e.id}>
              <span><b>{MAIN} {e.depth < 0 ? 'ยังแห้ง' : `ลึก ${e.depth} ซม.`}</b> {dayShort(e.t)} {clock(e.t)} น.{e.note && <small>{e.note}</small>}
                {seaDuring(e, lag) - e.depth / 100 < COMMON_LEVEL && <small>ตอนนั้นทะเลไม่สูง ถ้าเป็นน้ำฝนให้ลบออก</small>}
              </span>
              <button type="button" onClick={() => { setEntries(entries.filter((x) => x.id !== e.id)); setRemoved(e) }} aria-label={`ลบ ${dayShort(e.t)} ${clock(e.t)}`}>ลบ</button>
            </li>
          ))}
        </ul>
        {removed && <p className="undo">ลบแล้ว <button type="button" onClick={() => { setEntries(sorted([...entries, removed])); setRemoved(null) }}>เอากลับมา</button></p>}
        <details>
          <summary>น้ำมาช้าหรือเร็วกว่าที่แอปบอก</summary>
          <label>น้ำที่โรงเรียนสูงสุดช้ากว่าทะเลกี่นาที (ตอนขึ้นแอปใช้ {riseLag(lag)} ตอนลด {ebbLag(lag)} นาที)
            <input id="lag" inputMode="numeric" value={lag} onChange={(e) => setLag(Math.min(360, Number(e.target.value.replace(/\D/g, ''))))} />
          </label>
        </details>
      </section>
    </>
  )
}
