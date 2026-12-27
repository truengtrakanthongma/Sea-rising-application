import { useMemo, useState } from 'react'
import { about, DAY, HOUR, relDay, startOfDay } from './engine.ts'
import { compute, liftCm, NO_WIND, placeFloods, toFace, type View } from './forecast.ts'
import { LIFT_NOW, type Phase, PHASES, PHONES, TASKS } from './school.ts'
import { useLocalStorage } from './useLocalStorage.ts'

/** ต้องทำอะไรก่อน ระหว่าง และหลังน้ำท่วม ติ๊กแล้วจำไว้เฉพาะรอบนั้น */
export default function PrepTab(v: View) {
  const { now, wind, rain, gauge, limit, lag, places, rough } = v
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const { pts, floods, blind, title, detail, spots } = useMemo(() => compute(v), [now, wind, rain, gauge, limit, lag, places, rough])
  const [done, setDone] = useLocalStorage<string[]>('tide-done', [])

  const inside = floods.find((s) => s.start <= now && s.end > now) ?? null
  const last = floods.filter((s) => s.end <= now && s.end > now - DAY).at(-1) ?? null
  const next = floods.find((s) => s.start > now && s.start < now + 7 * DAY) ?? null
  const live: Phase = inside ? 'during' : last && now - last.end < 3 * HOUR ? 'after' : 'before'
  const [picked, setPicked] = useState<Phase | null>(null)
  const phase = picked ?? live

  // น้ำเข้าแล้วแต่ยังไม่สูงสุด ยังทันยกของหนีรอบนี้
  const coming = toFace(floods, now)
  const rising = coming && coming.start <= now ? coming : null
  const target = { before: coming, during: inside ?? next, after: inside ?? last ?? next }[phase]
  const key = (id: string) => `${target ? startOfDay(target.peakT) : 0}:${id}`
  const tick = (id: string) => setDone(done.includes(key(id)) ? done.filter((x) => x !== key(id)) : [...done, key(id)].slice(-60))
  const at = placeFloods(pts, v, target)
  const lift = liftCm(target, at, v, blind)
  const reach = at.filter((s) => s.wet && s.wet.start > now).sort((a, b) => a.wet!.start - b.wet!.start)[0]
  const tasks = phase === 'during' && rising ? [LIFT_NOW, ...TASKS.during] : TASKS[phase]
  const count = tasks.filter((t) => done.includes(key(t.id))).length

  const lead = {
    before: rising ? `น้ำเริ่มเข้าแล้ว รีบทำตอนนี้ ${reach ? `น้ำจะถึง${reach.name}ราว ${about(reach.wet!.start)} น. ` : ''}สูงสุดราว ${about(rising.peakT)} น.` : next ? `ทำให้เสร็จก่อน ${relDay(next.start, now)} ${about(next.start - HOUR)} น. น้ำน่าจะเข้าราว ${about(next.start)} น.` : blind ? `${NO_WIND} เตรียมไว้ก่อน` : spots.length ? `${title} ${detail}` : 'ใน 7 วันนี้น้ำไม่น่าเข้า ใช้เป็นรายการซ้อมได้',
    during: inside ? `${rising ? `น้ำยังขึ้นถึงราว ${about(rising.peakT)} น. แล้ว` : 'น้ำ'}น่าจะลดหมดราว ${about(inside.end)} น.` : 'ใช้เมื่อน้ำเข้าโรงเรียนแล้ว',
    after: next ? `น้ำจะมาอีก ${relDay(next.start, now)} ราว ${about(next.start)} น. อย่าเพิ่งเปิดไฟชั้นล่าง` : 'ทำเมื่อน้ำข้างนอกลดแล้ว',
  }[phase]

  return (
    <>
      <section>
        <h1>ต้องทำอะไรบ้าง</h1>
        <div className="seg">
          {PHASES.map((p) => <button type="button" key={p.id} aria-pressed={p.id === phase} onClick={() => setPicked(p.id)}>{p.label}</button>)}
        </div>
        <p className="lead">{lead}</p>
        <p className="fine" aria-live="polite">ทำแล้ว {count} จาก {tasks.length} ข้อ</p>
        <ul className="tasks">
          {tasks.map((t) => (
            <li key={t.id}>
              <label>
                <input type="checkbox" checked={done.includes(key(t.id))} onChange={() => tick(t.id)} />
                <span><b>{t.text.replace('{ยก}', String(lift))}</b>{t.why && <small>{t.why}</small>}</span>
              </label>
            </li>
          ))}
        </ul>
        <p className="fine">เครื่องหมายที่ติ๊กเก็บในเครื่องนี้เท่านั้น คนอื่นไม่เห็น</p>
      </section>
      <section>
        <h2>โทรขอความช่วยเหลือ</h2>
        <ul className="phones">{PHONES.map((p) => <li key={p.tel}><a href={`tel:${p.tel}`}><b>{p.tel}</b>{p.who}</a></li>)}</ul>
      </section>
    </>
  )
}
