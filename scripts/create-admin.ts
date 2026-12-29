// Creates the first admin of a new installation: npm run admin:create -- <username> <ชื่อ> <นามสกุล>
import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { db } from '@/lib/db';
import { USERNAME_RE } from '@/lib/options';

async function main() {
  const [username = '', firstName, lastName] = process.argv.slice(2);
  if (!USERNAME_RE.test(username) || !firstName || !lastName) throw new Error('วิธีใช้: npm run admin:create -- <username> <ชื่อ> <นามสกุล>');
  if (await db.user.findUnique({ where: { username } })) throw new Error(`มี username ${username} อยู่แล้ว`);
  const password = randomBytes(9).toString('base64url');
  await db.user.create({ data: { username, firstName, lastName, prefix: 'พว.', position: 'หัวหน้าหอผู้ป่วย', ward: 'ศัลยกรรมหญิง', role: 'ADMIN', passwordHash: await bcrypt.hash(password, 12) } });
  console.log(`สร้างผู้ดูแลระบบแล้ว\nUsername: ${username}\nPassword: ${password}\nเข้าระบบแล้วเปลี่ยนรหัสผ่านได้ที่เมนูชื่อผู้ใช้`);
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; }).finally(() => db.$disconnect());
