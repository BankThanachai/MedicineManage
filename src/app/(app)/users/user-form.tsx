'use client';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { createUser, updateUser } from '@/app/actions';
import { Button } from '@/components/button';
import { Done, FormSection, Head, Options } from '@/components/ui';
import { fullName, PERMS, POSITIONS, PREFIXES, roleOf, ROLES, USERNAME_RE, WARDS } from '@/lib/options';
import { passwordProblem } from '@/lib/password';
import type { UserInput } from '@/lib/users';

const blank: UserInput = { prefix: PREFIXES[0], firstName: '', lastName: '', position: POSITIONS[0], ward: WARDS[0], role: 'NURSE' };

export function UserForm({ user, taken = [], children }: { user?: UserInput & { id: number; username: string }; taken?: string[]; children?: React.ReactNode }) {
  const [f, setF] = useState<UserInput>(user ? { prefix: user.prefix, firstName: user.firstName, lastName: user.lastName, position: user.position, ward: user.ward, role: user.role } : blank);
  const [username, setUsername] = useState(user?.username ?? ''), [password, setPassword] = useState(''), [show, setShow] = useState(false);
  const [tried, setTried] = useState(false), [saved, setSaved] = useState(false), [error, setError] = useState(''), [used, setUsed] = useState(taken);
  const [pending, start] = useTransition();
  const router = useRouter();
  const set = (patch: Partial<UserInput>) => { setError(''); setF({ ...f, ...patch }); };
  const u = username.trim().toLowerCase(), dup = used.includes(u), nameOk = !!user || (USERNAME_RE.test(u) && !dup), badU = !nameOk && (!!u || tried);
  const hint = !u ? 'ใช้ a–z, 0–9, จุด หรือ _ อย่างน้อย 4 ตัว' : !USERNAME_RE.test(u) ? 'รูปแบบไม่ถูกต้อง ใช้ a–z, 0–9, จุด หรือ _ 4–20 ตัว' : dup ? 'ชื่อนี้ถูกใช้แล้ว' : '✓ ใช้ชื่อนี้ได้';
  const firstErr = tried && !f.firstName.trim() ? 'ใส่ชื่อ' : '', lastErr = tried && !f.lastName.trim() ? 'ใส่นามสกุล' : '';
  const problem = user ? '' : passwordProblem(password, u), passErr = tried || password.length >= 8 ? (!password ? 'ใส่รหัสผ่าน' : problem) : ''; // quiet until there is enough to judge
  const role = roleOf(f.role);
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    const bad = !f.firstName.trim() ? 'f-first' : !f.lastName.trim() ? 'f-last' : !nameOk ? 'f-uname' : problem ? 'f-pass' : '';
    if (bad) return document.getElementById(bad)?.focus();
    start(async () => {
      const r = user ? await updateUser(user.id, f) : await createUser({ ...f, username: u, password });
      if (!r.ok) setError(r.error); else if (user) router.push('/users'); else setSaved(true);
    });
  };
  const reset = () => { setUsed([...used, u]); setF(blank); setUsername(''); setPassword(''); setShow(false); setTried(false); setSaved(false); };
  const title = user ? `แก้ไข ${user.username}` : 'เพิ่มผู้ใช้ใหม่', back: [string, string] = ['/users', 'ผู้ใช้งาน'];
  if (saved) return (
    <>
      <Head title={title} back={back} />
      <Done title={`สร้างบัญชี ${u} เรียบร้อย`} text={<>{fullName(f)} · สิทธิ์{role.name}<br />เข้าระบบด้วยรหัสผ่านที่ตั้งไว้ได้ทันที</>}>
        <Button href="/users">กลับหน้ารายชื่อ</Button><Button theme="primary" onClick={reset}>เพิ่มผู้ใช้อีกคน</Button>
      </Done>
    </>
  );
  return (
    <>
      <Head title={title} back={back}>{children}</Head>
      <form onSubmit={save} noValidate>
        <FormSection id="p-h" title="ข้อมูลผู้ใช้">
          <div style={{ display: 'grid', gridTemplateColumns: '110px minmax(0, 1fr) minmax(0, 1fr)', gap: 20, alignItems: 'start' }}>
            <label className="lb">คำนำหน้า<select className="in" value={f.prefix} onChange={(e) => set({ prefix: e.target.value })}><Options of={PREFIXES} /></select></label>
            <label className="lb"><span>ชื่อ <i>*</i></span><input className={firstErr ? 'in bad' : 'in'} id="f-first" autoComplete="off" maxLength={80} value={f.firstName} onChange={(e) => set({ firstName: e.target.value })} /><span className="err" role="alert">{firstErr}</span></label>
            <label className="lb"><span>นามสกุล <i>*</i></span><input className={lastErr ? 'in bad' : 'in'} id="f-last" autoComplete="off" maxLength={80} value={f.lastName} onChange={(e) => set({ lastName: e.target.value })} /><span className="err" role="alert">{lastErr}</span></label>
          </div>
          <div className="g2">
            <label className="lb">ตำแหน่ง<select className="in" value={f.position} onChange={(e) => set({ position: e.target.value })}><Options of={POSITIONS} /></select></label>
            <label className="lb">หอผู้ป่วยที่สังกัด<select className="in" value={f.ward} onChange={(e) => set({ ward: e.target.value })}><Options of={WARDS} /></select></label>
          </div>
        </FormSection>
        {!user && (
          <FormSection id="a-h" title="บัญชีเข้าสู่ระบบ">
            <div className="g2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
              <label className="lb"><span>Username <i>*</i></span><input className={badU ? 'in bad' : 'in'} id="f-uname" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={20} placeholder="firstname.l…" value={username} onChange={(e) => { setError(''); setUsername(e.target.value); }} /><span className={badU ? 'err' : u ? 'hint even' : 'hint'} role="status">{hint}</span></label>
              <div className="lb"><label htmlFor="f-pass">รหัสผ่าน <i>*</i></label>
                <div style={{ display: 'flex', gap: 4 }}><input className={passErr ? 'in bad' : 'in'} id="f-pass" type={show ? 'text' : 'password'} autoComplete="new-password" autoCapitalize="none" spellCheck={false} maxLength={72} aria-describedby="f-pass-h" value={password} onChange={(e) => { setError(''); setPassword(e.target.value); }} /><Button theme="text" aria-label={show ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'} onClick={() => setShow(!show)}>{show ? 'ซ่อน' : 'แสดง'}</Button></div>
                <span id="f-pass-h" className={passErr ? 'err' : 'hint'} role="status">{passErr || 'อย่างน้อย 8 ตัว'}</span>
              </div>
            </div>
          </FormSection>
        )}
        <FormSection id="r-h" title="สิทธิ์การใช้งาน" hint="เลือกได้ 1 สิทธิ์">
          <fieldset style={{ border: 0, margin: 0, padding: 0 }}><legend className="sr">เลือกสิทธิ์</legend>
            {ROLES.map((r) => <label key={r.id} className={r.id === f.role ? 'opt on' : 'opt'}><input type="radio" name="role" checked={r.id === f.role} onChange={() => set({ role: r.id })} /><span><span style={{ display: 'block', fontWeight: 500 }}>{r.name}</span><span className="small">{r.desc}</span></span></label>)}
          </fieldset>
          <div>
            <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 8 }}>สิทธิ์ “{role.name}” ทำอะไรได้บ้าง</div>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '0 24px' }}>
              {PERMS.map(([k, name]) => { const ok = role.can.includes(k); return <li key={k} className={ok ? 'pm' : 'pm no'}><span aria-hidden="true" style={{ width: 16, textAlign: 'center' }}>{ok ? '✓' : '–'}</span><span>{name}{!ok && <span className="sr"> ทำไม่ได้</span>}</span></li>; })}
            </ul>
          </div>
          <span className="err" role="alert">{error}</span>
          <div className="act" style={{ marginTop: 12 }}><Button type="submit" theme="primary" disabled={pending}>{pending ? 'กำลังบันทึก…' : user ? 'บันทึก' : 'สร้างบัญชีผู้ใช้'}</Button><Button href="/users">ยกเลิก</Button></div>
        </FormSection>
      </form>
    </>
  );
}
