import { about } from './engine.ts'
import { cmText, type placeFloods } from './forecast.ts'

/** แต่ละจุดในน้ำท่วมรอบหนึ่ง */
export default function Spots({ spots, rough }: { spots: ReturnType<typeof placeFloods>; rough: boolean }) {
  return (
    <ul className="spots">
      {spots.map((s) => (
        <li key={s.name}>
          <b>{s.name}</b>
          {s.wet ? (
            <>
              <strong>{cmText(s.wet.cm, rough)}<small>ซม.</small></strong>
              <span>{s.rim ? `น้ำล้นขอบเข้า ${about(s.wet.start)} น. แล้วขังราว ${s.rim} ซม. ต้องสูบออก` : `มีน้ำ ${about(s.wet.start)}–${about(s.wet.end)} น.`}</span>
            </>
          ) : <span>น้ำไม่น่าถึง</span>}
        </li>
      ))}
    </ul>
  )
}
