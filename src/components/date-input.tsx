'use client';
import { useEffect, useRef, useState } from 'react';
import { MONTHS, parseThDate, thDate, todayIso } from '@/lib/dates';
import { Icon } from './icons';

type Props = { value: string; onChange: (iso: string) => void; label: string; min?: string; max?: string; id?: string; bad?: boolean; years?: [back: number, ahead: number] };

/**
 * A date typed or picked in พ.ศ. (the browser's own picker shows ค.ศ.). Gives back 'YYYY-MM-DD', or '' when empty.
 * A ค.ศ. year, as printed on drug boxes, is accepted and turned into พ.ศ.
 */
export function DateInput({ value, onChange, label, min = '', max = '', id, bad, years = [5, 10] }: Props) {
  const today = todayIso();
  const [text, setText] = useState(value ? thDate(value) : '');
  const [seen, setSeen] = useState(value);
  const [invalid, setInvalid] = useState(false);
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState((value || today).slice(0, 7));
  const box = useRef<HTMLSpanElement>(null);

  // the value was changed from outside (cleared, or picked)
  if (value !== seen) {
    setSeen(value);
    setText(value ? thDate(value) : '');
    setInvalid(false);
  }
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', away);
    document.addEventListener('focusin', away);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('focusin', away); };
  }, [open]);

  const give = (iso: string) => { setSeen(iso); if (iso !== value) onChange(iso); };
  const type = (raw: string) => {
    // 08062570 -> 08/06/2570 while typing forward
    let t = raw;
    if (raw.length > text.length && /^[\d/]+$/.test(raw)) {
      const n = raw.replace(/\D/g, '');
      if (!raw.includes('/') || /^\d\d\/\d{3,}$/.test(raw)) t = n.length > 4 ? `${n.slice(0, 2)}/${n.slice(2, 4)}/${n.slice(4, 8)}` : n.length > 2 ? `${n.slice(0, 2)}/${n.slice(2)}` : n;
    }
    setText(t);
    setInvalid(false);
    give(parseThDate(t));
  };
  const leave = () => {
    const iso = parseThDate(text);
    if (iso) setText(thDate(iso));
    setInvalid(!!text.trim() && !iso);
  };

  const [y, m] = month.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const show = (yy: number, mm: number) => setMonth(new Date(Date.UTC(yy, mm - 1, 1)).toISOString().slice(0, 7));
  const thisYear = Number(today.slice(0, 4));
  const yearList = Array.from({ length: years[0] + years[1] + 1 }, (_, i) => thisYear - years[0] + i);
  if (!yearList.includes(y)) yearList.push(y);

  return (
    <span className="dt" ref={box} onKeyDown={(e) => { if (e.key === 'Escape' && open) { e.preventDefault(); setOpen(false); } }}>
      <input id={id} className={bad || invalid ? 'in bad' : 'in'} type="text" inputMode="numeric" autoComplete="off" placeholder="วว/ดด/ปปปป" aria-label={label} aria-invalid={bad || invalid || undefined}
        value={text} onChange={(e) => type(e.target.value)} onBlur={leave} />
      <button type="button" className="ib" aria-label={`เปิดปฏิทิน ${label}`} aria-expanded={open} onClick={() => { setMonth((value || today).slice(0, 7)); setOpen(!open); }}><Icon name="cal" size={18} /></button>
      {invalid && <span className="err" role="alert" style={{ display: 'block', marginTop: 4 }}>วันที่ไม่ถูกต้อง ใช้ วว/ดด/ปปปป</span>}
      {open && (
        <span className="pop calp" role="dialog" aria-label={`ปฏิทิน ${label}`} style={{ display: 'block' }}>
          <span style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
            <button type="button" className="ib" aria-label="เดือนก่อน" onClick={() => show(y, m - 1)} style={{ width: 36 }}><Icon name="left" size={16} /></button>
            <select className="in" aria-label="เดือน" value={m} onChange={(e) => show(y, Number(e.target.value))} style={{ padding: '0 4px' }}>{MONTHS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</select>
            <select className="in" aria-label="ปี พ.ศ." value={y} onChange={(e) => show(Number(e.target.value), m)} style={{ padding: '0 4px', width: 82, flex: 'none' }}>{yearList.map((n) => <option key={n} value={n}>{n + 543}</option>)}</select>
            <button type="button" className="ib" aria-label="เดือนถัดไป" onClick={() => show(y, m + 1)} style={{ width: 36 }}><Icon name="right" size={16} /></button>
          </span>
          <span className="calg" style={{ display: 'grid' }}>
            {['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'].map((d) => <span key={d}>{d}</span>)}
            {Array.from({ length: days }, (_, i) => {
              const iso = `${month}-${String(i + 1).padStart(2, '0')}`;
              return <button key={iso} type="button" className={iso === value ? 'on' : iso === today ? 'now' : undefined} aria-label={thDate(iso)} aria-pressed={iso === value} disabled={(!!min && iso < min) || (!!max && iso > max)}
                style={i === 0 ? { gridColumnStart: first + 1 } : undefined} onClick={() => { onChange(iso); setOpen(false); }}>{i + 1}</button>;
            })}
          </span>
        </span>
      )}
    </span>
  );
}
