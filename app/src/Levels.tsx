import { about, DAY, HOUR, type Point, relDay, type Span, startOfDay } from './engine.ts'
import { cmText, deepAt, gate, held, isLater, NO_WIND, offCm, type Place, POOLED, shortOf, wetSpans, withMain } from './forecast.ts'
import { pictureOf } from './pictures.tsx'
import { CLEAR, Water } from './Scene.tsx'

/** ภาพหนึ่งจุด เป็นเซนติเมตรจริง: ไม้วัดกว้าง RULE อยู่ซ้าย แล้วเป็นภาพของจุดนั้น เห็นเหนือพื้น TOP และใต้พื้น SOIL */
const RULE = 19
const WIDE = RULE + 113
const TOP = 92
const SOIL = 22
const TALL = TOP + SOIL

type ShotProps = {
  p: Place
  id: string
  /** น้ำข้างนอกสูงกว่าพื้นจุดนี้กี่ ซม. ติดลบ = ต่ำกว่าพื้น */
  level: number
  /** น้ำที่จุดนี้ลึกกี่ ซม. (0 = ไม่มีน้ำ) */
  cm: number
  /** น้ำที่จุดนี้เป็นน้ำที่ขังอยู่ */
  still: boolean
  /** น้ำรอบนี้จะขึ้นถึงกี่ ซม. */
  goal?: number
  glide: boolean
}

/** ภาพของจุดหนึ่งพร้อมระดับน้ำ เทียบกับไม้วัดและของที่อยู่ตรงนั้น */
function Shot({ p, id, level, cm, still, goal, glide }: ShotProps) {
  const { back, front, wall, floor = 'H113' } = pictureOf(p.name)
  const ground = `M${-RULE - 1} 0H0${floor}`
  /** น้ำยังไม่ข้ามสันหรือที่กั้น ข้างในต้องไม่มีน้ำ */
  const shut = wall !== undefined && !cm
  return (
    <svg viewBox={`${-RULE} ${-TOP} ${WIDE} ${TALL}`} aria-hidden="true">
      <rect className="air" x={-RULE} y={-TOP} width={WIDE} height={TALL} />
      <g className="art">{back}</g>
      <g className="rule">
        <rect x={-RULE + 1.5} y={-86} width="16" height="86" rx="2" />
        {Array.from({ length: 16 }, (_, i) => <path key={i} d={`M${-RULE + 17.5} ${-(i + 1) * 5}h${i % 2 ? -5.5 : -3}`} />)}
      </g>
      {shut && <clipPath id={id}><path d={`M${-RULE} ${-TOP}H${wall}V${SOIL}H${-RULE}z`} /></clipPath>}
      <g clipPath={shut ? `url(#${id})` : undefined}><Water y={-Math.max(level, still ? cm : -SOIL - 8)} width={WIDE} size={0.62} glide={glide} /></g>
      <path className="soil" d={`${ground}V${SOIL + 1}H${-RULE - 1}z`} />
      <path className="edge" d={ground} />
      {front && <g className="art">{front}</g>}
      {!cm && level <= 0 && level > 2 - SOIL && !floor.startsWith('V') && <path className="reach" d={`M${2 - RULE} ${-level}H113`} />}
      {goal !== undefined && Math.abs(goal - cm) >= CLEAR && <path className="rise" d={`M${-RULE} ${-goal}H113`} />}
      <g className="rule">{[20, 40, 60, 80].map((n) => <text key={n} x={-RULE + 11} y={-n + 2.900} textAnchor="end">{n}</text>)}</g>
    </svg>
  )
}

type Props = {
  now: number
  /** เวลาที่กำลังดู */
  t: number
  pts: Point[]
  limit: number
  places: Place[]
  rough: boolean
  /** ความลึกที่จุดหลักตอนที่กำลังดู (ซม.) */
  depth: number
  /** สถานะของจุดที่น้ำเพิ่งลดไป */
  left: Record<string, string>
  /** ยังไม่มีข้อมูลลม จึงบอกไม่ได้ว่ารอบหน้าน้ำไม่ถึง */
  blind: boolean
  /** น้ำรอบที่เส้นประบอก */
  wave?: Span
  glide?: boolean
  /** แตะภาพที่เท่าไหร่ */
  onPick: (i: number) => void
}

