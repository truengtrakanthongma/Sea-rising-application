import assert from 'node:assert/strict'
import { test } from 'node:test'
import { calibrate, clock, DAY, departureAt, ebbLag, extremes, fromInput, HOUR, joinSurge, levelAt, MIN, monthStart, riseLag, seaDuring, seaTime, series, spansAbove, spreadOut, startOfDay, type Surge, surgeLevel, tideOf, wideCm } from '../app/src/engine.ts'
import { cmText, compute, deepAt, doorText, fallsAt, floodSpans, fromHash, fromOldEntry, gate, held, isLater, known, lasting, legsFrom, liftCm, MAX_PLACES, peakLag, type Place, placeFloods, placeRound, renewed, roundsOf, schoolSeries, sortPlaces, summary, toFace, toHash, versus, wetSpans, windCould, withMain, withOldPlaces } from '../app/src/forecast.ts'
import { parseRain, rainLift, rainWord, side, weather } from '../app/src/rain.ts'
import { WIND_GAIN } from '../app/src/constants.ts'
import { atSchool, GAUGE, gaugeFix, isRecent, latestGauge, moving, parseGauge, reading } from '../app/src/gauge.ts'
import { parseHeader } from '../app/src/noaa.ts'
import { ADDED, EVENT, EVENT_PLACES, LATEST, MAIN, OLD_MAIN, PRESET, RENAMED, ROUGH_CM, WAS_UP } from '../app/src/school.ts'
import { bodyWord, depthCm, topOf, turnsOf } from '../app/src/status.ts'

// ตารางน้ำเกาะมัตโพน พ.ศ. 2570 ของกรมอุทกศาสตร์
const OFFICIAL: [string, number][] = [
  ['2027-01-07T10:17', 2.9], ['2027-01-21T09:27', 3.01], ['2027-01-22T10:26', 3.07], ['2027-01-22T22:08', 0.95],
  ['2027-02-19T09:16', 2.78], ['2027-03-03T19:07', 1.11], ['2027-06-06T10:54', 0.55], ['2027-06-18T22:31', 2.32],
]

/** ค่าลมจำลองที่ถี่ทุก 6 ชั่วโมงเหมือนไฟล์จริงของ NOAA ลากเส้นตรงระหว่างจุดที่ให้ */
const filled = (...at: [number, number][]) => [...at.slice(1).flatMap(([b, y], i) => {
  const [a, x] = at[i]
  const n = Math.ceil((b - a) / (6 * HOUR))
  return Array.from({ length: n }, (_, k) => ({ t: a + ((b - a) * k) / n, level: x + ((y - x) * k) / n }))
}), { t: at[at.length - 1][0], level: at[at.length - 1][1] }]

test('ระดับน้ำตรงกับตารางทางการภายใน 5 ซม.', () => {
  for (const [when, level] of OFFICIAL) {
    const got = levelAt(fromInput(when), null)
    assert.ok(Math.abs(got - level) <= 0.05, `${when}: ได้ ${got.toFixed(2)} ตาราง ${level}`)
  }
})

test('เวลาของรอบน้ำสูงมาก (เสี่ยงท่วม) ตรงกับตารางทางการภายใน 20 นาที', () => {
  const highs = extremes(series(fromInput('2027-01-01T00:00'), fromInput('2027-03-01T00:00'), null)).filter((x) => x.high)
  for (const [when] of OFFICIAL.filter(([, level]) => level > 2.6)) {
    const t = fromInput(when)
    const near = highs.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a))
    assert.ok(Math.abs(near.t - t) <= 20 * 60_000, `${when}: ได้ ${clock(near.t)}`)
  }
})

test('จุดสูงสุดและต่ำสุดสลับกันเสมอตลอดปี', () => {
  const x = extremes(series(Date.UTC(2027, 0, 1), Date.UTC(2028, 0, 1), null))
  assert.ok(x.length > 600)
  x.slice(1).forEach((e, i) => {
    assert.notEqual(e.high, x[i].high)
    assert.ok(e.t > x[i].t)
    assert.ok(e.high ? e.level > x[i].level : e.level < x[i].level)
  })
})

test('ช่วงน้ำเข้าโรงเรียน: เวลาเริ่ม จบ และจุดสูงสุด', () => {
  const pts = [0, 1, 2, 1, 0].map((level, i) => ({ t: i * HOUR, level }))
  assert.deepEqual(spansAbove(pts, 0.5), [{ start: 0.5 * HOUR, end: 3.5 * HOUR, peak: 2, peakT: 2 * HOUR, openStart: false, openEnd: false }])
  assert.deepEqual(spansAbove(pts, 3), [])
})

test('บันทึกหนึ่งครั้งคำนวณระดับน้ำเข้าได้ และรวมเวลาที่น้ำเดินทาง', () => {
  const t = Date.parse('2026-12-25T11:00:00+07:00')
  const cal = calibrate([{ id: 'a', t, depth: 10, note: '', wind: null }], 30)!
  assert.ok(Math.abs(cal.level - (levelAt(seaTime(t, 30), null) - 0.1)) < 1e-9)
  assert.ok(t - seaTime(t, 30) >= 25 * MIN && t - seaTime(t, 30) <= 30 * MIN)
  assert.equal(calibrate([], 0), null)
})

test('ผลของลม: ในช่วงพยากรณ์ใช้ NOAA ไม่นับฤดูกาลซ้ำ พ้นช่วงแล้วกลับสู่ปกติ', () => {
  const s = { cycle: 0, points: [{ t: 0, level: 0.1 }, { t: HOUR, level: 0.3 }] }
  assert.ok(Math.abs(departureAt(HOUR / 2, s, 0) - WIND_GAIN * 0.2) < 1e-9)
  assert.ok(Math.abs(departureAt(HOUR / 2, s, 0.2) - WIND_GAIN * (0.2 - 0.51 * 0.2)) < 1e-9)
  assert.ok(Math.abs(departureAt(HOUR + DAY / 2, s, 0) - WIND_GAIN * 0.15) < 1e-9)
  assert.equal(departureAt(HOUR + 2 * DAY, s, 0.05), 0)
  assert.equal(departureAt(-1, s, 0.05), 0)
})

test('วันเวลาเป็นเวลาไทยไม่ว่าเครื่องตั้งเขตเวลาใด', () => {
  const t = fromInput('2027-01-01T00:30')
  assert.equal(new Date(t).toISOString(), '2026-12-31T17:30:00.000Z')
  assert.equal(clock(t), '00:30')
  assert.equal(t - startOfDay(t), HOUR / 2)
  assert.equal(monthStart(t, -1), fromInput('2026-12-01T00:00'))
})

test('ไฟล์ที่ไม่ใช่ NetCDF classic ต้องไม่ถูกอ่านเป็นตัวเลข', () => {
  const hdf5 = new DataView(new Uint8Array([0x89, 0x48, 0x44, 0x46, 0x0d, 0x0a, 0x1a, 0x0a]).buffer)
  assert.throws(() => parseHeader(hdf5))
})

test('พื้นสูงต่างกัน: จุดที่สูงกว่าน้ำเข้าช้ากว่า ลดเร็วกว่า และตื้นกว่าเท่ากับส่วนต่าง', () => {
  const pts = [2.5, 3, 3.4, 3, 2.5].map((level, i) => ({ t: i * HOUR, level }))
  const v = { now: 0, wind: null, limit: 3, lag: 0, rough: false, places: [{ name: 'สนาม', up: 20 }, { name: 'ห้องเรียน', up: 60 }] }
  const [flood] = spansAbove(pts, 3)
  const [field, room] = placeFloods(pts, v, flood)
  assert.ok(Math.abs(field.wet!.start - 1.5 * HOUR) < 1 && Math.abs(field.wet!.end - 2.5 * HOUR) < 1)
  assert.equal(field.wet!.cm, 20)
  assert.equal(room.wet, null)
})

test('ลิงก์แชร์: ส่งไปแล้วอ่านกลับได้เหมือนเดิม และค่าที่ผิดถูกตัดทิ้ง', () => {
  const v = { limit: 3.03, lag: 15, places: [{ name: 'สนาม', up: 10 }, { name: 'หน้าห้องเรียน', up: 20 }] }
  assert.deepEqual(fromHash(toHash(v)), v)
  const rim = { limit: 3.2, lag: 60, places: [{ name: 'ทางเดิน', up: -10, rim: 15 }] }
  assert.deepEqual(fromHash(toHash(rim)), rim)
  assert.deepEqual(fromHash('#l=3.03&lag=15'), { limit: 3.03, lag: 15, places: [] })
  assert.deepEqual(fromHash('#l=3&lag=999&p=ก~5|ก~6|ข~-1|ค~999|ง|~3|จ~-101')!, { limit: 3, lag: 0, places: [{ name: 'ข', up: -1 }, { name: 'ก', up: 5 }] })
  // ทุกจุดตั้งต้นต้องอยู่ครบในลิงก์ โดยเฉพาะจุดต่ำที่น้ำลึกที่สุด
  const all = { limit: 3.2, lag: PRESET.lag, places: PRESET.places }
  assert.deepEqual(fromHash(toHash(all)), all)
  const moved = { ...all, places: PRESET.places.map((p) => ({ ...p, up: p.up - 3 })) }
  assert.deepEqual(fromHash(toHash(moved)), moved)
  // ลิงก์รุ่นก่อนนับจากลานอาคาร 4 ซึ่งสูงกว่าหน้าอาคาร 2
  assert.deepEqual(fromHash('#t=3.24&lag=70&p=ก~5'), { limit: (324 - OLD_MAIN.up) / 100, lag: 70, places: PRESET.places })
  assert.equal(fromHash('#t=abc'), null)
  assert.equal(fromHash('#l=abc'), null)
  assert.equal(fromHash(''), null)
})

