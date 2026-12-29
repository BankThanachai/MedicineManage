import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/session';
import { LoginForm } from './login-form';

export const metadata: Metadata = { title: 'เข้าสู่ระบบ' };

export default async function Page() {
  if (await currentUser()) redirect('/');
  return <main className="log"><LoginForm /></main>;
}
