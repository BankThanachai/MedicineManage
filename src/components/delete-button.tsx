'use client';
import { useId, useRef, useState, useTransition } from 'react';
import { deleteRecord, type RecordKind } from '@/app/actions';
import { Button } from '@/components/button';

/** Asks first, then soft deletes. `back` = on the record's own page: go to its list afterwards ('' or a "?…" to keep the filters). */
export function DeleteButton({ kind, id, name, text, back }: { kind: RecordKind; id: number; name: string; text: string; back?: string }) {
  const box = useRef<HTMLDialogElement>(null), h = useId();
  const [error, setError] = useState(''), [pending, start] = useTransition();
  const remove = () => start(async () => {
    const r = await deleteRecord(kind, id, back);
    if (!r.ok) setError(r.error); else box.current?.close();
  });
  return (
    <>
      <Button theme="danger" size={back === undefined ? 'sm' : 'md'} aria-label={`ลบ ${name}`} onClick={() => { setError(''); box.current?.showModal(); }}>ลบ</Button>
      <dialog ref={box} className="dlg" aria-labelledby={h} style={{ textAlign: 'left', whiteSpace: 'normal' }}>
        <div>
          <h2 id={h}>ลบ {name}?</h2>
          <p>{text}</p>
          <span className="err" role="alert">{error}</span>
          <div className="act" style={{ justifyContent: 'flex-end' }}>
            <Button onClick={() => box.current?.close()}>{error ? 'ปิด' : 'ยกเลิก'}</Button>
            {!error && <Button theme="danger" disabled={pending} onClick={remove}>{pending ? 'กำลังลบ…' : 'ลบ'}</Button>}
          </div>
        </div>
      </dialog>
    </>
  );
}
