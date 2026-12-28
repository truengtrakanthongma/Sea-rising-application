/** ภาพโรงเรียน: ทะเล → พื้นแต่ละจุด มีเส้นระดับน้ำเส้นเดียวพาดทั้งภาพ น้ำ พื้น ไม้วัด และนักเรียนใช้สเกลเดียวกัน (นักเรียนสูง 120 ซม.) */
import type { CSSProperties, ReactNode } from 'react'
import { Bench, Bicycle, Desk, Door, Goods, Scooter, Sink } from './Art.tsx'
import { cmText, deepAt, held, type Place, POOLED, sortPlaces } from './forecast.ts'
import { MAIN } from './school.ts'
import { phaseOf, PHASES } from './status.ts'

const W = 390
const H = 340
/** หน่วยภาพต่อเซนติเมตร และตำแหน่งพื้นของจุดหลัก */
export const K = 1.6
/** เส้นน้ำสูงสุดต้องห่างจากเส้นน้ำตอนนี้เท่านี้ (ซม.) จึงวาด ใกล้กว่านี้สองเส้นซ้อนกันจนดูไม่ออกว่าน้ำอยู่ตรงไหน */
export const CLEAR = 3
const FLOOR = 234
/** ขอบทะเล และช่องของจุดหลักซึ่งมีทั้งไม้วัดและนักเรียน */
const SEA = 48
const ROOMY = 94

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
        {g('g-water', [[0, '#12a0b4', 0.8], [0.35, '#0a7489', 0.86], [1, '#053345', 0.97]], 130, true)}
        {g('g-ground', [[0, '#31545a'], [1, '#0b2128']], 1)}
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
  const at = { transform: `translate(${(40 + k * (W - 80)).toFixed(1)}px, ${(92 - Math.sin(k * Math.PI) * 62).toFixed(1)}px)` }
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
  <g className="child" transform={`scale(${K / 1.35})`}>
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

/** ไม้วัดสูงกี่ ซม. */
const TALL = 128
/** ไม้วัดระดับน้ำ ขีดละ 10 ซม. ตัวเลขแยกเป็น Marks เพื่อวางไว้หน้าน้ำ จะได้อ่านออกแม้จมอยู่ */
export const Staff = ({ top = TALL }: { top?: number }) => (
  <g className="staff">
    <rect x="-21.500" y={-top * K} width="36.500" height={top * K} rx="6" />
    {Array.from({ length: Math.floor(top / 10) }, (_, i) => <path key={i} d={`M15 ${-(i + 1) * 10 * K}h${i % 2 ? -9 : -5}`} />)}
  </g>
)
export const Marks = ({ top = TALL }: { top?: number }) => (
  <g className="staff">{[20, 40, 60, 80, 100, 120].filter((n) => n < top).map((n) => <text key={n} x="3" y={-n * K + 4} textAnchor="end">{n}</text>)}</g>
)

/** ผิวน้ำเป็นเส้นขาวขอบเข้ม คลื่นเตี้ยพอให้อ่านระดับได้ size = ขนาดคลื่นเทียบกับภาพหน้าแรก */
export function Water({ y, width = W, glide, size = 1 }: { y: number; width?: number; glide: boolean; size?: number }) {
  const wave = `M-80 0${`q20 ${size < 1 ? -1.5 : -3} 40 0t40 0`.repeat(Math.ceil(width / size / 80) + 2)}`
  return (
    <g className={glide ? 'water glide' : 'water'} style={{ transform: `translateY(${y}px) scale(${size})` }}>
      <path className="wave" d={`${wave}V420H-80z`} fill="url(#g-water)" />
      <path className="wave crest under" d={wave} />
      <path className="wave crest" d={wave} />
    </g>
  )
}

const Bush = () => <path className="bush" d="M-24 0q-6 -20 9 -23 0 -21 17 -20 14 0 15 16 14 6 9 27z" />

