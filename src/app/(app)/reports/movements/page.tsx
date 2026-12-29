import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/button';
import { ExportButtons } from '@/components/export-buttons';
import { Filters } from '@/components/filters';
import { Head, Pager, slicePage, Stat, Table } from '@/components/ui';
import { periodText } from '@/lib/dates';
import { allDrugs } from '@/lib/drugs';
import { can, minus, signed } from '@/lib/options';
import { badRange, ids, one, query, range, type Search } from '@/lib/params';
import { requireUser } from '@/lib/session';
import { movementSums, totals } from '@/lib/stock';

export const metadata: Metadata = { title: 'รายงานเบิก-คืน' };
const tone = (n: number) => (n < 0 ? 'neg' : 'pos');

export default async function Page({ searchParams }: { searchParams: Search }) {
  const user = await requireUser('reports'), p = await searchParams;
  const { from, to } = range(p), drugIds = ids(p.drugs), bad = badRange(from, to), standard = range({});
  const [drugs, sums] = await Promise.all([allDrugs(), bad ? [] : movementSums({ from, to, drugIds })]);
  const t = totals(sums), { page, rows } = slicePage(sums, Number(one(p.page)));
  const state = { from, to, drugs: drugIds.join() || undefined };
  const back = query({ ...state, page: page > 1 ? page : undefined });
  return (
    <>
      <Head title="รายงานเบิก-คืน" sub={bad ? 'เลือกช่วงวันที่ใหม่' : periodText(from, to)}>{can(user.role, 'export') && !bad && <ExportButtons href={`/api/export/movements${query(state)}`} />}</Head>
      <Filters from={from} to={to} drugs={drugs} picked={drugIds} filtered={from !== standard.from || to !== standard.to || drugIds.length > 0} />
      <div className="stats"><Stat label="เบิกรวม (หน่วย)" value={t.inQ} /><Stat label="คืนรวม (หน่วย)" value={t.outQ} /><Stat label="ปรับยอดรวม (หน่วย)" value={signed(t.adj)} tone={t.adj < 0 ? 'bad' : ''} /><Stat label="สุทธิ (เบิก − คืน ± ปรับยอด)" value={minus(t.net)} tone={t.net < 0 ? 'bad' : ''} /></div>
      <section className="sec" aria-labelledby="sum-h">
        <h2 id="sum-h">ยอดต่อยา</h2>
        <Table cols={[['ยา', 34], ['เบิกรวม', 13, true], ['คืนรวม', 13, true], ['ปรับยอด', 13, true], ['สุทธิ', 13, true], [<span key="o" className="sr">จัดการ</span>, 14, true]]}>
          {rows.map((s) => (
            <tr key={s.drugId}>
              <td><Link className="full" href={`/reports/movements/${s.drugId}${query({ from, to, back })}`}>{s.drug}<span className="u"> {s.unit}</span></Link></td>
              <td className="r">{s.inQ}</td><td className="r">{s.outQ}</td><td className="r"><span className={tone(s.adj)}>{signed(s.adj)}</span></td><td className="r"><span className={tone(s.net)}>{minus(s.net)}</span></td><td className="r nw"><span className="ra"><Button theme="secondary" size="sm" href={`/reports/movements/${s.drugId}${query({ from, to, back })}`} aria-label={`ดูรายละเอียด ${s.drug}`}>ดูรายละเอียด</Button></span></td>
            </tr>
          ))}
        </Table>
        {!sums.length && <div className="empty">{bad ? 'วันที่เริ่มต้องไม่เกินวันที่สิ้นสุด' : 'ไม่มีรายการเบิก คืน หรือปรับยอดตามตัวกรองนี้'}</div>}
        <Pager page={page} total={sums.length} unit="ยา" href={(n) => query({ ...state, page: n })} />
      </section>
    </>
  );
}
