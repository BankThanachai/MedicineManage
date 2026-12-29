import Link from 'next/link';
import { timeLeft } from '@/lib/expiry';
import { Icon } from './icons';

export const PAGE_SIZE = 10;

export function Head({ title, sub, back, children }: { title: React.ReactNode; sub?: string; back?: [string, string]; children?: React.ReactNode }) {
  return (
    <header className="hd">
      <div>
        {back && <Link className="back" href={back[0]}><Icon name="left" size={16} />{back[1]}</Link>}
        <h1>{title}</h1>
        {sub && <p className="num">{sub}</p>}
      </div>
      {children && <div className="act">{children}</div>}
    </header>
  );
}

export function Stat({ label, value, unit, hot, tone }: { label: string; value: React.ReactNode; unit?: string; hot?: boolean; tone?: 'bad' | 'warn' | '' }) {
  return (
    <div className={hot ? 'stat hot' : 'stat'}>
      <div className="k">{label}</div>
      <div className="v"><b className={tone || undefined}>{value}</b>{unit}</div>
    </div>
  );
}

export function Left({ expiry, today }: { expiry: string; today: string }) {
  const t = timeLeft(expiry, today);
  return <span className={t.cls}>{t.text}</span>;
}

type Col = [label: React.ReactNode, width: number, right?: boolean];
export function Table({ cols, min = 720, children }: { cols: Col[]; min?: number; children: React.ReactNode }) {
  return (
    <div className="tw">
      <table className="t" style={{ minWidth: min }}>
        <thead><tr>{cols.map(([label, width, right], i) => <th key={i} scope="col" style={{ width: `${width}%` }} className={right ? 'r' : undefined}>{label}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

/** 10 rows a page. `href` for lists made on the server, `go` for tables inside a form. */
export function Pager({ page, total, unit, href, go }: { page: number; total: number; unit: string; href?: (n: number) => string; go?: (n: number) => void }) {
  const last = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const from = (page - 1) * PAGE_SIZE;
  const nums: number[] = [];
  for (let n = 1; n <= last; n++) {
    if (last <= 7 || n === 1 || n === last || Math.abs(n - page) <= 1) nums.push(n);
    else if (nums[nums.length - 1] !== 0) nums.push(0);
  }
  const step = (n: number, label: string, child: React.ReactNode, cls = 'pn') => {
    if (n < 1 || n > last) return <button type="button" className={cls} disabled aria-label={label}>{child}</button>;
    const current = n === page ? 'page' as const : undefined;
    return href
      ? <Link className={cls} href={href(n)} aria-label={label} aria-current={current} scroll={false} style={{ textDecoration: 'none' }}>{child}</Link>
      : <button type="button" className={cls} onClick={() => go?.(n)} aria-label={label} aria-current={current}>{child}</button>;
  };
  return (
    <nav className="pg" aria-label="เปลี่ยนหน้าตาราง">
      <span className="num" role="status">{total ? `${from + 1}–${Math.min(from + PAGE_SIZE, total)}` : '0'} จาก {total} {unit}</span>
      {last > 1 && (
        <div>
          {step(page - 1, 'หน้าก่อน', <Icon name="left" size={18} />)}
          {nums.map((n, i) => n === 0
            ? <span key={`gap${i}`}>…</span>
            : <span key={n} style={{ display: 'contents' }}>{step(n, `หน้า ${n}`, n, n === page ? 'pn on num' : 'pn num')}</span>)}
          {step(page + 1, 'หน้าถัดไป', <Icon name="right" size={18} />)}
        </div>
      )}
    </nav>
  );
}

/** The rows of one page, and the page number kept inside the list. */
export function slicePage<T>(rows: T[], page: number) {
  const p = Math.min(Math.max(1, page || 1), Math.max(1, Math.ceil(rows.length / PAGE_SIZE)));
  return { page: p, rows: rows.slice((p - 1) * PAGE_SIZE, p * PAGE_SIZE) };
}

export function Done({ title, text, children }: { title: string; text?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="done" role="status">
      <span className="tick"><Icon name="ok" size={28} width={2.5} /></span>
      <h2>{title}</h2>
      {text && <p>{text}</p>}
      <div className="act">{children}</div>
    </section>
  );
}

export function FormSection({ id, title, hint, children }: { id: string; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="fs" aria-labelledby={id}>
      <div><h2 id={id}>{title}</h2>{hint && <p className="small" style={{ marginTop: 4 }}>{hint}</p>}</div>
      <div>{children}</div>
    </section>
  );
}

export const Options = ({ of }: { of: string[] }) => <>{of.map((x) => <option key={x} value={x}>{x}</option>)}</>;
