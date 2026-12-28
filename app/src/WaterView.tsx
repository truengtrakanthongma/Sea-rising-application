/** ภาพขยายใกล้พื้น: ทะเล → จุดที่ต่ำที่สุด → หน้าอาคาร 2 มีผิวน้ำเส้นเดียวพาดทั้งภาพ ทุกอย่างใช้สเกลเดียวกัน */
import { cmText, deepAt, held, type Place, POOLED, withMain } from './forecast.ts'
import { Water } from './Scene.tsx'
import { MAIN, MAIN_DOOR, MAIN_PATH } from './school.ts'
import { phaseOf } from './status.ts'

const W = 390
/** ความสูงของช่วงที่วัดได้ และดินข้างใต้ซึ่งเป็นที่ของชื่อจุด */
const SPAN = 208
const SOIL = 90
const H = SPAN + SOIL
/** ขอบทะเล และทางลาดขึ้นหน้าอาคาร 2 */
const SEA = 36
const STEP = 140
/** เห็นสูงจากพื้นหน้าอาคาร 2 อย่างน้อยเท่านี้ (ซม.) น้ำสูงกว่านี้ภาพจะย่อลงเอง */
const TALL = 40

/** ไม้วัดระดับน้ำแบบที่ปักริมคลอง ขีดดำหนา 1 ซม. ตัวเลขทุก 10 ซม. */
const Board = ({ k, top }: { k: number; top: number }) => (
  <g className="board">
    <rect y={-top * k} width="44" height={top * k} rx="4" />
    {Array.from({ length: Math.ceil(top / 10) }, (_, i) => (
      <g key={i} transform={`translate(0 ${-i * 10 * k})`}>
        <path d={`M44 0h-14v${-k}h9v${-k}h-9v${-k}h9v${-k}h-9v${-k}h14zM33 ${-6 * k}h11v${-k}h-11zM33 ${-8 * k}h11v${-k}h-11z`} />
        {i > 0 && <text x="28" y="6.500" textAnchor="end">{i * 10}</text>}
      </g>
    ))}
  </g>
)

/** คนใส่บูทสูง 34 ซม. ยืนให้เทียบความลึก วาดเป็นเซนติเมตร เท้าอยู่ที่ (0, 0) ตัวหายไปหลังกล่องคำเตือนด้านบน */
const Boots = () => (
  <g className="boots">
    <path className="cloth" d="M-11 -30 -12.600 -80V-150H12.600V-80L11 -30H1.500L.5 -76H-.5L-1.500 -30z" />
    <path className="crease" d="M-6.300 -36 -7 -84M6.300 -36 7 -84" />
    {[-1, 1].map((s) => (
      <g key={s} transform={`translate(${s * 6.2} 0) scale(${s} 1)`}>
        <path className="rubber" d="M-4.900 -33H5L4.200 -13C4.300 -8.500 6.300 -7 6.300 -3V-1H-5V-9z" />
        <path className="shine" d="M2.700 -29 2.200 -14" />
        <path className="sole" d="M-5.200 -2.200H6.600V0H-5.200z" />
        <path className="cuff" d="M-5.400 -34.500H5.500V-31.500H-5.400z" />
      </g>
    ))}
  </g>
)

type Props = {
  /** ความลึกที่จุดหลัก (ซม.) ติดลบ = น้ำยังต่ำกว่าพื้น */
  depth: number
  places: Place[]
  rough: boolean
  /** เป็นค่าของวันต่อ ๆ ไป */
  later: boolean
  /** คำที่ติดอยู่กับผิวน้ำ */
  label: string
  /** น้ำสูงสุดของรอบนี้ เทียบพื้นจุดหลัก (ซม.) */
  peak?: { cm: number; text: string } | null
  /** น้ำสูงสุดในช่วงเวลาที่เลื่อนดูได้ ใช้กำหนดสเกลให้คงที่ขณะเลื่อน */
  most?: number
  /** สถานะของจุดที่น้ำเพิ่งลดไป */
  left?: Record<string, string>
  hour?: number
  glide?: boolean
}