/** ภาพของทุกจุด สเกลเดียวกันทุกภาพ เรียงตามลำดับที่น้ำเข้า แตะแล้วไปที่ทุกช่วงเวลาของจุดนั้น */
export default function Levels({ now, t, pts, limit, places, rough, depth, left, blind, wave, glide = true, onPick }: Props) {
  const day = (x: number) => (startOfDay(x) === startOfDay(t) ? '' : `${relDay(x, now)} `)
  return (
    <>
      <p className="keys">
        <span className="fill">น้ำ{t === now ? 'ตอนนี้' : 'เวลานั้น'}</span>
        {wave && (wave.start <= t || !blind) && <span className="dash">{t < wave.peakT ? 'จะขึ้นถึง' : 'เคยขึ้นถึง'} ({day(wave.peakT)}{about(wave.peakT)} น.)</span>}
      </p>
      <ol className="levels">
        {withMain(places).map((p, i) => {
          const spans = wetSpans(pts, limit, p)
          const inside = spans.find((s) => s.start <= t && s.end > t)
          const next = spans.find((s) => s.start > t && s.start < t + 7 * DAY)
          /** รอบของวันนั้นที่ลดหมดไปแล้ว */
          const past = spans.filter((s) => s.end <= t && s.peakT >= startOfDay(t)).pop()
          // เส้นประบอกเฉพาะรอบนี้ รอบที่ไกลกว่านั้นบอกเป็นวันที่
          const soon = inside ?? (!blind && next && next.start < t + 36 * HOUR ? next : undefined)
          const goal = soon ?? past
          const cm = deepAt(p, depth)
          const pooled = !cm && left[p.name] === POOLED
          /** น้ำสูงสุดของรอบนี้ห่างจากพื้นไม่เกินที่พยากรณ์คลาดได้ */
          const near = wave && wave.end > t && shortOf(p, wave, limit) < offCm(rough, isLater(wave.peakT, now))
          return (
            <li key={p.name} className={cm ? 'wet' : undefined}>
              <button type="button" onClick={() => onPick(i)}>
                <Shot {...{ p, glide }} id={`shut${i}`} level={depth - p.up} cm={cm || (pooled ? held(p) : 0)} still={pooled} goal={goal?.cm} />
                <b>{i + 1}. {p.name.replace(/ (?=\d)/g, '\u00a0')}</b>
                <strong>{cm ? <>{cmText(cm, rough, isLater(t, now))}<small> ซม.</small></> : left[p.name] ?? (depth > gate(p) ? 'เปียกพื้น' : 'แห้ง')}</strong>
                {goal && <span className="goal">{t < goal.peakT ? 'จะขึ้นถึง' : 'เคยขึ้นถึง'} {cmText(goal.cm, rough, isLater(goal.peakT, now))} ซม.</span>}
                {past && !inside && <span>น้ำลดหมด {about(past.end)} น.</span>}
                {depth <= gate(p) && <span>ขึ้นอีกราว {Math.max(1, Math.round(gate(p) - depth))} ซม. <span className="whole">จึง{p.rim ? 'ล้นสัน' : 'ถึง'}</span></span>}
                <span>{inside ? `น้ำลด ${about(inside.end)} น.` : blind ? NO_WIND : soon ? `น้ำเข้า ${day(soon.start)}${about(soon.start)} น.` : next ? `น้ำเข้า ${relDay(next.start, now)}` : near ? 'รอบนี้น้ำอาจถึง' : `น้ำไม่น่าถึง${past ? 'อีก' : ''}`}</span>
              </button>
            </li>
          )
        })}
      </ol>
      <p className="fine">เรียงตามลำดับที่น้ำเข้า ข้อ 1 ท่วมก่อน ไม้วัดในภาพขีดละ 5 ซม. นับจากพื้นของจุดนั้น แตะที่ภาพเพื่อดูทุกช่วงเวลา</p>
    </>
  )
}
