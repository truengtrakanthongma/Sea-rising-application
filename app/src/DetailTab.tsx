import { type ReactNode, useMemo, useState } from 'react'
import { about, clock, DAY, dayFull, dayShort, departureAt, DOW_SHORT, ebbLag, HOUR, levelAt, metres, MIN, relDay, riseLag, seasonAt, seaTime, type Span, spreadOut, startOfDay, thaiDate, thaiDow, tideAt, wideCm } from './engine.ts'
import { cmText, compute, fallsAt, firstIn, gate, lasting, LOW_ONLY, lowFloods, NO_WIND, placeFloods, schoolSeries, speedAt, STILL, versus, type View, withMain } from './forecast.ts'
import { WIND_GAIN } from './constants.ts'
import { GAUGE, gaugeFix } from './gauge.ts'
import { rainLift, rainWord, side, weather } from './rain.ts'
import { CAUSES, CHECKS, EVENT, EVENT_PLACES, EVENT_TIMES, LATER_CM, MAIN, MAIN_SAID, MAIN_DOOR, MAIN_PATH, PRESET, RAIN_CM_PER_10MM, READ_CM, ROUGH_CM, ROUGH_MIN } from './school.ts'
import Spots from './Spots.tsx'
import { bodyWord, topOf } from './status.ts'

const signed = (m: number) => `${m < -0.005 ? '−' : '+'}${Math.abs(m).toFixed(2)}`
/** "พรุ่งนี้ อา. 27 ธ.ค." หรือแค่ "จ. 28 ธ.ค." ถ้าไกลกว่านั้น */
const named = (t: number, now: number) => (startOfDay(t) - startOfDay(now) < 2 * DAY ? `${relDay(t, now)} ${dayShort(t)}` : dayShort(t))
/** ฝนเป็นช่วงของทุกแบบจำลอง */
const mmText = (w: { mm: number; lo: number; hi: number }) => {
  const [lo, hi] = [Math.round(w.lo), Math.round(w.hi)]
  return hi < 1 ? 'น้อยกว่า 1 มม.' : lo === hi ? `${hi} มม.` : `${lo}–${hi} มม.`
}

const Row = ({ name, note, children }: { name: string; note?: ReactNode; children: ReactNode }) => (
  <div><dt>{name}{note && <small>{note}</small>}</dt><dd>{children}</dd></div>
)

