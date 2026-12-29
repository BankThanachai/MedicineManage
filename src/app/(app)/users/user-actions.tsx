'use client';
import { useRef, useState, useTransition } from 'react';
import { resetPassword, setActive } from '@/app/actions';
import { newPassword } from '@/lib/password';
import { Button } from '@/components/button';

export function ActiveButton({ id, active }: { id: number; active: boolean }) {
  const [error, setError] = useState(''), [pending, start] = useTransition();
  return (
    <>
      <Button theme={active ? 'danger' : 'primary'} size={active ? 'md' : 'sm'} disabled={pending} onClick={() => start(async () => { const r = await setActive(id, !active); setError(r.ok ? '' : r.error); })}>{active ? 'ระงับบัญชี' : 'เปิดใช้อีกครั้ง'}</Button>
      {error && <span className="err" role="alert">{error}</span>}
    </>
  );
}

export function ResetButton({ id, name, username }: { id: number; name: string; username: string }) {
  const box = useRef<HTMLDialogElement>(null);
  const [password, setPassword] = useState(''), [error, setError] = useState(''), [pending, start] = useTransition();
  const reset = () => start(async () => {
    const next = newPassword(), r = await resetPassword(id, next);
    if (r.ok) setPassword(next); else setError(r.error);
  });
  return (
    <>
      <Button size="sm" aria-label={`รีเซ็ตรหัส ${username}`} onClick={() => { setPassword(''); setError(''); box.current?.showModal(); }}>รีเซ็ตรหัส</Button>
      <dialog ref={box} className="dlg" aria-labelledby={`rs-${id}`} style={{ textAlign: 'left', whiteSpace: 'normal' }}>
        <div>
          <h2 id={`rs-${id}`}>{password ? 'รหัสผ่านใหม่' : 'รีเซ็ตรหัสผ่าน'} {name}</h2>
          {password
            ? <><div className="pw" translate="no">{password}</div><p className="small">ส่งให้ {username} ด้วยตนเอง ปิดหน้าต่างนี้แล้วจะดูรหัสนี้อีกไม่ได้</p><div className="act" style={{ justifyContent: 'flex-end' }}><Button theme="primary" onClick={() => box.current?.close()}>เสร็จแล้ว</Button></div></>
            : <><p>รหัสผ่านเดิมจะใช้ไม่ได้ และ {username} จะออกจากระบบทุกเครื่อง</p><span className="err" role="alert">{error}</span><div className="act" style={{ justifyContent: 'flex-end' }}><Button onClick={() => box.current?.close()}>ยกเลิก</Button><Button theme="primary" disabled={pending} onClick={reset}>{pending ? 'กำลังรีเซ็ต…' : 'รีเซ็ตรหัส'}</Button></div></>}
        </div>
      </dialog>
    </>
  );
}
