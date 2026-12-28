import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const BUILD = new Date().toISOString()

/** รวมสคริปต์และสไตล์ไว้ในไฟล์ HTML ไฟล์เดียว เว็บจึงไม่พังตอนอัปเดตเพราะไฟล์เก่าหาย */
const singleFile = (): Plugin => ({
  name: 'single-file',
  enforce: 'post',
  generateBundle(_, bundle) {
    const html = Object.values(bundle).find((f) => f.fileName === 'index.html')
    if (html?.type !== 'asset') throw new Error('ไม่พบ index.html')
    let page = String(html.source)
    for (const f of Object.values(bundle)) {
      if (f === html) continue
      const isCss = f.fileName.endsWith('.css')
      const tag = isCss ? /\s*<link rel="stylesheet"[^>]*href="\.\/assets\/[^>]*>/ : /\s*<script type="module"[^>]*src="\.\/assets\/[^>]*><\/script>/
      if (!tag.test(page)) throw new Error(`แทรก ${f.fileName} ไม่ได้`)
      const code = f.type === 'chunk' ? f.code : String(f.source)
      page = page.replace(tag, '')
      page = isCss
        ? page.replace('</head>', () => `<style>${code}</style>\n  </head>`)
        : page.replace('</body>', () => `<script type="module">${code.replaceAll('</script', '<\\/script')}</script>\n  </body>`)
      delete bundle[f.fileName]
    }
    html.source = page
    // แอปที่เปิดค้างอยู่ถามไฟล์นี้ทุกนาที เพื่อเปิดรุ่นใหม่ให้เอง
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD }) })
  },
})

/**
 * ตัวเลขกับหน่วย ("5 ซม." "14:10 น.") ช่วงตัวเลข ("5–10") และเลขอาคารในประโยค อยู่บรรทัดเดียวกันเสมอ
 * ใส่ช่องว่างแบบไม่ตัดบรรทัดให้ตอน build จะได้เขียนข้อความในโค้ดตามปกติ
 * ชื่อจุดอย่าง "หน้าอาคาร 2" ห้ามเปลี่ยน เพราะใช้เทียบกับที่บันทึกไว้ในเครื่องและในลิงก์ จึงข้ามเลขที่ปิดท้ายข้อความ
 */
const keepUnits = (): Plugin => ({
  name: 'keep-units',
  enforce: 'pre',
  transform: (code, id) => (/\/app\/src\/.*\.tsx?$/.test(id) ? code
    .replace(/(?<=[\d}]) (?=(ซม|มม|กม|ชม|ม|น|ธ\.ค|ม\.ค)\.|นาที|ชั่วโมง|เมตร)/g, '\u00a0')
    .replace(/(?<=หน้า|ใต้)(?=อาคาร \d+[^\d'"`/|])|(?<=หน้า)(?=สหกรณ์[^'"`/|])|(?<=ที่ล้าง)(?=จาน[^'"`/|])|(?<=คลอง)(?=สวี[^'"`/|])/g, '\u2060')
    .replace(/(?<=อาคาร|พ\.ศ\.) (?=\d+[^\d'"`/|])/g, '\u00a0')
    .replace(/(?<=[\d}])–(?=[\d${])/g, '–\u2060') : undefined),
})

// ต้นฉบับอยู่ใน app/ · npm run build คัดลอกผลลัพธ์ไปเป็น index.html ที่โฟลเดอร์หลัก ซึ่ง GitHub Pages ส่งออกตรง ๆ
export default defineConfig({
  root: 'app',
  base: './',
  define: { __BUILD__: JSON.stringify(BUILD) },
  plugins: [keepUnits(), react(), singleFile()],
  build: { outDir: '../dist', emptyOutDir: true, target: ['chrome87', 'safari14'] },
})
