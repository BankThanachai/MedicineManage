// Runs against its own database (medicine_test), never the real one: see scripts/test.sh
import assert from 'node:assert/strict';
import test, { after, before, beforeEach } from 'node:test';
import { shortDrugs } from '@/lib/checks';
import { db } from '@/lib/db';
import { can, ROLES } from '@/lib/options';
import { alertsFor, createDocument, deleteDocument, deleteDrug, deleteStockCheck, drugInUse, findDocument, listDocuments, markRead, movementSums, saveDrug, saveStockCheck, stockItems, transactions } from '@/lib/stock';
import { changeOwnPassword, checkLogin, createUser, resetPassword, setActive, updateUser } from '@/lib/users';

assert.match(process.env.DATABASE_URL ?? '', /\/medicine_test$/, 'tests must use medicine_test');
const NOW = new Date('2026-12-21T03:00:00Z'), PLACE = 'ห้องยาผู้ป่วยใน (IPD)';
const person = { prefix: 'พว.', firstName: 'ก', lastName: 'ข', position: 'พยาบาลวิชาชีพ', ward: 'ศัลยกรรมหญิง' };
let admin: number, drug: number, other: number;
const doc = (type: 'WITHDRAW' | 'RETURN', lines: [number, string, number][], date = '2026-12-21') => createDocument(admin, { type, date, place: PLACE, note: '', lines: lines.map(([drugId, expiry, qty]) => ({ drugId, expiry, qty })) }, NOW);
const balances = async () => (await stockItems()).map((i) => [i.expiry, i.balance]);

beforeEach(async () => {
  await db.$executeRawUnsafe('TRUNCATE "User","Session","Drug","StockItem","Document","DocCounter","LedgerEntry","StockCheck","StockCheckLine","StockCheckDrug","AlertRead","AuditLog" RESTART IDENTITY CASCADE');
  admin = (await db.user.create({ data: { ...person, username: 'admin', role: 'ADMIN', passwordHash: 'x' } })).id;
  drug = (await saveDrug(admin, { generic: 'Ceftriaxone', strength: '1 g', form: 'ยาฉีด', unit: 'vial', required: 10 })).id;
  other = (await saveDrug(admin, { generic: 'Morphine', strength: '10 mg/ml', form: 'ยาฉีด', unit: 'amp', required: 10 })).id;
});
before(async () => { await db.$connect(); });
after(async () => { await db.$disconnect(); });

