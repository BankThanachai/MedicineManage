'use client';
import { Fragment, useState } from 'react';
import { Button } from '@/components/button';
import { Icon } from '@/components/icons';
import { Left, Pager, slicePage, Table } from '@/components/ui';
import { thDate } from '@/lib/dates';
import type { Item } from '@/lib/stock';

/** One row per drug, opened to one line per expiry date. A page is 10 drugs, so a drug and its dates stay together. */
export function StockTable({ items, today, tabs }: { items: Item[]; today: string; tabs: React.ReactNode }) {
  const groups = [...Map.groupBy(items, (i) => i.drugId).values()]; // items come by name, then earliest expiry first
  const [closed, setClosed] = useState<number[]>([]);
  const [at, setAt] = useState(1);
  const { page, rows } = slicePage(groups, at);
  const anyOpen = groups.some((g) => !closed.includes(g[0].drugId));
  return (
    <>
      <div className="row" style={{ borderBottom: '1px solid var(--line)' }}>{tabs}{groups.length > 0 && <Button theme="text" onClick={() => setClosed(anyOpen ? groups.map((g) => g[0].drugId) : [])}>{anyOpen ? 'หุบทั้งหมด' : 'กางทั้งหมด'}</Button>}</div>
      <Table cols={[['ยา', 40], ['วันหมดอายุ', 22], ['คงเหลือ', 16, true], ['สถานะ', 22]]}>
        {rows.map((g) => {
          const d = g[0], open = !closed.includes(d.drugId);
          return (
            <Fragment key={d.drugId}>
              <tr className={open ? 'grp' : undefined}>
                <td><button type="button" className="full" aria-expanded={open} onClick={() => setClosed(open ? [...closed, d.drugId] : closed.filter((x) => x !== d.drugId))} style={{ display: 'flex', alignItems: 'center', gap: 12 }}><span className={open ? 'chev open' : 'chev'}><Icon name="right" size={16} /></span><span>{d.drug}<small>{d.form} · {g.length} วันหมดอายุ</small></span></button></td>
                <td className="mute">{!open && `เร็วสุด ${thDate(d.expiry)}`}</td><td className="r"><span className="n">{g.reduce((t, i) => t + i.balance, 0)}</span><span className="u"> {d.unit}</span></td><td>{!open && <Left expiry={d.expiry} today={today} />}</td>
              </tr>
              {open && g.map((i, n) => <tr key={i.id} className={n === g.length - 1 ? 'sub last' : 'sub'}><td /><td>{thDate(i.expiry)}</td><td className="r">{i.balance}<span className="u"> {i.unit}</span></td><td><Left expiry={i.expiry} today={today} /></td></tr>)}
            </Fragment>
          );
        })}
      </Table>
      {!groups.length && <div className="empty">ไม่มียาคงเหลือในกลุ่มนี้</div>}
      <Pager page={page} total={groups.length} unit="ยา" go={setAt} />
    </>
  );
}
