/** ภาพตัดขวาง: ทะเล → พื้นแต่ละจุดของโรงเรียน ทุกอย่างหน้าน้ำใช้สเกลเดียวกัน (นักเรียนสูง 120 ซม.) */
import { deepAt, held, type Place, POOLED, sortPlaces } from './forecast.ts'
import { MAIN } from './school.ts'

const W = 390
const H = 330
/** หน่วยภาพต่อเซนติเมตร และตำแหน่งพื้นของจุดหลัก */
const K = 1.35
const FLOOR = 226
const SEA = 62

const PHASES = ['night', 'dawn', 'day', 'dusk'] as const
const phaseOf = (h: number) => (h < 5.2 || h >= 18.7 ? 'night' : h < 7 ? 'dawn' : h < 17 ? 'day' : 'dusk')

/** สีไล่ระดับที่ทุกภาพใช้ร่วมกัน วางครั้งเดียวที่รากของแอป */
export function Paints() {
  const g = (id: string, stops: [number, string, number?][], y2 = 1, user = false) => (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2={y2} gradientUnits={user ? 'userSpaceOnUse' : 'objectBoundingBox'}>
      {stops.map(([o, c, a = 1]) => <stop key={o} offset={o} stopColor={c} stopOpacity={a} />)}
    </linearGradient>
  )
  return (
    <svg className="paints" aria-hidden="true">
      <defs>
        {g('g-water', [[0, '#5fd6d3', 0.72], [0.22, '#17a0ad', 0.78], [1, '#06384a', 0.96]], 190, true)}
        {g('g-ground', [[0, '#31545a'], [1, '#0b2128']], 1)}
        {g('g-fill', [[0, '#35b9bd'], [1, '#0b5468']])}
        {g('g-over', [[0, '#ff7a5c'], [1, '#d5321f']])}
      </defs>
    </svg>
  )
}

/** ท้องฟ้าเปลี่ยนตามเวลาที่เลือก */
export const Sky = ({ hour }: { hour: number }) => (
  <div className="sky" aria-hidden="true">{PHASES.map((p) => <i key={p} className={`${p}${p === phaseOf(hour) ? ' on' : ''}`} />)}</div>
)

/** ดวงอาทิตย์หรือดวงจันทร์ เคลื่อนจากซ้ายไปขวา */
function Orb({ hour }: { hour: number }) {
  const sun = hour >= 6 && hour < 18.5
  const k = sun ? (hour - 6) / 12.5 : ((hour - 18.5 + 24) % 24) / 11.5
  const at = { transform: `translate(${(40 + k * (W - 80)).toFixed(1)}px, ${(96 - Math.sin(k * Math.PI) * 62).toFixed(1)}px)` }
  return <g className={sun ? 'orb sun' : 'orb moon'} style={at}><circle r="38" /><circle r="25" /><circle r="14" /></g>
}

/** เกาะและแนวชายฝั่งไกล ๆ */
const Coast = ({ y }: { y: number }) => (
  <g className="coast">
    <path d={`M-4 ${y}v-20q34 -30 74 -26 30 -26 62 -6 34 10 52 26 60 -12 92 2 60 -26 118 -8V${y + 200}z`} />
    <path d={`M-4 ${y}v-8q60 -20 120 -6 60 10 110 2 80 -22 168 -2V${y + 200}z`} />
  </g>
)

const Palm = ({ x, y, s }: { x: number; y: number; s: number }) => (
  <g className="palm" transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M0 0q8 -40 2 -82" className="trunk" />
    <path d="M2 -82q-22 -16 -38 4q18 -8 38 -4q-16 6 -20 24q10 -16 20 -24q24 -16 40 2q-20 -6 -40 -2q18 4 24 22q-12 -14 -24 -22q-4 -18 8 -28q-4 14 -8 28z" />
  </g>
)

/** นักเรียนประถมสูง 120 ซม. เท้าอยู่ที่ (0, 0) */
export const Child = () => (
  <g className="child">
    <path className="skin" d="M-8 -54V-6M8 -54V-6" strokeWidth="11" />
    <path className="sock" d="M-8 -20V-7M8 -20V-7" strokeWidth="11.500" />
    <path className="shoe" d="M-10 -3h5M7 -3h6" strokeWidth="6" />
    <rect className="bag" x="-23" y="-120" width="22" height="42" rx="9" />
    <path className="skin" d="M-15 -110q-6 20 -4 38M15 -110q6 20 4 38" strokeWidth="8" />
    <path className="shirt" d="M-14 -112L-18 -96M14 -112L18 -96" strokeWidth="12" />
    <path className="shorts" d="M-16 -80h32l2 32H3l-3 -8 -3 8h-15z" />
    <rect className="shirt solid" x="-16" y="-122" width="32" height="48" rx="11" />
    <path className="skin" d="M0 -128v8" strokeWidth="9" />
    <circle className="face" cy="-142" r="16" />
    <path className="hair" d="M-17 -138q-4 -24 17 -24t17 24q-3 -11 -11 -13 -12 4 -19 2 -3 4 -4 11z" />
  </g>
)