/** ของที่วางอยู่ในห้องของแต่ละจุด tone = ผนังด้านหลัง sign = ป้ายใต้ชายคา */
const ROOMS: [RegExp, { thing: ReactNode; tone: 'wood' | 'open' | 'wall' }][] = [
  [/สหกรณ์/, { thing: <Goods />, tone: 'wood' }],
  [/อาคาร 5/, { thing: <g transform="scale(1.08)"><Bench /></g>, tone: 'wall' }],
  [/อาคาร 8|จอดรถ/, { thing: <g transform="scale(.8)"><Scooter /></g>, tone: 'open' }],
  [/อาคาร 4/, { thing: <Bicycle />, tone: 'open' }],
  [/ห้องน้ำ|อนุบาล/, { thing: <Door />, tone: 'wall' }],
]
const roomOf = (name: string) => ROOMS.find(([re]) => re.test(name))?.[1] ?? { thing: <Desk />, tone: 'wall' as const }
const isRoom = (p: Place) => /ห้อง|อาคาร|โรง|เรือน|สหกรณ์/.test(p.name) && p.name !== MAIN
/** ป้ายใต้ชายคา: เลขอาคาร หรือชื่อห้อง */
const signOf = (name: string) => name.match(/\d+/)?.[0] ?? (/สหกรณ์/.test(name) ? 'สหกรณ์' : '')

/** ภาพกว้างพอสำหรับ 5 จุดนอกจากจุดหลัก ถ้ามีมากกว่านั้นใช้จุดที่เลือกไว้ก่อน */
const few = (p: Place[]) => (p.length <= 5 ? p : [...p.filter((x) => x.pic), ...p.filter((x) => !x.pic)].slice(0, 5))

type Props = {
  /** ความลึกที่จุดหลัก (ซม.) ติดลบ = น้ำยังต่ำกว่าพื้น */
  depth: number
  places: Place[]
  rough: boolean
  /** เป็นค่าของวันต่อ ๆ ไป */
  later?: boolean
  /** คำที่ติดอยู่กับเส้นระดับน้ำ */
  label: string
  /** น้ำสูงสุดของรอบนี้ เทียบพื้นจุดหลัก (ซม.) */
  peak?: { cm: number; text: string } | null
  /** ความลึกยังไม่รวมลม peak คือระดับที่ลมแรงอาจดันขึ้นถึง */
  calm?: boolean
  /** สถานะของจุดที่น้ำเพิ่งลดไป */
  left?: Record<string, string>
  hour?: number
  glide?: boolean
}

