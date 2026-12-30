'use client';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { saveDrug } from '@/app/actions';
import { Button } from '@/components/button';
import { DeleteButton } from '@/components/delete-button';
import { Done, FormSection, Head, Options } from '@/components/ui';
import { FORM_UNIT, FORMS, nameKey, UNITS } from '@/lib/options';

const DRUG_TEXT = 'ยานี้จะไม่แสดงในรายการยาและเลือกในใบเบิกไม่ได้อีก';
type Drug = { id: number; generic: string; strength: string; form: string; unit: string; required: string };

export function DrugForm({ drug, taken, unitLocked = false, canMove }: { drug?: Drug; taken: string[]; unitLocked?: boolean; canMove: boolean }) {
  const blank = { generic: '', strength: '', form: FORMS[0], unit: FORM_UNIT[FORMS[0]], required: '' };
  const [f, setF] = useState(drug ?? blank);
  const [tried, setTried] = useState(false), [saved, setSaved] = useState(false), [error, setError] = useState('');
  const [pending, start] = useTransition();
  const router = useRouter();
  const set = (patch: Partial<typeof blank>) => { setError(''); setF({ ...f, ...patch }); };
  const name = `${f.generic.trim()} ${f.strength.trim()}`.trim();
  const dup = !!f.generic.trim() && !!f.strength.trim() && taken.includes(nameKey(f.generic, f.strength));
  const genericErr = dup ? `มี ${name} ในระบบแล้ว ถ้าได้ยามาเพิ่ม ให้บันทึกที่ใบเบิก` : tried && !f.generic.trim() ? 'ใส่ชื่อสามัญของยา' : '';
  const strengthErr = tried && !f.strength.trim() ? 'ใส่ความแรงของยา' : '';
  const qtyOk = /^\d{1,6}$/.test(f.required) && Number(f.required) >= 1 && Number(f.required) <= 100_000;
  const requiredErr = tried && !qtyOk ? (f.required ? 'ใส่เป็นเลขจำนวนเต็มตั้งแต่ 1' : 'ใส่จำนวนที่ต้องมี') : '';
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    const bad = dup || !f.generic.trim() ? 'f-generic' : !f.strength.trim() ? 'f-strength' : !qtyOk ? 'f-required' : '';
    if (bad) return document.getElementById(bad)?.focus();
    start(async () => {
      const r = await saveDrug({ generic: f.generic, strength: f.strength, form: f.form, unit: f.unit, required: Number(f.required) }, drug?.id);
      if (!r.ok) setError(r.error); else if (drug) router.push('/drugs'); else setSaved(true);
    });
  };
  return (
    <>
      <Head title={drug ? 'รายละเอียดยา' : 'เพิ่มยาใหม่'} back={['/drugs', 'รายการยา']}>{drug && <DeleteButton kind="drug" id={drug.id} name={`${drug.generic} ${drug.strength}`} text={DRUG_TEXT} back="" />}</Head>
      {saved ? (
        <Done title={`เพิ่ม ${name} เข้าระบบแล้ว`} text={`ยอดคงเหลือเริ่มต้น 0 ${f.unit} ระบุวันหมดอายุเมื่อเบิกยาเข้าวอร์ด`}>
          <Button href="/drugs">กลับหน้ารายการยา</Button>
          <Button onClick={() => { setF(blank); setTried(false); setSaved(false); }}>เพิ่มยาอีกตัว</Button>
          {canMove && <Button theme="primary" href="/movements/new?type=withdraw">เพิ่มใบเบิกยา</Button>}
        </Done>
      ) : (
        <form onSubmit={save} noValidate>
          <FormSection id="d-h" title="ข้อมูลยา">
            <div className="g2">
              <label className="lb"><span>ชื่อสามัญ (generic) <i>*</i></span><input className={genericErr ? 'in bad' : 'in'} id="f-generic" autoComplete="off" spellCheck={false} maxLength={120} placeholder="เช่น Vancomycin…" value={f.generic} onChange={(e) => set({ generic: e.target.value })} /><span className="err" role="alert">{genericErr}</span></label>
              <label className="lb"><span>ความแรง <i>*</i></span><input className={strengthErr ? 'in bad' : 'in'} id="f-strength" autoComplete="off" spellCheck={false} maxLength={60} placeholder="เช่น 500 mg…" value={f.strength} onChange={(e) => set({ strength: e.target.value })} /><span className="err" role="alert">{strengthErr}</span></label>
            </div>
            <div className="g2">
              <label className="lb">รูปแบบ<select className="in" value={f.form} onChange={(e) => set({ form: e.target.value, ...(!unitLocked && { unit: FORM_UNIT[e.target.value] }) })}><Options of={FORMS} /></select></label>
              <label className="lb">หน่วยนับ<select className="in" value={f.unit} disabled={unitLocked} onChange={(e) => set({ unit: e.target.value })}><Options of={UNITS} /></select>{unitLocked && <span className="hint">มีรายการเบิกแล้ว จึงเปลี่ยนหน่วยนับไม่ได้</span>}</label>
            </div>
            <div className="g2">
              <label className="lb"><span>จำนวนที่ต้องมี ({f.unit}) <i>*</i></span><input className={requiredErr ? 'in bad' : 'in'} id="f-required" type="number" min={1} step={1} inputMode="numeric" autoComplete="off" placeholder="เช่น 10…" value={f.required} onChange={(e) => set({ required: e.target.value })} />{requiredErr ? <span className="err" role="alert">{requiredErr}</span> : <span className="hint">รวมทุกวันหมดอายุ ใช้เป็นยอดตั้งต้นตอนเช็ค stock</span>}</label>
              <span />{/* keeps the field half as wide, in line with the ones above */}
            </div>
            <span className="err" role="alert">{error}</span>
            <div className="act" style={{ marginTop: 12 }}><Button type="submit" theme="primary" disabled={pending}>{pending ? 'กำลังบันทึก…' : 'บันทึกยา'}</Button><Button href="/drugs">ยกเลิก</Button></div>
          </FormSection>
        </form>
      )}
    </>
  );
}
