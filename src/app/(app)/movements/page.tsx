import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/button';
import { DeleteButton } from '@/components/delete-button';
import { Filters } from '@/components/filters';
import { Icon } from '@/components/icons';
import { Head, PAGE_SIZE, Pager, Table } from '@/components/ui';
import { thDateTime } from '@/lib/dates';
import { allDrugs } from '@/lib/drugs';
import { shortName } from '@/lib/options';
import { badRange, ids, one, query, range, type Search } from '@/lib/params';
import { requireUser } from '@/lib/session';
import { listDocuments } from '@/lib/stock';

export const metadata: Metadata = { title: 'เบิก / คืนยา' };

export default async function Page({ searchParams }: { searchParams: Search }) {
  await requireUser('move');
  const p = await searchParams;
  const isIn = one(p.tab) !== 'return', kind = isIn ? 'ใบเบิก' : 'ใบคืน';
  // this list starts with every date
  const { from, to } = range({ from: p.from ?? '', to: p.to ?? '' }), drugIds = ids(p.drugs), bad = badRange(from, to);
  const [drugs, found] = await Promise.all([
    allDrugs(),
    bad ? { total: 0, page: 1, rows: [] } : listDocuments({ type: isIn ? 'WITHDRAW' : 'RETURN', from, to, drugIds, page: Number(one(p.page)), size: PAGE_SIZE }),
  ]);
  const state = { tab: isIn ? undefined : 'return', from: from || undefined, to: to || undefined, drugs: drugIds.join() || undefined };
  const back = query({ ...state, page: found.page > 1 ? found.page : undefined });
  const tab = (on: boolean, label: string, value?: string) => <Link className={on ? 'tab on' : 'tab'} aria-current={on ? 'true' : undefined} href={`/movements${query({ ...state, tab: value })}`} style={{ display: 'flex', alignItems: 'center', textDecoration: 'none' }}>{label}</Link>;
  return (
    <>
      <Head title="เบิก / คืนยา"><Button href="/movements/new?type=return"><Icon name="plus" size={18} width={2} />เพิ่มใบคืนยา</Button><Button theme="primary" href="/movements/new?type=withdraw"><Icon name="plus" size={18} width={2} />เพิ่มใบเบิกยา</Button></Head>
      <section className="sec" aria-label="รายการเอกสาร" style={{ gap: 24 }}>
        <nav className="tabs" aria-label="ประเภทเอกสาร">{tab(isIn, 'ใบเบิก')}{tab(!isIn, 'ใบคืน', 'return')}</nav>
        <Filters from={from} to={to} drugs={drugs} picked={drugIds} filtered={!!(from || to || drugIds.length)} />
        <Table min={820} cols={[['เลขที่เอกสาร', 21], ['วันที่', 22], ['ผู้บันทึก', 22], ['จำนวนยา', 14, true], [<span key="o" className="sr">จัดการ</span>, 21, true]]}>
          {found.rows.map((d) => (
            <tr key={d.id}>
              <td><Link className="full" href={`/movements/${d.no}${query({ back: back || undefined })}`}>{d.no}</Link></td>
              <td>{thDateTime(d.docAt)}</td><td className="mute">{shortName(d.user)}</td>
              <td className="r">{d.nDrugs}<span className="u"> รายการ</span></td><td className="r nw"><span className="ra"><Button theme="secondary" size="sm" href={`/movements/${d.no}${query({ back: back || undefined })}`} aria-label={`ดูรายละเอียด ${d.no}`}>ดูรายละเอียด</Button><DeleteButton kind="document" id={d.id} name={`${kind} ${d.no}`} text="ใบนี้จะไม่แสดงในรายการและรายงาน และยอดคงเหลือจะคำนวณใหม่โดยไม่นับใบนี้" /></span></td>
            </tr>
          ))}
        </Table>
        {!found.total && <div className="empty">{bad ? 'วันที่เริ่มต้องไม่เกินวันที่สิ้นสุด' : from || to || drugIds.length ? `ไม่พบ${kind}ตามตัวกรองนี้` : `ยังไม่มี${kind}`}</div>}
        <Pager page={found.page} total={found.total} unit="ใบ" href={(n) => query({ ...state, page: n })} />
      </section>
    </>
  );
}
