'use server';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { giveBack, takeAttempt } from '@/lib/limit';
import type { Perm } from '@/lib/options';
import { allowed, currentUser, endOtherSessions, endSession, startSession } from '@/lib/session';
import * as stock from '@/lib/stock';
import * as users from '@/lib/users';

export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

/** Checks the permission, runs the change, and turns a broken rule into a message for the form. */
async function run<T extends object>(perm: Perm, work: (userId: number) => Promise<T>): Promise<Result<T>> {
  const user = await allowed(perm);
  if (!user) return { ok: false, error: 'ไม่มีสิทธิ์ทำรายการนี้ หรือออกจากระบบแล้ว ลองเข้าสู่ระบบใหม่' };
  try {
    const out = await work(user.id);
    revalidatePath('/', 'layout');
    return { ok: true, ...out };
  } catch (e) {
    if (e instanceof stock.RuleError) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: 'บันทึกไม่สำเร็จ ลองอีกครั้ง' };
  }
}

export async function login(_: { error: string; username: string }, form: FormData) {
  const username = String(form.get('username') ?? ''), password = String(form.get('password') ?? '');
  if (!username.trim() || !password) return { error: 'ใส่ Username และ Password', username };
  // the last address is the one Caddy adds itself; anything before it was sent by the browser
  const ip = (await headers()).get('x-forwarded-for')?.split(',').at(-1)?.trim() || 'local';
  if (!takeAttempt(ip)) return { error: 'เข้าสู่ระบบผิดจากเครือข่ายนี้หลายครั้ง รอ 5 นาทีแล้วลองใหม่', username };
  const r = await users.checkLogin(username, password, new Date(), ip);
  if (!r.user) return { error: r.error, username };
  giveBack(ip);
  await startSession(r.user.id, form.get('remember') === 'on');
  redirect('/');
}
export async function logout() {
  await endSession();
  redirect('/login');
}

export const saveDrug = async (x: stock.DrugInput, id?: number) => run('drugs', async (by) => { await stock.saveDrug(by, x, id); return {}; });
export const createDocument = async (x: stock.DocInput) => run('move', async (by) => ({ no: (await stock.createDocument(by, x)).no }));
export const saveStockCheck = async (x: stock.CountInput[]) => run('check', async (by) => ({ id: (await stock.saveStockCheck(by, x)).id }));
/** What can be deleted: who may do it, how, and the list it belongs to. */
const DELETE = {
  drug: { perm: 'drugs', work: stock.deleteDrug, list: '/drugs' },
  document: { perm: 'move', work: stock.deleteDocument, list: '/movements' },
  stockCheck: { perm: 'check', work: stock.deleteStockCheck, list: '/stock-check' },
} as const;
export type RecordKind = keyof typeof DELETE;
export async function deleteRecord(kind: RecordKind, id: number, back?: string): Promise<Result> {
  const d = Object.hasOwn(DELETE, kind) ? DELETE[kind] : null;
  if (!d || !Number.isInteger(id)) return { ok: false, error: 'ไม่พบรายการนี้' };
  const r = await run(d.perm, async (by) => { await d.work(by, id); return {}; });
  // from the record's own page, which no longer exists
  if (r.ok && back !== undefined) redirect(d.list + (back.startsWith('?') ? back : ''));
  return r;
}
export const markRead = async (ids?: number[]) => run('view', async (by) => { await stock.markRead(by, ids); return {}; });

export const createUser = async (x: users.UserInput & { username: string; password: string }) => run('users', async (by) => { await users.createUser(by, x); return {}; });
export const updateUser = async (id: number, x: users.UserInput) => run('users', async (by) => { await users.updateUser(by, id, x); return {}; });
export const setActive = async (id: number, active: boolean) => run('users', async (by) => { await users.setActive(by, id, active); return {}; });
export const resetPassword = async (id: number, password: string) => run('users', async (by) => { await users.resetPassword(by, id, password); return {}; });
export async function changePassword(current: string, next: string) {
  const user = await currentUser();
  if (!user) return { ok: false, error: 'ออกจากระบบแล้ว ลองเข้าสู่ระบบใหม่' } as Result;
  return run('view', async (by) => { await users.changeOwnPassword(by, current, next); await endOtherSessions(by); return {}; });
}
