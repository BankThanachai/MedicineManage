import type { Metadata } from 'next';
import { allDrugs } from '@/lib/drugs';
import { todayIso } from '@/lib/dates';
import { shortName } from '@/lib/options';
import { ids, one, type Search } from '@/lib/params';
import { requireUser } from '@/lib/session';
import { stockItems } from '@/lib/stock';
import { DocForm } from './doc-form';

export const metadata: Metadata = { title: 'เพิ่มใบเบิกยา / ใบคืนยา' };

export default async function Page({ searchParams }: { searchParams: Search }) {
  const user = await requireUser('move');
  const p = await searchParams;
  const isIn = one(p.type) !== 'return';
  const [drugs, items] = await Promise.all([allDrugs(), stockItems()]);
  const list = drugs.map((d) => ({ ...d, items: items.filter((i) => i.drugId === d.id).map((i) => ({ id: i.id, expiry: i.expiry, balance: i.balance })) }));
  const preset = isIn ? undefined : items.find((i) => i.id === ids(p.item)[0]);
  // keyed by the address, not by the stock: a return down to 0 must not reset the form that just saved it
  return <DocForm key={`${isIn}-${one(p.item)}`} isIn={isIn} by={shortName(user)} today={todayIso()} drugs={isIn ? list : list.filter((d) => d.items.length)} preset={preset && { drugId: preset.drugId, expiry: preset.expiry, balance: preset.balance }} />;
}
