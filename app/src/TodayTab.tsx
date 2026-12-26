import { useMemo, useState } from 'react'
import { clock, DAY, DOW_SHORT, HOUR, hourOf, metres, MIN, relDay, thaiDate, thaiDow } from './engine.ts'
import { compute, lasting, type View } from './forecast.ts'
import Scene, { SeaScene, Sky } from './Scene.tsx'
import { highest, riskOf, wordOf } from './status.ts'
import TimeSlider from './TimeSlider.tsx'

/** ความสูงของแท่ง 7 วัน เทียบกับระดับทะเล 0–3.6 เมตร */
const pct = (level: number) => Math.min(100, Math.max(0, (level / 3.6) * 100))

export default function TodayTab(v: View & { windState: 'loading' | 'ok' | 'error'; onRecord: () => void }) {
  const { now, wind, limit, lag, places } = v
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const { today, pts, turns, floods, risk, title, detail, steps, spots, legs } = useMemo(() => compute(v), [now, wind, limit, lag, places])
  /** เวลาที่กำลังดูในภาพ null = ตอนนี้ */
  const [picked, setPicked] = useState<number | null>(null)
  const [drag, setDrag] = useState(false)

  // เส้นเวลาครอบวันนี้ พรุ่งนี้ และทุกขั้นของคำตอบ · เวลาในภาพคือเวลาที่โรงเรียน จึงเลื่อนตาม lag
  const end = Math.max(today + 2 * DAY, steps[steps.length - 1].t + HOUR)
  const start = Math.min(today, steps[0].t - HOUR)
  const local = useMemo(() => pts.map((p) => ({ ...p, t: p.t + lag * MIN })).filter((p) => p.t >= start && p.t <= end), [pts, lag, start, end])

  const t = Math.min(local[local.length - 1].t, Math.max(local[0].t, picked ?? now))
  const i = Math.min(local.length - 2, Math.max(0, local.findIndex((p) => p.t > t) - 1))
  const [a, b] = [local[i], local[i + 1]]
  const level = a.level + ((b.level - a.level) * Math.min(1, (t - a.t) / (b.t - a.t)))
  // ใกล้จุดสูงสุดหรือต่ำสุด น้ำเปลี่ยนไม่ถึง 5 ซม. ต่อชั่วโมง ตาคนมองไม่เห็นว่าขึ้นหรือลง
  const slope = b.level - a.level
  const moving = Math.abs(slope) < 0.008 ? 'น้ำทรงตัว' : slope > 0 ? 'น้ำกำลังขึ้น' : 'น้ำกำลังลง'
  const depth = limit === null ? 0 : (level - limit) * 100
  const hour = hourOf(t)
  const turn = turns.find((x) => x.t > t)
  const waiting = v.windState === 'loading' && !wind

  function pick(to: number | null, dragging: boolean) {
    setDrag(dragging)
    setPicked(to)
  }

  const days = Array.from({ length: 7 }, (_, n) => {
    const d = today + n * DAY
    return { d, top: highest(turns.filter((x) => x.t >= d && x.t < d + DAY)), flood: floods.find((s) => s.peakT >= d && s.peakT < d + DAY) }
  })

  return (
    <>
      <div className="stage">
        <Sky hour={hour} />
        <section className={`notice ${risk}`}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={risk === 'ok' ? 'M5 12.500l4.500 4.500L19 7.500' : 'M12 4L2.500 20h19zM12 10v4.500M12 17.300v.2'} /></svg>
          <div>
            <h1>{title}</h1>
            <p>{waiting ? 'รอสักครู่ กำลังคิดผลของลม ตัวเลขยังเปลี่ยนได้' : detail}</p>
          </div>
        </section>
        <div className="readout" aria-live="polite">
          <p>{picked === null ? 'ตอนนี้' : relDay(t, now)} {clock(t)} น.</p>
          {limit === null
            ? <p className="huge">{metres(level)}<small>เมตร</small></p>
            : depth > 0.5 ? <p className="huge">{Math.round(depth)}<small>ซม.</small></p> : <p className="huge word">น้ำยังไม่เข้า</p>}
          <p>{limit === null ? 'ระดับน้ำทะเล' : depth > 0.5 ? 'ลึกที่จุดหลัก' : `ต่ำกว่าพื้น ${Math.max(1, Math.round(-depth))} ซม.`}</p>
          {turn && <p className="until">{moving}{Math.abs(slope) < 0.008 ? ` แล้วจะ${turn.high ? 'ขึ้น' : 'ลง'}` : ''}จนถึง {relDay(turn.t, now) === relDay(t, now) ? '' : `${relDay(turn.t, now)} `}{clock(turn.t)} น.</p>}
        </div>
        {limit === null
          ? <SeaScene level={level} high={turns.find((x) => x.t === steps[0].t)?.level ?? level} hour={hour} glide={!drag} />
          : <Scene depth={depth} places={places} hour={hour} glide={!drag} />}
      </div>

      <div className="sheet">
        <div className="times">
          <button type="button" aria-pressed={picked === null} onClick={() => pick(null, false)}><b>{clock(now)}</b>ตอนนี้</button>
          {steps.map((s) => (
            <button type="button" key={s.text} aria-pressed={picked === s.t} onClick={() => pick(s.t, false)}>
              <b>{clock(s.t)}</b>{s.short}<small>{relDay(s.t, now)}</small>
            </button>
          ))}
        </div>
        <TimeSlider pts={local} now={now} t={t} limit={limit} onPick={(x) => pick(x, true)} />
        <p className="hint">ลากนิ้วบนเส้น เพื่อดูน้ำเวลาอื่น</p>
      </div>

      {limit === null && (
        <section className="ask">
          <h2>น้ำเคยเข้าโรงเรียนไหม</h2>
          <p>บันทึกแค่ครั้งเดียว ภาพจะเปลี่ยนเป็นโรงเรียน และบอกได้ว่าน้ำจะเข้ากี่โมง ลึกแค่ไหน</p>
          <button type="button" className="main" onClick={v.onRecord}>บันทึกน้ำเข้าโรงเรียน</button>
        </section>
      )}

      {spots.length > 0 && (
        <section>
          <h2>น้ำรอบนี้ ถึงไหนบ้าง</h2>
          <ul className="spots">
            {spots.map((s) => (
              <li key={s.name}>
                <b>{s.name}</b>
                {s.wet ? <><span>{clock(s.wet.start)}–{clock(s.wet.end)} น.</span><strong>{s.wet.cm}<small>ซม.</small></strong></> : <span>น้ำไม่น่าถึง</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2>น้ำขึ้นเมื่อไหร่ ลงเมื่อไหร่</h2>
        <ol className="legs">
          {legs.map((l) => (
            <li key={l.from} className={l.up ? 'up' : 'down'}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={l.up ? 'M12 20V4M5.500 10.500 12 4l6.500 6.500' : 'M12 4v16M5.500 13.500 12 20l6.500-6.500'} /></svg>
              <div>
                <h3>{l.from <= now ? `ตอนนี้น้ำกำลัง${l.up ? 'ขึ้น' : 'ลง'}` : `น้ำ${l.up ? 'ขึ้น' : 'ลง'}`}</h3>
                <p>{l.up ? 'เริ่มขึ้น' : 'เริ่มลง'} {relDay(l.from, now)} <b>{clock(l.from)} น.</b></p>
                <p>{l.up ? 'ขึ้นสูงสุด' : 'ลงต่ำสุด'} {relDay(l.to, now)} <b>{clock(l.to)} น.</b></p>
                <p className="fine">{l.from <= now ? `อีก ${lasting(l.to - now)}` : `ใช้เวลา ${lasting(l.to - l.from)}`} {l.up ? 'สูงขึ้น' : 'ลดลง'}{l.from <= now ? 'รวม' : ''} {l.change.toFixed(1)} ม.</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h2>7 วันข้างหน้า</h2>
        <ul className="week">
          {days.map(({ d, top, flood }) => {
            const r = top ? riskOf(top.level, limit) : 'ok'
            const cm = flood && limit !== null ? Math.max(1, Math.round((flood.peak - limit) * 100)) : 0
            return (
              <li key={d} className={r} aria-label={`${relDay(d, now)} ${top ? `${wordOf(top.level, limit)} สูงสุด ${clock(top.t)} น.` : 'น้ำนิ่ง'}${cm ? ` ลึก ${cm} เซนติเมตร` : ''}`}>
                <em>{cm || (limit === null && top ? top.level.toFixed(1) : '')}</em>
                <div className="tank">
                  {top && <i style={{ height: `${pct(top.level)}%` }} />}
                  {limit !== null && <u style={{ bottom: `${pct(limit)}%` }} />}
                </div>
                <b>{d === today ? 'วันนี้' : `${DOW_SHORT[thaiDow(d)]} ${thaiDate(d)}`}</b>
                <span>{top ? clock(top.t) : '–'}</span>
              </li>
            )
          })}
        </ul>
        <p className="fine">{limit === null ? 'ตัวเลขบนแท่งคือระดับทะเลสูงสุด (เมตร)' : 'เส้นประคือพื้นโรงเรียน แท่งแดงคือวันที่น้ำเข้า ตัวเลขคือความลึก (ซม.)'} เวลาด้านล่างคือตอนน้ำทะเลสูงสุด</p>
      </section>

      <section className="about">
        <p>
          <b>ถ้าฝนตกหนักตอนน้ำขึ้น น้ำจะสูงกว่าที่บอก</b> เพราะแอปไม่ได้คิดน้ำฝนและน้ำหลาก ต้องการความช่วยเหลือโทร{' '}
          <a href="tel:1784">1784</a> (ปภ.)
        </p>
        {v.windState === 'error' && <p>ตอนนี้ดึงพยากรณ์ลมไม่ได้ น้ำจริงอาจต่างไปได้ราว 20 ซม.</p>}
        <details>
          <summary>ข้อมูลมาจากไหน</summary>
          <p>
            น้ำขึ้นน้ำลงคำนวณตามตารางน้ำสถานีเกาะมัตโพน พ.ศ. 2570 ของกรมอุทกศาสตร์ กองทัพเรือ บวกผลของลมจากพยากรณ์ NOAA
            ส่วนของลมยังไม่ได้เทียบกับน้ำจริงที่โรงเรียน ระดับเป็นเมตรเหนือระดับน้ำลงต่ำที่สุด ใช้ศูนย์เดียวกับตารางของกองทัพเรือ
          </p>
        </details>
      </section>
    </>
  )
}
