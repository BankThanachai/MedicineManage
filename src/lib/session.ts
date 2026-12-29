import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { db } from './db';
import { can, type Perm } from './options';

const COOKIE = 'mm_session';
const HOUR = 3600_000;
const SHIFT = 12 * HOUR; // without "จำรหัสผ่าน": one shift, and the cookie goes when the browser closes
const REMEMBER = 30 * 24 * HOUR;

const hash = (token: string) => createHash('sha256').update(token).digest('hex');

export async function startSession(userId: number, remember: boolean) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + (remember ? REMEMBER : SHIFT));
  await db.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  await db.session.create({ data: { tokenHash: hash(token), userId, expiresAt } });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: 'lax', path: '/',
    secure: (await headers()).get('x-forwarded-proto') === 'https',
    ...(remember && { expires: expiresAt }),
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: hash(token) } });
  jar.delete(COOKIE);
}

/** Signs the user out everywhere except this browser. */
export async function endOtherSessions(userId: number) {
  const token = (await cookies()).get(COOKIE)?.value ?? '';
  await db.session.deleteMany({ where: { userId, tokenHash: { not: hash(token) } } });
}

export const currentUser = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const s = await db.session.findUnique({ where: { tokenHash: hash(token) }, include: { user: true } });
  return s && s.expiresAt > new Date() && s.user.active ? s.user : null;
});

/** For pages: sends people without the permission back to the overview. */
export async function requireUser(perm: Perm = 'view') {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (!can(user.role, perm)) redirect('/');
  return user;
}

/** For actions and exports: null when not allowed. */
export async function allowed(perm: Perm) {
  const user = await currentUser();
  return user && can(user.role, perm) ? user : null;
}
