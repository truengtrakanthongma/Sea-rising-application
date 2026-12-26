/** เก็บพยากรณ์ลมและฝนล่าสุดไว้ใน saved.json: แอปใช้ทันทีตอนเปิดระหว่างรอค่าสด และใช้แทนเมื่อ NOAA หรือ Open-Meteo ล่ม */
import { readFileSync, writeFileSync } from 'node:fs'
import { fetchSurge } from '../app/src/noaa.ts'
import { fetchRain } from '../app/src/rain.ts'

const file = new URL('../saved.json', import.meta.url)
let old: Record<string, unknown> = {}
try { old = JSON.parse(readFileSync(file, 'utf8')) } catch { console.log('สร้าง saved.json ใหม่') }
const keep = (name: string) => (e: Error) => {
  console.warn(`${name}: ${e.message} ใช้ค่าเดิมต่อ`)
  return old[name] ?? null
}
const [wind, rain] = await Promise.all([fetchSurge(Date.now()).catch(keep('wind')), fetchRain(Date.now()).catch(keep('rain'))])
writeFileSync(file, JSON.stringify({ wind, rain }, (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)) + '\n')
