'use client';
import { useEffect, useState, useTransition } from 'react';
import { saveStockCheck } from '@/app/actions';
import { Button } from '@/components/button';
import { CheckTable } from '@/components/check-table';
import { Done, Head, Options, Pager, slicePage } from '@/components/ui';
import { isShort, type Group } from '@/lib/compare';
import { thDate } from '@/lib/dates';
import { REASONS } from '@/lib/options';

type Tab = 'all' | 'todo' | 'short' | 'off';

export function CheckForm({ groups: given, sub }: { groups: Group[]; sub: string }) {
  const [fresh] = useState(given); // saving refreshes the page's data; the list being counted must not change under the user
  const [counts, setCounts] = useState<Record<number, string>>({}), [why, setWhy] = useState<Record<number, string>>({});
  // drugs shown by the current tab, fixed when the tab is picked so a drug does not vanish while typing
  const [view, setView] = useState<{ tab: Tab; ids: number[] | null; page: number }>({ tab: 'all', ids: null, page: 1 });
  const [tried, setTried] = useState(false), [error, setError] = useState(''), [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();

  const groups = fresh.map((g) => ({ ...g, lots: g.lots.map((l) => {
    const val = counts[l.key] ?? '', typed = val !== '', ok = /^\d{1,6}$/.test(val) && Number(val) <= 100_000, diff = ok ? Number(val) - l.system : 0;
    const label = `${g.drug} หมดอายุ ${thDate(l.expiry)}`, reason = why[l.key] ?? (diff < 0 ? REASONS[0] : REASONS[3]);
    return {
      ...l, val, typed, diff, reason, counted: ok ? Number(val) : null, bad: typed && !ok,
      input: <input className={typed && !ok ? 'in bad' : 'in'} type="number" min={0} step={1} inputMode="numeric" autoComplete="off" aria-label={`นับได้จริง ${label}`} value={val} onChange={(e) => setCounts({ ...counts, [l.key]: e.target.value })} style={{ width: 96, textAlign: 'right' }} />,
      why: diff !== 0 && <select className="in" aria-label={`สาเหตุ ${label}`} value={reason} onChange={(e) => setWhy({ ...why, [l.key]: e.target.value })}><Options of={REASONS} /></select>,
    };
  }) }));
  type Row = (typeof groups)[number];
  const all = groups.flatMap((g) => g.lots);
  const test: Record<Tab, (g: Row) => boolean> = { all: () => true, todo: (g) => g.lots.some((l) => l.counted === null), short: isShort, off: (g) => g.lots.some((l) => l.diff) };
  const show = (tab: Tab) => setView({ tab, ids: tab === 'all' ? null : groups.filter(test[tab]).map((g) => g.drugId), page: 1 });
  const list = view.ids ? groups.filter((g) => view.ids!.includes(g.drugId)) : groups;
  const { page, rows } = slicePage(list, view.page);
  const counted = all.filter((l) => l.counted !== null).length, left = all.length - counted, off = all.filter((l) => l.diff), short = groups.filter(isShort).length;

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
      const r = await saveStockCheck(all.map((l) => ({ itemId: l.key, system: l.system, counted: Number(l.val), reason: l.diff ? l.reason : '' })));
      if (r.ok) setSaved(true); else setError(r.error);
    });
  };
  const back: [string, string] = ['/stock-check', 'เช็ค stock'];
  if (saved) return (
    <>
      <Head title="เช็ค stock วันนี้" sub={sub} back={back} />
      <Done title={off.length ? `ปรับยอดแล้ว ${off.length} รายการ` : 'ยอดตรงกับระบบทุกรายการ'} text={`${off.length ? 'ยอดคงเหลือในระบบตรงกับที่นับได้แล้ว' : `นับครบ ${all.length} รายการ ไม่ต้องปรับยอด`}${short ? ` · มียาไม่ครบตามที่ต้องมี ${short} ตัว` : ''}`}>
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
            {([['all', 'ทั้งหมด'], ['todo', 'ยังไม่นับ'], ['short', 'ไม่ครบที่ต้องมี'], ['off', 'ไม่ตรงระบบ']] as [Tab, string][]).map(([k, label]) => <button key={k} type="button" className={view.tab === k ? 'tab on' : 'tab'} aria-pressed={view.tab === k} onClick={() => show(k)}>{label} <span className="num">{groups.filter(test[k]).length}</span></button>)}
          </div>
          <Button theme="text" onClick={() => setCounts({ ...counts, ...Object.fromEntries(all.filter((l) => !l.typed).map((l) => [l.key, String(l.system)])) })}>ที่เหลือตรงกับระบบ</Button>
        </div>
        <CheckTable groups={rows} />
        {!list.length && <div className="empty">ไม่มีรายการในกลุ่มนี้</div>}
        <Pager page={page} total={list.length} unit="ยา" go={(n) => setView({ ...view, page: n })} />
        <div className="row" style={{ paddingTop: 20, borderTop: '1px solid var(--line)' }}>
          <div className="act num mute" role="status" style={{ gap: '4px 24px' }}><span>นับแล้ว <b className="pos">{counted}/{all.length}</b></span><span>ไม่ครบที่ต้องมี <b className={short ? 'neg' : 'pos'}>{short}</b> ยา</span><span>ไม่ตรงระบบ <b className="pos">{off.length}</b> รายการ</span></div>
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