export default function WaterView({ depth, places, rough, later, label, peak, most = 0, left = {}, hour = 10, glide = true }: Props) {
  const lowest = withMain(places)[0]
  const low = lowest.name === MAIN ? null : lowest
  const drop = low ? Math.max(0, -low.up) : 0
  /** หน่วยภาพต่อเซนติเมตร */
  const k = Math.min(4.4, SPAN / (Math.max(TALL, most + 7) + drop))
  /** พื้นจุดหลัก และพื้นจุดที่ต่ำที่สุด */
  const base = SPAN - drop * k
  const at = (cm: number) => base - cm * k
  const y = Math.min(SPAN + 26, Math.max(-20, at(depth)))
  const top = Math.floor(base / k) - 1
  const word = (p: Place) => {
    const cm = deepAt(p, depth)
    return cm ? `${cmText(cm, rough, later)} ซม.` : (left[p.name] ?? 'แห้ง')
  }
  const shown = low ? [low, { name: MAIN, up: 0 }] : [{ name: MAIN, up: 0 }]
  const ground = `M${SEA - 2} ${H + 2}C${SEA} ${SPAN + 30} ${SEA - 3} ${SPAN} ${SEA + 10} ${SPAN}${low ? `H${STEP - 16}C${STEP} ${SPAN} ${STEP - 4} ${base} ${STEP + 14} ${base}` : ''}H${W + 4}`
  const line = peak && peak.cm > -drop && Math.abs(peak.cm - depth) >= 1.5 ? at(peak.cm) : null
  const pct = (v: number) => `${(v / H) * 100}%`
  // สองเส้นใกล้กัน ป้ายของเส้นล่างเลื่อนลงไม่ให้ทับป้ายบน
  const pin = Math.max(Math.min(y, SPAN - 11), line === null ? 0 : line + 11)

  return (
    <div className={`scene close ${phaseOf(hour)}`}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`ภาพระดับน้ำ ${label} ${shown.map((p) => `${p.name} ${word(p)}`).join(' ')}${peak ? ` ${peak.text}` : ''}`}>
        <linearGradient id="g-haze" x1="0" y1="0" x2="0" y2="1"><stop className="clear" offset="0" /><stop className="haze" offset=".34" /></linearGradient>
        <rect x="-4" y="-30" width={W + 8} height={H + 30} fill="url(#g-haze)" />
        <g transform={`translate(${STEP + 16} ${base})`}><Board k={k} top={top} /></g>
        <g transform={`translate(322 ${base}) scale(${k})`}><Boots /></g>
        <Water y={y} glide={glide} calm />
        {line !== null && <path className="rise" d={`M0 ${line}H${W}`} />}
        {low && left[low.name] === POOLED && <rect className="pool" x={SEA} y={SPAN - held(low) * k} width={STEP - SEA} height={held(low) * k} />}
        <path d={`${ground}V${H + 2}z`} fill="url(#g-ground)" />
        <path className="edge" d={ground} />
        {([[MAIN_DOOR, 'พื้นห้อง'], [MAIN_PATH, 'ลานแดง']] as const).map(([cm, name]) => (
          <g key={name} className="tag" transform={`translate(${STEP + 61} ${at(cm)})`}><path d="M0 0h9" /><rect x="8" y="-9.500" width="54" height="19" rx="5" /><text x="35" y="4.800" textAnchor="middle">{name}</text></g>
        ))}
      </svg>
      {line !== null && <p className="pin high" style={{ top: pct(line) }}>{peak!.text}</p>}
      {y < SPAN && <p className={`pin here${glide ? ' glide' : ''}`} style={{ top: pct(pin) }}>{label}</p>}
      <ul style={{ top: pct(SPAN + 5), gridTemplateColumns: `${(SEA / W) * 100}% ${low ? `${((STEP - SEA) / W) * 100}% ` : ''}minmax(0, 1fr)` }}>
        <li>ทะเล</li>
        {shown.map((p) => <li key={p.name}>{p.name.replace(/ (?=\d)/g, '\u00a0')}<b>{word(p)}</b></li>)}
      </ul>
    </div>
  )
}
