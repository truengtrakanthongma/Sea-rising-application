import { useMemo, useState } from 'react'
import { about, clock, DAY, dayFull, DOW_SHORT, extremes, hourOf, metres, monthName, monthStart, startOfDay, thaiDate, thaiDow } from './engine.ts'
import { firstLevel, floodSpans, isLater, LOW_ONLY, lowFloods, placeFloods, schoolSeries, versus, type View, windCould, WIND_MAX, withMain } from './forecast.ts'
import { Sky } from './Scene.tsx'
import { EVENT } from './school.ts'
import Spots from './Spots.tsx'
import { depthCm, highest, riskOf, wordOf } from './status.ts'
import WaterView from './WaterView.tsx'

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
    const floods = floodSpans(pts, { limit, places })
    const lowest = firstLevel({ limit, places })
    return Array.from({ length: Math.round((end - start) / DAY) }, (_, i) => {
      const d = start + i * DAY
      const of = turns.filter((x) => x.t >= d && x.t < d + DAY)
      const flood = floods.find((s) => s.peakT >= d && s.peakT < d + DAY)
      const top = highest(of)
      const spots = flood ? placeFloods(pts, { limit, places: withMain(places) }, flood) : top && top.level > lowest ? lowFloods(pts, { limit, places }, d) : []
      const vague = top !== null && top.t > today && windCould(top, { wind, limit, lag })
      const risk = top ? riskOf(top.level, limit, lowest) : 'ok'
      return {
        d, turns: of, flood, spots, vague,
        risk: risk === 'ok' && (spots.length || vague) ? 'watch' : risk,
        word: !top ? 'น้ำนิ่ง ขึ้นลงน้อยมาก' : vague ? 'อาจถึงโรงเรียนถ้าลมแรง' : spots.length && !flood ? LOW_ONLY : wordOf(top.level, limit, lowest),
      }
    })
  }, [start, end, today, wind, rain, gauge, limit, lag, places])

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
        <span className="watch">ต้องระวัง</span>
        <span className="ok">น้ำไม่ถึง</span>
      </p>
      <div className="cal">
        {DOW_SHORT.map((d) => <span key={d}>{d}</span>)}
        {days.map(({ d, risk, word }, i) => (
          <button
            type="button"
            key={d}
            className={`${risk}${d === today ? ' today' : ''}`}
            aria-pressed={d === day.d}
            aria-label={`${dayFull(d)} ${word}`}
            style={i ? undefined : { gridColumnStart: thaiDow(d) + 1 }}
            onClick={() => setPicked(d)}
          >
            {thaiDate(d)}
          </button>
        ))}
      </div>
      <div className="day" aria-live="polite">
        <h2>{dayFull(day.d)}</h2>
        <p className="big">{day.word}</p>
        {day.flood && <div className="card"><Sky hour={hourOf(day.flood.peakT)} /><WaterView depth={depthCm(day.flood, limit)} {...{ places, rough }} later={isLater(day.flood.peakT, now)} label={`สูงสุด ${about(day.flood.peakT)} น.`} most={depthCm(day.flood, limit)} hour={hourOf(day.flood.peakT)} /></div>}
        {day.flood && (
          <>
            <p>น้ำเริ่มเข้า <b>{about(day.flood.start)} น.</b> สูงสุด <b>{about(day.flood.peakT)} น.</b> ลดหมด <b>{about(day.flood.end)} น.</b></p>
            {day.d !== EVENT.day && <p>น้ำจะ{versus(day.flood.peak)}</p>}
          </>
        )}
        {day.spots.length > 0 && !(day.vague && !day.flood) && <Spots spots={day.spots} rough={rough} now={now} blind={!wind} />}
        {day.vague && <p>ยังไม่มีพยากรณ์ลมของวันนั้น ลมมรสุมทำให้น้ำสูงขึ้นได้ถึง {Math.round(WIND_MAX * 100)} ซม. พยากรณ์ลมมีล่วงหน้าราว 7 วัน กลับมาดูอีกครั้งก่อนถึงวันนั้น</p>}
        <ul className="turns">
          {day.turns.map((x) => (
            <li key={x.t}>
              <b>{clock(x.t)} น.</b>
              <span>{x.high ? 'น้ำขึ้นสูงสุด แล้วเริ่มลง' : 'น้ำลงต่ำสุด แล้วเริ่มขึ้น'}<small>ระดับ {metres(x.level)} เมตร</small></span>
            </li>
          ))}
        </ul>
        {day.d > now + 7 * DAY && !day.vague && <p className="fine">ยังอีกหลายวัน ควรกลับมาดูอีกครั้งก่อนถึงวันจริง</p>}
      </div>
    </section>
  )
}
