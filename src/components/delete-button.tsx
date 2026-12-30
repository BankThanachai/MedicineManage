'use client';
import { unstable_rethrow } from 'next/navigation';
import { useId, useRef, useTransition } from 'react';
import { deleteRecord, type RecordKind } from '@/app/actions';
import { Button } from '@/components/button';
import { toast } from '@/components/toast';

/** Asks first, then soft deletes, and says in a toast how it went. `back` = on the record's own page: go to its list afterwards ('' or a "?…" to keep the filters). */
export function DeleteButton({ kind, id, name, text, back }: { kind: RecordKind; id: number; name: string; text: string; back?: string }) {
  const box = useRef<HTMLDialogElement>(null), h = useId();
  const [pending, start] = useTransition();
  const done = () => toast({ ok: true, title: 'ลบสำเร็จ', text: `ลบ ${name} แล้ว` });
  const failed = (why: string) => { box.current?.close(); toast({ ok: false, title: 'ลบไม่สำเร็จ', text: why }); };
  const remove = () => start(async () => {
    try {
      const r = await deleteRecord(kind, id, back);
      if (!r.ok) return failed(r.error);
      box.current?.close();
      done();
    } catch (e) {
      // deleted from its own page: the action answers with a redirect to the list, which arrives here as an error for Next to handle
      try { unstable_rethrow(e); } catch (redirect) { done(); throw redirect; }
      failed('ติดต่อระบบไม่ได้ ตรวจอินเทอร์เน็ต แล้วโหลดหน้านี้ใหม่เพื่อดูว่ารายการยังอยู่ไหม');
    }
  });
  return (
    <>
      <Button theme="danger" size={back === undefined ? 'sm' : 'md'} aria-label={`ลบ ${name}`} onClick={() => { toast(null); box.current?.showModal(); }}>ลบ</Button>
      <dialog ref={box} className="dlg" aria-labelledby={h} style={{ textAlign: 'left', whiteSpace: 'normal' }}>
        <div>
          <h2 id={h}>ลบ {name}?</h2>
          <p>{text}</p>
          <div className="act" style={{ justifyContent: 'flex-end' }}>
            <Button onClick={() => box.current?.close()}>ยกเลิก</Button>
            <Button theme="danger" disabled={pending} onClick={remove}>{pending ? 'กำลังลบ…' : 'ลบ'}</Button>
          </div>
        </div>
      </dialog>
    </>
  );
}
