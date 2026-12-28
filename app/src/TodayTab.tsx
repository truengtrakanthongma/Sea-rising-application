import { type CSSProperties, Fragment, useMemo, useState } from 'react'
import { about, aboutDay, clock, DAY, dayShort, DOW_SHORT, dayTime, HOUR, hourOf, metres, MIN, relDay, round5, spansAbove, startOfDay, thaiDate, thaiDow, wallClock } from './engine.ts'
import { cmText, compute, deepAt, fallsFrom, firstLevel, gate, held, isLater, lasting, NO_WIND, offCm, POOLED, roundsOf, roundText, speedAt, STILL, tideNear, versus, type View, withMain } from './forecast.ts'
import { atSchool, GAUGE } from './gauge.ts'
import Levels from './Levels.tsx'
import { useNow } from './live.ts'
import Measured from './Measured.tsx'
import PlaceTimes from './PlaceTimes.tsx'
import { rainLift, weather } from './rain.ts'
import Scene, { Sky } from './Scene.tsx'
import { EVENT, LATER_CM, MAIN, MAIN_SAID, READ_CM, ROUGH_CM, ROUGH_MIN } from './school.ts'
import { riskOf, topOf, wordOf } from './status.ts'
import type { TabId } from './TideApp.tsx'
import TimeSlider from './TimeSlider.tsx'

/** นาฬิกาเดินทุกวินาที แยกไว้เพื่อไม่ต้องคำนวณทั้งหน้าใหม่ทุกวินาที */
const Ticker = () => <span className="live" role="timer" aria-live="off">สด {wallClock(useNow(1000), true)} น.</span>

/** ขึ้นบรรทัดใหม่ตรงช่องว่างระหว่างวลีเท่านั้น ไม่ตัดกลางคำ และตัวเลขอยู่กับคำข้างหน้าเสมอ */
const Phrases = ({ text }: { text: string }) => <>{text.split(/ (?!\d)/).map((s, i) => <Fragment key={i}>{i > 0 && ' '}<span className="whole">{s}</span></Fragment>)}</>

/**
 * เวลาในแถวที่เป็นของวันอื่น บอกวันกำกับ อย่างน้ำที่เริ่มขึ้นตั้งแต่เมื่อคืน ไม่อย่างนั้นอ่านเป็นคืนนี้
 * น้ำลงต่ำสุดหลังเที่ยงคืนไม่ต้องบอก อ่านต่อจากเวลาก่อนหน้าก็รู้
 */
const strayDay = (t: number, day: number, now: number) => (round5(t) < day || round5(t) >= day + DAY + 6 * HOUR ? aboutDay(t, now).split(' ').slice(0, 2).join(' ') : '')

/** ความสูงของแท่ง 7 วัน เทียบกับระดับทะเล 0–3.6 เมตร */
const pct = (level: number) => Math.min(100, Math.max(0, (level / 3.6) * 100))

