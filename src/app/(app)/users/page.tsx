import type { Metadata } from 'next';
import { ActiveButton, ResetButton } from './user-actions';
import { Button } from '@/components/button';
import { SearchBox } from '@/components/filters';
import { Icon } from '@/components/icons';
import { Head, Pager, slicePage, Table } from '@/components/ui';
import { thDateTime } from '@/lib/dates';
import { db } from '@/lib/db';
import { fullName, roleOf, shortName } from '@/lib/options';
import { one, query, type Search } from '@/lib/params';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: 'ผู้ใช้งาน' };

export default async function Page({ searchParams }: { searchParams: Search }) {
  const me = await requireUser('users'), p = await searchParams, q = one(p.q);
  const all = await db.user.findMany({ orderBy: [{ active: 'desc' }, { id: 'asc' }] }), active = all.filter((u) => u.active).length;
  const found = all.filter((u) => `${fullName(u)} ${u.username}`.toLowerCase().includes(q.trim().toLowerCase()));
  const { page, rows } = slicePage(found, Number(one(p.page)));
  return (
    <>
      <Head title="ผู้ใช้งาน" sub={`${all.length} คน · ใช้งานอยู่ ${active} · ระงับ ${all.length - active}`}><Button theme="primary" href="/users/new"><Icon name="plus" size={18} width={2} />เพิ่มผู้ใช้ใหม่</Button></Head>
      <section className="sec" aria-label="รายชื่อผู้ใช้">
        <SearchBox label="ค้นหาผู้ใช้" placeholder="ค้นหาชื่อหรือ username…" value={q} />
        <Table min={860} cols={[['ผู้ใช้', 23], ['Username', 14], ['สิทธิ์', 16], ['สถานะ', 11], ['เข้าใช้ล่าสุด', 18], [<span key="o" className="sr">จัดการ</span>, 18, true]]}>
          {rows.map((u) => (
            <tr key={u.id}>
              <td className="n">{shortName(u)}<small>{u.position}</small></td><td translate="no">{u.username}</td><td>{roleOf(u.role).name}</td><td><span className={u.active ? 'st ok' : 'st bad'}>{u.active ? 'ใช้งาน' : 'ระงับ'}</span></td><td className="mute nw">{u.lastLoginAt ? thDateTime(u.lastLoginAt) : 'ยังไม่เคยเข้า'}</td>
              <td className="r nw"><span className="ra">{u.active ? <>{u.id !== me.id && <ResetButton id={u.id} name={shortName(u)} username={u.username} />}<Button theme="primary" size="sm" href={`/users/${u.id}`} aria-label={`แก้ไข ${u.username}`}>แก้ไข</Button></> : <ActiveButton id={u.id} active={false} />}</span></td>
            </tr>
          ))}
        </Table>
        {!found.length && <div className="empty">ไม่พบผู้ใช้ที่ค้นหา</div>}
        <Pager page={page} total={found.length} unit="คน" href={(n) => query({ q: q || undefined, page: n })} />
      </section>
    </>
  );
}
