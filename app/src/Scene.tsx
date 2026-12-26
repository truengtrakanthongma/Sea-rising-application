/** ภาพตัดขวาง: ทะเล → พื้นแต่ละจุดของโรงเรียน ทุกอย่างในภาพใช้สเกลเดียวกัน (นักเรียนสูง 120 ซม.) */
import type { Place } from './forecast.ts'

const W = 360
const H = 236
/** พิกเซลต่อเซนติเมตร และตำแหน่งพื้นของจุดหลัก */
const K = 1.35
const FLOOR = 204
const SEA = 58

/** นักเรียนประถมสูง 120 ซม. เท้าอยู่ที่ (0, 0) */
export function Child() {
  return (
    <g transform={`scale(${(120 * K) / 162})`}>
      <path d="M-15 -4h12v4h-12zM3 -4h12v4H3z" fill="#1d1d1f" />
      <path d="M-13 -60h10v56h-10zM3 -60h10v56H3z" fill="#e2ad86" />
      <path d="M-13 -20h10v16h-10zM3 -20h10v16H3z" fill="#fff" />
      <path d="M-18 -84h36l2 32H2l-2 -8-2 8h-18z" fill="#22336b" />
      <path d="M-18 -122q18 -8 36 0l12 34-8 4-8 -18v20h-28v-20l-8 18-8 -4z" fill="#fff" />
      <path d="M-30 -88l8 4-2 9-8 -3zM30 -88l-8 4 2 9 8 -3z" fill="#e2ad86" />
      <circle cy="-141" r="19" fill="#e2ad86" />
      <path d="M-20 -140q-2 -22 20 -22t20 22q-8 -10 -20 -10t-20 10z" fill="#241a17" />
      <path d="M-7 -139v3M7 -139v3M-5 -131q5 4 10 0" stroke="#241a17" strokeWidth="2" strokeLinecap="round" fill="none" />
    </g>
  )
}

/** ไม้วัดระดับน้ำ ช่องละ 10 ซม. */
export function Staff({ top = 130 }: { top?: number }) {
  return (
    <g>
      <rect x="-17" y={-top * K} width="28" height={top * K} fill="#fff" stroke="#0f2a2d" strokeWidth="1" />
      {Array.from({ length: Math.floor(top / 10) }, (_, i) => i % 2 === 0 && <rect key={i} x="4" y={-(i + 1) * 10 * K} width="7" height={10 * K} fill="#0f2a2d" />)}
      {[20, 40, 60, 80, 100, 120].filter((n) => n < top).map((n) => (
        <text key={n} x="3" y={-n * K + 4} textAnchor="end" className="num">{n}</text>
      ))}
    </g>
  )
}

export function Water({ y, width = W, glide }: { y: number; width?: number; glide: boolean }) {
  const waves = Math.ceil(width / 60) + 1
  return (
    <g className={glide ? 'water glide' : 'water'} style={{ transform: `translateY(${y}px)` }}>
      <path className="wave" d={`M0 3${'q15 -7 30 0t30 0'.repeat(waves)}V400H0z`} />
    </g>
  )
}

const Desk = () => (
  <g fill="none" stroke="#8a5a34" strokeWidth="5">
    <path d={`M-26 0V${-72 * K}M26 0V${-72 * K}M-26 ${-56 * K}H26`} />
    <path d={`M-34 ${-74 * K}H34`} strokeWidth="7" />
    <path d={`M-20 ${-79 * K}H6`} stroke="#c8321c" /><path d={`M-17 ${-83 * K}H8`} stroke="#1b7f83" />
  </g>
)
const Bush = () => <path d="M-26 0q-10 -26 10 -32 2 -26 20 -22 18 -2 16 20 16 8 6 34z" fill="#3f8f58" />

type Props = {
  /** ความลึกที่จุดหลัก (ซม.) ติดลบ = น้ำยังต่ำกว่าพื้น */
  depth: number
  places: Place[]
  night?: boolean
  glide?: boolean
}