export default function TodayTab(v: View & { waiting: boolean; missing: string; gaugeState: string; go: (id: TabId) => void }) {
  const { now, wind, rain, gauge, limit, lag, places, rough, waiting } = v
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const { today, pts, turns, tides, floods, risk, title, detail, rows, legs, done, flood, later, blind } = useMemo(() => compute(v), [now, wind, rain, gauge, limit, lag, places, rough])
  /** เวลาที่กำลังดูในภาพ null = ตอนนี้ */
  const [picked, setPicked] = useState<number | null>(null)
  /** ช่องที่แตะ เวลาเดียวกันอยู่ได้สองช่อง เช่น ต่ำสุดของวันนี้คือเริ่มขึ้นของพรุ่งนี้ */
  const [cell, setCell] = useState('')
  const [drag, setDrag] = useState(false)

  // เส้นเวลาครอบวันนี้ พรุ่งนี้ และทุกเวลาในแถวข้างบน
  const cells = rows.flatMap((r) => r.steps.map((s) => s.t))
  const end = Math.max(today + 2 * DAY, Math.max(...cells) + HOUR)
  const start = Math.min(today, ...cells.filter((x) => x < today).map((x) => x - HOUR))
  const local = useMemo(() => pts.filter((p) => p.t >= start && p.t <= end), [pts, start, end])

  const t = Math.min(local[local.length - 1].t, Math.max(local[0].t, picked ?? now))
  const i = Math.min(local.length - 2, Math.max(0, local.findIndex((p) => p.t > t) - 1))
  const [a, b] = [local[i], local[i + 1]]
  const level = a.level + ((b.level - a.level) * Math.min(1, (t - a.t) / (b.t - a.t)))
  const speed = speedAt(pts, t)
  const still = Math.abs(speed) < STILL
  const depth = (level - limit) * 100
  /**
   * จุดที่น้ำเพิ่งลดไป บอกไว้จนหมดวัน จุดที่น้ำขังได้น่าจะยังขังอยู่จนหมดวันเหมือนกัน เช้าวันรุ่งขึ้นถือว่าแห้งแล้ว
   * (น้ำท่วม 27 ธ.ค. 2569 กล้องวันที่ 28 ธ.ค. 11:59 น. เห็นใต้อาคาร 8 แห้งและมีมอเตอร์ไซค์จอด ทางเดินอาคาร 5 ส่วนที่เห็นก็ไม่มีน้ำขัง)
   */
  const left: Record<string, string> = {}
  for (const p of withMain(places)) {
    const within = (ms: number) => depth <= gate(p) && pts.some((x) => x.t <= t && x.t > t - ms && x.level > limit + gate(p) / 100)
    if (held(p) && within(t - startOfDay(t))) left[p.name] = POOLED
    else if (within(Math.max(6 * HOUR, t - startOfDay(t)))) left[p.name] = 'น้ำลดแล้ว'
  }
  /** จุดที่พื้นต่ำกว่าจุดหลักและมีน้ำอยู่ ลึกสุด */
  const low = places.filter((p) => p.up < 0 && deepAt(p, depth)).sort((a, b) => a.up - b.up)[0]
  const reached = depth > gate(withMain(places)[0]) - 1
  const first = firstLevel(v)
  const waves = useMemo(() => spansAbove(pts, first), [pts, first])
  /** น้ำรอบที่เส้นประในภาพบอก: รอบที่กำลังท่วมตอนที่ดู หรือรอบที่จะมาใน 36 ชั่วโมง ถ้าไม่มี ใช้รอบของวันนั้นที่ลดหมดแล้ว */
  const wave = waves.find((s) => s.end > t && s.start < t + 36 * HOUR) ?? waves.filter((s) => s.end <= t && s.peakT >= startOfDay(t)).pop()
  const peak = wave && (wave.start <= t || !blind) ? {
    cm: (wave.peak - limit) * 100,
    text: `สูงสุด${startOfDay(wave.peakT) === startOfDay(now) ? ' ' : `\n${relDay(wave.peakT, now)} `}${about(wave.peakT)}`,
  } : null
  const rounds = roundsOf(pts, turns, v)
  /** รอบที่เลือกดูทุกช่วงเวลา จำเป็นเวลาน้ำสูงสุด เพราะข้อมูลใหม่ทำให้เวลาขยับได้เล็กน้อย null = รอบเดียวกับในภาพ */
  const [near, setNear] = useState<number | null>(null)
  const aim = near ?? wave?.peakT ?? now + DAY
  const round = rounds.reduce((a, b) => (Math.abs(b.peakT - aim) < Math.abs(a.peakT - aim) ? b : a))
  const more = rounds.some((r) => r.start > round.end)
  /** 7 วันข้างหน้าน้ำไม่ถึงจุดไหนเลย รอบนี้คือครั้งที่สูงที่สุด */
  const dry = round.start === round.end
  const topped = peak !== null && Math.abs(t - wave!.peakT) < 15 * MIN
  const hour = hourOf(t)
  const real = useMemo(() => (gauge ? atSchool(gauge.points, wind, lag) : []), [gauge, wind, lag])
  const turn = turns.find((x) => x.t > t)
  /** รอบที่ต้องเตรียมตัว: ถ้าน้ำท่วมอยู่แล้ว คือรอบถัดไป */
  const ahead = later ?? flood
  const storm = ahead && weather(rain, ahead.start - 3 * HOUR, ahead.end)
  const lift = ahead ? rainLift(rain, lag)(ahead.peakT).mid : 0

  function pick(to: number | null, dragging: boolean) {
    setDrag(dragging)
    setPicked(to)
  }

  function show(i: number) {
    setNear(null)
    requestAnimationFrame(() => {
      const el = document.getElementById(`place${i}`)
      el?.focus({ preventScroll: true })
      el?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    })
  }

  const days = Array.from({ length: 7 }, (_, n) => {
    const d = today + n * DAY
    return { d, top: topOf(pts, turns, d), flood: floods.find((s) => s.peakT >= d && s.peakT < d + DAY) }
  })

  return (
    <>
      <div className="stage">
        <Sky hour={hour} />
        <section className={`notice ${risk}`}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={risk === 'ok' ? 'M5 12.500l4.500 4.500L19 7.500' : 'M12 4L2.500 20h19zM12 10v4.500M12 17.300v.2'} /></svg>
          <div>
            <h1>{title}</h1>
            <p><Phrases text={waiting ? 'รอสักครู่ กำลังโหลดลมและฝน ตัวเลขยังเปลี่ยนได้' : detail} /></p>
          </div>
        </section>
        <div className="readout">
          <p className="when">{picked === null ? <Ticker /> : dayTime(t, now)}</p>
          <div aria-live="polite">
            {depth > 0.5 || low
              ? <><h2>{depth > 0.5 ? `${MAIN} ` : low.name}ลึก</h2><p className="huge">{cmText(depth > 0.5 ? Math.round(depth) : deepAt(low, depth), rough, isLater(t, now))}<small>ซม.</small></p></>
              : <><h2>{MAIN}</h2><p className="huge word">{left[MAIN] ?? (reached ? 'น้ำเริ่มเข้า' : 'น้ำยังไม่เข้า')}</p><p>น้ำต่ำกว่าพื้นอยู่ {Math.max(1, Math.round(-depth))} ซม.</p></>}
            {turn && still && turn.t - t < 20 * MIN ? <p>{turn.high ? 'น้ำขึ้นสูงสุดแล้ว' : 'น้ำลงต่ำสุดแล้ว'}</p> : turn && <p><span>{still ? `น้ำทรงตัว แล้วจะ${turn.high ? 'ขึ้น' : 'ลง'}` : `น้ำ${speed > 0 ? 'ขึ้น' : 'ลง'}ชั่วโมงละ ${Math.abs(speed)} ซม.`}</span> <span>จนถึง {about(turn.t)} น.</span></p>}
          </div>
        </div>
        <Scene {...{ depth, places, rough, peak, left, hour }} later={isLater(t, now)} label={`${topped ? 'สูงสุด' : ''}${picked === null ? 'ตอนนี้' : ` ${about(t)} น.`}`.trim()} glide={!drag} />
      </div>

      <div className="sheet">
        <div className="times">
          <button type="button" aria-pressed={picked === null} onClick={() => pick(null, false)}><b>{wallClock(now)}</b>ตอนนี้</button>
          {rows.map((r, i) => {
            // แถวแรกคือของวันนี้ แม้บางวันน้ำขึ้นสูงสุดเลยเที่ยงคืนไปแล้ว
            const day = i ? startOfDay(r.peakT) : today
            const [week, date, month] = dayShort(day).split(' ')
            const [name, sub] = day - today < 2 * DAY ? [relDay(day, now), dayShort(day)] : [`${week} ${date}`, month]
            return (
              <Fragment key={r.peakT}>
                {i > 0 && <p><b>{name}</b>{sub}</p>}
                {r.steps.map((s) => {
                  const stray = strayDay(s.t, day, now)
                  const id = `${r.peakT} ${s.text}`
                  return (
                    <button type="button" key={s.text} aria-label={`${dayTime(s.t, now)} ${s.text}`} aria-pressed={picked === s.t && cell === id} onClick={() => { setCell(id); pick(s.t, false) }}>
                      <b>{about(s.t)}</b>{s.short}{stray && <small>{stray}</small>}
                    </button>
                  )
                })}
              </Fragment>
            )
          })}
        </div>
        <TimeSlider pts={local} now={now} t={t} limit={limit} real={real} onPick={(x) => pick(x, true)} />
        <p className="keys">
          <span className="floor">พื้น{MAIN_SAID}</span>
          {real.length > 0 && <span className="gauge">น้ำจริงที่{GAUGE.name} ไว้เทียบ</span>}
        </p>
        <p className="hint">ลากนิ้วบนเส้นเพื่อดูน้ำเวลาอื่น <span className="whole">คำนวณจากทะเลปากน้ำชุมพร{wind && ' ลม'}{rain && ' ฝน'}</span></p>
      </div>

      <section>
        <h2>ทุกจุด{picked === null ? 'ตอนนี้' : ` ${dayTime(t, now)}`}</h2>
        <Levels {...{ now, t, pts, limit, places, rough, depth, left, blind, wave }} glide={!drag} onPick={show} />
      </section>

      <section>
        <h2>ทุกช่วงเวลา ทุกจุด</h2>
        {rounds.length > 1 && (
          <div className="chips">
            {rounds.map((r) => <button type="button" key={r.peakT} aria-pressed={r === round} onClick={() => setNear(r.peakT)}>{r.start === r.end ? '7 วันข้างหน้า' : `${relDay(r.peakT, now)}${rounds.some((x) => x !== r && startOfDay(x.peakT) === startOfDay(r.peakT)) ? ` ${about(r.peakT)} น.` : ''}`}</button>)}
          </div>
        )}
        <div className="sum-up">
          <h3>{dry ? 'น้ำขึ้นสูงที่สุดใน 7 วัน' : 'ทั้งโรงเรียน'} {dayShort(round.peakT)}</h3>
          <dl className="four">{tideNear(tides, round.peakT).steps.map((s) => <div key={s.text}><dt>{s.short}</dt><dd>{about(s.t)}{startOfDay(round5(s.t)) !== startOfDay(round.peakT) && <small>{dayShort(round5(s.t))}</small>}</dd></div>)}</dl>
          {blind ? <p>{NO_WIND} น้ำจริงอาจสูงกว่านี้ได้ถึง 35 ซม.</p> : dry ? <p>7 วันนี้น้ำไม่น่าถึงจุดไหน</p> : !more && <p>หลังจากนี้ 7 วันน้ำไม่น่าถึงอีก</p>}
          {!dry && <p className="fine">ตัวเลขบนแท่งคือความลึกราวกี่ ซม. ทุกครึ่งชั่วโมง คลาดได้ราว ±{offCm(rough, isLater(round.peakT, now))} ซม.{now > round.start - 15 * MIN && now < round.end + 15 * MIN && ' เวลาในกรอบเข้มคือตอนนี้'}</p>}
        </div>
        <PlaceTimes {...{ now, pts, limit, places, rough, blind }} wave={round} ahead={more} />
      </section>

      <section className="ask">
        {ahead && startOfDay(ahead.peakT) !== EVENT.day && <p className="vs">{later ? 'รอบต่อไป' : ''}น้ำจะ{versus(ahead.peak)}</p>}
        {later && <p>{roundText(later, v)}</p>}
        {storm && <p>{storm.mm < 0.5 ? 'พยากรณ์ว่าไม่มีฝนช่วงน้ำท่วม' : <>ฝนช่วงน้ำท่วมราว {Math.round(storm.mm)} มม. {lift < 0.5 ? 'แทบไม่ทำให้น้ำสูงขึ้น' : `ทำให้น้ำสูงขึ้นราว ${Math.round(lift)} ซม. รวมให้แล้ว`}</>}</p>}
        <p>{rough ? 'ความลึกกะจากภาพและกล้องวงจรปิดวันที่ 26 และ 27 ธ.ค.' : 'ความลึกคิดจากน้ำที่วัดจริงในโรงเรียน'} <span className="whole">วันนี้คลาดได้ราว ±{rough ? ROUGH_CM : READ_CM} ซม.</span> <span className="whole">วันต่อ ๆ ไป ±{LATER_CM} ซม.</span> <span className="whole">เวลา ±{ROUGH_MIN} นาที</span> {rough && <span className="whole">บันทึกน้ำจริงครั้งเดียวจะแม่นขึ้น</span>}</p>
        <button type="button" className="main" onClick={() => v.go('prep')}>ดูว่าต้องทำอะไร</button>
        <div className="pair">
          <button type="button" onClick={() => v.go('detail')}>ดูข้อมูลทั้งหมด</button>
          <button type="button" onClick={() => v.go('record')}>บันทึกน้ำจริง</button>
        </div>
      </section>

      <section>
        <h2>น้ำขึ้นเมื่อไหร่ ลงเมื่อไหร่</h2>
        <ol className="legs">
          {[...done, ...legs].map((l) => {
            const way = l.up ? 'ขึ้น' : 'ลง'
            /** น้ำขึ้นสูงสุดแล้วทรงตัวอยู่พักหนึ่งจึงเริ่มลงให้เห็น */
            const from = l.up ? l.from : round5(fallsFrom(pts, l.from))
            const [past, live] = [l.to <= now, l.from <= now && l.to > now]
            return (
              <li key={l.from} className={`${l.up ? 'up' : 'down'}${past ? ' past' : ''}`}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d={l.up ? 'M12 20V4M5.500 10.500 12 4l6.500 6.500' : 'M12 4v16M5.500 13.500 12 20l6.500-6.500'} /></svg>
                <div>
                  <h3>{past ? `น้ำ${way}ไปแล้ว` : !live ? `น้ำ${way}` : from > now ? `ตอนนี้น้ำทรงตัว แล้วจะ${way}` : `ตอนนี้น้ำกำลัง${way}`}</h3>
                  <p>เริ่ม{way} {aboutDay(from, now)} <b>{about(from)} น.</b></p>
                  <p>{l.up ? 'ขึ้นสูงสุด' : 'ลงต่ำสุด'} {aboutDay(l.to, now)} <b>{about(l.to)} น.</b></p>
                  <p className="fine">{live ? `อีก ${lasting(l.to - now)}` : `ใช้เวลา ${lasting(l.to - from)}`} {l.up ? 'สูงขึ้น' : 'ลดลง'}{live ? 'รวม' : ''} {l.change.toFixed(1)} ม.</p>
                </div>
              </li>
            )
          })}
        </ol>
      </section>

      <section>
        <h2>เทียบกับเครื่องวัดที่{GAUGE.name}</h2>
        <Measured {...{ now, gauge, wind }} state={v.gaugeState} />
      </section>

      <section>
        <h2>7 วันข้างหน้า</h2>
        <ul className="week" style={{ '--floor': pct(limit) / 100 } as CSSProperties}>
          {days.map(({ d, top, flood }) => {
            const r = riskOf(top.level, limit, first)
            const cm = flood ? Math.max(1, Math.round((flood.peak - limit) * 100)) : 0
            return (
              <li key={d} className={r} aria-label={`${relDay(d, now)} ${wordOf(top.level, limit, first)} สูงสุด ${metres(top.level)} เมตร ${clock(top.t)} น.${cm ? ` ลึก ${cm} เซนติเมตร` : ''}`}>
                <em>{cm || ''}</em>
                <div className="tank"><i style={{ height: `${pct(top.level)}%` }} /></div>
                <b>{d === today ? 'วันนี้' : `${DOW_SHORT[thaiDow(d)]} ${thaiDate(d)}`}</b>
                <span>{metres(top.level)}</span>
                <span>{clock(top.t)}</span>
              </li>
            )
          })}
        </ul>
        <p className="fine">เส้นประคือพื้น{MAIN_SAID} แท่งแดงคือวันที่น้ำเข้า ตัวเลขบนแท่งคือความลึกราวกี่ ซม. ใต้วันที่คือระดับน้ำสูงสุดเป็นเมตร และเวลาที่น้ำสูงสุด วันสีเหลืองคือน้ำเกือบถึง อาจมีน้ำที่จุดต่ำอย่าง{withMain(places)[0].name}</p>
      </section>

      <section className="about">
        <p>
          <b>ถ้าฝนตกหนักกว่าที่พยากรณ์ น้ำจะสูงกว่าที่บอก</b> ต้องการความช่วยเหลือโทร <a href="tel:1784">1784</a> (ปภ.)
        </p>
        <p className="fine">หน้านี้เดินตามเวลาจริงและดึงข้อมูลใหม่ให้เอง ไม่ต้องกดรีเฟรช ในโรงเรียนยังไม่มีเครื่องวัด ความลึกแต่ละจุดจึงคำนวณจากน้ำขึ้นน้ำลงที่ปากน้ำชุมพร ลม และฝน</p>
        {v.missing && <p>ตอนนี้ดึงพยากรณ์{v.missing}ไม่ได้ {v.missing.includes('ลม') ? 'น้ำจริงอาจสูงกว่าที่บอกได้ถึง 35 ซม.' : 'ถ้าฝนตกหนัก น้ำจะสูงกว่าที่บอก'}</p>}
      </section>
    </>
  )
}
