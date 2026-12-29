'use client';
import { useState, useTransition } from 'react';
import { changePassword } from '@/app/actions';
import { Button } from '@/components/button';
import { FormSection } from '@/components/ui';

const empty = { current: '', next: '', again: '' };

export function PasswordForm({ username }: { username: string }) {
  const [f, setF] = useState(empty), [tried, setTried] = useState(false), [msg, setMsg] = useState({ ok: false, text: '' });
  const [pending, start] = useTransition();
  const errs = { current: f.current ? '' : 'ใส่รหัสผ่านปัจจุบัน', next: f.next.length < 8 ? 'อย่างน้อย 8 ตัว' : '', again: f.again !== f.next ? 'ไม่ตรงกับรหัสผ่านใหม่' : '' };
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    setMsg({ ok: false, text: '' });
    const bad = (Object.keys(errs) as (keyof typeof errs)[]).find((k) => errs[k]);
    if (bad) return document.getElementById(`p-${bad}`)?.focus();
    start(async () => {
      const r = await changePassword(f.current, f.next);
      setMsg(r.ok ? { ok: true, text: 'เปลี่ยนรหัสผ่านแล้ว เครื่องอื่นที่เข้าระบบค้างไว้จะออกจากระบบ' } : { ok: false, text: r.error });
      if (r.ok) { setF(empty); setTried(false); }
    });
  };
  const field = (k: keyof typeof empty, label: string, auto: string) => <label className="lb">{label}<input className={tried && errs[k] ? 'in bad' : 'in'} id={`p-${k}`} type="password" autoComplete={auto} maxLength={72} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /><span className="err" role="alert">{tried && errs[k]}</span></label>;
  return (
    <form onSubmit={save} noValidate>
      <input type="text" name="username" autoComplete="username" value={username} readOnly hidden />
      <FormSection id="pw-h" title="เปลี่ยนรหัสผ่าน">
        {field('current', 'รหัสผ่านปัจจุบัน', 'current-password')}{field('next', 'รหัสผ่านใหม่', 'new-password')}{field('again', 'รหัสผ่านใหม่อีกครั้ง', 'new-password')}
        {msg.text && <div className={msg.ok ? 'note' : 'note bad'} role="status">{msg.text}</div>}
        <div className="act"><Button type="submit" theme="primary" disabled={pending}>{pending ? 'กำลังบันทึก…' : 'เปลี่ยนรหัสผ่าน'}</Button></div>
      </FormSection>
    </form>
  );
}
