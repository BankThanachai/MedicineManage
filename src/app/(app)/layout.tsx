import { Icon } from '@/components/icons';
import { Bell, Sidebar } from '@/components/shell';
import { Toaster } from '@/components/toast';
import { can, roleOf, shortName } from '@/lib/options';
import { requireUser } from '@/lib/session';
import { alertsFor } from '@/lib/stock';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const alerts = await alertsFor(user.id);
  return (
    <div className="app">
      <a className="skip" href="#main">ข้ามไปเนื้อหา</a>
      <Sidebar name={shortName(user)} role={roleOf(user.role).name} perms={roleOf(user.role).can} />
      <div className="col">
        <div className="top">
          <form action="/search" role="search">
            <label className="find"><span className="sr">ค้นหา</span><Icon name="search" size={18} /><input className="in" type="search" name="q" autoComplete="off" placeholder={can(user.role, 'move') ? 'ค้นหายา, เลขที่เอกสาร…' : 'ค้นหายา…'} /></label>
          </form>
          <Bell alerts={alerts.slice(0, 10)} unread={alerts.filter((a) => a.unread).length} canReturn={can(user.role, 'move')} />
        </div>
        <main className="main" id="main" tabIndex={-1} style={{ outline: 'none' }}>{children}</main>
      </div>
      <Toaster />
    </div>
  );
}
