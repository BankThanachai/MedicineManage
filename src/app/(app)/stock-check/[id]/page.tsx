import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Button } from '@/components/button';
import { DeleteButton } from '@/components/delete-button';
import { Icon } from '@/components/icons';
import { Head, Pager, slicePage, Stat, Table } from '@/components/ui';
import { deltas } from '@/lib/checks';
import { fromDbDate, thDate, thDateTime } from '@/lib/dates';
import { db } from '@/lib/db';
import { byName, drugName, shortName, signed } from '@/lib/options';
import { ids, one, query, type Search } from '@/lib/params';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: 'ผลเช็ค stock' };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  await requireUser('check');
  const [id] = ids((await params).id), p = await searchParams;
  const check = id ? await db.stockCheck.findUnique({ where: { id, deletedAt: null }, include: { user: true, lines: { include: { stockItem: { include: { drug: true } } } } } }) : null;
  if (!check) notFound();
  const near = (older: boolean) => db.stockCheck.findFirst({ where: { deletedAt: null, at: older ? { lt: check.at } : { gt: check.at } }, orderBy: { at: older ? 'desc' : 'asc' }, select: { id: true } });
  const [prev, next] = await Promise.all([near(true), near(false)]);
  const all = check.lines
    .map((l) => ({ key: l.stockItemId, drug: drugName(l.stockItem.drug), unit: l.stockItem.drug.unit, expiry: fromDbDate(l.stockItem.expiry), system: l.system, counted: l.counted, diff: l.counted - l.system, reason: l.reason }))
    .sort((a, b) => byName(a.drug, b.drug) || a.expiry.localeCompare(b.expiry));
  const off = all.filter((r) => r.diff), sum = deltas(check.lines), showAll = one(p.tab) === 'all';
  const list = showAll ? all : off, { page, rows } = slicePage(list, Number(one(p.page)));
  const step = (to: { id: number } | null, child: React.ReactNode) => (to ? <Button href={`/stock-check/${to.id}`}>{child}</Button> : <Button disabled>{child}</Button>);
  const tab = (on: boolean, label: string, n: number, value?: string) => <Link className={on ? 'tab on' : 'tab'} aria-current={on ? 'true' : undefined} href={`/stock-check/${id}${query({ tab: value })}`} scroll={false} style={{ display: 'flex', alignItems: 'center', gap: 4, textDecoration: 'none' }}>{label} <span className="num">{n}</span></Link>;
  return (
    <>
      <Head title={`ผลเช็ค stock ${thDateTime(check.at)}`} sub={`ผู้เช็ค ${shortName(check.user)}`} back={['/stock-check', 'เช็ค stock']}>
        {step(prev, <><Icon name="left" size={16} />ครั้งก่อนหน้า</>)}{step(next, <>ครั้งถัดไป<Icon name="right" size={16} /></>)}<DeleteButton kind="stockCheck" id={check.id} name={`ผลเช็ค ${thDateTime(check.at)}`} text="ผลเช็คครั้งนี้จะไม่แสดงในประวัติ และยอดที่ปรับจากการเช็คครั้งนี้จะถูกยกเลิก" back="" />
      </Head>
      <div className="stats"><Stat label="นับทั้งหมด" value={all.length} unit="รายการ" /><Stat label="ไม่ตรง" value={off.length} unit="รายการ" /><Stat label="ขาด" value={signed(sum.short)} unit="หน่วย" tone={sum.short < 0 ? 'bad' : ''} /><Stat label="เกิน" value={signed(sum.over)} unit="หน่วย" /></div>
      <section className="sec" aria-label="รายการที่นับ">
        <nav className="tabs" aria-label="กรองรายการ">{tab(!showAll, 'ไม่ตรง', off.length)}{tab(showAll, 'ทั้งหมด', all.length, 'all')}</nav>
        <Table min={760} cols={[['ยา', 29], ['วันหมดอายุ', 16], ['ในระบบ', 13, true], ['นับได้จริง', 13, true], ['ต่าง', 11, true], ['สาเหตุ', 18]]}>
          {rows.map((r) => (
            <tr key={r.key}>
              <td className="n">{r.drug}</td><td>{thDate(r.expiry)}</td><td className="r">{r.system}<span className="u"> {r.unit}</span></td><td className="r">{r.counted}<span className="u"> {r.unit}</span></td>
              <td className="r"><span className={r.diff < 0 ? 'neg' : r.diff > 0 ? 'pos' : 'even'}>{r.diff ? signed(r.diff) : 'ตรง'}</span></td><td className="mute">{r.reason}</td>
            </tr>
          ))}
        </Table>
        {!list.length && <div className="empty">นับได้ตรงกับระบบทุกรายการ</div>}
        <Pager page={page} total={list.length} unit="รายการ" href={(n) => query({ tab: showAll ? 'all' : undefined, page: n })} />
      </section>
    </>
  );
}
