import type { Metadata } from 'next';
import Link from 'next/link';
import { ReadAll, ReturnLink } from './read';
import { Head, Left, Pager, slicePage, Table } from '@/components/ui';
import { thDate, todayIso } from '@/lib/dates';
import { can } from '@/lib/options';
import { one, query, type Search } from '@/lib/params';
import { requireUser } from '@/lib/session';
import { alertsFor } from '@/lib/stock';

export const metadata: Metadata = { title: 'การแจ้งเตือน' };

export default async function Page({ searchParams }: { searchParams: Search }) {
  const user = await requireUser(), p = await searchParams, today = todayIso();
  const all = await alertsFor(user.id), unread = all.filter((a) => a.unread), onlyNew = one(p.tab) === 'new', list = onlyNew ? unread : all;
  const { page, rows } = slicePage(list, Number(one(p.page)));
  const tab = (on: boolean, label: string, n: number, value?: string) => <Link className={on ? 'tab on' : 'tab'} aria-current={on ? 'true' : undefined} href={`/notifications${query({ tab: value })}`} style={{ display: 'flex', alignItems: 'center', gap: 4, textDecoration: 'none' }}>{label} <span className="num">{n}</span></Link>;
  return (
    <>
      <Head title="การแจ้งเตือน" sub="แจ้งครั้งเดียว เมื่อยาเหลืออายุ 6 เดือน"><ReadAll disabled={!unread.length} /></Head>
      <section className="sec" aria-label="รายการแจ้งเตือน">
        <nav className="tabs" aria-label="กรองการแจ้งเตือน">{tab(!onlyNew, 'ทั้งหมด', all.length)}{tab(onlyNew, 'ยังไม่อ่าน', unread.length, 'new')}</nav>
        <Table min={800} cols={[['ยา', 30], ['วันที่แจ้ง', 15], ['วันหมดอายุ', 15], ['เหลือเวลา', 16], ['คงเหลือตอนนี้', 14, true], [<span key="o" className="sr">จัดการ</span>, 10, true]]}>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className={r.unread ? 'n' : 'mute'}><span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><span className={r.unread ? 'dot on' : 'dot'} /><span>{r.drug}{r.unread && <span className="sr"> ยังไม่อ่าน</span>}</span></span></td>
              <td>{thDate(r.at)}</td><td>{thDate(r.expiry)}</td><td><Left expiry={r.expiry} today={today} /></td><td className="r">{r.balance}<span className="u"> {r.unit}</span></td>
              <td className="r">{can(user.role, 'move') && <ReturnLink id={r.id} unread={r.unread} label={`คืนยา ${r.drug} หมดอายุ ${thDate(r.expiry)}`} />}</td>
            </tr>
          ))}
        </Table>
        {!list.length && <div className="empty">{onlyNew ? 'อ่านครบทุกรายการแล้ว' : 'ยังไม่มีการแจ้งเตือน'}</div>}
        <Pager page={page} total={list.length} unit="รายการ" href={(n) => query({ tab: onlyNew ? 'new' : undefined, page: n })} />
      </section>
    </>
  );
}
