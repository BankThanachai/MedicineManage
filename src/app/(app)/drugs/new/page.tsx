import type { Metadata } from 'next';
import { db } from '@/lib/db';
import { can } from '@/lib/options';
import { requireUser } from '@/lib/session';
import { DrugForm } from '../drug-form';

export const metadata: Metadata = { title: 'เพิ่มยาใหม่' };

export default async function Page() {
  const user = await requireUser('drugs');
  const taken = (await db.drug.findMany({ where: { deletedAt: null }, select: { nameKey: true } })).flatMap((d) => d.nameKey ?? []);
  return <DrugForm taken={taken} canMove={can(user.role, 'move')} />;
}
