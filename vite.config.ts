import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // path แบบ relative เพื่อให้เปิดได้ทั้งบน GitHub Pages และเครื่องตัวเอง
  base: './',
  plugins: [react()],
})
