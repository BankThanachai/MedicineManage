import type { Metadata } from 'next';
import { thDate, todayIso } from '@/lib/dates';
import { byName, shortName } from '@/lib/options';
import { requireUser } from '@/lib/session';
import { stockItems } from '@/lib/stock';
import { CheckForm } from './check-form';

export const metadata: Metadata = { title: 'เช็ค stock วันนี้' };

export default async function Page() {
  const user = await requireUser('check');
  const items = (await stockItems()).sort((a, b) => byName(a.drug, b.drug) || a.expiry.localeCompare(b.expiry));
  return <CheckForm sub={`${thDate(todayIso())} · ผู้เช็ค ${shortName(user)}`} items={items.map((i) => ({ id: i.id, drug: i.drug, unit: i.unit, expiry: i.expiry, system: i.balance }))} />;
}
