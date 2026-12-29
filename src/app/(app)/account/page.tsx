import type { Metadata } from 'next';
import { Head } from '@/components/ui';
import { fullName, roleOf } from '@/lib/options';
import { requireUser } from '@/lib/session';
import { PasswordForm } from './password-form';

export const metadata: Metadata = { title: 'บัญชีของฉัน' };

export default async function Page() {
  const u = await requireUser();
  return <><Head title="บัญชีของฉัน" sub={`${fullName(u)} · ${u.username} · ${roleOf(u.role).name}`} /><PasswordForm username={u.username} /></>;
}
