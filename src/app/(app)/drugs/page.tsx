import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/button';
import { DeleteButton } from '@/components/delete-button';
import { SearchBox } from '@/components/filters';
import { Icon } from '@/components/icons';
import { Head, Left, Pager, slicePage, Table } from '@/components/ui';
import { thDate, todayIso } from '@/lib/dates';
import { allDrugs } from '@/lib/drugs';
import { can } from '@/lib/options';
import { one, query, type Search } from '@/lib/params';
import { requireUser } from '@/lib/session';
import { stockItems } from '@/lib/stock';

export const metadata: Metadata = { title: 'รายการยา' };

export default async function Page({ searchParams }: { searchParams: Search }) {
  const user = await requireUser();
  const p = await searchParams, q = one(p.q), today = todayIso();
  const [drugs, items] = await Promise.all([allDrugs(), stockItems()]);
  const found = drugs
    .filter((d) => d.name.toLowerCase().includes(q.trim().toLowerCase()))
    .map((d) => { const mine = items.filter((i) => i.drugId === d.id); return { ...d, balance: mine.reduce((t, i) => t + i.balance, 0), expiry: mine[0]?.expiry }; });
  const { page, rows } = slicePage(found, Number(one(p.page)));
  const edit = can(user.role, 'drugs');
  return (
    <>
      <Head title="รายการยา" sub={`${drugs.length} รายการ`}>{edit && <Button theme="primary" href="/drugs/new"><Icon name="plus" size={18} width={2} />เพิ่มยาใหม่</Button>}</Head>
      <section className="sec" aria-label="ตารางรายการยา">
        <SearchBox label="ค้นหายา" placeholder="ค้นหาชื่อยา…" value={q} />
        <Table cols={[['ยา', 25], ['รูปแบบ', 10], ['ต้องมี', 11, true], ['คงเหลือ', 11, true], ['หมดอายุเร็วสุด', 13], ['สถานะ', 14], ...(edit ? [[<span key="o" className="sr">จัดการ</span>, 17, true] as [React.ReactNode, number, boolean]] : [])]} min={edit ? 980 : 780}>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="n">{edit ? <Link className="full" href={`/drugs/${r.id}`} >{r.name}</Link> : r.name}</td>
              <td className="mute">{r.form}</td>
              <td className="r">{r.required ? <>{r.required}<span className="u"> {r.unit}</span></> : <span className="none">ยังไม่ได้ตั้ง</span>}</td>
              <td className="r">{r.balance}<span className="u"> {r.unit}</span></td>
              <td>{r.expiry ? thDate(r.expiry) : '–'}</td>
              <td>{r.expiry ? <Left expiry={r.expiry} today={today} /> : <span className="none">ไม่มีในคลัง</span>}</td>
              {edit && <td className="r nw"><span className="ra"><Button theme="secondary" size="sm" href={`/drugs/${r.id}`} aria-label={`ดูรายละเอียด ${r.name}`}>ดูรายละเอียด</Button><DeleteButton kind="drug" id={r.id} name={r.name} text="ยานี้จะไม่แสดงในรายการยาและเลือกในใบเบิกไม่ได้อีก" /></span></td>}
            </tr>
          ))}
        </Table>
        {!rows.length && <div className="empty">{drugs.length ? 'ไม่พบยาที่ค้นหา ลองคำอื่น' : 'ยังไม่มียาในระบบ'}{edit && ' หรือกด “เพิ่มยาใหม่”'}</div>}
        <Pager page={page} total={found.length} unit="รายการ" href={(n) => query({ q: q || undefined, page: n })} />
      </section>
    </>
  );
}
