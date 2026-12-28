import { type PointerEvent, useRef } from 'react'
import { DAY, dayTime, HOUR, MIN, type Point, relDay, startOfDay } from './engine.ts'

type Props = { pts: Point[]; now: number; t: number; limit: number; real: Point[]; onPick: (t: number) => void }

/** ลากนิ้วบนเส้นน้ำขึ้นลงเพื่อเลือกเวลา */
export default function TimeSlider({ pts, now, t, limit, real, onPick }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const t0 = pts[0].t
  const t1 = pts[pts.length - 1].t
  const levels = pts.map((p) => p.level).concat(limit)
  const lo = Math.min(...levels) - 0.25
  const hi = Math.max(...levels) + 0.15
  const X = (v: number) => ((v - t0) / (t1 - t0)) * 100
  const Y = (v: number) => ((hi - v) / (hi - lo)) * 100
  const path = (ps: Point[]) => ps.map((p, i) => `${i && p.t - ps[i - 1].t < HOUR ? 'L' : 'M'}${X(p.t).toFixed(2)} ${Y(p.level).toFixed(2)}`).join('')
  const line = path(pts)
  const at = pts[Math.max(0, Math.min(pts.length - 1, Math.round(((t - t0) / (t1 - t0)) * (pts.length - 1))))]

  const days: number[] = []
  for (let d = startOfDay(t0); d < t1; d += DAY) if (t1 - d > DAY / 2) days.push(d)

  const move = (e: PointerEvent) => {
    if (e.type === 'pointermove' && !e.currentTarget.hasPointerCapture(e.pointerId)) return
    if (e.type === 'pointerdown') e.currentTarget.setPointerCapture(e.pointerId)
    const r = box.current!.getBoundingClientRect()
    const k = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
    onPick(t0 + Math.round((k * (t1 - t0)) / (10 * MIN)) * 10 * MIN)
  }

  return (
    <div className="slider">
      <div className="track" ref={box} onPointerDown={move} onPointerMove={move}>
        <input
          type="range" min={t0} max={t1} step={10 * MIN} value={t} onChange={(e) => onPick(Number(e.target.value))}
          aria-label="เลื่อนดูเวลาอื่น" aria-valuetext={dayTime(t, now)}
        />
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <defs><clipPath id="over"><rect width="100" height={Math.max(0, Y(limit))} /></clipPath></defs>
          <path className="tide" d={`${line}V100H0z`} />
          <path className="above" d={`${line}V100H0z`} clipPath="url(#over)" />
          <path className="floor" d={`M0 ${Y(limit)}H100`} />
          <path className="line" d={line} />
          <path className="real" d={path(real.filter((p) => p.t >= t0 && p.t <= now))} />
          {days.filter((d) => X(d) > 3 && X(d) < 97).map((d) => <path key={d} className="split" d={`M${X(d)} 0V100`} />)}
        </svg>
        <i className="needle" style={{ left: `${X(t)}%` }} />
        <i className="knob" style={{ left: `${X(t)}%`, top: `${Y(at.level)}%` }} />
      </div>
      <div className="daynames">
        {days.map((d) => {
          const [from, to] = [Math.max(t0, d), Math.min(t1, d + DAY)]
          return <span key={d} style={{ width: `${X(to) - X(from)}%` }}>{to - from < DAY / 4 ? '' : days.length > 4 ? relDay(d, now).split(' ').slice(0, 2).join(' ') : relDay(d, now)}</span>
        })}
      </div>
    </div>
  )
}
