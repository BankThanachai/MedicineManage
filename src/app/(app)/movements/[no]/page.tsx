import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DeleteButton } from '@/components/delete-button';
import { Head, Table } from '@/components/ui';
import { thDate, thDateTime } from '@/lib/dates';
import { shortName } from '@/lib/options';
import { one, type Search } from '@/lib/params';
import { requireUser } from '@/lib/session';
import { findDocument } from '@/lib/stock';

type Props = { params: Promise<{ no: string }>; searchParams: Search };
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({ title: decodeURIComponent((await params).no) });

export default async function Page({ params, searchParams }: Props) {
  await requireUser('move');
  const doc = await findDocument(decodeURIComponent((await params).no));
  if (!doc) notFound();
  const isIn = doc.type === 'WITHDRAW';
  const back = one((await searchParams).back) || (isIn ? '' : '?tab=return');
  const facts = [[isIn ? 'วันที่เบิก' : 'วันที่คืน', thDateTime(doc.docAt)], [isIn ? 'เบิกจาก' : 'คืนไปที่', doc.place], ['ผู้บันทึก', shortName(doc.user)], ['หมายเหตุ', doc.note || '–']];
  return (
    <>
      <Head title={`${isIn ? 'ใบเบิก' : 'ใบคืน'} ${doc.no}`} back={[`/movements${back.startsWith('?') ? back : ''}`, 'เบิก / คืนยา']}><DeleteButton kind="document" id={doc.id} name={`${isIn ? 'ใบเบิก' : 'ใบคืน'} ${doc.no}`} text="ใบนี้จะไม่แสดงในรายการและรายงาน และยอดคงเหลือจะคำนวณใหม่โดยไม่นับใบนี้" back={back} /></Head>
      <dl className="kv">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="num" style={{ overflowWrap: 'anywhere' }}>{v}</dd></div>)}</dl>
      <section className="sec" aria-labelledby="it-h">
        <div className="row"><h2 id="it-h">รายการยา</h2><span className="small num">{new Set(doc.items.map((i) => i.drug)).size} รายการ · รวม {doc.items.reduce((t, i) => t + i.qty, 0)} หน่วย</span></div>
        <Table min={600} cols={[['ยา', 50], ['วันหมดอายุ', 28], ['จำนวน', 22, true]]}>
          {doc.items.map((r) => <tr key={r.id}><td className="n">{r.drug}</td><td>{thDate(r.expiry)}</td><td className="r">{r.qty}<span className="u"> {r.unit}</span></td></tr>)}
        </Table>
      </section>
    </>
  );
}
