// Loads the mockup's example data (Nov–Dec 2569) into an EMPTY database: npm run demo:load
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { appendFileSync } from 'node:fs';
import { db } from '@/lib/db';
import { toDbDate } from '@/lib/dates';
import { nameKey } from '@/lib/options';
import type { EntryKind, Role } from '@/generated/prisma/enums';

const DRUGS: [string, string, string, string, number][] = [
  ['Ceftriaxone', '1 g', 'ยาฉีด', 'vial', 20], ['Omeprazole', '40 mg', 'ยาฉีด', 'vial', 20], ['Metoclopramide', '10 mg', 'ยาฉีด', 'amp', 10],
  ['Furosemide', '20 mg', 'ยาฉีด', 'amp', 20], ['Paracetamol', '500 mg', 'ยาเม็ด', 'tab', 250], ['Enoxaparin', '40 mg', 'ยาฉีด', 'syringe', 10],
  ['Amoxicillin', '500 mg', 'แคปซูล', 'cap', 60], ['NSS', '0.9% 1000 ml', 'สารน้ำ', 'ขวด', 36], ['Insulin RI', '100 u/ml', 'ยาฉีด', 'vial', 3], ['Morphine', '10 mg/ml', 'ยาฉีด', 'amp', 5],
];
const USERS: [string, string, string, string, string, Role, boolean][] = [
  ['kamonwan.s', 'พว.', 'กมลวรรณ', 'สุขใจ', 'หัวหน้าหอผู้ป่วย', 'ADMIN', true],
  ['thanaporn.k', 'พว.', 'ธนพร', 'แก้วมณี', 'พยาบาลวิชาชีพ', 'HEAD', true],
  ['siriporn.m', 'พว.', 'ศิริพร', 'มั่นคง', 'พยาบาลวิชาชีพ', 'NURSE', true],
  ['pharm.ipd', 'ภก.', 'ณัฐวุฒิ', 'รักษ์ดี', 'เภสัชกร', 'VIEWER', true],
  ['pakorn.t', 'พว.', 'ปกรณ์', 'ทองดี', 'พยาบาลวิชาชีพ', 'NURSE', false],
];
const [K, T, S] = ['kamonwan.s', 'thanaporn.k', 'siriporn.m'];
type Line = [drug: string, expiry: string, qty: number];
const DOCS: [string, string, string, Line[]][] = [
  // stock that was already in the ward before the first document shown in the mockup
  ['RQ-6910-001', '2026-10-01 09:00', K, [['Furosemide', '2027-06-07', 5], ['Ceftriaxone', '2027-05-10', 6]]],
  ['RQ-6911-004', '2026-11-04 14:25', T, [['Amoxicillin', '2027-05-24', 40], ['Morphine', '2027-06-01', 5]]],
  ['RQ-6911-009', '2026-11-09 09:05', K, [['Paracetamol', '2027-06-21', 100]]],
  ['RT-6911-003', '2026-11-11 16:05', T, [['Ceftriaxone', '2027-05-10', 6]]],
  ['RQ-6911-013', '2026-11-12 08:50', S, [['Furosemide', '2028-05-31', 15]]],
  ['RQ-6911-018', '2026-11-17 13:40', T, [['Insulin RI', '2027-08-15', 5]]],
  ['RQ-6911-022', '2026-11-20 10:15', K, [['Paracetamol', '2028-04-30', 200]]],
  ['RQ-6911-026', '2026-11-24 08:35', S, [['Omeprazole', '2028-01-31', 20]]],
  ['RT-6911-008', '2026-11-26 15:30', K, [['Amoxicillin', '2027-05-24', 10]]],
  ['RQ-6911-029', '2026-11-27 09:20', T, [['NSS', '2027-11-30', 24]]],
  ['RQ-6912-001', '2026-12-01 08:40', K, [['Paracetamol', '2027-06-08', 100], ['Ceftriaxone', '2027-06-02', 20], ['Ceftriaxone', '2027-10-31', 10]]],
  ['RQ-6912-007', '2026-12-05 14:10', T, [['Omeprazole', '2027-06-06', 20], ['Enoxaparin', '2027-06-20', 10]]],
  ['RT-6912-002', '2026-12-09 10:05', S, [['Paracetamol', '2027-06-08', 30]]],
  ['RQ-6912-015', '2026-12-12 09:30', K, [['Amoxicillin', '2027-06-21', 60], ['Morphine', '2027-08-31', 5]]],
  ['RT-6912-004', '2026-12-15 16:20', T, [['Omeprazole', '2027-06-06', 8]]],
  ['RQ-6912-021', '2026-12-18 11:00', S, [['Metoclopramide', '2027-06-07', 10]]],
  ['RT-6912-006', '2026-12-20 15:45', S, [['Ceftriaxone', '2027-06-02', 12]]],
  ['RQ-6912-024', '2026-12-21 08:15', K, [['NSS', '2027-06-30', 12]]],
];
// [day, who, adjusted: [drug, expiry, difference, reason]]
const CHECKS: [string, string, [string, string, number, string][]][] = [
  ['2026-11-30', K, [['Amoxicillin', '2027-05-24', -30, 'หยิบไปใช้'], ['Morphine', '2027-06-01', -5, 'หยิบไปใช้'], ['Paracetamol', '2027-06-21', -80, 'หยิบไปใช้'], ['Insulin RI', '2027-08-15', -2, 'หยิบไปใช้']]],
  ['2026-12-08', S, []], ['2026-12-09', T, []], ['2026-12-10', K, []], ['2026-12-11', S, []], ['2026-12-12', T, []], ['2026-12-13', K, []],
  ['2026-12-14', S, [['Paracetamol', '2027-06-08', -8, 'หยิบไปใช้']]],
  ['2026-12-15', T, []],
  ['2026-12-16', K, [['Paracetamol', '2027-06-08', -8, 'หยิบไปใช้'], ['Omeprazole', '2027-06-06', -2, 'หยิบไปใช้']]],
  ['2026-12-17', S, [['Ceftriaxone', '2027-06-02', -2, 'หยิบไปใช้']]],
  ['2026-12-18', K, [['Paracetamol', '2027-06-08', 2, 'นับผิดครั้งก่อน'], ['Enoxaparin', '2027-06-20', -1, 'หยิบไปใช้']]],
  ['2026-12-19', T, [['Paracetamol', '2027-06-08', -8, 'หยิบไปใช้'], ['Omeprazole', '2027-06-06', -2, 'หยิบไปใช้']]],
  ['2026-12-20', S, [['Paracetamol', '2027-06-08', -8, 'หยิบไปใช้'], ['Omeprazole', '2027-06-06', -2, 'หยิบไปใช้'], ['Ceftriaxone', '2027-06-02', -2, 'หยิบไปใช้'], ['Enoxaparin', '2027-06-20', -1, 'แตก / เสียหาย']]],
];

