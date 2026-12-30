import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/button';
import { DeleteButton } from '@/components/delete-button';
import { Icon } from '@/components/icons';
import { Head, PAGE_SIZE, Pager, Stat, Table } from '@/components/ui';
import { checkedToday, deltas, recentDeltas, shortDrugs } from '@/lib/checks';
import { thDate, thDateTime, todayIso } from '@/lib/dates';
import { db } from '@/lib/db';
import { shortName, signed } from '@/lib/options';
import { one, query, type Search } from '@/lib/params';
import { requireUser } from '@/lib/session';
import { clampPage } from '@/lib/stock';

export const metadata: Metadata = { title: 'เช็ค stock' };

export default async function Page({ searchParams }: { searchParams: Search }) {
  await requireUser('check');
  const today = todayIso(), total = await db.stockCheck.count({ where: { deletedAt: null } }), page = clampPage(Number(one((await searchParams).page)), total, PAGE_SIZE);
  const [done, week, checks] = await Promise.all([
    checkedToday(today), recentDeltas(today, 7),
    db.stockCheck.findMany({ where: { deletedAt: null }, orderBy: [{ at: 'desc' }, { id: 'desc' }], skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE, include: { user: true, drugs: true, lines: { include: { stockItem: { select: { drugId: true } } } } } }),
  ]);
  return (
    <>
      <Head title="เช็ค stock" sub="นับยาจริงทุกวัน แล้วปรับยอดในระบบให้ตรง"><Button theme="primary" href="/stock-check/new"><Icon name="plus" size={18} width={2} />เช็ค stock วันนี้</Button></Head>
      <div className="stats">
        <div className="stat"><div className="k">วันนี้ {thDate(today)}</div><div style={{ marginTop: 10, fontSize: 22, fontWeight: 600, color: done ? 'var(--ok)' : 'var(--warn)' }}>{done ? 'เช็คแล้ว' : 'ยังไม่ได้เช็ค'}</div></div>
        <Stat label="ยาขาด 7 วันล่าสุด" value={signed(week.short)} unit="หน่วย" tone={week.short < 0 ? 'bad' : ''} />
        <Stat label="ยาเกิน 7 วันล่าสุด" value={signed(week.over)} unit="หน่วย" />
      </div>
      <section className="sec" aria-labelledby="sc-h">
        <h2 id="sc-h">ประวัติการเช็ค</h2>
        <Table min={1040} cols={[['วันที่เช็ค', 17], ['ผู้เช็ค', 15], ['นับ (รายการ)', 10, true], ['ไม่ครบที่ต้องมี (ยา)', 13, true], ['ขาด', 7, true], ['เกิน', 7, true], ['ผลเช็ค', 12], [<span key="o" className="sr">จัดการ</span>, 19, true]]}>
          {checks.map((c) => {
            const d = deltas(c.lines), short = shortDrugs(c.drugs, c.lines);
            return (
              <tr key={c.id}>
                <td><Link className="full" href={`/stock-check/${c.id}`}>{thDateTime(c.at)}</Link></td><td className="mute">{shortName(c.user)}</td><td className="r">{c.lines.length}</td><td className="r">{c.drugs.length ? <span className={short ? 'neg' : undefined}>{short}</span> : '–'}</td>
                <td className="r"><span className={d.short < 0 ? 'neg' : undefined}>{signed(d.short)}</span></td><td className="r">{signed(d.over)}</td>
                <td><span className={d.off ? 'st warn' : 'st ok'}>{d.off ? `ไม่ตรงระบบ ${d.off}` : 'ตรงระบบ'}</span></td><td className="r nw"><span className="ra"><Button theme="secondary" size="sm" href={`/stock-check/${c.id}`} aria-label={`ดูรายละเอียดผลเช็ค ${thDateTime(c.at)}`}>ดูรายละเอียด</Button><DeleteButton kind="stockCheck" id={c.id} name={`ผลเช็ค ${thDateTime(c.at)}`} text="ผลเช็คครั้งนี้จะไม่แสดงในประวัติ และยอดที่ปรับจากการเช็คครั้งนี้จะถูกยกเลิก" /></span></td>
              </tr>
            );
          })}
        </Table>
        {!total && <div className="empty">ยังไม่เคยเช็ค stock</div>}
        <Pager page={page} total={total} unit="ครั้ง" href={(n) => query({ page: n })} />
      </section>
    </>
  );
}
