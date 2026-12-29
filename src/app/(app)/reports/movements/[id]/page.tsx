import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ExportButtons } from '@/components/export-buttons';
import { Filters } from '@/components/filters';
import { Head, Pager, slicePage, Stat, Table } from '@/components/ui';
import { periodText, thDate, thDateTime } from '@/lib/dates';
import { db } from '@/lib/db';
import { can, drugName, minus, shortName, signed } from '@/lib/options';
import { badRange, ids, kindOf, one, query, range, type Search } from '@/lib/params';
import { requireUser } from '@/lib/session';
import { KIND_NAME, transactions } from '@/lib/stock';

export const metadata: Metadata = { title: 'รายงานเบิก-คืน' };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  const user = await requireUser('reports'), p = await searchParams, [id] = ids((await params).id);
  const drug = id ? await db.drug.findUnique({ where: { id, deletedAt: null } }) : null;
  if (!drug) notFound();
  const { from, to } = range(p), kind = kindOf(p.type), bad = badRange(from, to), back = one(p.back), standard = range({});
  const all = bad ? [] : await transactions({ from, to, drugIds: [id], kind });
  const sum = (k: string) => all.filter((e) => e.kind === k).reduce((t, e) => t + e.qty, 0);
  const inQ = sum('WITHDRAW'), outQ = -sum('RETURN') || 0, adj = sum('ADJUST'), net = inQ - outQ + adj;
  const { page, rows } = slicePage(all, Number(one(p.page)));
  const state = { from, to, type: kind };
  return (
    <>
      <Head title={drugName(drug)} sub={bad ? 'เลือกช่วงวันที่ใหม่' : periodText(from, to)} back={[`/reports/movements${back.startsWith('?') ? back : ''}`, 'รายงานเบิก-คืน']}>{can(user.role, 'export') && !bad && <ExportButtons href={`/api/export/drug${query({ ...state, id })}`} />}</Head>
      <Filters from={from} to={to} type={kind ?? ''} filtered={from !== standard.from || to !== standard.to || !!kind} />
      <div className="stats"><Stat label={`เบิกรวม (${drug.unit})`} value={inQ} /><Stat label={`คืนรวม (${drug.unit})`} value={outQ} /><Stat label={`ปรับยอดรวม (${drug.unit})`} value={signed(adj)} tone={adj < 0 ? 'bad' : ''} /><Stat label="สุทธิ (เบิก − คืน ± ปรับยอด)" value={minus(net)} tone={net < 0 ? 'bad' : ''} /></div>
      <section className="sec" aria-label="transaction ของยา">
        <Table min={760} cols={[['วันที่ / เวลา', 18], ['เลขที่ / ที่มา', 22], ['ประเภท', 13], ['วันหมดอายุ', 15], ['จำนวน', 12, true], ['ผู้บันทึก', 20]]}>
          {rows.map((e) => (
            <tr key={e.id}>
              <td>{thDateTime(e.at)}</td><td>{e.docNo ?? 'เช็ค stock'}{e.reason && <small>{e.reason}</small>}</td><td>{KIND_NAME[e.kind]}</td><td>{thDate(e.expiry)}</td>
              <td className="r"><span className={e.qty < 0 ? 'neg' : 'pos'}>{signed(e.qty)}</span></td><td className="mute">{shortName(e.user)}</td>
            </tr>
          ))}
        </Table>
        {!all.length && <div className="empty">{bad ? 'วันที่เริ่มต้องไม่เกินวันที่สิ้นสุด' : 'ไม่มีรายการเบิก คืน หรือปรับยอดตามตัวกรองนี้'}</div>}
        <Pager page={page} total={all.length} unit="รายการ" href={(n) => query({ ...state, back: back || undefined, page: n })} />
      </section>
    </>
  );
}
