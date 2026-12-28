/**
 * ชิ้นส่วนของภาพวาด วาดตามของจริงจากกล้องวงจรปิดของโรงเรียน พื้นอยู่ที่ y = 0
 * ชื่อคลาสคือชื่อสี (ดู .art ใน tide.css) ln = วาดเป็นเส้น
 */
/** ม้านั่งสีฟ้าของอาคาร 5 สูง 44 ซม. */
export const Bench = () => (
  <><path className="blue ln" d="M-14 0V-38M14 0V-38M-14 -14H14" /><rect className="sky" x="-21" y="-44" width="42" height="7" rx="2.500" /></>
)
/** มอเตอร์ไซค์สีขาวฟ้า มองจากด้านหน้า */
export const Scooter = () => (
  <>
    <rect className="black" x="-5.500" y="-48" width="11" height="48" rx="5.500" />
    <path className="silver" d="M-8.500 -30v-9q8.500 -9 17 0v9z" />
    <path className="white" d="M-19 -72q19 -9 38 0l-5 35q-14 8 -28 0z" /><path className="blue" d="M-5 -75.500h10l-2 41q-3 1 -6 0z" />
    <path className="black ln" d="M-23 -80H23M-21 -80l-3 -7M21 -80l3 -7" />
    <ellipse className="black" cx="-25" cy="-88" rx="5.500" ry="3.800" /><ellipse className="black" cx="25" cy="-88" rx="5.500" ry="3.800" />
    <rect className="blue" x="-13" y="-85" width="26" height="12" rx="6" /><circle className="lamp" cy="-79" r="4.500" />
  </>
)
export const Bicycle = () => (
  <>
    <circle className="black ln" cx="-12" cy="-10.500" r="9" /><circle className="black ln" cx="12" cy="-10.500" r="9" />
    <path className="blue ln" d="M-12 -10.500 -5 -28H8L12 -10.500M-5 -28 1 -10.500H-12M1 -10.500 8 -28" />
    <path className="black ln" d="M-10 -32H-1M-5 -28v-4M8 -28 6.500 -36H12" />
  </>
)
/** กองไม้ใต้อาคาร 4 */
export const Planks = () => (
  <>
    <path className="wood ln board" d="M-34 -3H28" /><path className="silver ln board" d="M-29 -9.500 32 -8" /><path className="oak ln board" d="M-33 -15.500 22 -17" />
    <path className="silver ln board" d="M-24 -23.500 31 -20" /><path className="wood ln board" d="M-31 -26 12 -31" /><path className="silver ln board" d="M-16 -36 24 -29" />
  </>
)
/** หลังคาสังกะสีสีฟ้า */
export const Tin = () => <><path className="blue" d="M0 -92H113V-83H0z" /><path className="sky ln thin" d={Array.from({ length: 14 }, (_, i) => `M${4 + i * 8} -92v9`).join('')} /></>

/** ของชุดย่อในภาพโรงเรียนหน้าแรก (หน่วยเป็นหน่วยภาพ) */
export const Sink = () => (
  <>
    <path className="steel ln" d="M-16 0V-64M16 0V-64M-16 -15H16M-7 -82v-15h8v6M9 -82v-15h8v6" />
    <path className="silver" d="M-23 -84H23V-78H20L17 -60H-17L-20 -78H-23z" />
  </>
)
export const Goods = () => (
  <>
    <path className="yellow" d="M-15 -52h7v-9h-7zM6 -27.500h8v-9h-8z" /><path className="white" d="M-6 -52h5v-12h-5zM-14 -27.500h6v-11h-6z" />
    <path className="blue" d="M1 -52h6v-8h-6zM-6 -27.500h9v-7h-9z" /><path className="green" d="M9 -52h6v-11h-6z" />
    <path className="oak ln thin" d="M-18 -51H18M-18 -26.500H18" />
  </>
)
export const Desk = () => (
  <>
    <path className="wood ln" d="M-14 0V-46M14 0V-46M-14 -34H14" /><rect className="oak" x="-20" y="-50" width="40" height="6" rx="2" />
    <rect className="red" x="-12" y="-55" width="18" height="5" rx="1.500" /><rect className="yellow" x="-10" y="-60" width="16" height="5" rx="1.500" />
  </>
)
export const Door = () => <><path className="blue" d="M-13 0V-62H13V0z" /><circle className="white" cx="8" cy="-30" r="2" /></>

/** ผนังอาคารเรียน: บนขาว ล่างเขียวอ่อน */
export const Wall = ({ from = 0 }: { from?: number }) => (
  <><path className="cream" d={`M${from} -92H113V-56H${from}z`} /><path className="mint" d={`M${from} -56H113V0H${from}z`} /></>
)
export const Post = ({ x }: { x: number }) => (
  <><path className="cream" d={`M${x} -92h13v40h-13z`} /><path className="leek" d={`M${x} -52h13V0h-13z`} /></>
)
/** ประตูห้องที่เปิดอยู่ พื้นห้องสูงจากพื้นของจุดนั้น up ซม. */
export const Doorway = ({ x, up }: { x: number; up: number }) => (
  <><path className="dim" d={`M${x} ${-up}V-92h20V${-up}z`} /><path className="white" d={`M${x + 20} ${-up}V-92l12 0V${3 - up}z`} /><circle className="steel" cx={x + 29} cy={-up - 34} r="1.400" /></>
)
export const Sign = ({ x, y, w, tone, children }: { x: number; y: number; w: number; tone: string; children: string }) => (
  <g className={`sign ${tone}`} transform={`translate(${x} ${y})`}><rect width={w} height="17" rx="2.500" /><text x={w / 2} y="12.500" textAnchor="middle">{children}</text></g>
)
export const Grass = ({ x, w }: { x: number; w: number }) => <path className="leaf" d={`M${x} 0${'l1.500 -5 1.500 5'.repeat(Math.round(w / 3))}`} />