/** ทุกตัวเลขที่แอปใช้ และสิ่งที่รู้จากวันที่น้ำท่วมจริง */
export default function DetailTab(v: View & { waiting: boolean }) {
  const { now, wind, rain, gauge, limit, lag, places, rough } = v
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const { today, pts, turns, floods, blind } = useMemo(() => compute(v), [now, wind, rain, gauge, limit, lag, places, rough])
  const lift = useMemo(() => rainLift(rain, lag), [rain, lag])
  const fix = useMemo(() => gaugeFix(gauge, wind, lag), [gauge, wind, lag])
  const [day, setDay] = useState(today)

  /** แยกระดับน้ำที่โรงเรียนตอน t ออกเป็นทีละส่วน (เมตร) */
  const parts = (t: number) => {
    const sea = seaTime(t, lag)
    const season = seasonAt(sea)
    const p = { tide: tideAt(sea), season, wind: departureAt(sea, wind, season), rain: lift(t).mid / 100, fix: fix(t) }
    const raw = p.tide + p.season + p.wind + p.rain + p.fix
    return { ...p, spread: -spreadOut(raw), all: raw - spreadOut(raw) }
  }
  const here = parts(now)
  const lows = useMemo(() => (blind ? [] : Array.from({ length: 7 }, (_, i) => today + i * DAY).filter((d) => !floods.some((f) => startOfDay(f.peakT) === d)).map((d) => ({ d, spots: lowFloods(pts, { limit, places }, d) })).filter((x) => x.spots.length)), [blind, today, floods, pts, limit, places])
  const depth = Math.round((here.all - limit) * 100)
  const speed = speedAt(pts, now)

  /** น้ำท่วมของวันนี้ที่ลดหมดแล้ว ยังอยู่ในรายการจนเที่ยงคืน */
  const listed = floods.filter((s) => (s.end > now || s.peakT >= today) && s.start < now + 7 * DAY)
  const coming = listed.some((s) => s.end > now)
  const over = listed.some((s) => s.end <= now)
  const days = Array.from({ length: 7 }, (_, i) => today + i * DAY).map((d) => ({ d, top: topOf(pts, turns, d), sky: weather(rain, d, d + DAY) }))
  const hours = useMemo(() => {
    const all = schoolSeries({ wind, rain, gauge, lag }, day - HOUR, day + DAY).filter((p) => (p.t - day) % HOUR === 0 && p.t < day + DAY)
    return all.slice(1).map((p, i) => ({ t: p.t, level: p.level, change: Math.round((p.level - all[i].level) * 100), cm: Math.round((p.level - limit) * 100), mm: weather(rain, p.t, p.t + HOUR)?.mm }))
  }, [day, wind, rain, gauge, lag, limit])
  const real = (gauge?.points.slice(-8) ?? []).map((p, i, a) => ({ ...p, change: i ? Math.round((p.level - a[i - 1].level) * 100) : 0 })).slice(1).reverse()

  /** บวกทีละบรรทัดจนได้ความลึก */
  const sum = (f: Span) => {
    const p = parts(f.peakT)
    return (
      <table className="sum">
        <caption>ความลึกนี้มาจากไหน</caption>
        <tbody>
          <tr><th scope="row">น้ำขึ้นน้ำลง</th><td>{metres(p.tide)}</td></tr>
          <tr><th scope="row">ฤดูกาล</th><td>{signed(p.season)}</td></tr>
          <tr><th scope="row">ลมและความกดอากาศ</th><td>{wind ? signed(p.wind) : 'ไม่มีข้อมูล'}</td></tr>
          <tr><th scope="row">ฝนที่ยังระบายไม่หมด</th><td>{rain ? signed(p.rain) : 'ไม่มีข้อมูล'}</td></tr>
          <tr><th scope="row">ปรับตามเครื่องวัด{GAUGE.name}</th><td>{gauge ? signed(p.fix) : 'ไม่มีข้อมูล'}</td></tr>
          {p.spread <= -0.005 && <tr><th scope="row">น้ำแผ่ออกไปทั่วพื้นที่</th><td>{signed(p.spread)}</td></tr>}
          <tr className="total"><th scope="row">น้ำสูงสุดที่โรงเรียน</th><td>{metres(p.all)}</td></tr>
          <tr><th scope="row">หักระดับพื้น{MAIN}</th><td>−{limit.toFixed(2)}</td></tr>
          <tr className="total"><th scope="row">ลึก (เมตร)</th><td>{metres(p.all - limit)}</td></tr>
        </tbody>
      </table>
    )
  }

  return (
    <>
      <section>
        <h1>ข้อมูลทั้งหมด</h1>
        <p className="fine">{dayFull(now)} {clock(now)} น.{v.waiting ? ' กำลังโหลดลมและฝน ตัวเลขยังเปลี่ยนได้' : ''}</p>
      </section>

      <section>
        <h2>ตอนนี้</h2>
        <dl>
          <Row name={MAIN} note={depth > 0 ? bodyWord(depth) : 'น้ำยังต่ำกว่าพื้น'}>{depth > 0 ? `ลึก ${cmText(depth, rough)} ซม.` : `ต่ำกว่า ${Math.max(1, -depth)} ซม.`}</Row>
          <Row name="น้ำที่โรงเรียน">{Math.abs(speed) < STILL ? 'ทรงตัว' : `${speed > 0 ? 'ขึ้น' : 'ลง'}ชั่วโมงละ ${Math.abs(speed)} ซม.`}</Row>
          <Row name="ระดับทะเล" note="เหนือระดับน้ำลงต่ำที่สุด">{metres(levelAt(now, wind))} ม.</Row>
        </dl>
      </section>

      {real.length > 0 && (
        <section>
          <h2>เครื่องวัดที่ใช้เทียบ</h2>
          <table>
            <caption>{GAUGE.name} อ.สวี {relDay(real[0].t, now)}</caption>
            <thead><tr><th scope="col">เวลา</th><th scope="col">วัดได้ (ม.)</th><th scope="col">ขึ้นลง (ซม.)</th></tr></thead>
            <tbody>
              {real.map((r) => (
                <tr key={r.t}>
                  <th scope="row">{clock(r.t)}</th>
                  <td>{r.level.toFixed(2)}</td>
                  <td>{!r.change ? '0' : r.change > 0 ? `+${r.change}` : `−${-r.change}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="fine">ข้อมูลจาก<a href="https://www.thaiwater.net/" target="_blank" rel="noreferrer">คลังข้อมูลน้ำแห่งชาติ</a> สถานีสวี 1 ของสถาบันสารสนเทศทรัพยากรน้ำ (สสน.) ห่างจากปากน้ำชุมพรราว 30 กม. ไม่ใช่ระดับน้ำของโรงเรียน และใช้คนละศูนย์กับแอป แอปบวก {GAUGE.zero} ม. ก่อนเทียบ ถ้าสูงกว่าที่คำนวณ แอปปรับทุกจุดขึ้นให้ ถ้าต่ำกว่าจะไม่ปรับลง เพราะบอกต่ำไปอันตรายกว่า ตอนน้ำลงคลองระบายช้ากว่าทะเล จึงนับเฉพาะส่วนที่สูงเกิน 10 ซม.</p>
        </section>
      )}

      <section>
        <h2>น้ำท่วม{over ? 'วันนี้และ' : 'ใน'} 7 วันข้างหน้า</h2>
        {listed.map((f) => {
          const storm = weather(rain, f.start - 3 * HOUR, f.end)
          const more = lift(f.peakT)
          const spots = placeFloods(pts, { limit, places: withMain(places) }, f)
          return (
            <article key={startOfDay(f.peakT)}>
              <h3>{named(f.peakT, now)}{f.end <= now && ' น้ำลดหมดแล้ว'}</h3>
              <dl>
                <Row name="น้ำเริ่มเข้าโรงเรียน" note={firstIn(spots)}>{about(f.start)} น.</Row>
                <Row name="สูงสุด" note={startOfDay(f.peakT) === EVENT.day ? undefined : versus(f.peak)}>{about(f.peakT)} น.</Row>
                <Row name="น้ำเริ่มลง">{about(Math.min(fallsAt(pts, f), f.end))} น.</Row>
                <Row name="น้ำลดหมด">{about(f.end)} น.</Row>
                <Row name="ท่วมนาน">{lasting(Math.round((f.end - f.start) / (10 * MIN)) * 10 * MIN)}</Row>
                {storm && <Row name="ฝนช่วงน้ำท่วม" note={more.hi - more.mid >= 1 ? `ถ้าตกมากสุดตามพยากรณ์ น้ำจะสูงขึ้นอีก ${Math.round(more.hi - more.mid)} ซม.` : undefined}>{mmText(storm)}</Row>}
              </dl>
              <Spots spots={spots} rough={rough} now={now} blind={blind} />
              {sum(f)}
            </article>
          )
        })}
        {!coming && <p>{over && 'หลังจากนี้'}{blind ? NO_WIND : lows.length ? `น้ำไม่น่าเข้า${MAIN_SAID}` : 'ยังไม่มีรอบที่น้ำน่าจะเข้าโรงเรียน'}</p>}
        {lows.map(({ d, spots }) => (
          <article key={d}>
            <h3>{named(d, now)}</h3>
            <p>{LOW_ONLY}</p>
            <Spots spots={spots} rough={rough} now={now} blind={blind} />
          </article>
        ))}
        {listed.length + lows.length > 0 && <p className="fine">ความลึกวันนี้คลาดได้ราว ±{rough ? ROUGH_CM : READ_CM} ซม. วันต่อ ๆ ไปราว ±{LATER_CM} ซม. เวลาคลาดได้ราว ±{ROUGH_MIN} นาที</p>}
      </section>

      <section>
        <h2>ฝนและลม 7 วัน</h2>
        {rain ? (
          <>
            <dl>
              {days.map(({ d, sky }) => sky && (
                <Row key={d} name={named(d, now)} note={<>{rainWord(sky.mm)}{sky.mm >= 1 && ` มากสุดราว ${clock(sky.wettest)} น.`}<br />ลม{side(sky.from)} {Math.round(sky.wind)} กม./ชม.{sky.gust > sky.wind && ` กระโชก ${Math.round(sky.gust)}`}</>}>{mmText(sky)}</Row>
              ))}
            </dl>
            <p className="fine">ช่วงตัวเลขคือค่าต่ำสุดถึงสูงสุดของแบบจำลองอากาศ {rain.mm.length} ตัว ฝนเฉพาะจุดอาจตกหนักกว่านี้มาก</p>
          </>
        ) : <p>{v.waiting ? 'กำลังโหลด' : 'ตอนนี้ดึงพยากรณ์ฝนไม่ได้ ถามกรมอุตุฯ ได้ที่ 1182'}</p>}
      </section>

      <section>
        <h2>ทุกชั่วโมง</h2>
        <div className="chips seven">
          {days.map(({ d }) => <button type="button" key={d} aria-pressed={d === day} onClick={() => setDay(d)}>{d === today ? 'วันนี้' : `${DOW_SHORT[thaiDow(d)]} ${thaiDate(d)}`}</button>)}
        </div>
        <table>
          <caption>{dayFull(day)}</caption>
          <thead><tr><th scope="col">เวลา</th><th scope="col">ระดับ (ม.)</th><th scope="col">ขึ้นลง (ซม.)</th><th scope="col">ฝน (มม.)</th><th scope="col">ลึก (ซม.)</th></tr></thead>
          <tbody>
            {hours.map((h) => {
              const live = now >= h.t && now < h.t + HOUR
              return (
                <tr key={h.t} className={`${h.cm > 0 ? 'flood' : ''}${live ? ' now' : ''}`}>
                  <th scope="row">{clock(h.t)}{live && <small>ตอนนี้</small>}</th>
                  <td>{h.level.toFixed(2)}</td>
                  <td>{h.change > 0 ? `+${h.change}` : h.change < 0 ? `−${-h.change}` : '0'}</td>
                  <td>{h.mm === undefined ? '–' : h.mm < 0.05 ? '0' : h.mm.toFixed(1)}</td>
                  <td>{h.cm > 0 ? h.cm : 'แห้ง'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <p className="fine">ระดับน้ำที่โรงเรียน คิดว่าตอนขึ้นช้ากว่าทะเลราว {riseLag(lag)} นาที ตอนสูงสุด {lag} นาที ตอนลดราว {ebbLag(lag)} นาที และรวมฝนแล้ว ความลึกนับที่{MAIN_SAID} ฝนคือปริมาณในชั่วโมงนั้น</p>
      </section>

      <section>
        <h2>เทียบกับวันที่น้ำท่วม {EVENT.name}</h2>
        <dl>
          {days.map(({ d, top }) => (
            <Row key={d} name={named(d, now)} note={`สูงสุด ${metres(top.level)} เมตร ${about(top.t)} น.`}>{d === EVENT.day ? 'วันที่ใช้เทียบ' : versus(top.level, true)}</Row>
          ))}
        </dl>
      </section>

      <section>
        <h2>เทียบกับภาพจริง</h2>
        <ol className="story">{CHECKS.map((c) => <li key={c.at}><b>{c.at}</b><p>{c.text}</p></li>)}</ol>
      </section>

      <section>
        <h2>วันที่ 26 ธ.ค. 2569 เกิดอะไรขึ้น</h2>
        <ol className="story">{EVENT_TIMES.map((e) => <li key={e.at}><b>{e.at}</b><p>{e.text}</p></li>)}</ol>
        <h3>น้ำถึงไหนบ้าง</h3>
        <p className="fine">เรียงตามลำดับที่น้ำเข้า</p>
        <dl className="tall">{EVENT_PLACES.map((p) => <Row key={p.name} name={p.name}>{p.seen}<small>{p.note}</small></Row>)}</dl>
        <p className="fine">ความลึกกะด้วยสายตาจากภาพและวิดีโอที่ครูถ่าย เวลาเป็นเวลาโดยประมาณ</p>
      </section>

      <section>
        <h2>ทำไมน้ำถึงท่วม</h2>
        <dl className="tall">{CAUSES.map((c) => <Row key={c.name} name={c.name}>{c.text}</Row>)}</dl>
      </section>

      <section>
        <h2>ค่าที่แอปใช้กับโรงเรียน</h2>
        <dl>
          <Row name="ที่มาของค่า" note={rough ? 'ลำดับที่น้ำเข้าจากครู ความลึกกะจากภาพวันที่ 26 และ 27 ธ.ค.' : undefined}>{rough ? 'ค่าประมาณ' : 'วัดจริงที่โรงเรียน'}</Row>
          <Row name={`น้ำเข้า${MAIN} เมื่อน้ำสูง`} note={`นับจากพื้นดินหน้าอาคาร ลานสีแดงหน้าห้องสูงกว่าราว ${MAIN_PATH} ซม. น้ำเข้าห้องเมื่อลึกราว ${MAIN_DOOR} ซม.`}>{metres(limit)} ม.</Row>
          <Row name="น้ำขึ้นช้ากว่าทะเล" note="เทียบจากกล้องวงจรปิด 27 ธ.ค. เวลา 10:54 11:36 และ 11:53 น.">ราว {riseLag(lag)} นาที</Row>
          <Row name="น้ำสูงสุดช้ากว่าทะเล" note="ครูบอกว่า 26 ธ.ค. น้ำยังขึ้นตอน 13:08 และเริ่มลดก่อน 13:28 น.">{lag} นาที</Row>
          <Row name="น้ำลดช้ากว่าทะเล" note="เทียบจากกล้องวงจรปิด 26 ธ.ค. เวลา 13:37 กับ 14:46 น.">ราว {ebbLag(lag)} นาที</Row>
          <Row name={`น้ำลึกเกิน ${wideCm(limit)} ซม. แล้วขึ้นช้าลง`} note={`ที่${MAIN_SAID} เพราะน้ำแผ่เข้าใต้อาคารและข้ามถนน ทะเลขึ้น 4 ซม. น้ำในโรงเรียนขึ้นราว 1 ซม. เทียบจากกล้องวงจรปิด 27 ธ.ค. เวลา 11:53 กับ 13:37 น.`}>เหลือ 1 ใน 4</Row>
          <Row name="ฝน 10 มม. ทำให้น้ำสูงขึ้น" note="เฉพาะตอนทะเลหนุนจนน้ำระบายไม่ออก">{RAIN_CM_PER_10MM} ซม.</Row>
        </dl>
        {places.length > 0 && <h3>พื้นแต่ละจุด เทียบกับ{MAIN}</h3>}
        <dl>
          {places.map((p) => <Row key={p.name} name={p.name} note={[p.rim && `มีสันกั้นสูง ${p.rim} ซม. น้ำล้นเข้าเมื่อ${MAIN_SAID} ลึกราว ${Math.max(0, gate(p))} ซม.`, p.keep && 'น้ำลดแล้วยังขังตื้น ๆ', p.door && `น้ำเข้าห้องเมื่อลึกราว ${p.door} ซม.`].filter(Boolean).join(' ') || undefined}>{p.up < 0 ? 'ต่ำ' : 'สูง'}กว่า {Math.abs(p.up)} ซม.</Row>)}
        </dl>
      </section>

      <section>
        <h2>เชื่อได้แค่ไหน</h2>
        <dl className="tall">
          <Row name="เวลาและระดับน้ำทะเล">ค่อนข้างแม่น คิดจากตารางน้ำสถานีเกาะมัตโพน พ.ศ. 2570 ของกรมอุทกศาสตร์ กองทัพเรือ ระดับใช้ศูนย์เดียวกับตาราง</Row>
          <Row name="ผลของลม">ปานกลาง ใช้พยากรณ์ NOAA {wind ? `รอบ ${dayShort(wind.cycle)} ${clock(wind.cycle)} น.` : 'ซึ่งตอนนี้ยังดึงไม่ได้'} คูณ {WIND_GAIN} เพราะเทียบกับเครื่องวัดน้ำทะเลจริงของกรมทรัพยากรธรณีที่หลังสวนและประจวบคีรีขันธ์ช่วงมรสุมแล้ว NOAA บอกต่ำไป พยากรณ์ล่วงหน้า 1 วันยังคลาดได้ราว 7 ซม.</Row>
          <Row name="เครื่องวัดที่คลองสวี">ใช้แค่ดูว่าทะเลจริงสูงกว่าที่คำนวณไหม อยู่ห่างจากปากน้ำชุมพรราว 30 กม. แต่ทะเลแถบนี้ขึ้นลงไปด้วยกัน เทียบ 22 วันแล้วช่วยให้คลาดน้อยลงเล็กน้อย จากราว 6 เหลือราว 5 ซม. ถ้ามีน้ำหลากจากต้นคลองจะเทียบไม่ได้</Row>
          <Row name="เวลาที่น้ำลดหมด">แม่นน้อยกว่าเวลาน้ำเข้า เพราะเทียบกับภาพจริงได้ครั้งเดียว คือวันที่ 26 ธ.ค. ซึ่งในโรงเรียนลดเร็วกว่าในคลอง ก่อนให้เด็กเข้าพื้นที่ ให้ดูของจริงเสมอ</Row>
          <Row name="ความลึกในโรงเรียน">{rough ? 'เป็นค่าประมาณ จะแม่นขึ้นเมื่อมีคนวัดคราบน้ำแล้วบันทึก' : `คิดจากค่าที่บันทึกไว้ ยิ่งบันทึกหลายครั้งยิ่งแม่น${places === PRESET.places ? ' แต่ระดับพื้นที่ต่างกันของแต่ละจุดยังกะจากภาพ' : ''}`}</Row>
          <Row name="ฝน">แม่นน้อยที่สุด ปริมาณฝนใช้ค่าเฉลี่ยของแบบจำลองจาก <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>{rain ? ` ดึงเมื่อ ${clock(rain.got)} น.` : ''} ส่วนที่ว่าฝนทำให้น้ำสูงขึ้นเท่าไหร่ยังเป็นค่าประมาณ</Row>
          <Row name="สิ่งที่ยังไม่ได้คิด">น้ำหลากจากคลอง คลื่น และท่อระบายน้ำอุดตัน</Row>
        </dl>
      </section>
    </>
  )
}
