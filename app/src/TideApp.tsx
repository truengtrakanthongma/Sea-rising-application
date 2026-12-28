import { useEffect, useMemo, useState } from 'react'
import CalendarTab from './CalendarTab.tsx'
import { calibrate, DAY, type Entry, HOUR, joinSurge, seaTime, type Surge, surgeLevel } from './engine.ts'
import { fromHash, fromOldEntry, type Place, renewed, summary, toHash, withOldPlaces } from './forecast.ts'
import { fetchGauge, type Gauge, isRecent, latestGauge } from './gauge.ts'
import { useFeed, useNow, useUpdate } from './live.ts'
import { fetchSurge, isFresh } from './noaa.ts'
import { fetchRain, type Rain } from './rain.ts'
import DetailTab from './DetailTab.tsx'
import PrepTab from './PrepTab.tsx'
import { PRESET } from './school.ts'
import RecordTab from './RecordTab.tsx'
import TodayTab from './TodayTab.tsx'
import { Paints } from './Scene.tsx'
import { useLocalStorage } from './useLocalStorage.ts'

const TABS = [
  { id: 'today', label: 'วันนี้', icon: 'M3 16c3 0 3-2 6-2s3 2 6 2 3-2 6-2M3 21c3 0 3-2 6-2s3 2 6 2 3-2 6-2M12 10V3M8.500 6.500 12 3l3.500 3.500' },
  { id: 'detail', label: 'ข้อมูล', icon: 'M4 20V11M10 20V4M16 20v-7M21 20H3' },
  { id: 'prep', label: 'ต้องทำ', icon: 'M4 6l2 2 3-4M4 13l2 2 3-4M4 20l2 2 3-4M13 6h8M13 13h8M13 20h8' },
  { id: 'calendar', label: 'ปฏิทิน', icon: 'M4 6h16v14H4zM4 11h16M8 3v5M16 3v5' },
  { id: 'record', label: 'บันทึก', icon: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4' },
] as const
export type TabId = (typeof TABS)[number]['id']

export default function TideApp() {
  const now = useNow(10_000)
  const [tab, setTab] = useState<TabId>('today')
  useUpdate(tab === 'record')
  const [log, setEntries] = useLocalStorage<Entry[]>('tide-log', [])
  const entries = useMemo(() => log.map(fromOldEntry), [log])
  // tide-lag รุ่นแรกเก็บ 0 ไว้แม้ไม่มีใครตั้ง จึงนับว่าตั้งจริงเฉพาะค่าที่มากกว่า 0
  const [oldLag] = useLocalStorage('tide-lag', 0)
  const [ownLag, setLag] = useLocalStorage<number | null>('tide-lag-set', null)
  const lag = ownLag ?? (oldLag || PRESET.lag)
  const [shared, setShared] = useLocalStorage<number | null>('tide-shared-2', null)
  // เลข 2 = นับจากหน้าอาคาร 2 รุ่นก่อนนับจากลานอาคาร 4 เลข 3 = มีที่ล้างจาน หน้าห้องน้ำ และทางเชื่อมแล้ว ถ้าไม่มีแปลว่าคนลบเอง
  const [savedPlaces, setPlaces] = useLocalStorage<Place[] | null>('tide-places-3', null)
  const [places2] = useLocalStorage<Place[]>('tide-places-2', [])
  const [linkPlaces, setSharedPlaces] = useLocalStorage<Place[]>('tide-shared-places-2', [])
  const [ownPlaces, sharedPlaces] = useMemo(() => [savedPlaces ?? renewed(places2), renewed(linkPlaces)], [savedPlaces, places2, linkPlaces])
  const [oldPlaces] = useLocalStorage<Place[]>('tide-places', [])
  const preset = useMemo(() => withOldPlaces(oldPlaces), [oldPlaces])
  const [surge, windState] = useFeed<Surge>('tide-surge', async (old) => joinSurge(old, await fetchSurge(Date.now())), (x) => isFresh(x, Date.now()), now)
  // แบบจำลองฝนอัปเดตเร็วสุดทุกชั่วโมง
  const [rain, rainState] = useFeed<Rain>('tide-rain', () => fetchRain(Date.now()), (x) => Date.now() - x.got < HOUR / 2, now)
  const [gauge, gaugeState] = useFeed<Gauge>('tide-gauge', () => fetchGauge(Date.now()), (x) => isRecent(x, Date.now()), now)
  /** พยากรณ์และค่าจากเครื่องวัดที่เก็บไว้กับแอป ใช้ระหว่างรอค่าสดและเมื่อดึงไม่ได้ */
  const [saved, setSaved] = useState<{ wind: Surge | null; rain: Rain | null; gauge?: Gauge | null }>({ wind: null, rain: null })
  const [toast, setToast] = useState('')

  useEffect(() => { fetch('saved.json').then((r) => r.json()).then(setSaved, () => {}) }, [])

  useEffect(() => {
    const read = () => {
      const link = fromHash(location.hash)
      if (!link) return
      setShared(link.limit)
      setSharedPlaces(link.places)
      setLag(link.lag)
    }
    read()
    addEventListener('hashchange', read)
    return () => removeEventListener('hashchange', read)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(''), 5000)
    return () => clearTimeout(id)
  }, [toast])

  // พยากรณ์ที่เก็บไว้ใช้ได้จนกว่าจะพ้นช่วงของมัน
  const winds = [surge, saved.wind].filter((x) => x !== null).sort((a, b) => b.cycle - a.cycle)
  const newest = winds.find((x) => x.points[x.points.length - 1].t > now) ?? null
  const past = winds.find((x) => x !== newest) ?? null
  const wind = useMemo(() => newest && joinSurge(past, newest), [newest, past])
  const wet = [rain, saved.rain].filter((x) => x !== null).filter((x) => now - x.got < DAY).sort((a, b) => b.got - a.got)[0] ?? null
  const real = latestGauge(now, gauge, saved.gauge)
  // บันทึกไว้ตอนที่ยังไม่มีข้อมูลลม เติมให้เมื่อมีแล้ว ไม่อย่างนั้นความลึกคลาดไปเท่าผลของลม
  useEffect(() => {
    const full = entries.map((e) => (e.wind === null ? { ...e, wind: surgeLevel(seaTime(e.t, lag), wind) } : e))
    if (full.some((e, i) => e.wind !== entries[i].wind)) setEntries(full)
  }, [entries, lag, wind, setEntries])

  const waiting = (windState === 'loading' && !wind) || (rainState === 'loading' && !wet)
  const missing = [windState === 'error' && !wind && 'ลม', rainState === 'error' && !wet && 'ฝน'].filter(Boolean).join('และ')
  const known = useMemo(() => calibrate(entries, lag)?.level ?? shared, [entries, lag, shared])
  const limit = known ?? PRESET.limit
  // จุดที่มากับลิงก์อาจว่างเปล่าโดยตั้งใจ ค่าตั้งต้นใช้เมื่อยังไม่มีใครตั้งเลย
  const places = ownPlaces.length ? ownPlaces : sharedPlaces.length || (shared !== null && !entries.length) ? sharedPlaces : preset
  const view = { now, wind, rain: wet, gauge: real, limit, lag, places, rough: known === null && PRESET.rough }

  function go(id: TabId) {
    setTab(id)
    scrollTo(0, 0)
  }

  async function share() {
    // ค่าตั้งต้นอยู่ในแอปแล้ว ลิงก์เปล่าจะได้ค่าที่ปรับใหม่เสมอ
    const url = location.origin + location.pathname + (known === null ? '' : toHash(view))
    // ตัวกันตัดบรรทัดใช้เฉพาะบนหน้าจอ ข้อความที่ส่งต่อเป็นตัวเลขล้วน
    const text = summary(view).replaceAll('\u2060', '')
    if (navigator.share) {
      // ผู้ใช้กดยกเลิกหน้าต่างแชร์ ไม่ถือเป็นข้อผิดพลาด
      const done = await navigator.share({ text, url }).then(() => true, (e: Error) => e.name === 'AbortError')
      if (done) return
    }
    const ok = await navigator.clipboard.writeText(`${text}\n${url}`).then(() => true, () => false)
    setToast(ok ? 'คัดลอกแล้ว นำไปวางใน LINE ได้เลย' : 'แชร์ไม่ได้ ให้คัดลอกลิงก์จากแถบด้านบนของเบราว์เซอร์')
  }

  return (
    <>
      <Paints />
      <header className={tab === 'today' ? 'over' : ''}>
        <p>น้ำทะเลหนุน <b>บ้านหัวถนน</b></p>
        <button type="button" onClick={share} disabled={waiting}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4M8 7.500 12 3.500l4 4M5 12v7h14v-7" /></svg>ส่งต่อ</button>
      </header>
      <main>
        {tab === 'today' && <TodayTab {...view} gaugeState={gaugeState} waiting={waiting} missing={missing} go={go} />}
        {tab === 'detail' && <DetailTab {...view} waiting={waiting} />}
        {tab === 'prep' && <PrepTab {...view} />}
        {tab === 'calendar' && <CalendarTab {...view} />}
        {tab === 'record' && <RecordTab {...view} entries={entries} setEntries={setEntries} setLag={setLag} setPlaces={(p) => { setPlaces(p); setSharedPlaces([]) }} fromShare={!entries.length && shared !== null} onDone={() => go('today')} toast={setToast} />}
      </main>
      <p className={`toast${toast ? ' on' : ''}`} role="status">{toast}</p>
      <nav aria-label="เมนูหลัก">
        {TABS.map((t) => (
          <button type="button" key={t.id} aria-current={tab === t.id ? 'page' : undefined} onClick={() => go(t.id)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={t.icon} /></svg>
            {t.label}
          </button>
        ))}
      </nav>
    </>
  )
}
