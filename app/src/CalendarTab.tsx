import { useMemo, useState } from 'react'
import { clock, DAY, dayFull, DOW_SHORT, extremes, hourOf, metres, monthName, monthStart, series, startOfDay, thaiDate, thaiDow } from './engine.ts'
import { schoolSpans, type View } from './forecast.ts'
import Scene, { Sky } from './Scene.tsx'
import { bodyWord, depthCm, highest, riskOf, wordOf } from './status.ts'

export default function CalendarTab({ now, wind, limit, lag, places }: View) {
  const [add, setAdd] = useState(0)
  const today = startOfDay(now)
  const [picked, setPicked] = useState(today)
  const start = monthStart(now, add)
  const end = monthStart(now, add + 1)

  const days = useMemo(() => {
    const pts = series(start - DAY, end + DAY, wind)
    const turns = extremes(pts)
    const floods = schoolSpans(pts, limit, lag)
    return Array.from({ length: Math.round((end - start) / DAY) }, (_, i) => {
      const d = start + i * DAY
      const of = turns.filter((x) => x.t >= d && x.t < d + DAY)
      return { d, top: highest(of), turns: of, flood: floods.find((s) => s.peakT >= d && s.peakT < d + DAY) }
    })
  }, [start, end, wind, limit, lag])

  function month(n: number) {
    setAdd(n)
    setPicked(n === 0 ? today : monthStart(now, n))
  }

  const day = days.find((x) => x.d === picked) ?? days[0]
  return (
    <section>
      <div className="pager">
        <button type="button" onClick={() => month(add - 1)} aria-label="เดือนก่อน">‹</button>
        <h1 aria-live="polite">{monthName(start)}</h1>
        <button type="button" onClick={() => month(add + 1)} aria-label="เดือนถัดไป">›</button>
      </div>
      <p className="key">
        {limit !== null && <span className="flood">น้ำเข้าโรงเรียน</span>}
        <span className="watch">{limit === null ? 'น้ำสูงมาก' : 'น้ำเกือบถึง'}</span>
        <span className="ok">{limit === null ? 'น้ำปกติหรือสูงเล็กน้อย' : 'น้ำไม่ถึง'}</span>
      </p>
      <div className="cal">
        {DOW_SHORT.map((d) => <span key={d}>{d}</span>)}
        {days.map(({ d, top }, i) => (
          <button
            type="button"
            key={d}
            className={`${top ? riskOf(top.level, limit) : 'ok'}${d === today ? ' today' : ''}`}
            aria-pressed={d === day.d}
            aria-label={`${dayFull(d)} ${top ? wordOf(top.level, limit) : 'น้ำนิ่ง'}`}
            style={i ? undefined : { gridColumnStart: thaiDow(d) + 1 }}
            onClick={() => setPicked(d)}
          >
            {thaiDate(d)}
          </button>
        ))}
      </div>
      <div className="day" aria-live="polite">
        <h2>{dayFull(day.d)}</h2>
        <p className="big">{day.top ? wordOf(day.top.level, limit) : 'น้ำนิ่ง ขึ้นลงน้อยมาก'}</p>
        {day.flood && limit !== null && <div className="card"><Sky hour={hourOf(day.flood.peakT)} /><Scene depth={depthCm(day.flood, limit)} places={places} hour={hourOf(day.flood.peakT)} /></div>}
        {day.flood && limit !== null && (
          <p>น้ำอยู่ในโรงเรียนประมาณ <b>{clock(day.flood.start)}–{clock(day.flood.end)} น.</b> ลึกประมาณ {depthCm(day.flood, limit)} ซม. ({bodyWord(depthCm(day.flood, limit))})</p>
        )}
        <ul className="turns">
          {day.turns.map((x) => (
            <li key={x.t}>
              <b>{clock(x.t)} น.</b>
              <span>{x.high ? 'น้ำขึ้นสูงสุด แล้วเริ่มลง' : 'น้ำลงต่ำสุด แล้วเริ่มขึ้น'}<small>ทะเลสูง {metres(x.level)} เมตร</small></span>
            </li>
          ))}
        </ul>
        {day.d > now + 7 * DAY && <p className="fine">ยังอีกหลายวัน ควรกลับมาดูอีกครั้งก่อนถึงวันจริง</p>}
      </div>
    </section>
  )
}
