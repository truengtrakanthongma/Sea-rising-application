import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './tide.css'
import Rescue from './Rescue.tsx'
import TideApp from './TideApp.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Rescue>
      <TideApp />
    </Rescue>
  </StrictMode>,
)

// เก็บแอปไว้ในเครื่อง เน็ตช้าหรือหลุดก็ยังเปิดได้ ดู sw.js
if (import.meta.env.PROD) void navigator.serviceWorker?.register('sw.js', { updateViaCache: 'none' }).catch(() => {})
