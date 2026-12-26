import { useMemo } from 'react'
import Chart from './Chart.tsx'
import { clock, DAY, extremes, HOUR, levelAt, MIN, relDay, series } from './engine.ts'
import { compute, type View } from './forecast.ts'
import { highest, riskOf, wordOf } from './status.ts'

export default function TodayTab(v: View & { windState: 'loading' | 'ok' | 'error'; onRecord: () => void }) {
  const { now, wind, limit, lag } = v
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const { today, turns, floods, risk, title, steps } = useMemo(() => compute(v), [now, wind, limit, lag])
  const level = levelAt(now, wind)
  const rising = levelAt(now + 15 * MIN, wind) > levelAt(now - 15 * MIN, wind)

  const from = now - 4 * HOUR
  const pts = useMemo(() => series(from, from + 2 * DAY, wind), [from, wind])
  const marks = useMemo(() => extremes(series(from - 6 * HOUR, from + 2.25 * DAY, wind)), [from, wind])

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = today + i * DAY
    return { d, top: highest(turns.filter((x) => x.t >= d && x.t < d + DAY)), flood: floods.find((s) => s.peakT >= d && s.peakT < d + DAY) }
  })

  return (
    <>
      <section className={`answer ${risk}`}>
        <h1>{title}</h1>
        <ol>
          {steps.map((s) => (
            <li key={s.text} className={s.t < now ? 'past' : ''}>
              <time>{clock(s.t)} น.</time>
              <span><b>{s.text}</b> {relDay(s.t, now)}{s.note && <small>{s.note}</small>}</span>
            </li>
          ))}
        </ol>
        {v.windState === 'loading' && !wind
          ? <p><b>รอสักครู่ กำลังคิดผลของลม</b> ตัวเลขข้างบนยังเปลี่ยนได้</p>
          : <p>ตอนนี้น้ำ{rising ? 'กำลังขึ้น' : 'กำลังลง'}</p>}
      </section>

      {limit === null && (
        <section className="ask">
          <h2>น้ำเคยเข้าโรงเรียนไหม</h2>
          <p>บอกแอปแค่ครั้งเดียว ครั้งต่อไปแอปจะบอกเวลาที่น้ำเข้าโรงเรียนได้</p>
          <button type="button" className="main" onClick={v.onRecord}>บันทึกน้ำเข้าโรงเรียน</button>
        </section>
      )}

      <section className="sea">
        <h2>น้ำขึ้นลง 2 วันนี้</h2>
        <Chart pts={pts} marks={marks} now={now} nowLevel={level} limit={limit} />
      </section>

      <section>
        <h2>7 วันข้างหน้า</h2>
        <ul className="days">
          {days.map(({ d, top, flood }) => {
            const r = top ? riskOf(top.level, limit) : 'ok'
            return (
              <li key={d} className={r}>
                <b>{relDay(d, now)}</b>
                <span className="chip">{r === 'flood' ? 'น้ำเข้า' : top ? wordOf(top.level, limit) : 'น้ำนิ่ง'}</span>
                <span>{flood ? `${clock(flood.start)}–${clock(flood.end)} น.` : top ? `สูงสุด ${clock(top.t)} น.` : ''}</span>
              </li>
            )
          })}
        </ul>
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
