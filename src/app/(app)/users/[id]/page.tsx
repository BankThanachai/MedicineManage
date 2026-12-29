import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { ids } from '@/lib/params';
import { requireUser } from '@/lib/session';
import { ActiveButton } from '../user-actions';
import { UserForm } from '../user-form';

export const metadata: Metadata = { title: 'แก้ไขผู้ใช้' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireUser('users'), [id] = ids((await params).id);
  const u = id ? await db.user.findUnique({ where: { id } }) : null;
  if (!u) notFound();
  // only the fields the form needs: the password hash must not reach the browser
  return <UserForm user={{ id, username: u.username, prefix: u.prefix, firstName: u.firstName, lastName: u.lastName, position: u.position, ward: u.ward, role: u.role }}>{id !== me.id && <ActiveButton id={id} active={u.active} />}</UserForm>;
}
