import { useMemo, useState } from 'react'
import { about, clock, DAY, dayFull, DOW_SHORT, extremes, hourOf, metres, monthName, monthStart, spansAbove, startOfDay, thaiDate, thaiDow } from './engine.ts'
import { cmText, isLater, placeFloods, schoolSeries, versus, type View } from './forecast.ts'
import Scene, { Sky } from './Scene.tsx'
import { EVENT, MAIN } from './school.ts'
import Spots from './Spots.tsx'
import { bodyWord, depthCm, highest, riskOf, wordOf } from './status.ts'

export default function CalendarTab(v: View) {
  const { now, wind, rain, gauge, limit, lag, places, rough } = v
  const [add, setAdd] = useState(0)
  const today = startOfDay(now)
  const [picked, setPicked] = useState(today)
  const start = monthStart(now, add)
  const end = monthStart(now, add + 1)

  const days = useMemo(() => {
    const pts = schoolSeries({ wind, rain, gauge, lag }, start - DAY, end + DAY)
    const turns = extremes(pts)
    const floods = spansAbove(pts, limit)
    return Array.from({ length: Math.round((end - start) / DAY) }, (_, i) => {
      const d = start + i * DAY
      const of = turns.filter((x) => x.t >= d && x.t < d + DAY)
      const flood = floods.find((s) => s.peakT >= d && s.peakT < d + DAY)
      return { d, top: highest(of), turns: of, flood, spots: placeFloods(pts, { limit, places }, flood ?? null) }
    })
  }, [start, end, wind, rain, gauge, limit, lag, places])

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
        <span className="flood">น้ำเข้าโรงเรียน</span>
        <span className="watch">น้ำเกือบถึง</span>
        <span className="ok">น้ำไม่ถึง</span>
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
        {day.flood && <div className="card"><Sky hour={hourOf(day.flood.peakT)} /><Scene depth={depthCm(day.flood, limit)} places={places} hour={hourOf(day.flood.peakT)} /></div>}
        {day.flood && (
          <>
            <p>{MAIN} มีน้ำราว <b>{about(day.flood.start)}–{about(day.flood.end)} น.</b> ลึกสุดราว {cmText(depthCm(day.flood, limit), rough, isLater(day.d, now))} ซม. ({bodyWord(depthCm(day.flood, limit))})</p>
            {day.d !== EVENT.day && <p>น้ำจะ{versus(day.flood.peak)}</p>}
            <Spots spots={day.spots} rough={rough} later={isLater(day.d, now)} blind={!wind} />
          </>
        )}
        <ul className="turns">
          {day.turns.map((x) => (
            <li key={x.t}>
              <b>{clock(x.t)} น.</b>
              <span>{x.high ? 'น้ำขึ้นสูงสุด แล้วเริ่มลง' : 'น้ำลงต่ำสุด แล้วเริ่มขึ้น'}<small>ระดับ {metres(x.level)} เมตร</small></span>
            </li>
          ))}
        </ul>
        {day.d > now + 7 * DAY && <p className="fine">ยังอีกหลายวัน ควรกลับมาดูอีกครั้งก่อนถึงวันจริง</p>}
      </div>
    </section>
  )
}
