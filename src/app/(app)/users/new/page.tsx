import type { Metadata } from 'next';
import { db } from '@/lib/db';
import { newPassword } from '@/lib/password';
import { requireUser } from '@/lib/session';
import { UserForm } from '../user-form';

export const metadata: Metadata = { title: 'เพิ่มผู้ใช้ใหม่' };

export default async function Page() {
  await requireUser('users');
  const taken = (await db.user.findMany({ select: { username: true } })).map((u) => u.username);
  return <UserForm taken={taken} initialPassword={newPassword()} />;
}