export default function Scene({ depth, places, night = false, glide = true }: Props) {
  const all: Place[] = [{ name: 'จุดหลัก', up: 0 }, ...places]
  const cell = (W - SEA) / all.length
  const mid = (i: number) => SEA + cell * (i + 0.5)
  const floor = (p: Place) => FLOOR - p.up * K
  const back = floor(all[all.length - 1])
  const ground = `M${SEA - 14} ${H}L${SEA} ${FLOOR}${all.map((p, i) => `L${SEA + cell * i + (i ? 9 : 0)} ${floor(p)}H${SEA + cell * (i + 1) - (i < all.length - 1 ? 9 : 0)}`).join('')}V${H}z`
  const said = all.map((p) => `${p.name} ${depth - p.up > 0 ? `ลึก ${Math.round(depth - p.up)} เซนติเมตร` : 'แห้ง'}`).join(' ')

  return (
    <div className={`scene${night ? ' night' : ''}`}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`ภาพระดับน้ำที่โรงเรียน ${said}`}>
        <rect className="sky" width={W} height={H} />
        <circle className="sun" cx="30" cy="36" r="14" />
        <g className="far" transform={`translate(${W - 172} ${back})`}>
          <path d="M0 -58h160V0H0zM-10 -56 14 -86h132l24 30z" />
          <path className="hole" d="M14 -44h20v18H14zM46 -44h20v18H46zM98 -44h20v18H98zM130 -44h20v18h-20zM74 -44h16V0H74z" />
        </g>
        <g transform={`translate(${mid(0) + (all.length > 2 ? 14 : 22)} ${FLOOR})`}><Child /></g>
        {places.map((p, i) => (
          <g key={p.name} transform={`translate(${mid(i + 1)} ${floor(p)})`}>{/ห้อง|อาคาร|อาหาร/.test(p.name) ? <Desk /> : <Bush />}</g>
        ))}
        <Water y={Math.min(H - 10, FLOOR - depth * K)} glide={glide} />
        <path className="ground" d={ground} />
        <g transform={`translate(${mid(0) - (all.length > 2 ? 24 : 34)} ${FLOOR})`}><Staff /></g>
      </svg>
      <ul style={{ gridTemplateColumns: `${(SEA / W) * 100}% repeat(${all.length}, minmax(0, 1fr))` }}>
        <li>ทะเล</li>
        {all.map((p) => (
          <li key={p.name}>
            {places.length ? p.name : 'จุดวัดน้ำ'}
            <b>{depth - p.up > 0.5 ? `${Math.round(depth - p.up)} ซม.` : 'แห้ง'}</b>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** ยังไม่รู้ระดับพื้นโรงเรียน: แสดงเรือลอยตามระดับทะเลเทียบกับเสาวัด (เมตร) */
export function SeaScene({ level, high, night, glide }: { level: number; high: number; night: boolean; glide: boolean }) {
  const y = (m: number) => H - 8 - m * 48
  return (
    <div className={`scene${night ? ' night' : ''}`}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`ภาพระดับน้ำทะเล สูง ${level.toFixed(2)} เมตร`}>
        <rect className="sky" width={W} height={H} />
        <circle className="sun" cx="104" cy="28" r="14" />
        <g className={glide ? 'glide' : ''} style={{ transform: `translate(166px, ${y(level)}px)` }}>
          <path d="M-20 -30h46v24h-46z" fill="#fff" /><path d="M-26 -36h58v7h-58z" fill="#c8321c" />
          <path d="M-12 -24h12v10h-12zM6 -24h12v10H6z" fill="#1b7f83" />
          <path d="M-74 -14q60 14 132 -2l22 -12q-6 26 -26 40h-104q-20 -8 -24 -26z" fill="#22336b" />
          <path d="M-74 -14q60 14 132 -2l22 -12" fill="none" stroke="#ffc93c" strokeWidth="4" />
        </g>
        <Water y={y(level)} glide={glide} />
        <path d={`M0 ${H - 8}H${W}V${H}H0z`} fill="#b99b6b" />
        <g>
          <rect x="24" y={y(4)} width="34" height={y(0) - y(4)} fill="#fff" stroke="#0f2a2d" />
          {Array.from({ length: 20 }, (_, i) => i % 2 === 0 && <rect key={i} x="48" y={y((i + 1) / 5)} width="10" height="9.600" fill="#0f2a2d" />)}
          {[1, 2, 3].map((m) => <text key={m} className="num big" x="45" y={y(m) + 6} textAnchor="end">{m}</text>)}
        </g>
        <path className="mark" d={`M58 ${y(high)}H${W}`} />
        <text className="marktext" x={W - 8} y={y(high) - 7} textAnchor="end">สูงสุดของรอบนี้</text>
      </svg>
    </div>
  )
}
