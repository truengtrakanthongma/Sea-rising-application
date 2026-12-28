import { useMemo, useState } from 'react'
import { about, clock, DAY, dayFull, DOW_SHORT, extremes, hourOf, metres, monthName, monthStart, spansAbove, startOfDay, thaiDate, thaiDow } from './engine.ts'
import { firstLevel, isLater, known, LOW_ONLY, schoolSeries, versus, type View, windCould, WIND_MAX } from './forecast.ts'
import PlaceTimes from './PlaceTimes.tsx'
import { Sky } from './Scene.tsx'
import { EVENT } from './school.ts'
import { depthCm, highest, riskOf, wordOf } from './status.ts'
import WaterView from './WaterView.tsx'

export default function CalendarTab(v: View) {
  const { now, wind, rain, gauge, limit, lag, places, rough } = v
  const [add, setAdd] = useState(0)
  const today = startOfDay(now)
  const [picked, setPicked] = useState(today)
  const start = monthStart(now, add)
  const end = monthStart(now, add + 1)

  const { pts, days } = useMemo(() => {
    const pts = schoolSeries({ wind, rain, gauge, lag }, start - DAY, end + DAY)
    const turns = extremes(pts)
    const lowest = firstLevel({ limit, places })
    const waves = spansAbove(pts, lowest)
    const days = Array.from({ length: Math.round((end - start) / DAY) }, (_, i) => {
      const d = start + i * DAY
      const of = turns.filter((x) => x.t >= d && x.t < d + DAY)
      /** รอบที่น้ำสูงที่สุดของวัน */
      const wave = waves.filter((s) => s.peakT >= d && s.peakT < d + DAY).sort((a, b) => b.peak - a.peak)[0]
      const flood = wave?.peak > limit ? wave : undefined
      const top = highest(of)
      const vague = top !== null && top.t > today && windCould(top, { wind, limit, lag })
      /** ผ่านไปแล้วและไม่มีข้อมูลลมของวันนั้น บอกความลึกไม่ได้ */
      const lost = top !== null && top.t < today && top.level > limit - WIND_MAX && !known(top.t, { wind, lag })
      const risk = top ? riskOf(top.level, limit, lowest) : 'ok'
      return {
        d, turns: of, flood: lost ? undefined : flood, wave: lost ? undefined : wave, vague, lost,
        risk: risk === 'ok' && (wave || vague) ? 'watch' : risk,
        word: !top ? 'น้ำนิ่ง ขึ้นลงน้อยมาก' : lost ? 'ไม่มีข้อมูลลมของวันนั้น' : vague ? 'อาจถึงโรงเรียนถ้าลมแรง' : wave && !flood ? LOW_ONLY : wordOf(top.level, limit, lowest),
      }
    })
    return { pts, days }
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
            {day.d !== EVENT.day && <p>น้ำ{day.flood.peakT > now && 'จะ'}{versus(day.flood.peak)}</p>}
          </>
        )}
        {day.wave && !(day.vague && !day.flood) && <PlaceTimes {...{ now, pts, limit, places, rough }} blind={!wind} wave={day.wave} />}
        {day.lost && <p>ลมทำให้น้ำสูงขึ้นได้ถึง {Math.round(WIND_MAX * 100)} ซม. แอปจึงบอกความลึกของวันนั้นไม่ได้</p>}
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