export default function Scene({ depth, places, rough, later = false, label, peak, calm = false, left = {}, hour = 10, glide = true }: Props) {
  // เรียงตามลำดับที่น้ำเข้า ไม่ใช่ความสูงพื้น เพราะบางจุดพื้นต่ำแต่มีสันกั้น
  const all: Place[] = sortPlaces([{ name: MAIN, up: 0 }, ...few(places)])
  const main = all.findIndex((p) => p.name === MAIN)
  const at = (p: Place) => deepAt(p, depth)
  // ช่องแคบ ใช้คำสั้นกว่าในรายการ
  const word = (p: Place) => (at(p) ? cmText(at(p), rough, later) : calm && peak && deepAt(p, peak.cm) ? 'อาจถึง' : left[p.name] === POOLED ? POOLED : left[p.name] ? 'ลดแล้ว' : 'แห้ง')
  const room = Math.max(ROOMY, (W - SEA) / all.length)
  /** ช่องทางซ้ายของจุดหลักกว้างกว่าทางขวาเล็กน้อย เผื่อป้ายของเส้นระดับน้ำ */
  const cell = (W - SEA - room) / Math.max(1, all.length - 1 + main * 0.18)
  /** ขอบซ้ายและขอบขวาของแต่ละช่อง */
  const x0 = (i: number) => SEA + (i > main ? main * 1.18 * cell + room + (i - main - 1) * cell : i * 1.18 * cell)
  const x1 = (i: number) => (i < all.length - 1 ? x0(i + 1) : W)
  const mid = (i: number) => (x0(i) + x1(i)) / 2
  // จุดที่ต่ำกว่าจุดหลักต้องไม่ลงไปทับชื่อด้านล่าง จึงยกทั้งภาพขึ้น
  const base = FLOOR + Math.min(0, ...all.map((p) => p.up)) * K
  const floor = (p: Place) => base - p.up * K
  // ทางลาดโค้งระหว่างจุด
  const edge = all.map((p, i) => (i ? `C${x0(i)} ${floor(all[i - 1])} ${x0(i)} ${floor(p)} ${x0(i) + 8} ${floor(p)}` : '') + `H${i < all.length - 1 ? x1(i) - 8 : W + 4}`).join('')
  const top = `M${SEA - 6} ${H}C${SEA - 4} ${floor(all[0]) + 40} ${SEA - 6} ${floor(all[0])} ${SEA + 10} ${floor(all[0])}${edge}`
  const said = all.map((p) => `${p.name} ${word(p)}${at(p) ? ' ซม.' : ''}`).join(' ')
  /** ห้องที่อยู่ติดกันใช้หลังคาเดียวกัน */
  const halls = all.reduce<number[][]>((h, p, i) => (!isRoom(p) ? h : h.length && h[h.length - 1][1] === i - 1 ? [...h.slice(0, -1), [h[h.length - 1][0], i]] : [...h, [i, i]]), [])
  /** ช่องหลังสันที่น้ำยังไม่ล้นเข้าไป ต้องไม่วาดน้ำข้างนอกทะลุเข้ามา */
  const shut = all.flatMap((p, i) => (p.rim && !at(p) ? [i] : []))
  const y = Math.max(-20, base - depth * K)
  /** พื้นที่ต่ำที่สุด น้ำที่ต่ำกว่านี้มากวาดไว้ใต้ขอบพื้นพอดี ไม่ให้หลุดจากภาพ */
  const shore = Math.max(...all.map(floor))
  const sea = Math.min(shore + 8, y)
  const line = peak && Math.abs(peak.cm - depth) >= CLEAR ? base - peak.cm * K : null
  /** จุดแรกที่น้ำยังไม่ถึง เส้นระดับน้ำต่อเป็นเส้นประบาง ๆ ให้เห็นว่ายังต่ำกว่าพื้นแค่ไหน */
  const dry = all.findIndex((p) => floor(p) < y)
  const pct = (v: number) => `${(v / H) * 100}%`
  // น้ำต่ำกว่าพื้นทุกจุด ป้ายวางเหนือเส้นน้ำไม่ให้ทับชื่อจุด ถ้าสองเส้นใกล้กัน ขยับป้ายไม่ให้ทับกัน
  const under = y > shore - 8
  const pin = under ? sea - 15 : Math.max(sea, line === null ? 0 : line + 11)

  return (
    <div className={`scene ${phaseOf(hour)}`} style={{ '--head': `${((base - TALL * K) / W) * 100}%` } as CSSProperties}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`ภาพระดับน้ำที่โรงเรียน ${label} ${said}${peak ? ` ${peak.text}` : ''}`}>
        <linearGradient id="g-haze" x1="0" y1="0" x2="0" y2="1"><stop className="clear" offset="0" /><stop className="haze" offset="1" /></linearGradient>
        <Orb hour={hour} />
        <path d={`M-4 ${base - 120}H${W + 4}V${base - 34}H-4z`} fill="url(#g-haze)" />
        <path className="air" d={`M-4 ${base - 34.500}H${W + 4}V${H}H-4z`} />
        <Coast y={base + 8} />
        {halls.map(([a, b]) => {
          const eave = Math.min(...all.slice(a, b + 1).map(floor)) - 84
          return (
            <g key={a} className="art">
              <Palm x={x0(a) - 2} y={eave + 84} s={1.35} />
              <Palm x={x1(b) - 14} y={eave + 84} s={1.55} />
              <path className="roof" d={`M${x0(a) - 9} ${eave}l22 -28H${x1(b) - 13}l22 28z`} />
              {all.slice(a, b + 1).map((p, n) => {
                const i = a + n
                const { thing, tone } = roomOf(p.name)
                const sign = signOf(p.name)
                return (
                  <g key={p.name}>
                    <path className={`back ${tone}`} d={`M${x0(i)} ${eave}H${x1(i)}V${floor(p) + 24}H${x0(i)}z`} />
                    {tone === 'wall' && <path className="mint" d={`M${x0(i)} ${floor(p) - 44}H${x1(i)}V${floor(p) + 24}H${x0(i)}z`} />}
                    <g transform={`translate(${mid(i)} ${floor(p)})`}>{thing}</g>
                    {sign && <g className={`sign ${sign.length > 2 ? 'yellow' : 'blue'}`} transform={`translate(${mid(i)} ${eave + 12})`}><rect x={sign.length > 2 ? -21 : -9} y="-9" width={sign.length > 2 ? 42 : 18} height="17" rx="3" /><text y="4.500" textAnchor="middle">{sign}</text></g>}
                  </g>
                )
              })}
              {Array.from({ length: b - a + 2 }, (_, n) => {
                const x = n ? x1(a + n - 1) : x0(a)
                const foot = floor(all[Math.min(b, a + n)]) + 24
                return <g key={n}><path className="cream" d={`M${x - 3.500} ${eave}h7V${foot}h-7z`} /><path className="leek" d={`M${x - 3.500} ${floor(all[Math.min(b, a + n)]) - 40}h7V${foot}h-7z`} /></g>
              })}
            </g>
          )
        })}
        {all.map((p, i) => i !== main && !isRoom(p) && <g key={p.name} className="art" transform={`translate(${mid(i) - (i === main - 1 ? 2 : 0)} ${floor(p)})`}>{/ล้าง/.test(p.name) ? <Sink /> : <Bush />}</g>)}
        <g transform={`translate(${mid(main) - 23} ${base})`}><Staff /></g>
        <g transform={`translate(${mid(main) + 20} ${base})`}><Child /></g>
        <clipPath id="g-open"><path clipRule="evenodd" d={`M-99 -99H${W + 99}V${H + 99}H-99z${shut.map((i) => `M${x0(i) + 4} -99H${x1(i) - 4}V${H + 99}H${x0(i) + 4}z`).join('')}`} /></clipPath>
        <g clipPath="url(#g-open)"><Water y={sea} glide={glide} /></g>
        {all.map((p, i) => left[p.name] === POOLED && <rect key={p.name} className="pool" x={x0(i) + 4} y={floor(p) - held(p) * K} width={x1(i) - x0(i) - 8} height={held(p) * K} />)}
        <path d={`${top}V${H + 2}z`} fill="url(#g-ground)" />
        <path className="edge" d={top} />
        {all.map((p, i) => p.rim && <path key={p.name} className="rim" d={`M${x0(i) + 4} ${floor(p) + 1}v${-p.rim * K - 1}M${x1(i) - 4} ${floor(p) + 1}v${-p.rim * K - 1}`} />)}
        {dry >= 0 && y < base + 22 && <g className={glide ? 'glide' : undefined} style={{ transform: `translateY(${y}px)` }}><path className="reach" d={`M${x0(dry)} 0H${W}`} /></g>}
        {line !== null && line < base + 22 && <><path className="rise under" d={`M0 ${line}H${W}`} /><path className="rise" d={`M0 ${line}H${W}`} /></>}
        <g transform={`translate(${mid(main) - 23} ${base})`}><Marks /></g>
      </svg>
      {line !== null && line < base + 22 && <p className="pin high" style={{ top: pct(under ? Math.min(line, sea - 30) : line) }}>{peak!.text}</p>}
      <p className={`pin here${glide ? ' glide' : ''}`} style={{ top: pct(pin) }}>{label}</p>
      <ul className={all.length > 4 ? 'many' : undefined} style={{ gridTemplateColumns: `${(SEA / W) * 100}% ${all.map((_, i) => `${((x1(i) - x0(i)) / W) * 100}%`).join(' ')}` }}>
        <li>ทะเล<b>ซม.</b></li>
        {all.map((p, i) => <li key={p.name} className={at(p) ? (i > main ? 'wet slim' : 'wet') : undefined}>{(all.length > 4 && p.name !== MAIN ? p.name.replace(/อาคาร (?=\d)/g, ' อ.') : p.name.replace(/ (?=\d)/g, '\u00a0'))}<b>{word(p)}</b></li>)}
      </ul>
    </div>
  )
}