test('ช่วงน้ำขึ้นลง: เริ่มจากช่วงที่กำลังเป็นอยู่ ต่อกันไม่ขาด', () => {
  const turns = [[0, 1, false], [6, 3, true], [12, 0.5, false], [18, 2.5, true]].map(([h, level, high]) => ({ t: Number(h) * HOUR, level: Number(level), high: Boolean(high) }))
  const legs = legsFrom(turns, 7 * HOUR)
  assert.deepEqual(legs, [
    { up: false, from: 6 * HOUR, to: 12 * HOUR, change: 2.5 },
    { up: true, from: 12 * HOUR, to: 18 * HOUR, change: 2 },
  ])
  assert.equal(lasting(10 * HOUR + 5 * 60_000), '10 ชม. 5 นาที')
  assert.equal(lasting(2 * HOUR), '2 ชม.')
  assert.equal(lasting(0), '1 นาที')
})

test('จุดที่พื้นต่ำแต่มีขอบกั้น: น้ำเข้าเมื่อล้นขอบ แล้วลึกกว่าลานเท่าส่วนต่างของพื้น', () => {
  const pts = [2.5, 3, 3.4, 3, 2.5].map((level, i) => ({ t: i * HOUR, level }))
  const [flood] = spansAbove(pts, 3)
  const v = { now: 0, wind: null, limit: 3, lag: 0, rough: false, places: [{ name: 'ทางเดิน', up: -10, rim: 30 }] }
  const spots = placeFloods(pts, v, flood)
  assert.ok(Math.abs(spots[0].wet!.start - 1.5 * HOUR) < 1)
  assert.equal(spots[0].wet!.cm, 50)
  // ลึกสุด 50 + พยากรณ์คลาด 8 + เผื่อ 25
  assert.equal(liftCm(flood, spots, v), 90)
  // น้ำไม่ถึงขอบ ต้องไม่บอกว่าท่วม
  assert.equal(placeFloods(pts, { ...v, places: [{ name: 'ทางเดิน', up: -10, rim: 60 }] }, flood)[0].wet, null)
})

test('ทุกช่วงของแต่ละจุด: เวลาเรียงกัน ความลึกทุกครึ่งชั่วโมงตรงกับช่วงที่บอก ไม่ว่าน้ำจะสูงแค่ไหน', () => {
  const v = { now: 0, wind: null, lag: 0, limit: PRESET.limit, places: PRESET.places }
  let reached = 0
  for (let peak = PRESET.limit - 0.3; peak < PRESET.limit + 0.7; peak += 0.0037) {
    // ขึ้น 3 ชั่วโมง ลง 3 ชั่วโมง ทุก 10 นาที
    const pts = Array.from({ length: 73 }, (_, i) => ({ t: i * 10 * MIN, level: peak - Math.abs(i - 36) * 0.05 }))
    const [wave] = roundsOf(pts, extremes(pts), v)
    if (!wave) continue
    const falls = fallsAt(pts, wave)
    assert.ok(falls > wave.peakT && falls - wave.peakT <= 10 * MIN)
    for (const p of withMain(PRESET.places)) {
      const { wet, short, slots, marks } = placeRound(pts, PRESET.limit, p, wave)
      assert.equal(short >= 0, !wet, `${p.name} ${peak}`)
      assert.ok(slots.every((s, i) => s.t % (HOUR / 2) === 0 && (!i || s.t - slots[i - 1].t === HOUR / 2)))
      if (wave.end > wave.start) assert.ok(slots[0].t <= wave.start && slots[slots.length - 1].t >= wave.end)
      if (!wet) { assert.ok(slots.every((s) => s.cm === 0) && !marks.length); continue }
      reached++
      assert.ok(wave.start <= wet.start && wet.start <= wet.peakT && wet.peakT <= wet.end && wet.end <= wave.end)
      for (const s of slots) {
        const inside = s.t > wet.start && s.t < wet.end
        assert.equal(s.still, s.t >= wet.end && held(p) > 0)
        assert.ok(s.still ? s.cm === held(p) : inside ? s.cm <= wet.cm : s.cm === 0, `${p.name} ${peak} ${s.t / HOUR}`)
      }
      for (const m of marks) assert.ok(m.start >= wet.start && (m.end === null ? Boolean(p.rim) : m.end > m.start && m.end <= wet.end))
    }
  }
  assert.ok(reached > 500)
})

test('รอบที่เลือกดูได้: ถ้า 7 วันนี้น้ำไม่ถึงเลย บอกว่าครั้งที่สูงที่สุดยังห่างจากพื้นแค่ไหน', () => {
  const pts = [2.5, 2.7, 2.5, 2.9, 2.5].map((level, i) => ({ t: i * 6 * HOUR, level }))
  const low = { name: 'ที่ล้างจาน', up: -5 }
  const wind = { cycle: 0, points: [-6, 0, 6, 12].map((h) => ({ t: h * HOUR, level: 0 })) }
  const v = { now: HOUR, wind, lag: 0, limit: 3, places: [low] }
  const [round, ...rest] = roundsOf(pts, extremes(pts), v)
  assert.equal(rest.length, 0)
  assert.equal(round.start, round.end)
  assert.ok(Math.abs(placeRound(pts, 3, low, round).short - (95 - round.peak * 100 + 200)) < 1e-6)
  // มีรอบที่ผ่านไปแล้ว ก็ยังบอกครั้งที่สูงที่สุดข้างหน้าด้วย
  const flooded = [2.5, 3.2, 2.5, 2.9, 2.5].map((level, i) => ({ t: i * 6 * HOUR, level }))
  const kinds = (wind: Surge | null) => roundsOf(flooded, extremes(flooded), { ...v, wind, now: 13 * HOUR }).map((s) => s.end > s.start)
  assert.deepEqual(kinds(wind), [true, false])
  // รอบที่ผ่านไปแล้วและไม่มีข้อมูลลม บอกความลึกไม่ได้ จึงไม่ให้เลือกดู
  assert.deepEqual(kinds(null), [false])
})

test('จุดที่ต่ำกว่าลาน: มีน้ำก่อนและนานกว่าลาน และท่วมได้แม้ลานแห้ง', () => {
  const pts = [2.5, 3, 3.4, 3, 2.5, 2.95, 2.5].map((level, i) => ({ t: i * HOUR, level }))
  const low = { name: 'ใต้อาคาร', up: -10 }
  const floods = spansAbove(pts, 3)
  assert.equal(floods.length, 1)
  const [spot] = placeFloods(pts, { limit: 3, places: [low] }, floods[0])
  assert.ok(spot.wet!.start < floods[0].start && spot.wet!.end > floods[0].end)
  assert.equal(spot.wet!.cm, 50)
  assert.deepEqual(wetSpans(pts, 3, low).map((s) => s.cm), [50, 5])
  assert.deepEqual([deepAt(low, 8), deepAt(low, -4), deepAt(low, -12)], [18, 6, 0])
  assert.deepEqual([deepAt({ name: 'ทางเดิน', up: -10, rim: 14 }, 3), deepAt({ name: 'ทางเดิน', up: -10, rim: 14 }, 6)], [0, 16])
})

test('ความลึกบอกเป็นช่วงเสมอ วัดจริงแล้วแคบลง แต่วันต่อ ๆ ไปยังกว้างเท่าเดิม', () => {
  assert.deepEqual([cmText(20, true), cmText(20, true, true), cmText(3, true), cmText(20, false), cmText(20, false, true)], ['15–25', '12–28', '0–8', '17–23', '12–28'])
  assert.deepEqual([isLater(fromInput('2026-12-27T00:00'), fromInput('2026-12-26T23:59')), isLater(fromInput('2026-12-26T23:59'), fromInput('2026-12-26T00:00'))], [true, false])
})

test('เครื่องวัดจริง: ตัดค่าว่างและค่ากระโดด', () => {
  const row = (at: string, value: number | null) => ({ datetime: `2026-12-26 ${at}`, value })
  const g = parseGauge([row('12:00', 2.7), row('12:10', null), row('12:20', 2.72), row('12:30', 10.11), row('12:40', 0.1), row('12:50', 2.74), row('13:00', 2.75)], 5)
  assert.deepEqual(g.points.map((p) => p.level), [2.7, 2.72, 2.74, 2.75])
  assert.equal(g.points[0].t, fromInput('2026-12-26T12:00'))
  assert.throws(() => parseGauge([row('12:00', null)], 0))
})

test('เครื่องวัดจริง: ถามใหม่เมื่อน่าจะมีค่าใหม่เท่านั้น และใช้ชุดที่ค่าล่าสุดใหม่กว่าเสมอ', () => {
  const now = fromInput('2026-12-28T14:40')
  const made = (got: number, last: number) => ({ got: now - got * MIN, points: [{ t: now - DAY, level: 2.5 }, { t: now - last * MIN, level: 2.6 }] })
  // เครื่องวัดส่งค่าทุก 10 นาที ช้าราว 10 นาที ถ้าเครื่องวัดเงียบไป ถามซ้ำได้ทุก 5 นาที
  assert.deepEqual([made(12, 19), made(12, 21), made(4, 300), made(6, 300)].map((g) => isRecent(g, now)), [true, false, true, false])
  const [old, fresh, dead] = [made(200, 210), made(30, 40), made(DAY / MIN, DAY / MIN + 10)]
  assert.equal(latestGauge(now, old, fresh), fresh)
  assert.equal(latestGauge(now, fresh, old), fresh)
  assert.equal(latestGauge(now, null, undefined, old), old)
  assert.equal(latestGauge(now, dead, null), null)
})

