/** หน้าแอปที่เก็บไว้ในเครื่อง: เน็ตดีต้องได้รุ่นใหม่ เน็ตช้าหรือหลุดต้องยังเปิดได้ */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

const HOME = 'https://example.test/app/'
type Net = (url: string) => Promise<Response>

/** เปิด sw.js ในกล่องจำลอง คืนฟังก์ชันขอไฟล์ กับสิ่งที่เก็บไว้ในเครื่อง */
function worker(net: Net, kept: Record<string, string> = {}, wait = 20) {
  const on: Record<string, (e: unknown) => void> = {}
  const box = {
    put: async (key: string, r: Response) => { kept[key] = await r.text() },
    match: async (key: string) => (key in kept ? new Response(kept[key]) : undefined),
  }
  runInNewContext(readFileSync(new URL('../sw.js', import.meta.url), 'utf8').replace('WAIT = 4000', `WAIT = ${wait}`), {
    URL, Promise, Error, String, setTimeout,
    fetch: (r: { url: string }) => net(r.url),
    caches: { open: async () => box },
    self: { registration: { scope: HOME }, addEventListener: (name: string, f: (e: unknown) => void) => { on[name] = f } },
  })
  const ask = async (url: string, mode = 'navigate') => {
    let answer: Promise<Response> | undefined
    const later: Promise<unknown>[] = []
    on.fetch({ request: { url, mode, method: 'GET' }, respondWith: (p: Promise<Response>) => { answer = p }, waitUntil: (p: Promise<unknown>) => later.push(p) })
    const text = answer && (await (await answer).text())
    await Promise.all(later)
    return text
  }
  return { ask, kept }
}
const ok = (text: string, ms = 0): Net => () => new Promise((done) => { setTimeout(done, ms, new Response(text)) })
const down: Net = () => Promise.reject(new TypeError('Load failed'))

test('เน็ตดี ได้หน้าใหม่ทันที และเก็บไว้ใช้ครั้งหน้า', async () => {
  const w = worker(ok('ใหม่'), { [HOME]: 'เก่า' })
  assert.equal(await w.ask(`${HOME}?v=2`), 'ใหม่')
  assert.equal(w.kept[HOME], 'ใหม่')
})

test('เน็ตหลุด เน็ตช้า หรือเซิร์ฟเวอร์ล่ม ยังเปิดหน้าที่เก็บไว้ได้', async () => {
  assert.equal(await worker(down, { [HOME]: 'เก่า' }).ask(HOME), 'เก่า')
  assert.equal(await worker(async () => new Response('404', { status: 404 }), { [HOME]: 'เก่า' }).ask(HOME), 'เก่า')
  const slow = worker(ok('ใหม่', 60), { [HOME]: 'เก่า' })
  assert.equal(await slow.ask(HOME), 'เก่า')
  // มาช้าก็ยังเก็บไว้ เปิดครั้งหน้าได้รุ่นใหม่
  assert.equal(slow.kept[HOME], 'ใหม่')
})

test('ยังไม่มีอะไรเก็บไว้ ต้องได้คำตอบจากเซิร์ฟเวอร์ตามจริง', async () => {
  assert.equal(await worker(ok('ใหม่', 60)).ask(HOME), 'ใหม่')
  assert.equal(await worker(async () => new Response('ไม่พบ', { status: 404 })).ask(HOME), 'ไม่พบ')
  await assert.rejects(worker(down).ask(HOME))
})

test('พยากรณ์ที่เก็บกับแอปใช้ตอนเน็ตหลุดได้ ส่วนข้อมูลสดและเลขรุ่นไม่ถูกเก็บ', async () => {
  const w = worker(down, { [`${HOME}saved.json`]: 'ลม' })
  assert.equal(await w.ask(`${HOME}saved.json`, 'cors'), 'ลม')
  for (const url of [`${HOME}version.json?t=1`, 'https://api.example.test/gauge']) assert.equal(await w.ask(url, 'cors'), undefined)
})
