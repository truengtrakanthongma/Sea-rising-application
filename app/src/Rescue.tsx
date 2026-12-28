import { Component, type ReactNode } from 'react'

/** ข้อมูลที่โหลดใหม่ได้เสมอ ลบทิ้งได้โดยไม่เสียอะไร ส่วนที่ครูบันทึกไว้ (tide-log และอื่น ๆ) ไม่แตะ */
const FEEDS = ['tide-surge', 'tide-rain', 'tide-gauge']

type State = { error: Error | null; tries: number }

/**
 * กันหน้าว่าง: แอปพังเมื่อไหร่ ลบข้อมูลลม ฝน และเครื่องวัดที่ค้างในเครื่องแล้วเปิดใหม่ให้เองหนึ่งครั้ง
 * ถ้ายังพังอีก บอกว่าให้ทำอะไรต่อ
 */
export default class Rescue extends Component<{ children: ReactNode }, State> {
  state: State = { error: null, tries: 0 }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch() {
    if (this.state.tries) return
    for (const key of FEEDS) {
      try { localStorage.removeItem(key) } catch { /* เบราว์เซอร์ไม่ให้เก็บข้อมูล ก็ไม่มีอะไรให้ลบ */ }
    }
    this.setState({ error: null, tries: 1 })
  }

  render() {
    const { error, tries } = this.state
    if (!error) return this.props.children
    if (!tries) return null
    return (
      <main className="rescue">
        <h1>แอปเปิดไม่ขึ้น</h1>
        <p>กดเปิดใหม่ ถ้ายังไม่ขึ้น ถ่ายหน้าจอนี้ส่งให้คนดูแลแอป ระหว่างนี้โทร 1784 (ปภ.) ถามเรื่องน้ำท่วมได้</p>
        <button type="button" onClick={() => location.reload()}>เปิดใหม่</button>
        <small>{error.message}</small>
      </main>
    )
  }
}