test('เครื่องวัดจริง: ปรับระดับให้ตรงกับที่วัด แล้วค่อย ๆ จาง มีขอบเขตกันน้ำหลากและเครื่องเสีย', () => {
  const at = fromInput('2026-12-26T13:00')
  const made = (off: number) => ({ got: 0, points: Array.from({ length: 13 }, (_, i) => at + (i - 12) * 10 * 60_000).map((t) => ({ t, level: levelAt(t - GAUGE.lag * 60_000, null) - GAUGE.zero + off })) })
  const fix = (off: number, lag = GAUGE.lag) => gaugeFix(made(off), null, lag)
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ${b}`)
  near(fix(0.05)(at), 0.05)
  near(fix(0.05)(at - 45 * 60_000), 0.05)
  near(fix(0.05, 100)(at + 30 * 60_000), 0.05)
  assert.ok(fix(0.05)(at + 2 * HOUR) < 0.03 && fix(0.05)(at + 2 * HOUR) > 0.025)
  assert.ok(Math.abs(fix(0.05)(at + DAY) - 0.02) < 0.001)
  near(fix(0.05)(at + 5 * DAY), 0)
  // น้ำหลากจากต้นคลองปรับขึ้นได้ไม่เกิน 20 ซม.   near(fix(0.8)(at), 0.2)
  // น้ำสูงสุดในคลองต่ำกว่าที่คำนวณ ปรับลงเฉพาะส่วนที่เกิน 3 ซม. ไม่เกิน 12 ซม. ต่ำผิดปกติถือว่าเครื่องเสีย ไม่ปรับ
  const top = tideOf(at - GAUGE.lag * MIN).high!.t + GAUGE.lag * MIN
  near(fix(-0.05)(top), -0.02)
  near(fix(-0.25)(top), -0.12)
  assert.deepEqual([fix(-0.02)(at), fix(-0.6)(at), gaugeFix(null, null, 70)(at)], [0, 0, 0])
  // ขาขึ้นยังไม่ปรับลง และไม่ส่งต่อถึงรอบน้ำของวันถัดไป เพราะบอกต่ำไปอันตรายกว่า
  for (const t of [at - 2 * HOUR, at + DAY]) near(fix(-0.25)(t), 0)
  assert.deepEqual([0.8, 0.05, -0.05, -0.6].map((off) => reading(made(off), null).miss?.cm ?? null), [80, 5, -5, null])
  // ก่อนมีค่าแรก ค่อย ๆ เข้าหา ไม่กระโดด
  near(fix(0.06)(at - 2.5 * HOUR), 0.03)
  const base = { wind: null, rain: null, lag: 70 }
  const [a, b] = [null, made(0.05)].map((gauge) => schoolSeries({ ...base, gauge }, at, at + HOUR)[0].level)
  near(b - a, 0.05)
})

test('เครื่องวัดจริง: ปรับลงแล้วเวลาน้ำสูงสุดไม่เลื่อน น้ำยังขึ้นตลอดจนถึงตอนนั้น และเส้นไม่กระโดดตอนน้ำต่ำสุด', () => {
  // วันที่ 27 และ 28 ธ.ค. 2569 คลองต่ำกว่าที่คำนวณ 6–9 ซม. แต่ยังขึ้นถึงราว 13:50 และ 14:10 น.
  for (const day of ['2026-12-27', '2026-12-28']) {
    const [from, to] = ['08:00', '23:50'].map((s) => fromInput(`${day}T${s}`))
    for (const off of [-0.06, -0.09, -0.25]) {
      const gauge = { got: 0, points: Array.from({ length: (fromInput(`${day}T14:30`) - from) / (10 * MIN) + 1 }, (_, i) => from + i * 10 * MIN).map((t) => ({ t, level: levelAt(t - GAUGE.lag * MIN, null) - GAUGE.zero + off })) }
      const [plain, fixed] = [null, gauge].map((g) => schoolSeries({ wind: null, rain: null, lag: 70, gauge: g }, from, to + 8 * HOUR))
      const top = (p: typeof plain) => p.reduce((a, b) => (b.level > a.level ? b : a))
      assert.ok(Math.abs(top(fixed).t - top(plain).t) <= 10 * MIN, `${day} ${off} ${clock(top(fixed).t)} ${clock(top(plain).t)}`)
      const drop = Math.min(0.12, -off - 0.03)
      assert.ok(Math.abs(top(plain).level - top(fixed).level - drop) < 0.005)
      const low = fixed.findLast((p, i) => p.t < top(fixed).t && fixed[i - 1]?.level >= p.level)
      assert.ok(!low || low.t < top(fixed).t - 6 * HOUR, `${day} ${off} น้ำลงก่อนถึงจุดสูงสุด ${low && clock(low.t)}`)
      const gap = fixed.map((p, i) => p.level - plain[i].level)
      // ก่อนแก้ เส้นกระโดด 5 ซม. ในก้าวเดียวตอนน้ำลงต่ำสุด
      assert.ok(gap.every((g, i) => !i || Math.abs(g - gap[i - 1]) < 0.025), `${day} ${off} เส้นกระโดด`)
    }
  }
})

test('เครื่องวัดจริง: คลองที่ระบายช้าตอนน้ำลง ไม่ดันตัวเลขของวันถัดไปขึ้น แต่ถ้าสูงผิดปกติยังนับ', () => {
  const [from, top, end] = ['08:00', '14:00', '16:30'].map((s) => fromInput(`2026-12-26T${s}`))
  const made = (extra: (t: number) => number) => ({ got: 0, points: Array.from({ length: (end - from) / (10 * MIN) + 1 }, (_, i) => from + i * 10 * MIN).map((t) => ({ t, level: levelAt(t - GAUGE.lag * MIN, null) - GAUGE.zero + extra(t) })) })
  // เหมือนวันที่ 26 ธ.ค. ตอนน้ำสูงสุดตรงกับที่คำนวณ แล้วขาลงค่อย ๆ ห่างขึ้นถึง 9 ซม.
  const slow = made((t) => (0.09 * Math.max(0, t - top)) / (end - top))
  const fix = gaugeFix(slow, null, GAUGE.lag)
  for (const t of [top, end, top + DAY]) assert.ok(fix(t) < 0.01, `${fix(t)}`)
  const seen = reading(slow, null).miss!
  assert.ok(Math.abs(seen.cm) <= 1 && seen.t >= top && seen.t < end - HOUR)
  // ทะเลสูงขึ้นจริงตอนขาลง เช่นลมแรงขึ้น นับส่วนที่เกิน 10 ซม.
  const storm = made((t) => (t > top + 40 * MIN ? 0.25 : 0))
  assert.ok(Math.abs(gaugeFix(storm, null, GAUGE.lag)(end) - 0.15) < 1e-6)
  assert.deepEqual(reading(storm, null).miss, { t: end, cm: 25 })
})

test('เครื่องวัดจริง: สรุปว่าขึ้น ลง หรือทรงตัว และสูงสุดวันนี้เทียบเมื่อวาน', () => {
  const t = fromInput('2026-12-26T13:00')
  const g = { got: 0, points: [{ t: t - DAY, level: 2.6 }, ...[2.7, 2.78, 2.76, 2.74, 2.72, 2.7].map((level, i) => ({ t: t + i * 10 * 60_000, level }))] }
  const r = reading(g, null)
  assert.deepEqual([r.top.level, r.prev!.level, r.last.level, r.speed], [2.78, 2.6, 2.7, -12])
  assert.deepEqual([moving(-12), moving(2), moving(8), moving(null)], ['น้ำกำลังลงชั่วโมงละ 12 ซม.', 'น้ำทรงตัว', 'น้ำกำลังขึ้นชั่วโมงละ 8 ซม.', ''])
})

test('ค่าตั้งต้นตรงกับที่ครูบอกและภาพวันที่ 26 ธ.ค. 2569', () => {
  const noon = fromInput('2026-12-26T12:00')
  const pts = [-0.5, 0, -0.5].map((d, i) => ({ t: noon + i * 5 * HOUR, level: EVENT.peak + d }))
  const all = withMain(PRESET.places)
  const spots = placeFloods(pts, { limit: PRESET.limit, places: all }, floodSpans(pts, PRESET)[0])
  const order = ['ที่ล้างจาน', 'หน้าห้องน้ำ', 'ทางเชื่อมโรงอาหาร', 'หน้าอาคาร 2', 'หน้าสหกรณ์', 'ทางเดินอาคาร 5', 'ใต้อาคาร 8', 'ใต้อาคาร 4']
  // โรงจอดรถ โรงอาหาร และถนนข้างป่าโกงกางครูไม่ได้บอกลำดับ
  const told = (names: string[]) => names.filter((n) => order.includes(n))
  const wet = spots.filter((s) => s.wet)
  assert.deepEqual(told([...wet].sort((a, b) => a.wet!.start - b.wet!.start).map((s) => s.name)), order)
  // ที่ล้างจานขึ้นก่อน หน้าห้องน้ำตามมาติด ๆ และไม่ช้ากว่าทางเชื่อม แล้วจึงถึงหน้าอาคาร 2
  assert.ok(wet[1].wet!.start > wet[0].wet!.start)
  assert.ok(wet[2].wet!.start >= wet[1].wet!.start)
  assert.ok(wet[3].wet!.start > wet[2].wet!.start)
  // ทุกหน้าจอต้องเรียงตามนี้
  assert.deepEqual(told(all.map((p) => p.name)), order)
  assert.deepEqual(told(EVENT_PLACES.map((p) => p.name)), order)
  // น้ำวันนั้นไม่เข้าอาคาร 2 และห้องสหกรณ์ แต่เข้าห้องอาคาร 5 ลึกราว 20 ซม. ส่วนถนนข้างป่าโกงกางแห้ง
  const cm = (name: string) => spots.find((s) => s.name === name)!.wet?.cm ?? 0
  assert.deepEqual(['หน้าอาคาร 2', 'หน้าสหกรณ์', 'ทางเดินอาคาร 5'].map((n) => cm(n) >= all.find((p) => p.name === n)!.door!), [false, false, true])
  assert.deepEqual([cm('ทางเดินอาคาร 5'), cm('ถนนข้างป่าโกงกาง')], [20, 0])
  // ครูกะว่าที่ล้างจานลึกราวหัวเข่า
  assert.equal(bodyWord(cm('ที่ล้างจาน')), 'ประมาณเข่า')
  assert.ok(PRESET.places.length <= MAX_PLACES && PRESET.places.filter((p) => p.pic).length <= 5)
})

/** ผลของลมจาก NOAA วันที่ 26 ธ.ค. 2569 (เมตร) */
const BLOWN = { cycle: 0, points: [[0, 0.2], [6, 0.216], [8, 0.231], [10, 0.261], [11, 0.276], [12, 0.266], [13, 0.255], [14, 0.245], [16, 0.26], [20, 0.26], [24, 0.26]].map(([h, level]) => ({ t: EVENT.day + h * HOUR, level })) }

test('วันที่ 26 ธ.ค. 2569: เวลาและความลึกตรงกับวิดีโอ คำบอกของครู และกล้องวงจรปิด', () => {
  const at = (s: string) => fromInput(`2026-12-26T${s}`)
  const pts = schoolSeries({ wind: BLOWN, rain: null, gauge: null, lag: PRESET.lag }, at('06:00'), at('20:00'))
  const depth = (s: string) => (pts.find((p) => p.t >= at(s))!.level - PRESET.limit) * 100
  const all = withMain(PRESET.places)
  const [flood] = spansAbove(pts, PRESET.limit)
  const spot = (name: string) => placeFloods(pts, { limit: PRESET.limit, places: all }, flood).find((s) => s.name === name)!.wet!
  // วิดีโอ 12:05 น. น้ำล้นสันสีฟ้าเข้ามาแล้ว ครูบอกว่ายังขึ้นตอน 13:08 และเริ่มลดก่อน 13:28 น.
  assert.ok(spot('ทางเดินอาคาร 5').start > at('11:40') && spot('ทางเดินอาคาร 5').start < at('12:05'))
  assert.ok(flood.peakT > at('12:50') && flood.peakT < at('13:28'), clock(flood.peakT))
  assert.ok(Math.abs(flood.peak - EVENT.peak) < 0.015)
  // กล้อง 13:37 กับ 14:46 น. ทางเดินหน้าสหกรณ์: น้ำลดราว 20 ซม.
  const fell = depth('13:37') - depth('14:46')
  assert.ok(fell > 17 && fell < 24, `ลด ${fell.toFixed(1)}`)
  // กล้อง 14:47 น. พื้นดินหน้าอาคาร 2 ยังมีน้ำตื้น ๆ จุดอื่นน้ำข้างนอกพ้นพื้นหรือต่ำกว่าสันแล้ว
  assert.ok(depth('14:47') > -4 && depth('14:47') < 6)
  assert.ok(all.filter((p) => p.up > 0).every((p) => depth('14:47') < gate(p)))
  // กล้อง 15:25 น. พื้นที่ล้างจานเพิ่งพ้นน้ำ ครูบอกว่าต่ำเกือบถึงระดับน้ำ
  const bare = gate(all[0]) - depth('15:25')
  assert.ok(bare > 0 && bare < 4, `พ้นน้ำ ${bare.toFixed(1)}`)
  // กล้อง 15:26 น. ทางเชื่อมแห้ง แต่ครูบอกว่าพื้นเกือบเท่าระดับน้ำ
  const path = gate(all[2]) - depth('15:26')
  assert.ok(path > 2 && path < 8, `สูงกว่าน้ำ ${path.toFixed(1)}`)
  // จุดที่น้ำขังตามกล้อง
  assert.deepEqual(all.filter(held).map((p) => p.name), ['ทางเดินอาคาร 5', 'ใต้อาคาร 8'])
})

test('น้ำสูงสุดช้ากว่าทะเลเต็มที่ ขาขึ้นและขาลงช้าน้อยกว่า และเวลาทะเลเดินหน้าเสมอ', () => {
  const late = (s: string) => Math.round((fromInput(`2026-12-26T${s}`) - seaTime(fromInput(`2026-12-26T${s}`), 70)) / MIN)
  assert.deepEqual([riseLag(70), ebbLag(70)], [62, 30])
  assert.deepEqual(['08:00', '10:00', '13:15', '15:30', '20:00'].map(late), [riseLag(70), riseLag(70), 70, ebbLag(70), ebbLag(70)])
  // สองชั่วโมงครึ่งก่อนน้ำสูงสุดค่อย ๆ ช้าลง
  assert.ok(late('12:06') > riseLag(70) && late('12:06') < 70)
  for (const lag of [0, 70, 360]) {
    let before = -Infinity
    for (let t = fromInput('2026-12-01T00:00'); t < fromInput('2027-02-01T00:00'); t += 10 * MIN) {
      const sea = seaTime(t, lag)
      assert.ok(sea > before, `${lag} ${new Date(t).toISOString()}`)
      before = sea
    }
  }
})

test('บันทึกตอนน้ำลด แล้วแอปบอกความลึกเท่าที่บันทึก', () => {
  const t = fromInput('2026-12-26T14:20')
  const e = { id: 'a', t, depth: 12, base: MAIN, note: '', wind: null }
  const limit = calibrate([e], 70)!.level
  assert.ok(Math.abs(seaDuring(e, 70) - 0.12 - limit) < 1e-9)
  assert.ok(Math.abs((schoolSeries({ wind: null, rain: null, gauge: null, lag: 70 }, t, t + HOUR)[0].level - limit) * 100 - 12) < 0.2)
})

test('เครื่องวัดจริง: ค่าขาลงแปลงเป็นน้ำที่โรงเรียนซึ่งลดเร็วกว่าในคลอง', () => {
  const t = fromInput('2026-12-26T15:00')
  const points = [t - 4 * HOUR, t].map((x) => ({ t: x, level: levelAt(x - GAUGE.lag * MIN, null) - GAUGE.zero }))
  const line = schoolSeries({ wind: null, rain: null, gauge: null, lag: 70 }, t - 4 * HOUR, t)
  const [up, down] = atSchool(points, null, 70)
  assert.ok(Math.abs(up.level - line[0].level) < 0.002 && Math.abs(down.level - line.at(-1)!.level) < 0.002)
  assert.ok(points[1].level + GAUGE.zero - down.level > 0.08)
})

/** ผลของลมจาก NOAA รอบ 01:00 น. วันที่ 27 ธ.ค. 2569 (เมตร) */
const SUNDAY = (() => {
  const day = fromInput('2026-12-27T00:00')
  return { cycle: day + HOUR, points: [[2, 0.349], [5, 0.395], [8, 0.395], [11, 0.456], [14, 0.407], [17, 0.36]].map(([h, level]) => ({ t: day + h * HOUR, level })) }
})()

test('วันที่ 27 ธ.ค. 2569 10:54 น.: จุดที่มีน้ำและจุดที่แห้งตรงกับกล้องวงจรปิด', () => {
  const at = fromInput('2026-12-27T10:54')
  const [a, b] = schoolSeries({ wind: SUNDAY, rain: null, gauge: null, lag: PRESET.lag }, at, at + 10 * MIN)
  const depth = (a.level - PRESET.limit) * 100
  assert.ok(b.level > a.level)
  const cm = (name: string) => depth - PRESET.places.find((p) => p.name === name)!.up
  // พื้นดินหน้าอาคาร 2 มีน้ำตื้น ๆ แล้ว (กล้องให้ 1–6 ซม.) ที่ล้างจานน้ำเกือบเสมอขั้น ลานห้องน้ำท่วมแค่ฝั่งรางน้ำ หน้าประตูซึ่งสูงกว่าราว 12 ซม. ยังแห้ง
  assert.ok(depth > 1 && depth < 6, `หน้าอาคาร 2 ลึก ${depth.toFixed(1)}`)
  assert.ok(cm('ที่ล้างจาน') > 10 && cm('ที่ล้างจาน') < 18)
  assert.ok(cm('หน้าห้องน้ำ') > 2 && cm('หน้าห้องน้ำ') < 14)
  for (const dry of ['หน้าสหกรณ์', 'ทางเดินอาคาร 5', 'ใต้อาคาร 8', 'ใต้อาคาร 4', 'ที่กั้นห้องอนุบาล', 'โรงจอดรถ', 'ถนนข้างป่าโกงกาง']) assert.equal(deepAt(PRESET.places.find((p) => p.name === dry)!, depth), 0, dry)
})

test('วันที่ 27 ธ.ค. 2569 11:36 น.: ความลึกตรงกับกล้องวงจรปิด 19 ตัว', () => {
  const at = fromInput('2026-12-27T11:36')
  const depth = (schoolSeries({ wind: SUNDAY, rain: null, gauge: null, lag: PRESET.lag }, at, at + 10 * MIN)[0].level - PRESET.limit) * 100
  const cm = (name: string) => depth - PRESET.places.find((p) => p.name === name)!.up
  // เทียบเส้นน้ำบนกำแพงและประตูกับภาพ 26 ธ.ค. 13:37 น. จากกล้องตัวเดียวกัน
  assert.ok(depth > 20 && depth < 23, `หน้าอาคาร 2 ลึก ${depth.toFixed(1)}`)
  assert.ok(cm('หน้าสหกรณ์') > 7 && cm('หน้าสหกรณ์') < 10)
  assert.ok(cm('ใต้อาคาร 8') > 0 && cm('ใต้อาคาร 8') < 4)
  assert.ok(cm('โรงจอดรถ') > 1 && cm('โรงจอดรถ') < 5)
  // น้ำเสมอสันอาคาร 5
  assert.ok(Math.abs(depth - gate(PRESET.places.find((p) => p.name === 'ทางเดินอาคาร 5')!)) < 2)
  // ยังแห้ง: ใต้อาคาร 4 ที่กั้นห้องอนุบาล ถนนข้างป่าโกงกาง โรงอาหารในแนวเสา พื้นห้องน้ำ และพื้นหน้าห้องสหกรณ์
  assert.ok(['ใต้อาคาร 4', 'ที่กั้นห้องอนุบาล', 'ถนนข้างป่าโกงกาง', 'โรงอาหาร'].every((n) => cm(n) < 0))
  for (const name of ['หน้าห้องน้ำ', 'หน้าสหกรณ์']) assert.ok(cm(name) < PRESET.places.find((p) => p.name === name)!.door!)
})

test('วันที่ 27 ธ.ค. 2569 11:53 น.: ใต้อาคาร 4 เพิ่งถึงขอบพื้น และที่กั้นห้องอนุบาลยังพ้นน้ำ', () => {
  const depth = (s: string) => {
    const at = fromInput(`2026-12-27T${s}`)
    return (schoolSeries({ wind: SUNDAY, rain: null, gauge: null, lag: PRESET.lag }, at, at + 10 * MIN)[0].level - PRESET.limit) * 100
  }
  const up = (name: string) => PRESET.places.find((p) => p.name === name)!.up
  // น้ำขึ้นจาก 11:36 น. ราว 3 ซม. จากราว 21 ซม.
  assert.ok(depth('11:53') > 23 && depth('11:53') < 26, `หน้าอาคาร 2 ลึก ${depth('11:53').toFixed(1)}`)
  assert.ok(Math.abs(depth('11:53') - up('ใต้อาคาร 4')) < 2)
  assert.ok(depth('11:53') < up('ที่กั้นห้องอนุบาล'))
})

test('วันที่ 27 ธ.ค. 2569 13:37 น.: น้ำแผ่ทั่วพื้นที่แล้วขึ้นช้าลง ตรงกับกล้องวงจรปิด 17 ตัว', () => {
  const at = (s: string) => fromInput(`2026-12-27T${s}`)
  const pts = schoolSeries({ wind: SUNDAY, rain: null, gauge: null, lag: PRESET.lag }, at('08:00'), at('20:00'))
  const depth = (pts.find((p) => p.t >= at('13:37'))!.level - PRESET.limit) * 100
  const cm = (name: string) => depth - PRESET.places.find((p) => p.name === name)!.up
  // บัวผนังลานสีแดงจมมิดพอดี ลานสูงกว่าพื้นดิน 18 ซม. บัวสูงราว 10 ซม.
  assert.ok(depth > 26.5 && depth < 29.5, `หน้าอาคาร 2 ลึก ${depth.toFixed(1)}`)
  assert.ok(cm('ใต้อาคาร 4') > 1.5 && cm('ใต้อาคาร 4') < 5)
  // ที่กั้นห้องอนุบาลน้ำเกือบเสมอขอบบน โรงอาหารในแนวเสากับกลางถนนข้างป่าโกงกางยังแห้ง
  assert.ok(Math.abs(cm('ที่กั้นห้องอนุบาล')) < 1.5)
  for (const dry of ['โรงอาหาร', 'ถนนข้างป่าโกงกาง']) assert.equal(deepAt(PRESET.places.find((p) => p.name === dry)!, depth), 0, dry)
  // สูงกว่าวันก่อนไม่กี่ ซม.
  const top = spansAbove(pts, PRESET.limit)[0].peak - EVENT.peak
  assert.ok(top > 0.01 && top < 0.06, `ต่างจากวันก่อน ${top.toFixed(3)}`)
  // พ้นเวลาสูงสุดแล้วน้ำยังนิ่งอยู่นาน ห้ามบอกว่ากำลังลด จนกว่าจะต่ำลงให้เห็น
  const said = (s: string) => compute({ now: at(s), wind: SUNDAY, rain: null, gauge: null, ...PRESET })
  assert.deepEqual(['13:20', '13:55', '14:50'].map((s) => said(s).title), ['น้ำน่าจะเข้าโรงเรียนแล้ว', 'น้ำในโรงเรียนทรงตัว', 'น้ำในโรงเรียนกำลังลด'])
  assert.match(said('13:55').detail, /^น่าจะเริ่มลงราว 14:\d\d น\. และลดหมดทุกจุดราว 16:\d\d น\.$/)
})

test('วันที่ 27 ธ.ค. 2569 14:21 น.: ทะเลจริงต่ำกว่าที่คำนวณ เครื่องวัดช่วยปรับลงให้ใกล้กล้องวงจรปิด 18 ตัว', () => {
  const at = (s: string) => fromInput(`2026-12-27T${s}`)
  // ค่าจริงของคลองสวี ทุก 10 นาทีจาก 11:00 น.
  const levels = [2.51, 2.54, 2.58, 2.59, 2.61, 2.65, 2.68, 2.7, 2.74, 2.75, 2.78, 2.8, 2.81, 2.83, 2.84, 2.85, 2.85, 2.87, 2.85, 2.85, 2.84]
  const points = levels.map((level, i) => ({ t: at('11:00') + i * 10 * MIN, level }))
  const v = (now: string) => ({ now: at(now), wind: SUNDAY, rain: null, gauge: { got: at(now), points: points.filter((p) => p.t <= at(now)) }, ...PRESET })
  const depth = (now: string, s = now) => (schoolSeries(v(now), at(s), at(s) + 10 * MIN)[0].level - PRESET.limit) * 100
  // บัวผนังลานสีแดงและเสาใต้อาคาร 8: หน้าอาคาร 2 ลึกราว 28 ซม. ตอน 13:37 น. และราว 24 ซม. ตอน 14:21 น.
  assert.ok(Math.abs(depth('13:37') - 28) < 3, `13:37 ${depth('13:37').toFixed(1)}`)
  assert.ok(Math.abs(depth('14:21') - 23.7) < 3, `14:21 ${depth('14:21').toFixed(1)}`)
  // ขาขึ้นแทบไม่ถูกปรับลง (ไม่ถึง 1 มม.) ความลึกยังตรงกับกล้องเหมือนตอนไม่มีเครื่องวัด
  const plain = (s: string) => (schoolSeries({ ...v(s), gauge: null }, at(s), at(s) + 10 * MIN)[0].level - PRESET.limit) * 100
  for (const s of ['11:36', '11:53']) assert.ok(Math.abs(depth('14:21', s) - plain(s)) < 0.1, `${s} ${depth('14:21', s)} ${plain(s)}`)
  assert.ok(plain('14:21') - depth('14:21') > 1)
  // เครื่องวัดขึ้นถึงสูงสุดตอน 13:50 น. ภาพ 14:21 น. เห็นน้ำลดแล้ว
  const said = compute(v('13:37'))
  assert.match(said.detail, /^สูงสุดราว 13:[34]\d น\./, said.detail)
  assert.deepEqual(['13:37', '13:55', '14:30'].map((s) => compute(v(s)).title), ['น้ำน่าจะเข้าโรงเรียนแล้ว', 'น้ำในโรงเรียนทรงตัว', 'น้ำในโรงเรียนกำลังลด'])
})

test('ย้อนดูวันที่ผ่านมา: ใช้ค่าลมที่เก็บไว้จึงยังตรงกับกล้อง และไม่ลากเส้นข้ามช่วงที่ไม่มีข้อมูล', () => {
  const at = fromInput('2026-12-27T13:37')
  const day = fromInput('2026-12-28T00:00')
  const latest = (shift: number) => ({ cycle: day + shift, points: [[-4, 0.356], [-1, 0.385], [2, 0.421]].map(([h, level]) => ({ t: day + shift + h * HOUR, level })) })
  const depth = (wind: Surge) => (schoolSeries({ wind, rain: null, gauge: null, lag: PRESET.lag }, at, at + 10 * MIN)[0].level - PRESET.limit) * 100
  // กล้องเห็นหน้าอาคาร 2 ลึกราว 28 ซม. พยากรณ์รอบของวันถัดมาไม่มีค่าลมของวันนั้นแล้ว
  assert.ok(depth(latest(0)) < 10)
  const both = joinSurge(SUNDAY, latest(0))
  assert.ok(depth(both) > 26.5 && depth(both) < 29.5, depth(both).toFixed(1))
  assert.equal(both.cycle, day)
  assert.ok(both.points.every((p, i) => !i || p.t > both.points[i - 1].t))
  assert.deepEqual(joinSurge(null, latest(0)), latest(0))
  // ไม่ได้เปิดแอป 3 วัน: วันที่ขาดไปถือว่าไม่มีข้อมูล วันก่อนหน้านั้นยังมี
  const holed = joinSurge(SUNDAY, latest(3 * DAY))
  assert.equal(surgeLevel(day + DAY, holed), null)
  assert.equal(levelAt(day + DAY, holed), levelAt(day + DAY, null))
  assert.ok(surgeLevel(at, holed)! > 0.4)
  assert.deepEqual([known(day + DAY, { wind: holed, lag: 70 }), known(at, { wind: holed, lag: 70 }), known(at, { wind: null, lag: 70 })], [false, true, false])
})

/** ผลของลมจาก NOAA รอบ 01:00 น. วันที่ 28 ธ.ค. 2569 (เมตร) */
const MONDAY = (() => {
  const day = fromInput('2026-12-28T00:00')
  return { cycle: day + HOUR, points: [[-4, 0.356], [-1, 0.385], [2, 0.421], [5, 0.382], [8, 0.332], [11, 0.358], [14, 0.286], [17, 0.223], [20, 0.209]].map(([h, level]) => ({ t: day + h * HOUR, level })) }
})()

/** ค่าจริงของคลองสวี วันที่ 28 ธ.ค. 2569 ทุก 10 นาทีจาก 11:00 น. (14:00 น. ไม่ได้ส่งค่า) เท่าที่มีตอน now */
const canal = (now: number) => {
  const levels = [2.17, 2.19, 2.22, 2.26, 2.29, 2.32, 2.34, 2.37, 2.39, 2.42, 2.43, 2.45, 2.46, 2.49, 2.5, 2.5, 2.52, 2.54, null, 2.55, 2.54]
  const points = levels.flatMap((level, i) => (level === null ? [] : [{ t: fromInput('2026-12-28T11:00') + i * 10 * MIN, level }]))
  return { got: now, points: points.filter((p) => p.t <= now) }
}

test('วันที่ 28 ธ.ค. 2569: น้ำเข้า สูงสุด และเริ่มลด ตรงกับเวลาที่ครูบอก ไม่ว่าเปิดดูตอนไหน', () => {
  const at = (s: string) => fromInput(`2026-12-28T${s}`)
  for (const now of ['12:00', '13:00', '13:30', '14:10', '14:37']) {
    const pts = schoolSeries({ wind: MONDAY, rain: null, lag: PRESET.lag, gauge: canal(at(now)) }, at('08:00'), at('20:00'))
    const flood = floodSpans(pts, PRESET)[0]
    // ครู: "ขึ้น 11.40 น สูงสุด 14.10 เเละเริ่มลงเเล้วตอนนี้" (14:37 น.)
    for (const [t, real] of [[flood.start, '11:40'], [flood.peakT, '14:10'], [fallsAt(pts, flood), '14:37']] as const) {
      assert.ok(Math.abs(t - at(real)) <= 15 * MIN, `ดูตอน ${now} แอปบอก ${clock(t)} จริง ${real}`)
    }
  }
})

test('น้ำของวันนี้ลดหมดแล้ว: เริ่มเข้า สูงสุด เริ่มลง ลดหมด ยังอยู่บนหน้าจอจนเที่ยงคืน', () => {
  const at = (s: string) => fromInput(`2026-12-28T${s}`)
  const said = (now: number) => compute({ now, wind: MONDAY, rain: null, gauge: canal(now), ...PRESET })
  const words = (now: number) => said(now).rows.map((r) => r.steps.map((s) => s.short).join(' '))
  for (const now of ['14:50', '15:20', '15:41', '20:00', '23:55'].map(at)) {
    // ครูเห็นน้ำเข้า 11:40 สูงสุด 14:10 เริ่มลง 14:37 น. แอปบอกว่าลดหมด 15:30 น.
    const { rows } = said(now)
    for (const [i, real] of ['11:40', '14:10', '14:37', '15:30'].entries()) {
      assert.ok(Math.abs(rows[0].steps[i].t - at(real)) <= 15 * MIN, `ดูตอน ${clock(now)} ${rows[0].steps[i].short} ${clock(rows[0].steps[i].t)}`)
    }
    assert.deepEqual(words(now), ['เริ่มเข้า สูงสุด เริ่มลง ลดหมด', 'เริ่มขึ้น สูงสุด เริ่มลง ต่ำสุด'])
    assert.equal(startOfDay(rows[1].peakT), at('00:00') + DAY)
  }
  assert.equal(said(at('15:20')).title, 'น้ำในโรงเรียนกำลังลด')
  assert.equal(said(at('15:41')).title, 'วันนี้น้ำลดหมดแล้ว')
  assert.match(said(at('15:41')).detail, /^7 วันข้างหน้าน้ำไม่น่าถึง สูงสุด 2\.\d\d เมตร$/)
  // ข้อความที่ส่งต่อใน LINE บอกทั้งของวันนี้และพรุ่งนี้
  const text = summary({ now: at('15:41'), wind: MONDAY, rain: null, gauge: canal(at('15:41')), ...PRESET })
  assert.match(text, /วันนี้ ราว 1[12]:\d\d น\. น้ำเริ่มเข้า[\s\S]+วันนี้ ราว 14:\d\d น\. น้ำเริ่มลง[\s\S]+วันนี้ ราว 15:\d\d น\. น้ำลดหมด[\s\S]+พรุ่งนี้ ราว 1[45]:\d\d น\. น้ำเริ่มลง/)
  // ข้ามเที่ยงคืนแล้วแถวแรกเป็นของวันใหม่ และไม่พูดถึงน้ำเมื่อวานว่าเป็นของวันนี้
  const next = said(at('00:00') + DAY + 5 * MIN)
  assert.deepEqual(next.rows.slice(0, 2).map((r) => startOfDay(r.peakT)), [at('00:00') + DAY, at('00:00') + 2 * DAY])
  assert.ok(!/ลดหมด/.test(next.title))
})

test('แถวเวลาตลอดปี: มีของวันนี้และพรุ่งนี้เสมอ ครบสี่เวลา เรียงตามลำดับ ไม่ซ้ำกัน', () => {
  const from = fromInput('2027-01-01T00:00')
  let [wet, none] = [0, 0]
  for (let n = 0; n < 365; n++) {
    const today = from + n * DAY
    const now = today + ((n * 5) % 24) * HOUR + 7 * MIN
    // ลมแรงบ้างอ่อนบ้าง ให้มีทั้งวันที่น้ำเข้าและไม่เข้า
    const wind = { cycle: today, points: filled([today - 2 * DAY, (n % 4) / 10], [today + 10 * DAY, (n % 4) / 10]) }
    const { rows, tides } = compute({ now, wind, rain: null, gauge: null, ...PRESET })
    assert.ok(rows.length >= 2 && rows.length <= 3)
    for (const { steps, wet: comes, peakT } of rows) {
      const [a, b, c, d] = steps.map((s) => s.t)
      assert.ok(a < b && b <= c && c <= d && b === peakT, `${n} ${steps.map((s) => clock(s.t))}`)
      assert.equal(steps.map((s) => s.short).join(' '), comes ? 'เริ่มเข้า สูงสุด เริ่มลง ลดหมด' : 'เริ่มขึ้น สูงสุด เริ่มลง ต่ำสุด')
      if (comes) wet++
    }
    assert.ok(rows.every((r, i) => !i || r.peakT > rows[i - 1].peakT))
    // น้ำขึ้นครั้งที่สูงที่สุดของวันนี้และพรุ่งนี้ต้องอยู่ในแถว วันที่ไม่มีน้ำขึ้นสูงสุดเลยใช้รอบถัดไป
    for (const day of [today, today + DAY]) {
      const own = tides.filter((x) => startOfDay(x.peakT) === day)
      if (own.length) assert.ok(rows.includes(own.reduce((a, b) => (b.peak > a.peak ? b : a))), `${n}`)
      else none++
    }
    assert.ok(startOfDay(rows[0].peakT) <= today + DAY)
  }
  assert.ok(wet > 20 && none > 5, `น้ำเข้า ${wet} แถว ไม่มีน้ำขึ้นสูงสุด ${none} วัน`)
})

test('น้ำสูงสุดของวันบอกเวลาเดียวกันทุกหน้า: ปฏิทิน 7 วันข้างหน้า และทุกช่วงเวลาของแต่ละจุด', () => {
  const [from, to] = [fromInput('2026-12-01T00:00'), fromInput('2027-04-01T00:00')]
  const pts = schoolSeries({ wind: joinSurge(SUNDAY, MONDAY), rain: null, gauge: null, lag: PRESET.lag }, from - DAY, to + DAY)
  const turns = turnsOf(pts)
  // น้ำท่วมจริงมีไม่กี่วัน ใช้เส้นที่ต่ำกว่าเพื่อให้ได้ตรวจหลายวัน
  const waves = spansAbove(pts, 2.6)
  let seen = 0
  for (let d = from; d < to; d += DAY) {
    const flood = waves.filter((s) => s.peakT >= d && s.peakT < d + DAY).sort((a, b) => b.peak - a.peak)[0]
    if (!flood) continue
    seen++
    const top = topOf(pts, turns, d)
    assert.equal(clock(top.t), clock(flood.peakT))
    assert.ok(Math.abs(top.level - flood.peak) < 0.01)
  }
  assert.ok(seen >= 30, `ตรวจได้ ${seen} วัน`)
})

test('วันที่ 28 ธ.ค. 2569 11:59 น.: พยากรณ์ที่ไม่ได้แก้ก่อน ใกล้กับกล้องวงจรปิด 17 ตัว', () => {
  const at = fromInput('2026-12-28T11:59')
  const v = { now: at, wind: MONDAY, rain: null, gauge: null, ...PRESET }
  const depth = (schoolSeries(v, at, at + 10 * MIN)[0].level - PRESET.limit) * 100
  // น้ำเพิ่งเข้าพื้นต่ำของที่ล้างจาน (ต่ำกว่าหน้าอาคาร 2 ราว 12 ซม.) แต่ยังไม่ถึงลานห้องน้ำ (ต่ำกว่า 8 ซม.)
  assert.ok(Math.abs(depth + 11) < ROUGH_CM, `ลึก ${depth.toFixed(1)}`)
  // จุดที่เห็นว่าแห้งในภาพ แอปต้องไม่บอกว่ามีน้ำเกินช่วงที่เผื่อไว้
  for (const p of PRESET.places.filter((p) => p.name !== 'ที่ล้างจาน')) assert.ok(depth - p.up < ROUGH_CM, p.name)
})

test('น้ำแผ่ออกทั่วพื้นที่: ไม่กระทบน้ำต่ำ น้ำที่สูงกว่ายังสูงกว่าเสมอ และหักไม่เกินที่เคยเห็นจริง', () => {
  assert.deepEqual([wideCm(PRESET.limit), spreadOut(3.2), spreadOut(3.33)], [24, 0, 0])
  let before = -Infinity
  for (let level = 3; level < 5; level += 0.01) {
    const real = level - spreadOut(level)
    assert.ok(real > before && level - real <= 0.12 + 1e-9, level.toFixed(2))
    before = real
  }
})

test('ความสูงพื้นชุดก่อนที่เก็บไว้ในเครื่องหรือในลิงก์ เปลี่ยนเป็นชุดใหม่ จุดที่คนตั้งเองไม่แตะ', () => {
  // ชุดแรกไม่มีที่ล้างจาน หน้าห้องน้ำ ทางเชื่อม โรงอาหาร และที่กั้นห้องอนุบาล ต้องเติมให้ครบ
  const added = [...ADDED, ...LATEST]
  const oldName = (name: string) => Object.keys(RENAMED).find((n) => RENAMED[n] === name) ?? name
  const was = (p: Place, i: number) => ({ name: oldName(p.name), up: WAS_UP[oldName(p.name)].at(i)! })
  const first = PRESET.places.filter((p) => !added.includes(p.name)).map((p) => was(p, 0))
  assert.equal(first.length + added.length, PRESET.places.length)
  assert.deepEqual(renewed(first), PRESET.places)
  // ชุดก่อนกล้อง 27 ธ.ค. 11:36 น. ยังไม่มีโรงอาหาร ชุดถัดมามีแล้วแต่ยังไม่มีที่กั้นห้องอนุบาล
  const second = PRESET.places.filter((p) => !LATEST.includes(p.name)).map((p) => (['ใต้อาคาร 4', 'โรงจอดรถ', 'หน้าห้องน้ำ'].includes(p.name) ? was(p, -1) : p))
  assert.deepEqual(renewed(second), PRESET.places)
  const third = PRESET.places.filter((p) => p.name !== 'ที่กั้นห้องอนุบาล').map((p) => (p.name === 'ใต้อาคาร 4' ? was(p, -1) : p))
  assert.deepEqual(renewed(third), PRESET.places)
  // ชุดก่อนกล้อง 27 ธ.ค. 13:37 น. บอกว่าโรงอาหารและถนนข้างป่าโกงกางต่ำกว่าจริง
  const fourth = sortPlaces(PRESET.places.map((p) => (['โรงอาหาร', 'ถนนข้างป่าโกงกาง'].includes(p.name) ? was(p, -1) : p)))
  assert.deepEqual(fourth.map((p) => p.name).slice(-4), ['โรงอาหาร', 'ใต้อาคาร 4', 'ที่กั้นห้องอนุบาล', 'ถนนข้างป่าโกงกาง'])
  assert.deepEqual(renewed(fourth), PRESET.places)
  const own = [{ name: 'โรงอาหาร', up: 3 }, { name: 'โรงจอดรถ', up: 9 }]
  assert.deepEqual(renewed(own), [...PRESET.places.slice(0, ADDED.length), ...own])
  // รายการที่คนตั้งเองทั้งหมด หรือลบบางจุดออกจากชุดใหม่แล้ว ไม่เติมกลับ
  for (const list of [own.slice(0, 1), PRESET.places.slice(1), PRESET.places.filter((p) => !LATEST.includes(p.name)), []]) assert.deepEqual(renewed(list), list)
})

test('ระดับน้ำนาทีใดก็ตรงกับเส้นกราฟ ทุกหน้าจึงบอกเลขเดียวกัน', () => {
  const start = fromInput('2026-12-26T14:00')
  const pts = series(start, start + 3 * HOUR, null)
  for (const min of [4, 36.75, 59, 125]) {
    const t = start + min * 60_000
    const i = pts.findIndex((p) => p.t > t)
    const [a, b] = [pts[i - 1], pts[i]]
    assert.ok(Math.abs(levelAt(t, null) - (a.level + ((b.level - a.level) * (t - a.t)) / (b.t - a.t))) < 0.001, `นาทีที่ ${min}`)
  }
})

test('ผลของลมตอนที่บันทึก อ่านได้เฉพาะช่วงที่พยากรณ์ครอบคลุม', () => {
  const wind = { cycle: 0, points: [{ t: 0, level: 0.1 }, { t: 2 * HOUR, level: 0.3 }] }
  assert.ok(Math.abs(surgeLevel(HOUR, wind)! - 0.2) < 1e-9)
  assert.deepEqual([surgeLevel(-1, wind), surgeLevel(3 * HOUR, wind), surgeLevel(HOUR, null)], [null, null, null])
})

test('น้ำจะเข้าห้องไหม คิดเผื่อค่าคลาดเคลื่อน', () => {
  const p = { name: MAIN, up: 0, door: 17 }
  assert.deepEqual([doorText(p, 30, true, true), doorText(p, 16, true), doorText(p, 5, true), doorText({ name: 'ลาน', up: 0 }, 90, true)], ['น้ำน่าจะเข้าห้อง', 'น้ำอาจเข้าห้อง', 'น้ำไม่น่าเข้าห้อง', ''])
})

test('ข้อมูลที่เก็บไว้ในเครื่องจากรุ่นก่อน แปลงให้นับจากหน้าอาคาร 2', () => {
  const old = { id: 'a', t: 0, depth: 10, note: '', wind: null }
  const now = fromOldEntry(old)
  assert.deepEqual([now.depth, now.base, now.note], [10 + OLD_MAIN.up, MAIN, 'วัดที่ลานอาคาร 4 ได้ 10 ซม.'])
  assert.equal(fromOldEntry(now), now)
  assert.equal(withOldPlaces([]), PRESET.places)
  assert.equal(withOldPlaces([{ name: 'หน้าอาคาร 2', up: 8 }, { name: 'สนามหน้าอาคาร 5', up: -10 }]), PRESET.places)
  assert.equal(withOldPlaces([{ name: 'ห้องสมุด', up: 5 }]).find((p) => p.name === 'ห้องสมุด')!.up, 5 + OLD_MAIN.up)
})

test('เวลาน้ำสูงสุดที่โรงเรียนบอกได้ว่ามาช้ากว่าทะเลกี่นาที', () => {
  const day = fromInput('2026-12-26T00:00')
  const high = extremes(series(day, day + 24 * HOUR, null)).find((x) => x.high)!
  assert.equal(peakLag(high.t + 80 * 60_000, null), 80)
  assert.equal(peakLag(high.t - 10 * 60_000, null), 0)
  assert.equal(peakLag(high.t + 6 * HOUR, null), null)
})

test('ลานแห้งแต่จุดต่ำมีน้ำ: ต้องบอกว่าจุดไหน กี่โมง', () => {
  const now = fromInput('2026-12-28T08:00')
  const v = { now, rain: null, gauge: null, lag: PRESET.lag, places: [{ name: 'สนาม', up: -10 }, { name: 'ใต้ถุน', up: -8 }, { name: 'ห้อง', up: 5 }], rough: true, wind: { cycle: now, points: filled([now - 2 * DAY, 0], [now + 8 * DAY, 0]) } }
  const top = Math.max(...compute({ ...v, limit: 9 }).turns.filter((x) => x.high && startOfDay(x.t) === startOfDay(now)).map((x) => x.level))
  const day = compute({ ...v, limit: top + 0.05 })
  assert.equal(day.flood, null)
  assert.deepEqual([day.risk, day.title, day.spots.map((s) => [s.name, s.wet!.cm])], ['watch', 'วันนี้ น้ำจะท่วมเฉพาะจุดต่ำ', [['สนาม', 5], ['ใต้ถุน', 3]]])
  assert.match(summary({ ...v, limit: top + 0.05 }), /สนาม ลึกสุดราว 0–10 ซม\./)
  assert.equal(compute({ ...v, limit: top + 0.5 }).spots.length, 0)
})

test('น้ำเกือบถึง: บอกเวลาและจุดที่อาจมีน้ำ', () => {
  const now = fromInput('2026-12-28T08:00')
  const calm = { cycle: now, points: filled([now - 2 * DAY, 0], [now + 8 * DAY, 0]) }
  const v = { now, rain: null, gauge: null, lag: PRESET.lag, places: PRESET.places, rough: true, wind: calm }
  const top = Math.max(...compute({ ...v, limit: 9 }).turns.filter((x) => x.high && startOfDay(x.t) === startOfDay(now)).map((x) => x.level))
  // ต่ำกว่าพื้นที่ล้างจาน 2 ซม.
  const near = compute({ ...v, limit: top + 0.02 - PRESET.places[0].up / 100 })
  assert.deepEqual([near.risk, near.title, near.flood], ['watch', 'วันนี้ น้ำเกือบถึง', null])
  assert.match(near.detail, /^สูงสุดราว 14:\d\d น\. อาจมีน้ำตื้น ๆ ตรงที่ล้างจาน$/)
  // ต่ำกว่าพื้นหน้าอาคาร 2 แค่ 2 ซม. จุดที่ต่ำกว่ามีน้ำแล้ว
  const low = compute({ ...v, limit: top + 0.02 })
  assert.deepEqual([low.risk, low.title, low.flood], ['watch', 'วันนี้ น้ำจะท่วมเฉพาะจุดต่ำ', null])
  assert.match(low.detail, /^ที่ล้างจาน, หน้าห้องน้ำ, ทางเชื่อมโรงอาหาร ราว /)
  // ไม่มีจุดต่ำ คิดจากหน้าอาคาร 2 เหมือนเดิม
  assert.match(compute({ ...v, places: [], limit: top + 0.02 }).detail, /ตรงหน้าอาคาร 2$/)
})

test('น้ำยังขึ้นอยู่: ต้องยกของให้พ้นรอบนี้ก่อน พ้นเวลาสูงสุดแล้วจึงเตรียมรอบถัดไป', () => {
  const day = fromInput('2026-12-27T00:00')
  const wind = { cycle: day, points: filled([day - 2 * DAY, 0.42], [day + 2 * DAY, 0.3], [day + 8 * DAY, 0.3]) }
  const v = { now: day + 9 * HOUR, wind, rain: null, gauge: null, ...PRESET }
  const { pts, floods } = compute(v)
  const [today, tomorrow] = floods.filter((s) => s.peakT > day)
  const need = (f: typeof today) => liftCm(f, placeFloods(pts, v, f), v)
  assert.ok(need(today) > need(tomorrow))
  const said = (now: number) => Number(/ยกของสูงอย่างน้อย (\d+) ซม/.exec(summary({ ...v, now }))![1])
  for (const [t, f] of [[today.start - HOUR, today], [today.start + HOUR / 2, today], [today.peakT + HOUR / 2, tomorrow]] as const) {
    assert.deepEqual(toFace(floods, t), f)
    assert.equal(said(t), need(f))
  }
  assert.equal(toFace([], v.now), null)
})

test('น้ำเริ่มเข้าและลดหมด นับจากจุดแรกที่มีน้ำ ไม่ใช่แค่หน้าอาคาร 2', () => {
  const now = fromInput('2026-12-27T08:00')
  const wind = { cycle: now, points: filled([now - 2 * DAY, 0.25], [now + 8 * DAY, 0.25]) }
  const v = { now, wind, rain: null, gauge: null, ...PRESET }
  const { flood, steps, spots, title } = compute(v)
  const [first, main] = [spots[0], spots.find((s) => s.name === MAIN)!]
  assert.equal(title, 'วันนี้ น้ำจะเข้าโรงเรียน')
  assert.deepEqual([steps[0].t, steps[0].note, steps.at(-1)!.t], [first.wet!.start, 'ที่ล้างจาน', first.wet!.end])
  assert.ok(main.wet!.start > flood!.start && main.wet!.end < flood!.end)
  // ความลึกยังนับที่หน้าอาคาร 2
  assert.equal(main.wet!.cm, depthCm(flood!, PRESET.limit))
  // ที่โล่งลึกกว่า แต่ไม่มีของในห้องให้ยก
  assert.equal(liftCm(flood, spots, v), liftCm(flood, spots.filter((s) => !s.yard), v))
})

test('วันที่ยังไม่มีพยากรณ์ลม: เตือนถ้าลมอาจดันน้ำขึ้นมาถึง', () => {
  const t = fromInput('2027-01-22T10:26')
  const wind = (end: number) => ({ cycle: t - 3 * DAY, points: filled([t - 3 * DAY, 0], [end, 0]) })
  const x = { t, level: 3.07, high: true }
  assert.deepEqual([null, wind(t - DAY), wind(t + DAY)].map((w) => windCould(x, { wind: w, limit: 3.18, lag: 70 })), [true, true, false])
  assert.equal(windCould({ ...x, level: 2.6 }, { wind: null, limit: 3.18, lag: 70 }), false)
})

test('ไม่มีข้อมูลลม: ห้ามบอกว่าน้ำไม่ถึง ถ้าลมอาจดันน้ำขึ้นมาถึงได้', () => {
  const now = fromInput('2026-12-26T20:00')
  const base = { now, rain: null, gauge: null, lag: PRESET.lag, places: PRESET.places, rough: true }
  const calm = { cycle: now, points: filled([now - DAY, 0], [now + 8 * DAY, 0]) }
  const lost = compute({ ...base, wind: null, limit: 3.3 })
  assert.deepEqual([lost.risk, lost.title, lost.blind], ['watch', 'ยังบอกไม่ได้ว่าน้ำจะถึงไหม', true])
  assert.match(summary({ ...base, wind: null, limit: 3.3 }), /ไม่มีข้อมูลลม/)
  assert.deepEqual([liftCm(null, [], { limit: 3 }), liftCm(null, [], { limit: 3 }, true)], [50, 70])
  assert.equal(compute({ ...base, wind: calm, limit: PRESET.limit }).blind, false)
  // สองวันนี้น้ำต่ำมาก แต่วันหลัง ๆ น้ำสูง บอกได้แค่สองวัน
  const soon = compute({ ...base, now: fromInput('2026-12-31T09:00'), wind: null, limit: PRESET.limit })
  assert.deepEqual([soon.risk, soon.title, soon.blind], ['watch', 'วันนี้และพรุ่งนี้น้ำไม่ถึงโรงเรียน', true])
  assert.match(soon.detail, /ยังบอกไม่ได้/)
  const high = compute({ ...base, wind: null, limit: 4 })
  assert.deepEqual([high.risk, high.title, high.blind], ['ok', '7 วันนี้น้ำไม่ถึงโรงเรียน', false])
})

test('เทียบกับวันที่น้ำท่วม 26 ธ.ค. 2569', () => {
  assert.equal(versus(EVENT.peak + 0.08), 'สูงกว่าวันที่ 26 ธ.ค. 69 อยู่ 8 ซม.')
  assert.equal(versus(EVENT.peak - 0.18, true), 'ต่ำกว่า 18 ซม.')
  assert.equal(versus(EVENT.peak), 'ใกล้เคียงวันที่ 26 ธ.ค. 69')
})

/** คำตอบจำลองตามรูปแบบของ Open-Meteo: เวลาเป็นวินาที ฝนเป็นของชั่วโมงก่อนหน้า */
const T0 = fromInput('2026-12-27T00:00')
const meteo = (a: (number | null)[], b: (number | null)[]) => ({
  time: a.map((_, i) => (T0 + i * HOUR) / 1000),
  precipitation_ecmwf_ifs025: a, precipitation_gfs_global: b, precipitation_icon_global: a.map(() => null),
  wind_speed_10m_ecmwf_ifs025: a.map((_, i) => 10 + i), wind_gusts_10m_ecmwf_ifs025: a.map(() => null), wind_direction_10m_ecmwf_ifs025: a.map(() => 45),
}) as unknown as Parameters<typeof parseRain>[0]

test('อ่านพยากรณ์ฝน: ชั่วโมงตรงกับที่ตกจริง และแบบจำลองที่ขาดข้อมูลไม่ทำให้ฝนหายไป', () => {
  const r = parseRain(meteo([-0.1, 6, 0, null], [0, 2, 0, 4]), 0)
  // บางแบบจำลองให้ค่าติดลบเล็กน้อย
  assert.equal(r.mm[0][0], 0)
  assert.equal(r.mm.length, 2)
  // ฝนที่ระบุเวลา 01:00 คือฝนที่ตก 00:00–01:00
  assert.deepEqual(weather(r, T0, T0 + HOUR), { mm: 4, lo: 2, hi: 6, wettest: T0, wind: 11, from: 45, gust: 0 })
  assert.deepEqual(r.mm[0][3], 4)
  assert.equal(weather(r, T0 + 5 * HOUR, T0 + 6 * HOUR), null)
  assert.throws(() => parseRain(meteo([null], [null]), 0))
})

test('น้ำฝนค้าง: ตกคงที่แล้วถึงจุดสมดุล หยุดตกแล้วระบายหมด และไม่มีฝนไม่มีผล', () => {
  const steady = parseRain(meteo(Array(30).fill(10), Array(30).fill(20)), 0)
  // สมดุล = ฝนต่อชั่วโมง × lag (1.5 ชม.) × 0.2 ซม. ต่อ มม.
  const now = rainLift(steady, 90)(T0 + 28 * HOUR)
  assert.ok(Math.abs(now.mid - 15 * 1.5 * 0.2) < 0.01)
  assert.ok(Math.abs(now.hi - 20 * 1.5 * 0.2) < 0.01)
  assert.ok(rainLift(steady, 90)(T0 + 45 * HOUR).mid < 0.01)
  assert.equal(rainLift(steady, 90)(T0 - 2 * HOUR).mid, 0)
  assert.equal(rainLift(null, 90)(T0).mid, 0)
  // ต่อเนื่องข้ามรอยต่อชั่วโมง
  const f = rainLift(parseRain(meteo([0, 30, 0, 0], [0, 30, 0, 0]), 0), 90)
  assert.ok(Math.abs(f(T0 + HOUR - 1).mid - f(T0 + HOUR + 1).mid) < 0.001)
})

test('ฝนเพิ่มระดับน้ำที่โรงเรียน และน้ำมาช้ากว่าทะเลตาม lag', () => {
  const rain = parseRain(meteo(Array(30).fill(30), Array(30).fill(30)), 0)
  const at = (o: object) => schoolSeries({ wind: null, rain: null, lag: 90, ...o }, T0 + 12 * HOUR, T0 + 13 * HOUR)[0]
  assert.equal(at({}).t, T0 + 12 * HOUR)
  const sea = seaTime(T0 + 12 * HOUR, 90)
  assert.ok(sea >= T0 + 10.5 * HOUR && sea <= T0 + 11.5 * HOUR)
  assert.ok(Math.abs(at({}).level - levelAt(sea, null)) < 0.002)
  assert.ok(Math.abs(at({ rain }).level - at({}).level - 0.09) < 0.001)
})

test('คำบอกฝนและทิศลม', () => {
  assert.deepEqual([0, 5, 20, 60, 100].map(rainWord), ['ไม่มีฝน', 'ฝนเล็กน้อย', 'ฝนปานกลาง', 'ฝนหนัก', 'ฝนหนักมาก'])
  assert.deepEqual([0, 45, 100, 350].map(side), ['เหนือ', 'ตะวันออกเฉียงเหนือ', 'ตะวันออก', 'เหนือ'])
})
