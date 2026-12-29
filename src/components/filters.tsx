'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { DateInput } from './date-input';
import { Icon } from './icons';
import { Button } from '@/components/button';

/** Changes the address; any filter change goes back to page 1. */
function useFilters() {
  const router = useRouter(), path = usePathname(), params = useSearchParams();
  const [busy, start] = useTransition();
  const set = (patch: Record<string, string | null>) => {
    const q = new URLSearchParams(params);
    q.delete('page');
    for (const [k, v] of Object.entries(patch)) if (v === null) q.delete(k); else q.set(k, v);
    start(() => router.replace(`${path}${q.size ? `?${q}` : ''}`, { scroll: false }));
  };
  return { set, busy };
}

export function SearchBox({ label, placeholder, value }: { label: string; placeholder: string; value: string }) {
  const { set, busy } = useFilters();
  const [q, setQ] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <label className={busy ? 'find busy' : 'find'}>
      <span className="sr">{label}</span><Icon name="search" size={18} />
      <input className="in" type="search" autoComplete="off" spellCheck={false} placeholder={placeholder} value={q}
        onChange={(e) => { const v = e.target.value; setQ(v); clearTimeout(timer.current); timer.current = setTimeout(() => set({ q: v.trim() || null }), 250); }} />
    </label>
  );
}

type Drug = { id: number; name: string };
export function Filters({ from, to, drugs, picked, type, filtered }: { from: string; to: string; drugs?: Drug[]; picked?: number[]; type?: string; filtered: boolean }) {
  const { set, busy } = useFilters();
  return (
    <div className={busy ? 'flt busy' : 'flt'}>
      <div className="lb" style={{ width: 170 }}><span>ตั้งแต่วันที่</span><DateInput label="ตั้งแต่วันที่" value={from} max={to} onChange={(v) => set({ from: v, to })} /></div>
      <div className="lb" style={{ width: 170 }}><span>ถึงวันที่</span><DateInput label="ถึงวันที่" value={to} min={from} onChange={(v) => set({ from, to: v })} /></div>
      {drugs && <DrugPicker drugs={drugs} picked={picked ?? []} onPick={(ids) => set({ drugs: ids.length ? ids.join(',') : null })} />}
      {type !== undefined && (
        <label className="lb" style={{ width: 170 }}>ประเภท
          <select className="in" value={type} onChange={(e) => set({ type: e.target.value || null })}>
            <option value="">ทั้งหมด</option><option value="WITHDRAW">เบิก</option><option value="RETURN">คืน</option><option value="ADJUST">ปรับยอด</option>
          </select>
        </label>
      )}
      {filtered && <Button theme="text" onClick={() => set({ from: null, to: null, drugs: null, type: null })}>ล้างตัวกรอง</Button>}
    </div>
  );
}

function DrugPicker({ drugs, picked, onPick }: { drugs: Drug[]; picked: number[]; onPick: (ids: number[]) => void }) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(picked); // ticks at once, the list follows
  const [seen, setSeen] = useState(picked.join());
  if (picked.join() !== seen) { setSeen(picked.join()); setSel(picked); }
  const ref = useRef<HTMLDetailsElement>(null);
  const options = drugs.filter((d) => d.name.toLowerCase().includes(q.trim().toLowerCase()));
  const choose = (ids: number[]) => { setSel(ids); onPick(ids); };
  const label = sel.length === 0 ? 'ยาทั้งหมด' : sel.length === 1 ? drugs.find((d) => d.id === sel[0])?.name ?? '1 ยา' : `เลือก ${sel.length} ยา`;
  return (
    <div className="lb" style={{ width: 260 }}>
      <span id="ms-l">ชื่อยา</span>
      <details className="ms" ref={ref} onKeyDown={(e) => { if (e.key === 'Escape' && ref.current) { ref.current.open = false; ref.current.querySelector('summary')?.focus(); } }}>
        <summary className="in" aria-labelledby="ms-l ms-v"><span id="ms-v">{label}</span><Icon name="down" size={16} /></summary>
        <div className="pop msp">
          <div style={{ padding: 12 }}><input className="in" type="search" autoComplete="off" aria-label="ค้นหาชื่อยาในตัวเลือก" placeholder="ค้นหาชื่อยา…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div role="group" aria-labelledby="ms-l" style={{ maxHeight: 320, overflowY: 'auto' }}>
            {options.map((d) => <label key={d.id} className="mso"><input type="checkbox" checked={sel.includes(d.id)} onChange={() => choose(sel.includes(d.id) ? sel.filter((x) => x !== d.id) : [...sel, d.id])} />{d.name}</label>)}
            {!options.length && <div className="empty" style={{ padding: 20 }}>ไม่พบยาที่ค้นหา</div>}
          </div>
          <div className="row" style={{ padding: '4px 6px 4px 14px', borderTop: '1px solid var(--line)' }}><span className="small num">เลือกแล้ว {sel.length}</span><Button theme="text" onClick={() => choose([])}>ล้างที่เลือก</Button></div>
        </div>
      </details>
    </div>
  );
}