async function main() {
  if ((await db.user.count()) || (await db.drug.count())) throw new Error('ฐานข้อมูลมีข้อมูลอยู่แล้ว จึงไม่โหลดข้อมูลตัวอย่าง');
  let password = process.env.DEMO_PASSWORD;
  if (!password) {
    password = randomBytes(6).toString('base64url');
    appendFileSync('.env', `# password of every example user (kamonwan.s, thanaporn.k, siriporn.m, pharm.ipd)\nDEMO_PASSWORD=${password}\n`);
  }
  const passwordHash = await bcrypt.hash(password, 12);
  await db.$transaction(async (tx) => {
    const users = new Map<string, number>(), drugs = new Map<string, number>(), items = new Map<string, { id: number; bal: number }>();
    for (const [username, prefix, firstName, lastName, position, role, active] of USERS)
      users.set(username, (await tx.user.create({ data: { username, prefix, firstName, lastName, position, role, active, ward: 'ศัลยกรรมหญิง', passwordHash } })).id);
    for (const [generic, strength, form, unit, required] of DRUGS)
      drugs.set(generic, (await tx.drug.create({ data: { generic, strength, form, unit, required, nameKey: nameKey(generic, strength) } })).id);
    const time = (s: string) => new Date(s.replace(' ', 'T') + ':00+07:00');
    const events = [
      ...DOCS.map(([no, at, by, lines]) => ({ at, by, no, lines: lines.map(([d, e, q]): [string, string, number, string] => [d, e, no.startsWith('RQ') ? q : -q, '']) })),
      ...CHECKS.map(([day, by, lines]) => ({ at: `${day} 07:30`, by, no: '', lines })),
    ].sort((a, b) => a.at.localeCompare(b.at));
    for (const e of events) {
      const at = time(e.at), userId = users.get(e.by)!, kind: EntryKind = !e.no ? 'ADJUST' : e.no.startsWith('RQ') ? 'WITHDRAW' : 'RETURN';
      const counted = [...items.values()].filter((i) => i.bal > 0).map((i) => ({ ...i }));
      const entries = [];
      for (const [drug, expiry, qty, reason] of e.lines) {
        const key = drug + expiry;
        let item = items.get(key);
        if (!item) {
          const row = await tx.stockItem.create({ data: { drugId: drugs.get(drug)!, expiry: toDbDate(expiry), enteredOn: toDbDate(e.at.slice(0, 10)) } });
          items.set(key, (item = { id: row.id, bal: 0 }));
        }
        item.bal += qty;
        if (item.bal < 0) throw new Error(`negative balance: ${key} at ${e.at}`);
        entries.push({ stockItemId: item.id, kind, qty, at, reason, userId });
      }
      if (e.no) {
        await tx.document.create({ data: { no: e.no, type: kind as 'WITHDRAW' | 'RETURN', docAt: at, place: 'ห้องยาผู้ป่วยใน (IPD)', note: kind === 'RETURN' ? 'คืนยาใกล้หมดอายุตามแจ้งเตือน' : '', userId, entries: { create: entries } } });
      } else {
        const diff = new Map(entries.map((x) => [x.stockItemId, x]));
        await tx.stockCheck.create({
          data: {
            at, userId, entries: { create: entries },
            drugs: { create: DRUGS.map(([generic, , , , required]) => ({ drugId: drugs.get(generic)!, required })) },
            lines: { create: counted.map((i) => ({ stockItemId: i.id, system: i.bal, counted: i.bal + (diff.get(i.id)?.qty ?? 0), reason: diff.get(i.id)?.reason ?? '' })) },
          },
        });
      }
    }
    for (const no of new Set(DOCS.map((d) => d[0].slice(0, 7))))
      await tx.docCounter.create({ data: { prefix: no, last: Math.max(...DOCS.filter((d) => d[0].startsWith(no)).map((d) => Number(d[0].slice(8)))) } });
  }, { timeout: 60_000 });
  console.log('โหลดข้อมูลตัวอย่างแล้ว รหัสผ่านของผู้ใช้ตัวอย่างอยู่ที่ DEMO_PASSWORD ในไฟล์ .env');
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; }).finally(() => db.$disconnect());
