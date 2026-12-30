import type { Metadata, Viewport } from 'next';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/noto-sans-thai/400.css';
import '@fontsource/noto-sans-thai/500.css';
import '@fontsource/noto-sans-thai/600.css';
import './globals.css';
import { connection } from 'next/server';
import { NoInspect } from '@/components/no-inspect';
import { HOSPITAL_SYSTEM } from '@/lib/options';

export const metadata: Metadata = { title: { default: HOSPITAL_SYSTEM, template: `%s — ${HOSPITAL_SYSTEM}` }, robots: { index: false } };
export const viewport: Viewport = { themeColor: '#ffffff' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await connection(); // every page is made per request: its scripts need the nonce set in proxy.ts
  return (
    <html lang="th">
      <body>{children}<NoInspect /></body>
    </html>
  );
}
