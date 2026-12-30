import type { Metadata } from 'next';
import type { Group } from '@/lib/compare';
import { thDate, todayIso } from '@/lib/dates';
import { allDrugs } from '@/lib/drugs';
import { shortName } from '@/lib/options';
import { requireUser } from '@/lib/session';
import { stockItems } from '@/lib/stock';
import { CheckForm } from './check-form';

export const metadata: Metadata = { title: 'เช็ค stock วันนี้' };

export default async function Page() {
  const user = await requireUser('check');
  const [drugs, items] = await Promise.all([allDrugs(), stockItems()]); // both sorted: drugs by name, items by expiry date
  // a drug with none left is listed too when the ward must have some
  const groups: Group[] = drugs
    .map((d) => ({ drugId: d.id, drug: d.name, unit: d.unit, required: d.required, lots: items.filter((i) => i.drugId === d.id).map((i) => ({ key: i.id, expiry: i.expiry, system: i.balance, counted: null })) }))
    .filter((g) => g.lots.length || g.required !== null);
  return <CheckForm sub={`${thDate(todayIso())} · ผู้เช็ค ${shortName(user)}`} groups={groups} />;
}
