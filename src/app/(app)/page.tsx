import type { Metadata } from 'next';
import { Button } from '@/components/button';
import { Icon } from '@/components/icons';
import { Head, Left, Pager, slicePage, Stat, Table } from '@/components/ui';
import { thDate, thLongDate, todayIso } from '@/lib/dates';
import { isNear } from '@/lib/expiry';
import { can } from '@/lib/options';
import { one, query, range, type Search } from '@/lib/params';
import { requireUser } from '@/lib/session';
import { movementSums, stockItems, totals } from '@/lib/stock';

export const metadata: Metadata = { title: 'ภาพรวม' };

export default async function Page({ searchParams }: { searchParams: Search }) {
  const user = await requireUser(), today = todayIso();
  const [items, sums] = await Promise.all([stockItems(), movementSums(range({}, today))]);
  const near = items.filter((i) => isNear(i.expiry, today)), month = totals(sums), move = can(user.role, 'move');
  const { page, rows } = slicePage(near, Number(one((await searchParams).page)));
  return (
    <>
      <Head title="ภาพรวม" sub={thLongDate(today)}>{move && <><Button href="/movements/new?type=return"><Icon name="plus" size={18} width={2} />เพิ่มใบคืนยา</Button><Button theme="primary" href="/movements/new?type=withdraw"><Icon name="plus" size={18} width={2} />เพิ่มใบเบิกยา</Button></>}</Head>
      <div className="stats"><Stat label="เหลืออายุไม่เกิน 6 เดือน" value={near.length} unit="รายการ" hot={near.length > 0} /><Stat label="เบิกเข้า เดือนนี้" value={month.inQ} unit="หน่วย" /><Stat label="คืนห้องยา เดือนนี้" value={month.outQ} unit="หน่วย" /></div>
      <section className="sec" aria-labelledby="near-h">
        <div className="row"><h2 id="near-h">ยาใกล้หมดอายุ</h2><Button theme="text" href="/reports/stock">ดูยอดคงเหลือทั้งหมด</Button></div>
        <Table cols={[['ยา', 38], ['วันหมดอายุ', 18], ['คงเหลือ', 14, true], ['สถานะ', 18], [<span key="o" className="sr">จัดการ</span>, 12, true]]}>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="n">{r.drug}<small>{r.form} · {r.unit}</small></td><td>{thDate(r.expiry)}</td><td className="r">{r.balance}<span className="u"> {r.unit}</span></td>
              <td><Left expiry={r.expiry} today={today} /></td><td className="r">{move && <Button theme="primary" size="sm" href={`/movements/new?type=return&item=${r.id}`} aria-label={`คืนยา ${r.drug} หมดอายุ ${thDate(r.expiry)}`}>คืนยา</Button>}</td>
            </tr>
          ))}
        </Table>
        {!near.length && <div className="empty">ไม่มียาที่เหลืออายุไม่เกิน 6 เดือน</div>}
        <Pager page={page} total={near.length} unit="รายการ" href={(n) => query({ page: n })} />
      </section>
    </>
  );
}
