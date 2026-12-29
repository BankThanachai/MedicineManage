'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { logout, markRead } from '@/app/actions';
import type { Perm } from '@/lib/options';
import { thDate } from '@/lib/dates';
import type { Alert } from '@/lib/stock';
import { Icon, Logo, type IconName } from './icons';
import { Button } from '@/components/button';

const NAV: ([href: string, icon: IconName, label: string, perm: Perm] | null)[] = [
  ['/', 'home', 'ภาพรวม', 'view'],
  ['/drugs', 'pill', 'รายการยา', 'view'],
  ['/movements', 'move', 'เบิก / คืนยา', 'move'],
  ['/stock-check', 'check', 'เช็ค stock', 'check'],
  null,
  ['/reports/movements', 'chart', 'รายงานเบิก-คืน', 'reports'],
  ['/reports/stock', 'stack', 'ยอดคงเหลือ', 'reports'],
  null,
  ['/users', 'users', 'ผู้ใช้งาน', 'users'],
];

export function Sidebar({ name, role, perms }: { name: string; role: string; perms: Perm[] }) {
  const path = usePathname();
  const on = (href: string) => (href === '/' ? path === '/' : path === href || path.startsWith(href + '/'));
  return (
    <nav className="side" aria-label="เมนูหลัก">
      <Link className="brand" href="/"><Logo size={36} /><span>คลังยาหอผู้ป่วย<br />ศัลยกรรมหญิง</span></Link>
      {NAV.map((n, i) => {
        if (!n) return <div key={i} className="gap" />;
        const [href, icon, label, perm] = n;
        if (!perms.includes(perm)) return null;
        return <Link key={href} className={on(href) ? 'nl on' : 'nl'} href={href} aria-current={on(href) ? 'page' : undefined}><Icon name={icon} />{label}</Link>;
      })}
      <div className="me">
        <Link className="who" href="/account">{name}<br /><span className="small">{role}</span></Link>
        <form action={logout}><button type="submit" className="nl"><Icon name="out" />ออกจากระบบ</button></form>
      </div>
    </nav>
  );
}

export function Bell({ alerts, unread, canReturn }: { alerts: Alert[]; unread: number; canReturn: boolean }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const path = usePathname();
  const close = () => { if (ref.current) ref.current.open = false; };
  useEffect(close, [path]);
  return (
    <details className="nb" ref={ref} onKeyDown={(e) => { if (e.key === 'Escape') { close(); ref.current?.querySelector('summary')?.focus(); } }}>
      <summary className="ib" aria-label={unread ? `การแจ้งเตือน ยังไม่อ่าน ${unread} รายการ` : 'การแจ้งเตือน'}>
        <Icon name="bell" size={22} />{unread > 0 && <span className="badge num">{unread}</span>}
      </summary>
      <div className="pop nbp">
        <div className="row" style={{ padding: '14px 16px 8px' }}><strong style={{ fontWeight: 600 }}>ยาเหลืออายุ 6 เดือน</strong>{unread > 0 && <span className="small num">ยังไม่อ่าน {unread}</span>}</div>
        <div style={{ maxHeight: 480, overflowY: 'auto' }}>
          {alerts.map((a) => (
            <Link key={a.id} className="ni" href={canReturn ? `/movements/new?type=return&item=${a.id}` : '/notifications'} onClick={() => { close(); if (a.unread) void markRead([a.id]); }}>
              <span className={a.unread ? 'dot on' : 'dot'} />
              <span style={{ fontWeight: a.unread ? 600 : undefined }}>{a.drug}{a.unread && <span className="sr"> ยังไม่อ่าน</span>}<small className="num" style={{ fontWeight: 400 }}>หมดอายุ {thDate(a.expiry)} · เหลือ {a.balance} {a.unit}</small></span>
            </Link>
          ))}
          {!alerts.length && <div className="empty" style={{ padding: '24px 16px' }}>ยังไม่มียาที่เหลืออายุไม่เกิน 6 เดือน</div>}
        </div>
        <Button href="/notifications" onClick={close} theme="text" style={{ width: '100%', minHeight: 48, borderRadius: 0, borderTop: '1px solid var(--line)' }}>ดูทั้งหมด</Button>
      </div>
    </details>
  );
}
