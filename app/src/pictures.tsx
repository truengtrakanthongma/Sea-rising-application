/**
 * ภาพของแต่ละจุด หน่วยเป็นเซนติเมตรจริงทั้งหมด พื้นของจุดนั้นอยู่ที่ y = 0 จึงเทียบกับระดับน้ำได้ตรง
 * ผนังขาวครึ่งล่างเขียว ลานกระเบื้องแดง สันสีฟ้า ห้องสหกรณ์ผนังไม้ ตามที่เห็นในกล้อง
 */
import type { ReactNode } from 'react'
import { Bench, Doorway, Grass, Planks, Post, Scooter, Sign, Tin, Wall } from './Art.tsx'
import { MAIN_DOOR, MAIN_PATH } from './school.ts'

/**
 * back = ของที่อยู่หลังน้ำ front = ของที่บังน้ำ
 * wall = น้ำข้างนอกหยุดที่ x นี้จนกว่าจะล้นสันหรือที่กั้น
 * floor = เส้นพื้นหลังจากขอบซ้าย ถ้าไม่ได้เรียบเสมอกัน
 */
type Picture = { back: ReactNode; front?: ReactNode; wall?: number; floor?: string }

const PICTURES: [RegExp, Picture][] = [
  [/ล้าง/, {
    back: (
      <>
        <path className="fern" d="M0 0V-92H60V0z" /><Wall from={52} />
        <path className="steel ln thin" d="M23 -80 27 0" /><path className="white" d="M-3 -58Q0 -84 22 -86 45 -84 50 -62 44 -66 37 -61 30 -66 23 -61 16 -65 9 -59 3 -63 -3 -58z" /><path className="silver" d="M22 -86Q10 -78 9 -59 16 -65 23 -61 30 -66 37 -61 34 -78 22 -86z" />
        <path className="steel ln" d="M46 0V-68M100 0V-68M46 -16H100" />
        <path className="white ln" d="M62 -19.500H86M64 -23.500H84M66 -27.500H82" />
        <path className="steel ln" d="M90 -76v-11h-10v5" />
        <path className="silver" d="M40 -76H106V-70H101L98 -52H75V-70H71V-52H48L45 -70H40z" />
        <path className="blue" d="M7 -13H35L31 0H11z" /><path className="sky" d="M5 -16H37V-11H5z" />
      </>
    ),
  }],
  [/ห้องน้ำ/, {
    back: (
      <>
        <path className="sand" d="M0 -92H113V0H0z" /><path className="rust" d="M0 -92H113V-86H0z" />
        <path className="blue" d="M54 -86h22v44h-22zM84 -86h22v44h-22z" />
        <circle className="white" cx="65" cy="-77" r="3.300" /><path className="white" d="M61 -72h8v9h-2v8h-4v-8h-2z" />
        <circle className="white" cx="95" cy="-77" r="3.300" /><path className="white" d="M93 -72h4l4 11h-3.500v6h-5v-6H89z" />
        <path className="stone" d="M4 0Q20 -10 36 -12H113V0z" />
        <path className="brick" d="M36 -12V-27H46V-42H113V-12z" /><path className="cream ln thin" d="M36 -27H46M46 -42H113" />
      </>
    ),
  }],
  [/ทางเชื่อม/, {
    back: (
      <>
        <path className="fern" d="M0 0V-44q12 -16 26 -6 14 -14 30 0V0z" /><Wall from={64} />
        <path className="yellow" d="M70 -78H113V-48H70z" /><path className="blue" d="M75 -73h14v9h-14zM93 -73h20v9h-20z" /><path className="green" d="M75 -61h22v8h-22z" />
        <path className="steel ln" d="M8 0V-84M60 0V-84" /><Tin />
        <path className="white" d="M14 -52H46V0H14z" /><path className="silver" d="M11 -58H49V-50H11z" /><path className="steel ln" d="M22 -58v-9h6v4M37 -58v-9h6v4" />
        <path className="red" d="M52 -4 56.500 -38H61.500L66 -4z" /><path className="white" d="M54.500 -21 55.500 -28H62.500L63.500 -21z" /><path className="red" d="M48 -4H70V0H48z" />
      </>
    ),
  }],
  [/อาคาร 2/, {
    back: (
      <>
        <Wall from={16} />
        <Doorway x={72} up={MAIN_DOOR} />
        <Sign x={20} y={-89} w={46} tone="blue">อาคาร 2</Sign>
        <path className="red" d="M34 -66H62V-44H34z" /><path className="white" d="M37 -63h6v7h-6zM46 -63h6v7h-6zM55 -63h4v7h-4zM37 -54h4v7h-4zM44 -54h6v7h-6zM53 -54h6v7h-6z" />
        <path className="rust" d={`M44 ${-MAIN_DOOR}H113V${-MAIN_PATH}H44z`} />
        <path className="stone" d={`M28 ${-MAIN_PATH}H113V0H28z`} /><path className="brick" d={`M28 ${-MAIN_PATH - 1}H113V${5 - MAIN_PATH}H28z`} />
        <path className="black" d={`M46 ${-MAIN_DOOR}v-5h3l5 2.500v2.500zM56 ${-MAIN_DOOR}v-5h3l5 2.500v2.500z`} />
        <Grass x={0} w={27} />
      </>
    ),
  }],
  [/สหกรณ์/, {
    back: (
      <>
        <path className="plank" d="M0 -92H113V0H0z" /><path className="walnut ln thin" d="M9 -92V0M22 -92V0M35 -92V0M48 -92V0M61 -92V0M74 -92V0M87 -92V0M100 -92V0" />
        <Tin /><Sign x={33} y={-80} w={54} tone="yellow">สหกรณ์</Sign>
        <path className="wood ln" d="M42 -44V-14M96 -44V-14" /><path className="oak" d="M34 -49H104V-43H34z" />
        <path className="yellow" d="M40 -49h11v-9h-11zM84 -49h7v-12h-7z" /><path className="white" d="M54 -49h6v-13h-6z" /><path className="blue" d="M63 -49h9v-8h-9z" /><path className="green" d="M75 -49h6v-10h-6z" /><path className="red" d="M93 -49q0 -9 -.500 -9 9 0 9 9z" />
        <path className="brick" d="M16 -14H113V0H16z" /><path className="cream ln thin" d="M16 -14H113" /><path className="steel" d="M22 -83h7v69h-7z" />
      </>
    ),
  }],
  [/จอดรถ/, {
    back: (
      <>
        <path className="fern" d="M0 0V-50q14 -18 30 -8 16 -16 34 0 18 -14 49 0V0z" />
        <path className="steel ln" d="M9 0V-92" /><path className="leek" d="M0 -92H113V-87H0z" />
        <path className="black" d="M24 0V-32H38V0zM88 0V-32H102V0z" />
        <path className="dim" d="M32 -92H94L98 -82H28z" />
        <path className="white" d="M18 -44Q18 -78 30 -83H96Q108 -78 108 -44z" />
        <path className="black" d="M44 -66H82L78 -52H48z" />
        <path className="lamp" d="M21 -68H38L35 -56H20zM105 -68H88L91 -56H106z" />
        <path className="silver" d="M16 -46H110V-26Q110 -20 104 -20H22Q16 -20 16 -26z" />
        <path className="white" d="M51 -41H75V-31H51z" /><path className="black ln thin" d="M55 -36H71" />
      </>
    ),
  }],
  [/อาคาร 5/, {
    wall: 11,
    back: (
      <>
        <Wall />
        <Doorway x={64} up={5} />
        <Sign x={14} y={-89} w={46} tone="blue">อาคาร 5</Sign>
        <path className="leek" d="M60 -5H98V0H60z" />
        <g transform="translate(37 0)"><Bench /></g>
        <path className="steel ln" d="M99 -80H113M99 -8H113M100 0V-86M106 0V-86M112 0V-86" />
      </>
    ),
    front: <><path className="blue" d="M3 9V-13Q3 -15 5 -15H9Q11 -15 11 -13V9z" /><path className="sky ln thin" d="M5 -13.500H9" /></>,
  }],
  [/อาคาร 8/, {
    back: (
      <>
        <path className="fern" d="M0 0V-44q12 -18 28 -6 14 -16 30 0 18 -14 30 0 12 -8 25 2V0z" />
        <path className="cream" d="M0 -92H113V-88H0z" /><path className="yellow ln" d="M30 0V-34H42M30 -20H22M42 -34V-44" />
        <g transform="translate(68 0)"><Scooter /></g>
        <Post x={4} /><Post x={99} />
        <Sign x={1} y={-82} w={45} tone="blue">อาคาร 8</Sign>
      </>
    ),
  }],
  [/อาคาร 4/, {
    back: (
      <>
        <path className="fern" d="M0 0V-40q14 -16 30 -4 14 -16 32 0 16 -14 51 0V0z" />
        <path className="cream" d="M0 -92H113V-88H0z" />
        <circle className="black ln" cx="83" cy="-25" r="23" /><path className="steel ln thin" d="M83 -48V-2M60 -25H106M67 -41 99 -9M99 -41 67 -9" /><path className="red ln" d="M83 -25 74 -66M76 -57H108M108 -57 100 -20" /><path className="black ln" d="M68 -70 76 -67 84 -72" />
        <g transform="translate(50 0)"><Planks /></g>
        <Post x={4} /><Post x={99} />
        <Sign x={1} y={-82} w={45} tone="blue">อาคาร 4</Sign>
      </>
    ),
  }],
  // เลขของจุดนี้นับจากขอบบนของที่กั้น พื้นห้องจึงอยู่ต่ำกว่าศูนย์ (ความสูงของที่กั้นยังไม่ได้วัด)
  [/อนุบาล/, {
    wall: 12,
    floor: 'V18H113',
    back: (
      <>
        <path className="cream" d="M0 -92H113V-42H0z" /><path className="mint" d="M0 -42H113V19H0z" />
        <Tin /><Sign x={34} y={-79} w={48} tone="pink">อนุบาล</Sign>
        <path className="glass" d="M20 -54H52V-22H20z" /><path className="white ln" d="M20 -54H52V-22H20zM36 -54V-22" />
        <path className="oak" d="M64 -28H108V-23H64z" /><path className="wood ln" d="M67 -23V18M105 -23V18" />
        <path className="blue" d="M71 -28v-13h13v13z" /><path className="yellow" d="M86 -28v-13h13v13z" /><path className="red" d="M78 -41v-13h13v13z" />
        <path className="green" d="M24 18V4h14v14z" /><path className="pink" d="M40 18V4h14v14z" />
      </>
    ),
    front: <><path className="ash" d="M2 19V0H12V19z" /><path className="white ln" d="M1 1.200H13" /></>,
  }],
  [/โรงอาหาร/, {
    back: (
      <>
        <path className="fern" d="M0 0V-48q14 -16 30 -4 16 -16 32 0 16 -14 51 0V0z" />
        <path className="roof" d="M0 -92H113V-87H0z" /><path className="cream" d="M3 -87h11V0H3zM99 -87h11V0H99z" />
        <path className="white" d="M36 -76h14q0 7 -7 7T36 -76zM64 -76h14q0 7 -7 7T64 -76z" />
        <path className="walnut" d="M24 -70H90V-64H24z" /><path className="walnut ln" d="M34 -64 78 -2M80 -64 36 -2" />
        <path className="wood" d="M8 -43H30V-38H8zM84 -43H106V-38H84z" /><path className="wood ln" d="M13 -38 25 -2M25 -38 13 -2M89 -38 101 -2M101 -38 89 -2" />
        <path className="brick" d="M0 -3H113V0H0z" />
      </>
    ),
  }],
  [/โกงกาง/, {
    floor: 'V17Q0 22 5 22H40Q46 22 46 16V5Q46 0 51 0H113',
    back: (
      <>
        <path className="fern" d="M0 22V-52q18 -16 34 -4 20 -16 40 0 20 -12 39 2V22z" />
        <path className="wood ln" d="M22 -92V-40M22 -52Q8 -40 6 22M22 -46Q14 -30 15 22M22 -46Q31 -30 30 22M22 -52Q38 -40 39 22M22 -40V22" />
        <path className="leaf" d="M0 -92H60Q62 -74 46 -72 40 -60 24 -64 8 -58 0 -68z" />
        <path className="steel ln" d="M62 0V-58M100 0V-58" /><Sign x={52} y={-68} w={59} tone="green">ป่าชายเลน</Sign>
      </>
    ),
    front: <path className="stone" d="M51 0H113V6H51z" />,
  }],
]

const YARD: Picture = { back: <><path className="fern" d="M0 0V-30q18 -16 34 -4 20 -14 40 0 20 -10 39 2V0z" /><path className="leaf" d="M40 0q-6 -30 16 -38 4 -26 26 -16 24 -4 20 24 14 12 4 30z" /><Grass x={3} w={34} /></> }
const ROOM: Picture = { back: <><Wall /><Doorway x={78} up={0} /><path className="oak" d="M14 -74H64V-69H14z" /><path className="wood ln" d="M20 -69V0M58 -69V0M20 -30H58" /><path className="red" d="M22 -74h22v-5H22z" /><path className="yellow" d="M25 -79h18v-5H25z" /></> }

/** ภาพของจุดที่ชื่อนี้ จุดที่ครูเพิ่มเองใช้ภาพกลาง ๆ */
export const pictureOf = (name: string) => PICTURES.find(([re]) => re.test(name))?.[1] ?? (/ห้อง|อาคาร|โรง|เรือน/.test(name) ? ROOM : YARD)