test('withdraw adds, return subtracts, per expiry date', async () => {
  const a = await doc('WITHDRAW', [[drug, '2027-10-31', 10], [drug, '2027-06-02', 20], [other, '2027-08-31', 5], [drug, '2027-06-02', 1]]);
  assert.equal(a.no, 'RQ-6912-001');
  const b = await doc('RETURN', [[drug, '2027-06-02', 6]]);
  assert.equal(b.no, 'RT-6912-001');
  assert.deepEqual(await balances(), [['2027-06-02', 15], ['2027-08-31', 5], ['2027-10-31', 10]]);
  assert.equal((await doc('WITHDRAW', [[drug, '2027-10-31', 1]], '2026-11-30')).no, 'RQ-6911-001');
});
test('cannot return more than is in stock, and nothing is saved', async () => {
  await doc('WITHDRAW', [[drug, '2027-06-02', 5], [other, '2027-08-31', 5]]);
  await assert.rejects(doc('RETURN', [[other, '2027-08-31', 1], [drug, '2027-06-02', 6]]), /คงเหลือ 5 คืน 6 ไม่ได้/);
  assert.deepEqual(await balances(), [['2027-06-02', 5], ['2027-08-31', 5]]);
  assert.equal(await db.document.count({ where: { type: 'RETURN' } }), 0);
});
test('a back-dated return must fit the stock of that day', async () => {
  await doc('WITHDRAW', [[drug, '2027-06-02', 5]], '2026-12-05');
  await doc('WITHDRAW', [[drug, '2027-06-02', 10]], '2026-12-15');
  await assert.rejects(doc('RETURN', [[drug, '2027-06-02', 1]], '2026-12-04'), /ณ วันที่ 04\/12\/2569 มีในคลัง 0 คืน 1 ไม่ได้/);
  await assert.rejects(doc('RETURN', [[drug, '2027-06-02', 6]], '2026-12-10'), /มีในคลัง 5 คืน 6 ไม่ได้/);
  await doc('RETURN', [[drug, '2027-06-02', 5]], '2026-12-05');
  // 5 in, 5 out, 10 in: the first 5 are gone although 10 are left today
  await assert.rejects(doc('RETURN', [[drug, '2027-06-02', 1]], '2026-12-05'), /มีในคลัง 0/);
  await doc('RETURN', [[drug, '2027-06-02', 10]], '2026-12-21');
  assert.deepEqual(await balances(), []);
});
test('a withdrawal cannot be deleted when its stock was used before more came in', async () => {
  const a = await doc('WITHDRAW', [[drug, '2027-06-02', 5]], '2026-12-05');
  const out = await doc('RETURN', [[drug, '2027-06-02', 5]], '2026-12-10');
  await doc('WITHDRAW', [[drug, '2027-06-02', 20]], '2026-12-15');
  await assert.rejects(deleteDocument(admin, a.id), /ณ วันที่ 10\/12\/2569 เหลือ 0 แต่รายการนี้เพิ่มไว้ 5/);
  await deleteDocument(admin, out.id);
  await deleteDocument(admin, a.id);
  assert.deepEqual(await balances(), [['2027-06-02', 20]]);
});
test('times are stored as the real moment, whatever time zone the database uses', async () => {
  const d = await doc('WITHDRAW', [[drug, '2027-06-02', 5]]);
  const [r] = await db.$queryRaw<{ same: boolean; fresh: boolean; tz: string }[]>`SELECT "docAt" = '2026-12-21T03:00:00Z'::timestamptz AS same, abs(extract(epoch FROM now() - "createdAt")) < 60 AS fresh, current_setting('TimeZone') AS tz FROM "Document" WHERE id = ${d.id}`;
  assert.deepEqual(r, { same: true, fresh: true, tz: 'UTC' });
});
test('two returns at the same moment cannot both take the last stock', async () => {
  await doc('WITHDRAW', [[drug, '2027-06-02', 5]]);
  const r = await Promise.allSettled([1, 2, 3, 4].map(() => doc('RETURN', [[drug, '2027-06-02', 5]])));
  assert.equal(r.filter((x) => x.status === 'fulfilled').length, 1);
  assert.deepEqual(await balances(), []);
});
test('documents saved at the same moment get different numbers', async () => {
  const r = await Promise.all(Array.from({ length: 6 }, (_, i) => doc('WITHDRAW', [[i % 2 ? drug : other, '2027-10-31', 1]])));
  assert.equal(new Set(r.map((d) => d.no)).size, 6);
  // the same new items in opposite order
  const e = ['2027-07-01', '2027-07-02', '2027-07-03'], line = (x: string): [number, string, number] => [drug, x, 1];
  await Promise.all(Array.from({ length: 8 }, (_, i) => doc('WITHDRAW', (i % 2 ? e : [...e].reverse()).map(line))));
  assert.deepEqual((await balances()).slice(0, 3), e.map((x) => [x, 8]));
});
test('bad documents are refused', async () => {
  await assert.rejects(doc('WITHDRAW', []), /อย่างน้อย 1/);
  await assert.rejects(doc('WITHDRAW', [[drug, '2027-06-02', 0]]), /จำนวน/);
  await assert.rejects(doc('WITHDRAW', [[drug, '2027-06-02', 1.5]]), /จำนวน/);
  await assert.rejects(doc('WITHDRAW', [[drug, '2027-02-30', 1]]), /วันหมดอายุ/);
  await assert.rejects(doc('WITHDRAW', [[drug, '2026-12-20', 1]]), /หมดอายุก่อน/);
  await assert.rejects(doc('WITHDRAW', [[drug, '2027-06-02', 1]], '2026-12-22'), /ไม่เกินวันนี้/);
  await assert.rejects(doc('WITHDRAW', [[999, '2027-06-02', 1]]), /ทะเบียน/);
  await assert.rejects(doc('RETURN', [[drug, '2027-06-02', 1]]), /ไม่มีในคลัง/);
  assert.equal(await db.document.count(), 0);
});
test('stock check adjusts to what was counted and keeps the reason', async () => {
  await doc('WITHDRAW', [[drug, '2027-06-02', 10], [other, '2027-08-31', 5]]);
  const [a, b] = await stockItems();
  await assert.rejects(saveStockCheck(admin, [{ itemId: a.id, system: 10, counted: 8, reason: '' }, { itemId: b.id, system: 5, counted: 5, reason: '' }]), /สาเหตุ/);
  await saveStockCheck(admin, [{ itemId: a.id, system: 10, counted: 8, reason: 'หยิบไปใช้' }, { itemId: b.id, system: 5, counted: 7, reason: 'นับผิดครั้งก่อน' }], NOW);
  assert.deepEqual(await balances(), [['2027-06-02', 8], ['2027-08-31', 7]]);
  assert.deepEqual((await transactions({ from: '', to: '', kind: 'ADJUST' })).map((e) => [e.qty, e.reason]), [[-2, 'หยิบไปใช้'], [2, 'นับผิดครั้งก่อน']]);
});
test('a count typed against old numbers is refused', async () => {
  await doc('WITHDRAW', [[drug, '2027-06-02', 10]]);
  const [a] = await stockItems();
  await doc('RETURN', [[drug, '2027-06-02', 4]]);
  await assert.rejects(saveStockCheck(admin, [{ itemId: a.id, system: 10, counted: 10, reason: '' }]), /ระหว่างที่นับ/);
  await doc('WITHDRAW', [[other, '2027-08-31', 1]]);
  await assert.rejects(saveStockCheck(admin, [{ itemId: a.id, system: 6, counted: 6, reason: '' }]), /ระหว่างที่นับ/);
});
test('one alert per item; reading is per user; gone at 0 and back when restocked', async () => {
  await doc('WITHDRAW', [[drug, '2027-06-21', 5], [other, '2027-06-22', 5], [other, '2027-03-01', 2]]);
  const at = async () => (await alertsFor(admin, '2026-12-21')).map((a) => [a.expiry, a.at, a.unread]);
  assert.deepEqual(await at(), [['2027-03-01', '2026-12-21', true], ['2027-06-21', '2026-12-21', true]]);
  assert.equal((await alertsFor(admin, '2026-12-22')).length, 3);
  const first = (await alertsFor(admin, '2026-12-21'))[1];
  await db.alertRead.create({ data: { userId: admin, stockItemId: first.id } });
  assert.deepEqual((await at()).map((a) => a[2]), [true, false]);
  await doc('RETURN', [[drug, '2027-06-21', 5]]);
  assert.equal((await at()).length, 1);
  await doc('WITHDRAW', [[drug, '2027-06-21', 3]]);
  assert.deepEqual((await at()).map((a) => a[2]), [true, true]);
  await markRead(admin);
  assert.equal((await alertsFor(admin, '2026-12-21')).filter((a) => a.unread).length, 0);
});
test('report counts Thai days, and in − out + adjust = balance', async () => {
  await doc('WITHDRAW', [[drug, '2027-06-02', 10]]);
  await doc('RETURN', [[drug, '2027-06-02', 3]]);
  const [i] = await stockItems();
  await saveStockCheck(admin, [{ itemId: i.id, system: 7, counted: 6, reason: 'หาไม่พบ' }], new Date('2026-12-21T17:30:00Z')); // 22 Dec, 00:30 in Thailand
  const sum = async (from: string, to: string) => (await movementSums({ from, to })).map((s) => [s.inQ, s.outQ, s.adj, s.net]);
  assert.deepEqual(await sum('2026-12-01', '2026-12-31'), [[10, 3, -1, 6]]);
  assert.deepEqual(await sum('2026-12-21', '2026-12-21'), [[10, 3, 0, 7]]);
  assert.deepEqual(await sum('2026-12-22', ''), [[0, 0, -1, -1]]);
  assert.deepEqual((await stockItems({ asOf: '2026-12-21' })).map((x) => x.balance), [7]);
});
test('ledger entries cannot be changed or deleted', async () => {
  await doc('WITHDRAW', [[drug, '2027-06-02', 10]]);
  await assert.rejects(db.ledgerEntry.updateMany({ data: { qty: 1 } }), /append-only/);
  await assert.rejects(db.ledgerEntry.deleteMany(), /append-only/);
});
test('the same drug cannot be added twice; unit is fixed once used', async () => {
  await assert.rejects(saveDrug(admin, { generic: ' ceftriaxone ', strength: '1g', form: 'ยาฉีด', unit: 'vial', required: 10 }), /ในระบบแล้ว/);
  await saveDrug(admin, { generic: 'Ceftriaxone', strength: '2 g', form: 'ยาฉีด', unit: 'amp', required: 10 }, drug);
  await doc('WITHDRAW', [[drug, '2027-06-02', 1]]);
  await assert.rejects(saveDrug(admin, { generic: 'Ceftriaxone', strength: '2 g', form: 'ยาฉีด', unit: 'vial', required: 10 }, drug), /หน่วยนับ/);
});
test('a deleted document stays in the database but counts nowhere', async () => {
  const a = await doc('WITHDRAW', [[drug, '2027-06-02', 10]]), b = await doc('WITHDRAW', [[drug, '2027-06-02', 4], [other, '2027-06-10', 2]]);
  await deleteDocument(admin, b.id);
  assert.deepEqual(await balances(), [['2027-06-02', 10]]);
  assert.deepEqual((await movementSums({ from: '', to: '' })).map((s) => s.inQ), [10]);
  assert.equal((await transactions({ from: '', to: '' })).length, 1);
  assert.equal((await alertsFor(admin, '2026-12-21')).length, 1);
  assert.deepEqual((await listDocuments({ type: 'WITHDRAW', from: '', to: '', drugIds: [], page: 1, size: 10 })).rows.map((d) => d.no), [a.no]);
  assert.equal(await findDocument(b.no), null);
  assert.ok((await db.document.findUnique({ where: { id: b.id } }))?.deletedAt);
  assert.equal(await db.ledgerEntry.count(), 3);
  assert.equal(await db.auditLog.count({ where: { action: 'document.delete', detail: b.no } }), 1);
  await assert.rejects(deleteDocument(admin, b.id), /ลบไปแล้ว/);
  await assert.rejects(doc('RETURN', [[drug, '2027-06-02', 11]]), /คงเหลือ 10/);
  assert.equal((await doc('WITHDRAW', [[drug, '2027-06-02', 1]])).no, 'RQ-6912-003'); // the number is not used again
});
test('a withdrawal whose stock already went out cannot be deleted until the return is', async () => {
  const w = await doc('WITHDRAW', [[drug, '2027-06-02', 10]]), r = await doc('RETURN', [[drug, '2027-06-02', 3]]);
  await assert.rejects(deleteDocument(admin, w.id), /คงเหลือ 7/);
  await deleteDocument(admin, r.id);
  assert.deepEqual(await balances(), [['2027-06-02', 10]]);
  // deleting it and returning from it at the same moment: only one goes through
  const x = await Promise.allSettled([deleteDocument(admin, w.id), doc('RETURN', [[drug, '2027-06-02', 5]])]);
  assert.equal(x.filter((y) => y.status === 'fulfilled').length, 1);
});
test('deleting a stock check takes its adjustments back', async () => {
  await doc('WITHDRAW', [[drug, '2027-06-02', 10]]);
  const [i] = await stockItems();
  const down = await saveStockCheck(admin, [{ itemId: i.id, system: 10, counted: 0, reason: 'หาไม่พบ' }], NOW);
  assert.deepEqual(await balances(), []);
  await deleteStockCheck(admin, down.id);
  assert.deepEqual(await balances(), [['2027-06-02', 10]]);
  const up = await saveStockCheck(admin, [{ itemId: i.id, system: 10, counted: 12, reason: 'นับผิดครั้งก่อน' }], NOW);
  await doc('RETURN', [[drug, '2027-06-02', 11]]);
  await assert.rejects(deleteStockCheck(admin, up.id), /คงเหลือ 1/);
});
test('a drug with transactions cannot be deleted; an unused one can, and can be added again', async () => {
  const w = await doc('WITHDRAW', [[drug, '2027-06-02', 5]]), r = await doc('RETURN', [[drug, '2027-06-02', 5]]);
  await assert.rejects(deleteDrug(admin, drug), /มีรายการเบิก/); // balance 0, but it has history
  await deleteDocument(admin, r.id);
  await deleteDocument(admin, w.id);
  assert.equal(await drugInUse(drug), false);
  await deleteDrug(admin, drug);
  assert.ok((await db.drug.findUnique({ where: { id: drug } }))?.deletedAt);
  await assert.rejects(doc('WITHDRAW', [[drug, '2027-06-02', 1]]), /ทะเบียน/);
  await assert.rejects(saveDrug(admin, { generic: 'X', strength: '1 g', form: 'ยาฉีด', unit: 'vial', required: 10 }, drug), /ไม่พบ/);
  await assert.rejects(deleteDrug(admin, drug), /ลบไปแล้ว/);
  assert.notEqual((await saveDrug(admin, { generic: 'Ceftriaxone', strength: '1 g', form: 'ยาฉีด', unit: 'vial', required: 10 })).id, drug);
  // deleted while a document for it is being saved: never both
  for (let n = 0; n < 5; n++) {
    const d = (await saveDrug(admin, { generic: `T${n}`, strength: '1', form: 'ยาฉีด', unit: 'vial', required: 10 })).id;
    const x = await Promise.allSettled([doc('WITHDRAW', [[d, '2027-06-02', 1]]), deleteDrug(admin, d)]);
    assert.equal(x.filter((y) => y.status === 'fulfilled').length, 1);
  }
});
test('many wrong passwords at the same moment do not get past the lock', async () => {
  const u = await createUser(admin, { ...person, role: 'NURSE', username: 'burst.a', password: 'long-enough-1' });
  const now = new Date(), r = await Promise.all(Array.from({ length: 12 }, () => checkLogin('burst.a', 'wrong', now, '203.0.113.9')));
  assert.equal(r.filter((x) => /ไม่ถูกต้อง/.test(x.error ?? '')).length, 8);
  assert.equal(r.filter((x) => /5 นาที/.test(x.error ?? '')).length, 4);
  assert.match((await checkLogin('burst.a', 'long-enough-1')).error ?? '', /5 นาที/);
  assert.ok((await checkLogin('burst.a', 'long-enough-1', new Date(now.getTime() + 6 * 60_000))).user);
  const { failedLogins, lockedUntil } = await db.user.findUniqueOrThrow({ where: { id: u.id } });
  assert.deepEqual([failedLogins, lockedUntil], [0, null]);
  // written down with the address, without what was typed
  assert.equal(await db.auditLog.count({ where: { action: 'login.failed', userId: null, detail: 'burst.a จาก 203.0.113.9' } }), 8);
  await checkLogin('my-secret-typed-here', 'x', now, '203.0.113.9');
  assert.equal(await db.auditLog.count({ where: { detail: { contains: 'secret' } } }), 0);
  await assert.rejects(resetPassword(admin, u.id, 'P@ssw0rd123'), /เดาง่าย/);
  await assert.rejects(changeOwnPassword(u.id, 'long-enough-1', 'burst2026xx'), /เดาง่าย/);
});

