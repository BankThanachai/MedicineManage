import type { Metadata } from 'next';
import Link from 'next/link';
import { StockTable } from './stock-table';
import { ExportButtons } from '@/components/export-buttons';
import { Head, Stat } from '@/components/ui';
import { thDate, todayIso } from '@/lib/dates';
import { isNear } from '@/lib/expiry';
import { byName, can } from '@/lib/options';
import { one, query, type Search } from '@/lib/params';
import { requireUser } from '@/lib/session';
import { stockItems } from '@/lib/stock';

export const metadata: Metadata = { title: 'ยอดคงเหลือ' };

export default async function Page({ searchParams }: { searchParams: Search }) {
  const user = await requireUser('reports'), today = todayIso(), onlyNear = one((await searchParams).show) === 'near';
  const items = (await stockItems()).sort((a, b) => byName(a.drug, b.drug) || a.expiry.localeCompare(b.expiry)), near = items.filter((i) => isNear(i.expiry, today));
  const tab = (on: boolean, label: string, value?: string) => <Link className={on ? 'tab on' : 'tab'} aria-current={on ? 'true' : undefined} href={`/reports/stock${query({ show: value })}`} scroll={false} style={{ display: 'flex', alignItems: 'center', textDecoration: 'none' }}>{label}</Link>;
  return (
    <>
      <Head title="ยอดคงเหลือ" sub={`แยกตามวันหมดอายุ · ณ ${thDate(today)}`}>{can(user.role, 'export') && <ExportButtons href={`/api/export/stock${query({ show: onlyNear ? 'near' : undefined })}`} />}</Head>
      <div className="stats"><Stat label="คงเหลือรวม" value={items.reduce((t, i) => t + i.balance, 0)} unit="หน่วย" /><Stat label="แยกตามวันหมดอายุ" value={items.length} unit="รายการ" /><Stat label="เหลืออายุไม่เกิน 6 เดือน" value={near.length} unit="รายการ" tone={near.length ? 'warn' : ''} /></div>
      <section className="sec" aria-label="ยอดคงเหลือรายยา">
        <StockTable key={String(onlyNear)} items={onlyNear ? near : items} today={today} tabs={<nav className="tabs" aria-label="กรองตามระยะหมดอายุ" style={{ border: 0 }}>{tab(!onlyNear, 'ทั้งหมด')}{tab(onlyNear, 'ไม่เกิน 6 เดือน', 'near')}</nav>} />
      </section>
    </>
  );
}
