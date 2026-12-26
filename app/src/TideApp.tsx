import { useEffect, useMemo, useState } from 'react'
import CalendarTab from './CalendarTab.tsx'
import { calibrate, type Entry, HOUR, MIN, type Surge } from './engine.ts'
import { fromHash, type Place, summary, toHash } from './forecast.ts'
import { fetchSurge, isFresh } from './noaa.ts'
import RecordTab from './RecordTab.tsx'
import TodayTab from './TodayTab.tsx'
import { Paints } from './Scene.tsx'
import { useLocalStorage } from './useLocalStorage.ts'

const TABS = [
  { id: 'today', label: 'วันนี้', icon: 'M3 16c3 0 3-2 6-2s3 2 6 2 3-2 6-2M3 21c3 0 3-2 6-2s3 2 6 2 3-2 6-2M12 10V3M8.500 6.500 12 3l3.500 3.500' },
  { id: 'calendar', label: 'ปฏิทิน', icon: 'M4 6h16v14H4zM4 11h16M8 3v5M16 3v5' },
  { id: 'record', label: 'บันทึกน้ำ', icon: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4' },
] as const
export type TabId = (typeof TABS)[number]['id']

export default function TideApp() {
  const [now, setNow] = useState(Date.now)
  const [tab, setTab] = useState<TabId>('today')
  const [entries, setEntries] = useLocalStorage<Entry[]>('tide-log', [])
  const [lag, setLag] = useLocalStorage('tide-lag', 0)
  const [shared, setShared] = useLocalStorage<number | null>('tide-shared', null)
  const [ownPlaces, setPlaces] = useLocalStorage<Place[]>('tide-places', [])
  const [sharedPlaces, setSharedPlaces] = useLocalStorage<Place[]>('tide-shared-places', [])
  const [surge, setSurge] = useLocalStorage<Surge | null>('tide-surge', null)
  const [windState, setWindState] = useState<'loading' | 'ok' | 'error'>('loading')
  const [toast, setToast] = useState('')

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
    const id = setInterval(() => setNow(Date.now()), MIN)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(''), 5000)
    return () => clearTimeout(id)
  }, [toast])

  // NOAA ออกรอบใหม่ทุก 6 ชั่วโมง ตรวจทุกชั่วโมงพอ
  const hour = Math.floor(now / HOUR)
  useEffect(() => {
    if (surge && isFresh(surge, Date.now())) return setWindState('ok')
    let live = true
    fetchSurge(Date.now())
      .then((s) => live && (setSurge(s), setWindState('ok')))
      .catch(() => live && setWindState('error'))
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hour])

  // พยากรณ์ที่เก็บไว้ใช้ได้จนกว่าจะพ้นช่วงของมัน
  const wind = surge && surge.points[surge.points.length - 1].t > now ? surge : null
  const limit = useMemo(() => calibrate(entries, lag)?.level ?? shared, [entries, lag, shared])
  const places = ownPlaces.length ? ownPlaces : sharedPlaces
  const view = { now, wind, limit, lag, places }

  function go(id: TabId) {
    setTab(id)
    scrollTo(0, 0)
  }

  async function share() {
    const url = location.origin + location.pathname + toHash(view)
    const text = summary(view)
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
        <button type="button" onClick={share} disabled={windState === 'loading' && !wind}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4M8 7.500 12 3.500l4 4M5 12v7h14v-7" /></svg>ส่งต่อ</button>
      </header>
      <main>
        {tab === 'today' && <TodayTab {...view} windState={windState} onRecord={() => go('record')} />}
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
