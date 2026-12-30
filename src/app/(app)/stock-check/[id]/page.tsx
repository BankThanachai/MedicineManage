import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Button } from '@/components/button';
import { CheckTable, type CheckLot } from '@/components/check-table';
import { DeleteButton } from '@/components/delete-button';
import { Icon } from '@/components/icons';
import { Head, Pager, slicePage, Stat } from '@/components/ui';
import { deltas } from '@/lib/checks';
import { isShort, type Group } from '@/lib/compare';
import { fromDbDate, thDateTime } from '@/lib/dates';
import { db } from '@/lib/db';
import { byName, drugName, shortName, signed } from '@/lib/options';
import { ids, one, query, type Search } from '@/lib/params';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: 'ผลเช็ค stock' };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  await requireUser('check');
  const [id] = ids((await params).id), p = await searchParams;
  const check = id ? await db.stockCheck.findUnique({ where: { id, deletedAt: null }, include: { user: true, drugs: { include: { drug: true } }, lines: { include: { stockItem: { include: { drug: true } } } } } }) : null;
  if (!check) notFound();
  const near = (older: boolean) => db.stockCheck.findFirst({ where: { deletedAt: null, at: older ? { lt: check.at } : { gt: check.at } }, orderBy: { at: older ? 'desc' : 'asc' }, select: { id: true } });
  const [prev, next] = await Promise.all([near(true), near(false)]);
  // every drug that had a required amount that day, and every drug that was counted
  const drugs = new Map([...check.drugs.map((d) => d.drug), ...check.lines.map((l) => l.stockItem.drug)].map((d) => [d.id, d]));
  const groups: Group<CheckLot>[] = [...drugs.values()]
    .map((d) => ({
      drugId: d.id, drug: drugName(d), unit: d.unit, required: check.drugs.find((x) => x.drugId === d.id)?.required ?? null,
      lots: check.lines.filter((l) => l.stockItem.drugId === d.id).map((l) => ({ key: l.stockItemId, expiry: fromDbDate(l.stockItem.expiry), system: l.system, counted: l.counted, why: l.reason })).sort((a, b) => a.expiry.localeCompare(b.expiry)),
    }))
    .sort((a, b) => byName(a.drug, b.drug));
  const short = groups.filter(isShort), off = groups.filter((g) => g.lots.some((l) => l.counted !== l.system)), sum = deltas(check.lines);
  const tab = one(p.tab), list = tab === 'short' ? short : tab === 'off' ? off : groups, { page, rows } = slicePage(list, Number(one(p.page)));
  const step = (to: { id: number } | null, child: React.ReactNode) => (to ? <Button href={`/stock-check/${to.id}`}>{child}</Button> : <Button disabled>{child}</Button>);
  const link = (label: string, n: number, value?: string) => { const on = list === (value === 'short' ? short : value === 'off' ? off : groups); return <Link className={on ? 'tab on' : 'tab'} aria-current={on ? 'true' : undefined} href={`/stock-check/${id}${query({ tab: value })}`} scroll={false} style={{ display: 'flex', alignItems: 'center', gap: 4, textDecoration: 'none' }}>{label} <span className="num">{n}</span></Link>; };
  return (
    <>
      <Head title={`ผลเช็ค stock ${thDateTime(check.at)}`} sub={`ผู้เช็ค ${shortName(check.user)}`} back={['/stock-check', 'เช็ค stock']}>
        {step(prev, <><Icon name="left" size={16} />ครั้งก่อนหน้า</>)}{step(next, <>ครั้งถัดไป<Icon name="right" size={16} /></>)}<DeleteButton kind="stockCheck" id={check.id} name={`ผลเช็ค ${thDateTime(check.at)}`} text="ผลเช็คครั้งนี้จะไม่แสดงในประวัติ และยอดที่ปรับจากการเช็คครั้งนี้จะถูกยกเลิก" back="" />
      </Head>
      <div className="stats"><Stat label="นับทั้งหมด" value={check.lines.length} unit="รายการ" /><Stat label="ไม่ครบที่ต้องมี" value={check.drugs.length ? short.length : '–'} unit="ยา" tone={short.length ? 'bad' : ''} /><Stat label="ขาดจากระบบ" value={signed(sum.short)} unit="หน่วย" tone={sum.short < 0 ? 'bad' : ''} /><Stat label="เกินจากระบบ" value={signed(sum.over)} unit="หน่วย" /></div>
      <section className="sec" aria-label="รายการที่นับ">
        <nav className="tabs" aria-label="กรองรายการ">{link('ทั้งหมด', groups.length)}{link('ไม่ครบที่ต้องมี', short.length, 'short')}{link('ไม่ตรงระบบ', off.length, 'off')}</nav>
        <CheckTable groups={rows} />
        {!list.length && <div className="empty">{tab === 'short' ? 'ไม่มียาที่ขาดจากที่ต้องมี' : 'นับได้ตรงกับระบบทุกรายการ'}</div>}
        <Pager page={page} total={list.length} unit="ยา" href={(n) => query({ tab: list === groups ? undefined : tab, page: n })} />
      </section>
    </>
  );
}