/** ไม้วัดระดับน้ำ ขีดละ 10 ซม. */
export const Staff = ({ top = 128 }: { top?: number }) => (
  <g className="staff">
    <rect x="-18" y={-top * K} width="33" height={top * K} rx="6" />
    {Array.from({ length: Math.floor(top / 10) }, (_, i) => <path key={i} d={`M15 ${-(i + 1) * 10 * K}h${i % 2 ? -9 : -5}`} />)}
    {[20, 40, 60, 80, 100, 120].filter((n) => n < top).map((n) => <text key={n} x="3" y={-n * K + 4} textAnchor="end">{n}</text>)}
  </g>
)

export function Water({ y, width = W, glide }: { y: number; width?: number; glide: boolean }) {
  const n = Math.ceil(width / 80) + 2
  const wave = (h: number) => `M-80 0${`q20 ${-h} 40 0t40 0`.repeat(n)}`
  return (
    <g className={glide ? 'water glide' : 'water'} style={{ transform: `translateY(${y}px)` }}>
      <path className="wave back" d={`${wave(11)}V420H-80z`} />
      <path className="wave" d={`${wave(7)}V420H-80z`} fill="url(#g-water)" />
      <path className="wave crest" d={wave(7)} />
    </g>
  )
}

const Desk = () => (
  <g className="desk">
    <path d={`M-24 0V${-70 * K}M24 0V${-70 * K}M-24 ${-56 * K}H24`} />
    <rect x="-34" y={-74 * K} width="68" height="7" rx="3" />
    <rect className="b1" x="-22" y={-74 * K - 7} width="28" height="6" rx="2" /><rect className="b2" x="-19" y={-74 * K - 13} width="24" height="6" rx="2" />
  </g>
)
/** ม้านั่งสีฟ้า ใช้เป็นไม้วัดได้ */
const Bench = () => (
  <g className="bench"><path d={`M-20 0V${-40 * K}M20 0V${-40 * K}`} /><rect x="-29" y={-44 * K} width="58" height="9" rx="3" /></g>
)
/** อ่างล้างจาน โครงเหล็กและก๊อกน้ำ */
const Sink = () => (
  <g className="sink"><path d={`M-21 0V${-72 * K}M21 0V${-72 * K}M-21 ${-16 * K}H21M10 ${-88 * K}v-20h-14v7`} /><path className="bowl" d={`M-27 ${-88 * K}H27L20 ${-68 * K}H-20z`} /></g>
)
const Bush = () => <path className="bush" d="M-30 0q-6 -22 12 -26 0 -24 20 -22 16 0 17 18 16 6 11 30z" />

/** ภาพกว้างพอสำหรับ 5 จุดนอกจากจุดหลัก ถ้ามีมากกว่านั้นใช้จุดที่เลือกไว้ก่อน */
const few = (p: Place[]) => (p.length <= 5 ? p : [...p.filter((x) => x.pic), ...p.filter((x) => !x.pic)].slice(0, 5))

type Props = {
  /** ความลึกที่จุดหลัก (ซม.) ติดลบ = น้ำยังต่ำกว่าพื้น */
  depth: number
  places: Place[]
  /** สถานะของจุดที่น้ำเพิ่งลดไป */
  left?: Record<string, string>
  hour?: number
  glide?: boolean
}

