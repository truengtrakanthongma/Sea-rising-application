import { about } from './engine.ts'
import { cmText, doorText, isLater, NO_WIND, type placeFloods } from './forecast.ts'
import { bodyWord } from './status.ts'

/** แต่ละจุดในน้ำท่วมรอบหนึ่ง เรียงตามลำดับที่น้ำเข้า */
export default function Spots({ spots, rough, now, blind }: { spots: ReturnType<typeof placeFloods>; rough: boolean; now: number; blind: boolean }) {
  return (
    <ol className="spots">
      {spots.map((s, i) => {
        const later = !!s.wet && isLater(s.wet.start, now)
        return (
          <li key={s.name}>
            <b>{i + 1}. {s.name}</b>
            {s.wet ? (
              <>
                <strong>{cmText(s.wet.cm, rough, later)}<small>ซม.</small></strong>
                <span>{s.rim ? `น้ำล้นสันกั้นเข้า ${about(s.wet.start)} น. แล้วขังราว ${s.rim} ซม. ต้องสูบออก` : `มีน้ำ ${about(s.wet.start)}–${about(s.wet.end)} น.`} {bodyWord(s.wet.cm)} {s.wet.start > now && doorText(s, s.wet.cm, rough, later)}</span>
              </>
            ) : <span>{blind ? NO_WIND : 'น้ำไม่น่าถึง'}</span>}
          </li>
        )
      })}
    </ol>
  )
}
