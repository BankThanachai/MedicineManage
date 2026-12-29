'use client';
import { useEffect, useRef, useState, useTransition } from 'react';
import { createDocument } from '@/app/actions';
import { Button } from '@/components/button';
import { DateInput } from '@/components/date-input';
import { Icon } from '@/components/icons';
import { Done, Head, Left, Options } from '@/components/ui';
import { thDate } from '@/lib/dates';
import { isNear, timeLeft } from '@/lib/expiry';
import { PLACES } from '@/lib/options';

type Drug = { id: number; name: string; unit: string; items: { id: number; expiry: string; balance: number }[] };
type Line = { expiry: string; qty: number };
type Group = { drugId: number; lines: Line[] };
type Row = { key: number; expiry: string; qty: string };
type Props = { isIn: boolean; by: string; today: string; drugs: Drug[]; preset?: { drugId: number; expiry: string; balance: number } };

const whole = (s: string) => (/^\d{1,6}$/.test(s.trim()) && Number(s) > 0 && Number(s) <= 100_000 ? Number(s) : 0);

export function DocForm({ isIn, by, today, drugs, preset }: Props) {
  const kind = isIn ? 'ใบเบิก' : 'ใบคืน';
  const seq = useRef(1);
  const newRow = (): Row => ({ key: seq.current++, expiry: '', qty: '' });
  const [date, setDate] = useState(today), [place, setPlace] = useState(PLACES[0]), [note, setNote] = useState('');
  const [items, setItems] = useState<Group[]>([]);
  const [drugId, setDrugId] = useState(preset?.drugId ?? 0);
  const [rows, setRows] = useState<Row[]>([{ key: 0, expiry: '', qty: '' }]);
  const [picks, setPicks] = useState<Record<string, string>>(preset ? { [preset.expiry]: String(preset.balance) } : {});
  const [err, setErr] = useState(''), [saveErr, setSaveErr] = useState('');
  const [saved, setSaved] = useState<{ no: string; text: string } | null>(null);
  const [pending, start] = useTransition();

  const byId = (id: number) => drugs.find((d) => d.id === id);
  const drug = byId(drugId);
  const inDoc = (id: number, expiry: string) => items.find((g) => g.drugId === id)?.lines.find((l) => l.expiry === expiry)?.qty ?? 0;
  const lineCount = items.reduce((n, g) => n + g.lines.length, 0);
  const total = items.reduce((n, g) => n + g.lines.reduce((t, l) => t + l.qty, 0), 0);
  const typed = isIn ? rows.map((r) => r.qty) : Object.values(picks);
  // filled in but not yet moved into the document
  const waiting = isIn ? rows.some((r) => r.expiry || r.qty) : Object.keys(picks).length > 0;

  const dirty = !saved && (items.length > 0 || waiting);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const chooseDrug = (id: number) => { setDrugId(id); setRows([newRow()]); setPicks({}); setErr(''); };
  const add = () => {
    if (!drug) { setErr('เลือกยา'); return document.getElementById('f-drug')?.focus(); }
    let lines: Line[];
    if (isIn) {
      if (rows.some((r) => !r.expiry || !whole(r.qty))) return setErr('ทุกแถวต้องมีวันหมดอายุ และจำนวนเป็นเลขจำนวนเต็ม');
      const past = rows.find((r) => r.expiry < date);
      if (past) return setErr(`${thDate(past.expiry)} หมดอายุก่อนวันที่เบิก ตรวจอีกครั้ง`);
      lines = rows.map((r) => ({ expiry: r.expiry, qty: whole(r.qty) }));
    } else {
      lines = Object.entries(picks).map(([expiry, qty]) => ({ expiry, qty: whole(qty) }));
      if (!lines.length) return setErr('เลือกอย่างน้อย 1 วันหมดอายุ');
      const bad = lines.find((l) => !l.qty || l.qty + inDoc(drug.id, l.expiry) > (drug.items.find((i) => i.expiry === l.expiry)?.balance ?? 0));
      if (bad) return setErr(`จำนวนที่คืนของยาหมดอายุ ${thDate(bad.expiry)} ไม่ถูกต้องหรือเกินยอดคงเหลือ`);
    }
    // same drug + same expiry date = one line, quantities add up
    const sum = new Map<string, number>();
    for (const l of [...(items.find((g) => g.drugId === drug.id)?.lines ?? []), ...lines]) sum.set(l.expiry, (sum.get(l.expiry) ?? 0) + l.qty);
    const group = { drugId: drug.id, lines: [...sum].map(([expiry, qty]) => ({ expiry, qty })).sort((a, b) => a.expiry.localeCompare(b.expiry)) };
    setItems(items.some((g) => g.drugId === drug.id) ? items.map((g) => (g.drugId === drug.id ? group : g)) : [...items, group]);
    chooseDrug(0);
    setSaveErr('');
    document.getElementById('f-drug')?.focus();
  };
  const save = () => {
    if (!date) return setSaveErr(`ใส่วันที่${isIn ? 'เบิก' : 'คืน'}`);
    if (waiting) return setSaveErr(`มียาที่กรอกไว้แต่ยังไม่ได้เพิ่มลง${kind} กด “เพิ่มลง${kind}” หรือล้างช่องก่อน`);
    if (!items.length) return setSaveErr('เพิ่มยาอย่างน้อย 1 รายการก่อนบันทึก');
    setSaveErr('');
    start(async () => {
      const r = await createDocument({ type: isIn ? 'WITHDRAW' : 'RETURN', date, place, note, lines: items.flatMap((g) => g.lines.map((l) => ({ drugId: g.drugId, ...l }))) });
      if (r.ok) setSaved({ no: r.no, text: `${items.length} รายการยา · ${lineCount} วันหมดอายุ · รวม ${total} หน่วย ยอดคงเหลือและแจ้งเตือนวันหมดอายุอัปเดตแล้ว` });
      else setSaveErr(r.error);
    });
  };
  const reset = () => { setItems([]); setNote(''); setDate(today); setSaveErr(''); chooseDrug(0); setSaved(null); };

  if (saved) return (
    <>
      <Head title={kind} back={[isIn ? '/movements' : '/movements?tab=return', 'เบิก / คืนยา']} />
      <Done title={`บันทึก${kind} ${saved.no} เรียบร้อย`} text={saved.text}>
        <Button href={isIn ? '/movements' : '/movements?tab=return'}>กลับหน้ารายการ</Button>
        <Button href={`/movements/${saved.no}`}>เปิด{kind}</Button>
        <Button theme="primary" onClick={reset}>เพิ่ม{kind}อีกใบ</Button>
      </Done>
    </>
  );
  return (
    <>
      <Head title={isIn ? 'เพิ่มใบเบิกยา' : 'เพิ่มใบคืนยา'} back={[isIn ? '/movements' : '/movements?tab=return', 'เบิก / คืนยา']} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 20 }}>
        <div className="lb"><span>{isIn ? 'วันที่เบิก' : 'วันที่คืน'}</span><DateInput label={isIn ? 'วันที่เบิก' : 'วันที่คืน'} value={date} max={today} years={[2, 0]} onChange={setDate} /></div>
        <label className="lb">{isIn ? 'เบิกจาก' : 'คืนไปที่'}<select className="in" value={place} onChange={(e) => setPlace(e.target.value)}><Options of={PLACES} /></select></label>
        <label className="lb">ผู้บันทึก<input className="in" type="text" value={by} readOnly /></label>
      </div>
      <div className="split">
        <section className="sec" aria-labelledby="add-h" style={{ gap: 20 }}>
          <div><h2 id="add-h">เพิ่มยา</h2><p className="small">{isIn ? 'ใส่ได้หลายยาในใบเดียว ถ้าวันหมดอายุไม่เท่ากัน ให้แยกแถว' : 'ใส่ได้หลายยาในใบเดียว เลือกวันหมดอายุที่จะคืน แล้วใส่จำนวน'}</p></div>
          <label className="lb">ยา
            <select className="in" id="f-drug" value={drugId} onChange={(e) => chooseDrug(Number(e.target.value))}>
              <option value={0}>{drugs.length ? 'เลือกยา…' : isIn ? 'ยังไม่มียาในทะเบียน' : 'ไม่มียาคงเหลือให้คืน'}</option>
              {drugs.map((d) => <option key={d.id} value={d.id}>{d.name} · {d.unit}</option>)}
            </select>
          </label>
          {isIn && drug && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.3fr) minmax(0, 1fr) 44px', gap: '8px 16px', fontSize: 14, fontWeight: 500 }}><span>วันหมดอายุ</span><span>จำนวน ({drug.unit})</span><span /></div>
              {rows.map((r, i) => {
                const upd = (patch: Partial<Row>) => { setErr(''); setRows(rows.map((x) => (x.key === r.key ? { ...x, ...patch } : x))); };
                return (
                  <div key={r.key} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.3fr) minmax(0, 1fr) 44px', gap: '6px 16px', marginTop: -12 }}>
                    <DateInput label={`วันหมดอายุ แถว ${i + 1}`} value={r.expiry} years={[0, 10]} onChange={(expiry) => upd({ expiry })} />
                    <input className="in" type="number" min={1} step={1} inputMode="numeric" aria-label={`จำนวน แถว ${i + 1}`} value={r.qty} onChange={(e) => upd({ qty: e.target.value })} />
                    <button type="button" className="ib" aria-label={`ลบแถว ${i + 1}`} onClick={() => { setErr(''); setRows(rows.length > 1 ? rows.filter((x) => x.key !== r.key) : [newRow()]); }}><Icon name="x" size={18} /></button>
                    {r.expiry && <span className={timeLeft(r.expiry, today).cls} style={{ gridColumn: '1 / -1', fontSize: 13, justifySelf: 'start' }}>{timeLeft(r.expiry, today).text}{r.expiry > today && isNear(r.expiry, today) && ' · จะแจ้งเตือนทันทีที่บันทึก'}</span>}
                  </div>
                );
              })}
              <Button theme="text" onClick={() => setRows([...rows, newRow()])} style={{ alignSelf: 'flex-start', margin: '-8px 0 0 -8px' }}><Icon name="plus" size={16} width={2} />เพิ่มวันหมดอายุอีก</Button>
            </>
          )}
          {!isIn && drug && (
            <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
              <legend style={{ padding: '0 0 6px', fontSize: 14, fontWeight: 500 }}>วันหมดอายุที่จะคืน</legend>
              {drug.items.map((s) => {
                const on = picks[s.expiry] !== undefined, room = s.balance - inDoc(drug.id, s.expiry);
                const toggle = () => { setErr(''); const p = { ...picks }; if (on) delete p[s.expiry]; else p[s.expiry] = String(room); setPicks(p); };
                return (
                  <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 16, minHeight: 64, borderTop: '1px solid var(--line)' }}>
                    <label style={{ flex: 1, minWidth: 0, minHeight: 44, display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }}>
                      <input type="checkbox" checked={on} disabled={!room} onChange={toggle} />
                      <span className="num" style={{ flex: 1 }}>{thDate(s.expiry)}<span className="small" style={{ display: 'block' }}>คงเหลือ {s.balance} {drug.unit}{room < s.balance && ` · อยู่ในใบนี้แล้ว ${s.balance - room}`}</span></span>
                      <Left expiry={s.expiry} today={today} />
                    </label>
                    <span style={{ width: 120, flex: 'none' }}>{on && <input className="in" type="number" min={1} max={room} step={1} inputMode="numeric" aria-label={`จำนวนที่คืน หมดอายุ ${thDate(s.expiry)}`} placeholder={`สูงสุด ${room}`} value={picks[s.expiry]} onChange={(e) => { setErr(''); setPicks({ ...picks, [s.expiry]: e.target.value }); }} style={{ textAlign: 'right' }} />}</span>
                  </div>
                );
              })}
            </fieldset>
          )}
          <div className="row" style={{ paddingTop: 20, borderTop: '1px solid var(--line)' }}>
            <div className="num">รวม {typed.reduce((t, q) => t + whole(q), 0)} {drug?.unit ?? 'หน่วย'}<span className="err" role="alert" style={{ display: 'block' }}>{err}</span></div>
            <Button onClick={add}>เพิ่มลง{kind}<Icon name="right" size={16} /></Button>
          </div>
        </section>
        <aside className="paper" aria-labelledby="items-h">
          <div className="row"><h2 id="items-h">รายการใน{kind}</h2><span className="small num">{items.length} ยา · {total} หน่วย</span></div>
          {!items.length && <div className="empty">ยังไม่มีรายการ เลือกยาแล้วกด “เพิ่มลง{kind}”</div>}
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {items.map((g) => {
              const d = byId(g.drugId)!;
              return (
                <li key={g.drugId} style={{ padding: '8px 0 12px', borderTop: '1px solid var(--rule)' }}>
                  <div style={{ display: 'flex', alignItems: 'center' }}><span style={{ flex: 1, minWidth: 0, fontWeight: 500 }}>{d.name}</span><button type="button" className="ib" aria-label={`ลบ ${d.name} ออกจากใบ`} onClick={() => setItems(items.filter((x) => x !== g))} style={{ marginRight: -12 }}><Icon name="trash" size={18} /></button></div>
                  {g.lines.map((l) => <div key={l.expiry} className="num" style={{ display: 'flex', alignItems: 'center', gap: 16, minHeight: 32, fontSize: 14 }}><span className="mute" style={{ width: 90 }}>{thDate(l.expiry)}</span><span style={{ flex: 1 }}><Left expiry={l.expiry} today={today} /></span><span>{l.qty} <span className="mute">{d.unit}</span></span></div>)}
                </li>
              );
            })}
          </ul>
          <label className="lb">หมายเหตุ<textarea className="in" rows={2} maxLength={500} autoComplete="off" value={note} onChange={(e) => setNote(e.target.value)} /></label>
          <div className="act"><Button theme="primary" onClick={save} disabled={pending} style={{ flex: 1 }}>{pending ? 'กำลังบันทึก…' : `บันทึก${kind}`}</Button><Button href={isIn ? '/movements' : '/movements?tab=return'}>ยกเลิก</Button></div>
          <span className="err" role="alert">{saveErr}</span>
          <p className="small">{isIn ? 'เมื่อบันทึก ยอดคงเหลือจะเพิ่มขึ้น และระบบจะแจ้งเตือนเมื่อยาเหลืออายุ 6 เดือน' : 'เมื่อบันทึก ยอดคงเหลือของวันหมดอายุที่เลือกจะลดลง และแจ้งเตือนจะหายไปเมื่อเหลือ 0'}</p>
        </aside>
      </div>
    </>
  );
}