export default function Scene({ depth, places, left = {}, hour = 10, glide = true }: Props) {
  // เรียงตามลำดับที่น้ำเข้า ไม่ใช่ความสูงพื้น เพราะบางจุดพื้นต่ำแต่มีสันกั้น
  const all: Place[] = sortPlaces([{ name: MAIN, up: 0 }, ...few(places)])
  const main = all.findIndex((p) => p.name === MAIN)
  const at = (p: Place) => deepAt(p, depth)
  // ช่องแคบ ใช้คำสั้นกว่าในรายการ
  const word = (p: Place) => (at(p) ? `${at(p)} ซม.` : left[p.name] === POOLED ? POOLED : left[p.name] ? 'ลดแล้ว' : 'แห้ง')
  const cell = (W - SEA) / all.length
  const mid = (i: number) => SEA + cell * (i + 0.5)
  // จุดที่ต่ำกว่าจุดหลักต้องไม่ลงไปทับชื่อด้านล่าง จึงยกทั้งภาพขึ้น
  const base = FLOOR + Math.min(0, ...all.map((p) => p.up)) * K
  const floor = (p: Place) => base - p.up * K
  const back = floor(all[all.length - 1])
  // ทางลาดโค้งระหว่างจุด
  const edge = all.map((p, i) => (i ? `C${SEA + cell * i} ${floor(all[i - 1])} ${SEA + cell * i} ${floor(p)} ${SEA + cell * i + 12} ${floor(p)}` : '') + `H${i < all.length - 1 ? SEA + cell * (i + 1) - 12 : W + 4}`).join('')
  const top = `M${SEA - 6} ${H}C${SEA - 4} ${floor(all[0]) + 40} ${SEA - 6} ${floor(all[0])} ${SEA + 10} ${floor(all[0])}${edge}`
  const said = all.map((p) => `${p.name} ${word(p)}`).join(' ')
  const tight = all.length > 2
  /** ย่อของในภาพเมื่อแต่ละช่องแคบ */
  const many = all.length > 4
  /** จุดที่อยู่ซ้ายของจุดหลักถูกไม้วัดบัง จึงขยับและย่อมากกว่า */
  const put = (i: number, p: Place) => `translate(${mid(i) - (many && i === main - 1 ? 6 : 0)} ${floor(p)})${many ? ` scale(${i === main - 1 ? 0.68 : 0.8})` : ''}`
  /** ช่องหลังขอบปูนที่น้ำยังไม่ล้นเข้าไป ต้องไม่วาดน้ำข้างนอกทะลุเข้ามา */
  const inner = (i: number) => SEA + cell * i + 9
  const shut = all.flatMap((p, i) => (p.rim && !at(p) ? [inner(i)] : []))

  return (
    <div className={`scene ${phaseOf(hour)}`}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`ภาพระดับน้ำที่โรงเรียน ${said}`}>
        <Orb hour={hour} />
        <Coast y={base + 8} />
        <Palm x={W - 196} y={back} s={1.25} />
        <g className="school" transform={`translate(${W - 172} ${back})`}>
          <path className="roof" d="M-12 -58 16 -88h132l28 30z" />
          <path className="wall" d="M0 -58h164V0H0z" />
          <path className="pane" d="M12 -44h22v20H12zM42 -44h22v20H42zM100 -44h22v20h-22zM130 -44h22v20h-22zM73 -44h18V0H73z" />
        </g>
        <Palm x={W - 12} y={back} s={1.5} />
        <g transform={`translate(${mid(main) + (many ? 13 : tight ? 16 : 24)} ${base})`}><Child /></g>
        {all.map((p, i) => i !== main && <g key={p.name} transform={put(i, p)}>{p.rim ? <Bench /> : /ล้าง/.test(p.name) ? <Sink /> : /ห้อง|อาคาร|อาหาร/.test(p.name) ? <Desk /> : <Bush />}</g>)}
        <clipPath id="g-open"><path clipRule="evenodd" d={`M-99 -99H${W + 99}V${H + 99}H-99z${shut.map((x) => `M${x} -99h${cell - 18}V${H + 99}h${18 - cell}z`).join('')}`} /></clipPath>
        <g clipPath="url(#g-open)"><Water y={Math.min(base + 34, base - depth * K)} glide={glide} /></g>
        {all.map((p, i) => left[p.name] === POOLED && <rect key={p.name} className="pool" x={inner(i)} y={floor(p) - held(p) * K} width={cell - 18} height={held(p) * K} />)}
        <path d={`${top}V${H + 2}z`} fill="url(#g-ground)" />
        <path className="edge" d={top} />
        {all.map((p, i) => p.rim && <path key={p.name} className="rim" d={`M${inner(i)} ${floor(p)}v${-p.rim * K}M${SEA + cell * (i + 1) - 9} ${floor(p)}v${-p.rim * K}`} />)}
        <g transform={`translate(${mid(main) - (many ? 24 : tight ? 26 : 34)} ${base})`}><Staff /></g>
      </svg>
      <ul className={many ? 'many' : undefined} style={{ gridTemplateColumns: `${(SEA / W) * 100}% repeat(${all.length}, minmax(0, 1fr))` }}>
        <li>ทะเล</li>
        {all.map((p) => <li key={p.name}>{p.name.replace(/ (?=\d)/g, '\u00a0')}<b>{word(p)}</b></li>)}
      </ul>
    </div>
  )
}
