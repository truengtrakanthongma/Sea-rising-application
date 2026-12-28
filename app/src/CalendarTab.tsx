import { type CSSProperties, useMemo, useState } from 'react'
import { about, DAY, dayFull, dayShort, DOW_SHORT, hourOf, metres, monthName, monthStart, round5, spansAbove, startOfDay, thaiDate, thaiDow } from './engine.ts'
import { firstLevel, isLater, known, LOW_ONLY, NO_WIND, schoolSeries, tideNear, tidesOf, versus, type View, windCould, WIND_MAX } from './forecast.ts'
import PlaceTimes from './PlaceTimes.tsx'
import Scene, { Sky } from './Scene.tsx'
import { EVENT, MAIN_SAID } from './school.ts'
import { riskOf, topOf, turnsOf, wordOf } from './status.ts'

const WIND_CM = Math.round(WIND_MAX * 100)
/** ความสูงของน้ำในช่องปฏิทิน (%) ช่องสูงเท่าช่วง 1.4–3.5 เมตร น้ำต่ำกว่า 2.3 เมตรวาดเท่ากันหมด ให้มีที่เขียนตัวเลข */
const fill = (level: number) => `${Math.min(100, Math.max(43, ((level - 1.4) / 2.1) * 100))}%`

export default function CalendarTab(v: View) {
  const { now, wind, rain, gauge, limit, lag, places, rough } = v
  const [add, setAdd] = useState(0)
  const today = startOfDay(now)
  const [picked, setPicked] = useState(today)
  const start = monthStart(now, add)
  const end = monthStart(now, add + 1)

  const { pts, days } = useMemo(() => {
    const pts = schoolSeries({ wind, rain, gauge, lag }, start - DAY, end + DAY)
    const turns = turnsOf(pts)
    const tides = tidesOf(pts, turns, { now: today, limit, places, rough })
    const lowest = firstLevel({ limit, places })
    const waves = spansAbove(pts, lowest)
    const days = Array.from({ length: Math.round((end - start) / DAY) }, (_, i) => {
      const d = start + i * DAY
      /** รอบที่น้ำสูงที่สุดของวัน */
      const wave = waves.filter((s) => s.peakT >= d && s.peakT < d + DAY).sort((a, b) => b.peak - a.peak)[0]
      const flood = wave?.peak > limit ? wave : undefined
      const top = topOf(pts, turns, d)
      /** ตัวเลขของวันนี้รวมลมแล้ว ถ้ายังไม่รวม น้ำจริงอาจสูงกว่านี้ได้ถึง WIND_MAX */
      const windy = known(top.t, { wind, lag })
      const vague = top.t > today && windCould(top, { wind, limit, lag })
      /** ผ่านไปแล้วและไม่มีข้อมูลลมของวันนั้น บอกความลึกไม่ได้ */
      const lost = top.t < today && top.level > limit - WIND_MAX && !windy
      const risk = riskOf(top.level, limit, lowest)
      return {
        d, top, windy, turns: turns.filter((x) => x.t >= d && x.t < d + DAY), steps: tideNear(tides, top.t).steps, flood: lost ? undefined : flood, wave: lost ? undefined : wave, vague,
        risk: risk === 'ok' && (wave || vague) ? 'watch' : risk,
        word: lost ? 'ไม่มีข้อมูลลมของวันนั้น' : vague ? 'อาจถึงโรงเรียนถ้าลมแรง' : wave && !flood ? LOW_ONLY : wordOf(top.level, limit, lowest),
      }
    })
    return { pts, days }
  }, [start, end, today, wind, rain, gauge, limit, lag, places, rough])

  function month(n: number) {
    setAdd(n)
    setPicked(n === 0 ? today : monthStart(now, n))
  }

  const day = days.find((x) => x.d === picked) ?? days[0]
  const crest = days.reduce((a, b) => (b.top.level > a.top.level ? b : a))
  const { top } = day
  const depth = (top.level - limit) * 100
  return (
    <section>
      <div className="pager">
        <button type="button" onClick={() => month(add - 1)} aria-label="เดือนก่อน">‹</button>
        <h1 aria-live="polite">{monthName(start)}</h1>
        <button type="button" onClick={() => month(add + 1)} aria-label="เดือนถัดไป">›</button>
      </div>
      <div className="crown" aria-live="polite">
        <p>ระดับน้ำสูงสุด {dayFull(day.d)}</p>
        <p className="huge">{metres(top.level)}<small>เมตร</small></p>
        <p>ราว {about(top.t)} น. <b className={day.risk}>{day.word}</b></p>
      </div>
      <div className="cal" style={{ '--floor': fill(limit) } as CSSProperties}>
        {DOW_SHORT.map((d) => <span key={d}>{d}</span>)}
        {days.map(({ d, risk, word, top, windy }, i) => (
          <button
            type="button"
            key={d}
            className={`${risk}${d === today ? ' today' : ''}`}
            aria-pressed={d === day.d}
            aria-label={`${dayFull(d)} ${word} ระดับน้ำสูงสุด ${metres(top.level)} เมตร${windy ? '' : ' ยังไม่รวมลม'}`}
            style={i ? undefined : { gridColumnStart: thaiDow(d) + 1 }}
            onClick={() => setPicked(d)}
          >
            <b>{thaiDate(d)}</b>
            <i>{!windy && <u style={{ height: fill(top.level + WIND_MAX) }} />}<s style={{ height: fill(top.level) }} /><em>{metres(top.level)}</em></i>
          </button>
        ))}
      </div>
      <p className="key">
        <span className="flood">น้ำเข้าโรงเรียน</span>
        <span className="watch">ต้องระวัง</span>
        <span className="ok">น้ำไม่ถึง</span>
      </p>
      <p className="fine">ตัวเลขคือระดับน้ำสูงสุดของวันเป็นเมตร เส้นประคือพื้น{MAIN_SAID} ({metres(limit)}){days.some((x) => !x.windy) && ' สีจางเหนือน้ำคือส่วนที่ลมอาจดันเพิ่ม เพราะไม่มีข้อมูลลมของวันนั้น'}</p>
      <p className="most">เดือนนี้สูงสุด <b>{metres(crest.top.level)} เมตร</b> <span>{dayShort(crest.d)}</span> {!crest.windy && <span>ยังไม่รวมลม</span>}</p>
      <div className="picked">
        <h2>{dayFull(day.d)}</h2>
        <div className="card"><Sky hour={hourOf(top.t)} /><Scene {...{ depth, places, rough }} later={isLater(top.t, now)} label={`สูงสุด ${about(top.t)}`} calm={!day.windy} peak={day.windy ? null : { cm: depth + WIND_CM, text: 'ถ้าลมแรง' }} hour={hourOf(top.t)} /></div>
        <ol className="steps">
          {day.steps.map((s) => <li key={s.text}><b>{about(s.t)}</b>{s.short}{startOfDay(round5(s.t)) !== day.d && <small>{dayShort(round5(s.t))}</small>}</li>)}
        </ol>
        <p>น้ำสูงสุด{depth > 0.5 ? 'สูง' : 'ต่ำ'}กว่าพื้น{MAIN_SAID} อยู่ {Math.max(1, Math.round(Math.abs(depth)))} ซม.</p>
        {!day.windy && <p>ตัวเลขนี้ยังไม่รวมลม ลมแรงดันน้ำขึ้นได้อีกถึง {WIND_CM} ซม. {day.d < today ? 'แอปไม่มีข้อมูลลมของวันนั้น จึงบอกความลึกจริงไม่ได้' : !wind ? NO_WIND : 'พยากรณ์ลมมีล่วงหน้าราว 7 วัน กลับมาดูอีกครั้งก่อนถึงวันนั้น'}</p>}
        {day.flood && day.d !== EVENT.day && <p>น้ำ{day.flood.peakT > now && 'จะ'}{versus(day.flood.peak)}</p>}
        <ul className="turns">
          {day.turns.map((x) => (
            <li key={x.t}>
              <b>{about(x.t)} น.</b>
              <span>{x.high ? 'น้ำขึ้นสูงสุด แล้วเริ่มลง' : 'น้ำลงต่ำสุด แล้วเริ่มขึ้น'}<small>ระดับ {metres(x.level)} เมตร</small></span>
            </li>
          ))}
        </ul>
        {day.wave && !(day.vague && !day.flood) && (
          <>
            <h2>ทุกช่วงเวลา ทุกจุด</h2>
            <PlaceTimes {...{ now, pts, limit, places, rough }} blind={!wind} wave={day.wave} />
          </>
        )}
      </div>
    </section>
  )
}
