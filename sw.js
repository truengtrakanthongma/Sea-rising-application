/**
 * เก็บหน้าแอปไว้ในเครื่อง เน็ตช้าหรือหลุดก็ยังเปิดได้
 * ลองโหลดจากเน็ตก่อนทุกครั้ง จึงได้รุ่นใหม่ทันทีที่มี ใช้หน้าที่เก็บไว้เฉพาะตอนเน็ตไม่ตอบใน 4 วินาทีหรือเปิดไม่ได้
 * ข้อมูลลม ฝน เครื่องวัด และ version.json ไม่ผ่านที่นี่ แอปโหลดเองและรู้เองว่าเก่าเมื่อไหร่
 */
const BOX = 'tide'
const WAIT = 4000
const HOME = self.registration.scope
const SAVED = new URL('saved.json', HOME).href

self.addEventListener('install', (e) => {
  self.skipWaiting()
  e.waitUntil(caches.open(BOX).then((box) => box.addAll([HOME, SAVED])))
})

self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

self.addEventListener('fetch', (e) => {
  const key = e.request.mode === 'navigate' ? HOME : e.request.url === SAVED ? SAVED : null
  if (!key || e.request.method !== 'GET') return
  const net = fetch(e.request).then(async (r) => {
    if (!r.ok) throw new Error(String(r.status))
    await (await caches.open(BOX)).put(key, r.clone())
    return r
  })
  // เน็ตมาช้ากว่า 4 วินาทีก็ยังเก็บไว้ใช้ครั้งหน้า
  e.waitUntil(net.catch(() => {}))
  e.respondWith(caches.open(BOX).then((box) => box.match(key)).then((kept) => {
    if (!kept) return net.catch(() => fetch(e.request))
    return Promise.race([net.catch(() => kept), new Promise((done) => setTimeout(done, WAIT, kept))])
  }))
})
