/** ทำให้หน้าจอเดินตามเวลาจริง: เวลา ข้อมูลลมฝน และตัวแอปเอง โดยไม่ต้องกดรีเฟรช */
import { useEffect, useRef, useState } from 'react'
import { MIN } from './engine.ts'
import { useLocalStorage } from './useLocalStorage.ts'

/** เวลาของแอปรุ่นที่กำลังเปิดอยู่ ใส่ให้ตอน build */
declare const __BUILD__: string

const seen = () => document.visibilityState === 'visible'

/** เวลาตอนนี้ เดินทุก ms และตามให้ทันทันทีที่กลับมาเปิดหน้าจอ (มือถือหยุดนาฬิกาของเว็บตอนปิดจอ) */
export function useNow(ms: number) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const tick = () => setNow(Date.now())
    const id = setInterval(tick, ms)
    document.addEventListener('visibilitychange', tick)
    addEventListener('pageshow', tick)
    addEventListener('online', tick)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
      removeEventListener('pageshow', tick)
      removeEventListener('online', tick)
    }
  }, [ms])
  return now
}

export type Feed = 'loading' | 'ok' | 'error'

/**
 * ข้อมูลที่โหลดใหม่เองเมื่อเก่า เฉพาะตอนเปิดหน้าจออยู่ ถ้าโหลดไม่ได้ลองใหม่ทุก 2 นาที
 * ถ้าปลายทางตอบ 429 (ถามเกินโควตา) เว้น 10 นาที ThaiWater นับโควตารวมทุกเครื่องที่เปิดแอป ยิ่งถามถี่ยิ่งไม่ได้กันทั้งหมด
 */
export function useFeed<T>(key: string, load: (old: T | null) => Promise<T>, fresh: (x: T) => boolean, now: number) {
  const [data, setData] = useLocalStorage<T | null>(key, null)
  const [state, setState] = useState<Feed>('loading')
  const busy = useRef(false)
  const tried = useRef(0)
  const wait = useRef(2 * MIN)
  useEffect(() => {
    if (data && fresh(data)) return setState('ok')
    if (!seen() || busy.current || Date.now() - tried.current < wait.current) return
    busy.current = true
    tried.current = Date.now()
    load(data)
      .then((x) => { wait.current = 2 * MIN; setData(x); setState('ok') }, (e: Error) => { wait.current = (e.message.endsWith(' 429') ? 10 : 2) * MIN; setState('error') })
      .finally(() => { busy.current = false })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, data])
  return [data, state] as const
}

/** เปิดหน้าใหม่ให้เองเมื่อมีแอปรุ่นใหม่ hold = ผู้ใช้กำลังกรอกข้อมูลอยู่ */
export function useUpdate(hold: boolean) {
  const held = useRef(hold)
  useEffect(() => { held.current = hold }, [hold])
  useEffect(() => {
    const check = async () => {
      if (!seen() || held.current) return
      const r = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' }).catch(() => null)
      const latest: unknown = r?.ok ? await r.json().then((x) => x.build, () => null) : null
      // จำรุ่นที่เคยเปิดตาม ถ้าเซิร์ฟเวอร์ยังส่งไฟล์เก่ามาจะได้ไม่วนเปิดซ้ำ
      if (typeof latest !== 'string' || latest <= __BUILD__ || sessionStorage.getItem('tide-build') === latest || held.current) return
      sessionStorage.setItem('tide-build', latest)
      location.replace(`${location.pathname}?v=${encodeURIComponent(latest)}${location.hash}`)
    }
    if (location.search.startsWith('?v=')) history.replaceState(null, '', location.pathname + location.hash)
    const id = setInterval(check, MIN)
    document.addEventListener('visibilitychange', check)
    void check()
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', check) }
  }, [])
}
