'use client';
import { useActionState } from 'react';
import { login } from '../actions';
import { Button } from '@/components/button';
import { Logo } from '@/components/icons';
import { HOSPITAL_SYSTEM } from '@/lib/options';

export function LoginForm() {
  const [state, action, pending] = useActionState(login, { error: '', username: '' });
  const bad = state.error ? 'in bad' : 'in';
  return (
    <form action={action}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, textAlign: 'center', marginBottom: 12 }}>
        <Logo size={64} />
        <div style={{ fontSize: 18, fontWeight: 600, lineHeight: 1.5 }}>{HOSPITAL_SYSTEM}</div>
        <h1 style={{ fontSize: 26 }}>เข้าสู่ระบบ</h1>
      </div>
      <label className="lb">Username<input className={bad} type="text" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} defaultValue={state.username} key={state.username} /></label>
      <label className="lb">Password<input className={bad} type="password" name="password" autoComplete="current-password" aria-describedby="login-err" /></label>
      <label style={{ display: 'flex', alignItems: 'center', alignSelf: 'flex-start', gap: 10, minHeight: 44, margin: '-8px 0', cursor: 'pointer' }}><input type="checkbox" name="remember" />จำรหัสผ่าน</label>
      <span className="err" id="login-err" role="alert">{state.error}</span>
      <Button type="submit" theme="primary" disabled={pending} style={pending ? { background: 'var(--acc2)', color: '#fff' } : undefined}>{pending ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'}</Button>
    </form>
  );
}
