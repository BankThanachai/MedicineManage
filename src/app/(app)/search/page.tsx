import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Button } from '@/components/button';
import { Head, Table } from '@/components/ui';
import { thDateTime } from '@/lib/dates';
import { db } from '@/lib/db';
import { can } from '@/lib/options';
import { one, query, type Search } from '@/lib/params';
import { requireUser } from '@/lib/session';
import { stockItems } from '@/lib/stock';
import { allDrugs } from '@/lib/drugs';

export const metadata: Metadata = { title: 'ผลค้นหา' };

export default async function Page({ searchParams }: { searchParams: Search }) {
  const user = await requireUser(), q = one((await searchParams).q).trim().slice(0, 100);
  if (!q) redirect('/');
  const docs = can(user.role, 'move') ? await db.document.findMany({ where: { deletedAt: null, no: { contains: q, mode: 'insensitive' } }, orderBy: { docAt: 'desc' }, take: 20 }) : [];
  if (docs.length === 1 && docs[0].no.toLowerCase() === q.toLowerCase()) redirect(`/movements/${docs[0].no}`);
  const [all, items] = await Promise.all([allDrugs(), stockItems()]);
  const drugs = all.filter((d) => d.name.toLowerCase().includes(q.toLowerCase())).slice(0, 20);
  const drugHref = (d: { id: number; name: string }) => (can(user.role, 'reports') ? `/reports/movements/${d.id}${query({ from: '', to: '' })}` : `/drugs${query({ q: d.name })}`);
  return (
    <>
      <Head title="ผลค้นหา" sub={`“${q}”`} />
      {drugs.length > 0 && <section className="sec" aria-labelledby="s-d"><h2 id="s-d">ยา</h2><Table min={480} cols={[['ยา', 50], ['คงเหลือ', 25, true], [<span key="o" className="sr">จัดการ</span>, 25, true]]}>{drugs.map((d) => <tr key={d.id}><td className="n"><Link className="full" href={drugHref(d)}>{d.name}</Link></td><td className="r">{items.filter((i) => i.drugId === d.id).reduce((t, i) => t + i.balance, 0)}<span className="u"> {d.unit}</span></td><td className="r nw"><span className="ra"><Button theme="secondary" size="sm" href={drugHref(d)} aria-label={`ดูรายละเอียด ${d.name}`}>ดูรายละเอียด</Button></span></td></tr>)}</Table></section>}
      {docs.length > 0 && <section className="sec" aria-labelledby="s-m"><h2 id="s-m">ใบเบิก / ใบคืน</h2><Table min={480} cols={[['เลขที่เอกสาร', 40], ['วันที่', 35], [<span key="o" className="sr">จัดการ</span>, 25, true]]}>{docs.map((d) => <tr key={d.id}><td><Link className="full" href={`/movements/${d.no}`}>{d.no}</Link></td><td>{thDateTime(d.docAt)}</td><td className="r nw"><span className="ra"><Button theme="secondary" size="sm" href={`/movements/${d.no}`} aria-label={`ดูรายละเอียด ${d.no}`}>ดูรายละเอียด</Button></span></td></tr>)}</Table></section>}
      {!drugs.length && !docs.length && <div className="empty">ไม่พบยาหรือเอกสารที่ค้นหา</div>}
    </>
  );
}