test('login, lock after repeated failures, suspend, reset, change own password', async () => {
  const u = await createUser(admin, { ...person, role: 'NURSE', username: 'Nurse.A', password: 'first-pass-1' });
  assert.equal(u.username, 'nurse.a');
  await assert.rejects(createUser(admin, { ...person, role: 'NURSE', username: 'nurse.a', password: 'first-pass-1' }), /ถูกใช้แล้ว/);
  assert.ok((await checkLogin('NURSE.A ', 'first-pass-1')).user);
  assert.equal((await checkLogin('nurse.a', 'wrong')).error, (await checkLogin('nobody', 'wrong')).error);
  for (let i = 0; i < 7; i++) await checkLogin('nurse.a', 'wrong');
  assert.match((await checkLogin('nurse.a', 'first-pass-1')).error ?? '', /5 นาที/);
  assert.ok((await checkLogin('nurse.a', 'first-pass-1', new Date(Date.now() + 6 * 60_000))).user);
  await db.session.create({ data: { tokenHash: 't', userId: u.id, expiresAt: new Date(Date.now() + 1e6) } });
  await setActive(admin, u.id, false);
  assert.equal(await db.session.count(), 0);
  assert.match((await checkLogin('nurse.a', 'first-pass-1')).error ?? '', /ระงับ/);
  await setActive(admin, u.id, true);
  await resetPassword(admin, u.id, 'second-pass');
  assert.ok(!(await checkLogin('nurse.a', 'first-pass-1')).user);
  await assert.rejects(changeOwnPassword(u.id, 'nope', 'third-pass-3'), /ปัจจุบัน/);
  await changeOwnPassword(u.id, 'second-pass', 'third-pass-3');
  assert.ok((await checkLogin('nurse.a', 'third-pass-3')).user);
});
test('there is always one active admin', async () => {
  await assert.rejects(setActive(admin, admin, false), /ตัวเอง/);
  await assert.rejects(updateUser(admin, admin, { ...person, role: 'HEAD' }), /อย่างน้อย 1/);
});
test('roles match the approved table', () => {
  const row = (id: string) => (['view', 'move', 'check', 'drugs', 'reports', 'export', 'users'] as const).map((p) => +can(id as 'ADMIN', p)).join('');
  assert.deepEqual(ROLES.map((r) => row(r.id)), ['1111111', '1111110', '1110100', '1000110']);
});

