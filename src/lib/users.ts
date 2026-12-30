import bcrypt from 'bcryptjs';
import type { Role } from '@/generated/prisma/enums';
import { Prisma } from '@/generated/prisma/client';
import { db } from './db';
import { POSITIONS, PREFIXES, ROLES, USERNAME_RE, WARDS } from './options';
import { easyToGuess } from './password';
import { RuleError } from './stock';

const MAX_FAILS = 8;
const LOCK_MS = 5 * 60_000;
const ROUNDS = 12;
let dummy: Promise<string> | undefined; // compared for unknown usernames, so both answers take as long

/** The user, or a message to show on the login form. */
export async function checkLogin(username: string, password: string, now = new Date(), from = '') {
  const user = await db.user.findUnique({ where: { username: username.trim().toLowerCase() } });
  const wrong = 'Username หรือ Password ไม่ถูกต้อง';
  // The attempt is counted before the password is checked, in one statement: many guesses sent
  // at the same moment cannot all get in before the lock. A correct password clears the count.
  if (user && !(await db.$executeRaw`UPDATE "User" SET
      "failedLogins" = CASE WHEN "failedLogins" + 1 >= ${MAX_FAILS} THEN 0 ELSE "failedLogins" + 1 END,
      "lockedUntil" = CASE WHEN "failedLogins" + 1 >= ${MAX_FAILS} THEN ${new Date(now.getTime() + LOCK_MS)}::timestamptz END
    WHERE id = ${user.id} AND ("lockedUntil" IS NULL OR "lockedUntil" <= ${now}::timestamptz)`)) return { error: 'ใส่รหัสผ่านผิดหลายครั้ง รอ 5 นาทีแล้วลองใหม่' };
  const ok = await bcrypt.compare(password, user?.passwordHash ?? (await (dummy ??= bcrypt.hash('-', ROUNDS))));
  if (!user || !ok) {
    // an unknown name is not written down: people sometimes type their password in that box
    await db.auditLog.create({ data: { userId: null, action: 'login.failed', detail: `${user?.username ?? 'ไม่มีบัญชีนี้'}${from && ` จาก ${from.slice(0, 45)}`}` } });
    return { error: wrong };
  }
  if (!user.active) return { error: 'บัญชีนี้ถูกระงับ ติดต่อผู้ดูแลระบบ' };
  await db.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null, lastLoginAt: now } });
  return { user };
}

const hashPassword = (password: string, username: string) => {
  if (password.length < 8) throw new RuleError('รหัสผ่านต้องมีอย่างน้อย 8 ตัว');
  if (Buffer.byteLength(password) > 72) throw new RuleError('รหัสผ่านยาวเกินไป');
  if (easyToGuess(password, username)) throw new RuleError('รหัสผ่านนี้เดาง่ายเกินไป อย่าใช้ชื่อบัญชี ตัวเลขล้วน หรือคำที่ใช้กันบ่อย เช่น password');
  return bcrypt.hash(password, ROUNDS);
};

export type UserInput = { prefix: string; firstName: string; lastName: string; position: string; ward: string; role: Role };
const clean = (x: UserInput): UserInput => {
  const d = { prefix: x.prefix, firstName: x.firstName.trim(), lastName: x.lastName.trim(), position: x.position, ward: x.ward, role: x.role };
  if (!d.firstName) throw new RuleError('ใส่ชื่อ');
  if (!d.lastName) throw new RuleError('ใส่นามสกุล');
  if (d.firstName.length > 80 || d.lastName.length > 80) throw new RuleError('ชื่อยาวเกินไป');
  if (!PREFIXES.includes(d.prefix) || !POSITIONS.includes(d.position) || !WARDS.includes(d.ward) || !ROLES.some((r) => r.id === d.role)) throw new RuleError('เลือกข้อมูลจากรายการ');
  return d;
};

export async function createUser(byId: number, x: UserInput & { username: string; password: string }) {
  const data = clean(x);
  const username = x.username.trim().toLowerCase();
  if (!USERNAME_RE.test(username)) throw new RuleError('Username ใช้ a–z, 0–9, จุด หรือ _ 4–20 ตัว');
  const passwordHash = await hashPassword(x.password, username);
  try {
    return await db.$transaction(async (tx) => {
      await tx.auditLog.create({ data: { userId: byId, action: 'user.create', detail: `${username} (${data.role})` } });
      return tx.user.create({ data: { ...data, username, passwordHash } });
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw new RuleError(`Username ${username} ถูกใช้แล้ว`);
    throw e;
  }
}

/** Refuses a change that would leave nobody able to manage users. */
async function keepAnAdmin(tx: Prisma.TransactionClient, exceptId: number) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE role = 'ADMIN' ORDER BY id FOR UPDATE`;
  if (!(await tx.user.count({ where: { role: 'ADMIN', active: true, id: { not: exceptId } } }))) throw new RuleError('ต้องมีผู้ดูแลระบบที่ใช้งานอยู่อย่างน้อย 1 คน');
}

export async function updateUser(byId: number, id: number, x: UserInput) {
  const data = clean(x);
  return db.$transaction(async (tx) => {
    const old = await tx.user.findUnique({ where: { id } });
    if (!old) throw new RuleError('ไม่พบผู้ใช้นี้');
    if (old.role === 'ADMIN' && data.role !== 'ADMIN') await keepAnAdmin(tx, id);
    await tx.auditLog.create({ data: { userId: byId, action: 'user.update', detail: `${old.username} (${old.role} → ${data.role})` } });
    return tx.user.update({ where: { id }, data });
  });
}

export async function setActive(byId: number, id: number, active: boolean) {
  if (byId === id) throw new RuleError('ระงับบัญชีของตัวเองไม่ได้');
  return db.$transaction(async (tx) => {
    const old = await tx.user.findUnique({ where: { id } });
    if (!old) throw new RuleError('ไม่พบผู้ใช้นี้');
    if (!active) {
      if (old.role === 'ADMIN') await keepAnAdmin(tx, id);
      await tx.session.deleteMany({ where: { userId: id } });
    }
    await tx.auditLog.create({ data: { userId: byId, action: active ? 'user.activate' : 'user.suspend', detail: old.username } });
    return tx.user.update({ where: { id }, data: { active } });
  });
}

export async function resetPassword(byId: number, id: number, password: string) {
  if (byId === id) throw new RuleError('เปลี่ยนรหัสผ่านของตัวเองที่หน้าบัญชีของฉัน');
  const old = await db.user.findUnique({ where: { id } });
  if (!old) throw new RuleError('ไม่พบผู้ใช้นี้');
  const passwordHash = await hashPassword(password, old.username);
  return db.$transaction(async (tx) => {
    await tx.session.deleteMany({ where: { userId: id } });
    await tx.auditLog.create({ data: { userId: byId, action: 'user.reset-password', detail: old.username } });
    return tx.user.update({ where: { id }, data: { passwordHash, failedLogins: 0, lockedUntil: null } });
  });
}

export async function changeOwnPassword(id: number, current: string, next: string) {
  const user = await db.user.findUniqueOrThrow({ where: { id } });
  if (!(await bcrypt.compare(current, user.passwordHash))) throw new RuleError('รหัสผ่านปัจจุบันไม่ถูกต้อง');
  const passwordHash = await hashPassword(next, user.username);
  await db.$transaction([
    db.auditLog.create({ data: { userId: id, action: 'user.change-password', detail: user.username } }),
    db.user.update({ where: { id }, data: { passwordHash } }),
  ]);
}
