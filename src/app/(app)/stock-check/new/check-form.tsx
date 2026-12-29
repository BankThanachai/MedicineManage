'use client';
import { useEffect, useState, useTransition } from 'react';
import { saveStockCheck } from '@/app/actions';
import { Button } from '@/components/button';
import { Done, Head, Options, Pager, slicePage, Table } from '@/components/ui';
import { thDate } from '@/lib/dates';
import { REASONS, signed } from '@/lib/options';

type Item = { id: number; drug: string; unit: string; expiry: string; system: number };
type Tab = 'all' | 'todo' | 'off';

export function CheckForm({ items: fresh, sub }: { items: Item[]; sub: string }) {
  const [items] = useState(fresh); // saving refreshes the page's data; the list being counted must not change under the user
  const [counts, setCounts] = useState<Record<number, string>>({}), [why, setWhy] = useState<Record<number, string>>({});
  // rows shown by the current tab, fixed when the tab is picked so a row does not vanish while typing
  const [view, setView] = useState<{ tab: Tab; ids: number[] | null; page: number }>({ tab: 'all', ids: null, page: 1 });
  const [tried, setTried] = useState(false), [error, setError] = useState(''), [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();

  const all = items.map((i) => {
    const val = counts[i.id] ?? '', typed = val !== '', ok = /^\d{1,6}$/.test(val) && Number(val) <= 100_000, diff = ok ? Number(val) - i.system : 0;
    return { ...i, val, typed, ok, diff, off: ok && diff !== 0, reason: why[i.id] ?? (diff < 0 ? REASONS[0] : REASONS[3]) };
  });
  const test: Record<Tab, (r: (typeof all)[number]) => boolean> = { all: () => true, todo: (r) => !r.ok, off: (r) => r.off };
  const show = (tab: Tab) => setView({ tab, ids: tab === 'all' ? null : all.filter(test[tab]).map((r) => r.id), page: 1 });
  const list = view.ids ? all.filter((r) => view.ids!.includes(r.id)) : all;
  const { page, rows } = slicePage(list, view.page);
  const counted = all.filter((r) => r.ok).length, left = all.length - counted, off = all.filter((r) => r.off);
  const short = off.reduce((t, r) => t + Math.min(r.diff, 0), 0), over = off.reduce((t, r) => t + Math.max(r.diff, 0), 0);

  const dirty = !saved && Object.keys(counts).length > 0;
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const save = () => {
    if (left) { setTried(true); return show('todo'); }
    setError('');
    start(async () => {
      const r = await saveStockCheck(all.map((x) => ({ itemId: x.id, system: x.system, counted: Number(x.val), reason: x.off ? x.reason : '' })));
      if (r.ok) setSaved(true); else setError(r.error);
    });
  };
  const back: [string, string] = ['/stock-check', 'เช็ค stock'];
  if (saved) return (
    <>
      <Head title="เช็ค stock วันนี้" sub={sub} back={back} />
      <Done title={off.length ? `ปรับยอดแล้ว ${off.length} รายการ` : 'ยอดตรงกับระบบทุกรายการ'} text={off.length ? `ขาด ${signed(short)} · เกิน ${signed(over)} หน่วย ยอดคงเหลือในระบบตรงกับที่นับได้แล้ว` : `นับครบ ${all.length} รายการ ไม่ต้องปรับยอด`}>
        <Button href="/stock-check">กลับหน้าเช็ค stock</Button><Button theme="primary" href="/reports/stock">ดูยอดคงเหลือ</Button>
      </Done>
    </>
  );
  if (!all.length) return (
    <>
      <Head title="เช็ค stock วันนี้" sub={sub} back={back} />
      <div className="empty">ยังไม่มียาคงเหลือให้นับ บันทึกใบเบิกก่อน</div>
    </>
  );
  return (
    <>
      <Head title="เช็ค stock วันนี้" sub={sub} back={back} />
      <section className="sec" aria-label="รายการนับยา">
        <div className="row" style={{ borderBottom: '1px solid var(--line)' }}>
          <div className="tabs" role="group" aria-label="กรองรายการ" style={{ border: 0 }}>
            {([['all', 'ทั้งหมด'], ['todo', 'ยังไม่นับ'], ['off', 'ไม่ตรง']] as [Tab, string][]).map(([k, label]) => <button key={k} type="button" className={view.tab === k ? 'tab on' : 'tab'} aria-pressed={view.tab === k} onClick={() => show(k)}>{label} <span className="num">{all.filter(test[k]).length}</span></button>)}
          </div>
          <Button theme="text" onClick={() => setCounts({ ...counts, ...Object.fromEntries(all.filter((r) => !r.typed).map((r) => [r.id, String(r.system)])) })}>ที่เหลือตรงกับระบบ</Button>
        </div>
        <Table min={860} cols={[['ยา', 27], ['วันหมดอายุ', 15], ['ในระบบ', 13, true], ['นับได้จริง', 14, true], ['ต่าง', 10, true], ['สาเหตุ', 21]]}>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="n">{r.drug}</td><td>{thDate(r.expiry)}</td><td className="r">{r.system}<span className="u"> {r.unit}</span></td>
              <td className="r"><input className={r.typed && !r.ok ? 'in bad' : 'in'} type="number" min={0} step={1} inputMode="numeric" autoComplete="off" aria-label={`นับได้จริง ${r.drug} หมดอายุ ${thDate(r.expiry)}`} value={r.val} onChange={(e) => setCounts({ ...counts, [r.id]: e.target.value })} style={{ width: 104, textAlign: 'right' }} /></td>
              <td className="r"><span className={r.typed && !r.ok ? 'neg' : !r.typed ? 'none' : r.diff < 0 ? 'neg' : r.diff > 0 ? 'pos' : 'even'}>{r.typed && !r.ok ? 'ไม่ถูกต้อง' : !r.typed ? '—' : r.diff ? signed(r.diff) : 'ตรง'}</span></td>
              <td>{r.off && <select className="in" aria-label={`สาเหตุ ${r.drug} หมดอายุ ${thDate(r.expiry)}`} value={r.reason} onChange={(e) => setWhy({ ...why, [r.id]: e.target.value })}><Options of={REASONS} /></select>}</td>
            </tr>
          ))}
        </Table>
        {!list.length && <div className="empty">ไม่มีรายการในกลุ่มนี้</div>}
        <Pager page={page} total={list.length} unit="รายการ" go={(n) => setView({ ...view, page: n })} />
        <div className="row" style={{ paddingTop: 20, borderTop: '1px solid var(--line)' }}>
          <div className="act num mute" role="status" style={{ gap: '4px 24px' }}><span>นับแล้ว <b className="pos">{counted}/{all.length}</b></span><span>ไม่ตรง <b className="pos">{off.length}</b> รายการ</span><span>ขาด <b className={short < 0 ? 'neg' : 'pos'}>{signed(short)}</b></span><span>เกิน <b className="pos">{signed(over)}</b></span></div>
          <div className="act">
            {left > 0 && <span className={tried ? 'err' : 'small'} role="alert">{tried ? 'นับให้ครบก่อนบันทึก ' : ''}เหลืออีก {left} รายการ</span>}
            <Button href="/stock-check">ยกเลิก</Button><Button theme="primary" onClick={save} disabled={pending}>{pending ? 'กำลังบันทึก…' : 'บันทึกและปรับยอด'}</Button>
          </div>
        </div>
        {error && <div className="note bad" role="alert">{error} <Button theme="text" onClick={() => location.reload()}>โหลดหน้านี้ใหม่</Button></div>}
      </section>
    </>
  );
}