test('a drug needs the amount the ward must hold', async () => {
  const x = { generic: 'NSS', strength: '0.9%', form: 'สารน้ำ', unit: 'ขวด' };
  for (const required of [0, -1, 1.5, NaN, 100_001, undefined, null, '5'] as number[]) await assert.rejects(saveDrug(admin, { ...x, required }), /จำนวนที่ต้องมี/);
  const { id } = await saveDrug(admin, { ...x, required: 5 });
  assert.equal((await saveDrug(admin, { ...x, required: 8 }, id)).required, 8);
  await assert.rejects(saveDrug(admin, { ...x, required: 0 }, id), /จำนวนที่ต้องมี/);
  assert.equal((await db.drug.findUniqueOrThrow({ where: { id } })).required, 8);
});

test('a stock check keeps what each drug had to have that day', async () => {
  await doc('WITHDRAW', [[drug, '2027-06-02', 6], [drug, '2027-10-31', 6]]); // must have 10, has 12; the other must have 10, has none
  const [a, b] = await stockItems();
  const check = await saveStockCheck(admin, [{ itemId: a.id, system: 6, counted: 6, reason: '' }, { itemId: b.id, system: 6, counted: 3, reason: 'หาไม่พบ' }], NOW);
  await saveDrug(admin, { generic: 'Ceftriaxone', strength: '1 g', form: 'ยาฉีด', unit: 'vial', required: 2 }, drug);
  const { drugs, lines } = await db.stockCheck.findUniqueOrThrow({ where: { id: check.id }, include: { drugs: { orderBy: { drugId: 'asc' } }, lines: { include: { stockItem: true } } } });
  assert.deepEqual(drugs.map((d) => [d.drugId, d.required]), [[drug, 10], [other, 10]]);
  assert.equal(shortDrugs(drugs, lines), 2); // 6 + 3 of 10, and 0 of 10
  assert.equal(shortDrugs([{ drugId: drug, required: 9 }], lines), 0);
  assert.deepEqual(await balances(), [['2027-06-02', 6], ['2027-10-31', 3]]); // the ledger follows the count, not the required amount
});
