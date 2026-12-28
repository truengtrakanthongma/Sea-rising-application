import { about } from './engine.ts'
import { cmText, doorText, heldText, isLater, NO_WIND, offCm, type Spot } from './forecast.ts'
import { bodyWord } from './status.ts'

/** แต่ละจุดในน้ำท่วมรอบหนึ่ง เรียงตามลำดับที่น้ำเข้า */
export default function Spots({ spots, rough, now, blind }: { spots: Spot[]; rough: boolean; now: number; blind: boolean }) {
  const later = spots.some((s) => s.wet && isLater(s.wet.start, now))
  return (
    <ol className="spots">
      {spots.map((s, i) => (
        <li key={s.name}>
          <b>{i + 1}. {s.name}</b>
          {s.wet ? (
            <>
              <strong>{cmText(s.wet.cm, rough, later)}<small>ซม.</small></strong>
              <span>{s.rim ? `น้ำล้นสันกั้นเข้า ${about(s.wet.start)} น.` : `มีน้ำ ${about(s.wet.start)}–${about(s.wet.end)} น.`}{heldText(s) && ` แล้ว${heldText(s)}`} {bodyWord(s.wet.cm)} {s.wet.start > now && !blind && doorText(s, s.wet.cm, rough, later)}</span>
            </>
          ) : <span>{blind ? NO_WIND : s.short! < offCm(rough, later) ? 'น้ำอาจถึง' : 'น้ำไม่น่าถึง'}</span>}
        </li>
      ))}
    </ol>
  )
}
