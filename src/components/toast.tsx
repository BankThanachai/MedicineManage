'use client';
import { usePathname } from 'next/navigation';
import { useEffect, useSyncExternalStore } from 'react';
import { Icon } from '@/components/icons';

type Toast = { ok: boolean; title: string; text: string };
let now: Toast | null = null;
const watchers = new Set<() => void>();

/** Shows one message at the bottom of the window. It lives outside the page, so it stays when the row or the page it came from is gone. */
export function toast(t: Toast | null) { now = t; watchers.forEach((w) => w()); }
const watch = (w: () => void) => { watchers.add(w); return () => { watchers.delete(w); }; };

/** Good news leaves after 4 seconds. A failure says why, so it stays until it is closed, the next message comes, or another page is opened. */
export function Toaster() {
  const t = useSyncExternalStore(watch, () => now, () => null);
  const path = usePathname();
  useEffect(() => { if (now && !now.ok) toast(null); }, [path]);
  useEffect(() => {
    if (!t?.ok) return;
    const timer = setTimeout(() => toast(null), 4000);
    return () => clearTimeout(timer);
  }, [t]);
  return (
    <div className="toasts" role="status" aria-live={t && !t.ok ? 'assertive' : 'polite'}>
      {t && (
        <div className={t.ok ? 'toast' : 'toast bad'}>
          <span className="ti"><Icon name={t.ok ? 'ok' : 'x'} size={16} width={2.5} /></span>
          <div><strong>{t.title}</strong><p>{t.text}</p></div>
          <button type="button" className="ib" aria-label="ปิดข้อความ" onClick={() => toast(null)}><Icon name="x" size={18} /></button>
        </div>
      )}
    </div>
  );
}
