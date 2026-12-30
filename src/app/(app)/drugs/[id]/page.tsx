import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { ids } from '@/lib/params';
import { requireUser } from '@/lib/session';
import { drugInUse } from '@/lib/stock';
import { DrugForm } from '../drug-form';

export const metadata: Metadata = { title: 'รายละเอียดยา' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireUser('drugs');
  const [id] = ids((await params).id);
  const drug = id ? await db.drug.findUnique({ where: { id, deletedAt: null } }) : null;
  if (!drug) notFound();
  const taken = (await db.drug.findMany({ where: { id: { not: id }, deletedAt: null }, select: { nameKey: true } })).flatMap((d) => d.nameKey ?? []);
  return <DrugForm drug={{ id, generic: drug.generic, strength: drug.strength, form: drug.form, unit: drug.unit, required: String(drug.required ?? '') }} taken={taken} unitLocked={await drugInUse(id)} canMove={false} />;
}
