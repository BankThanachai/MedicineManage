// Stock rules, kept apart from the screens. Every balance is the sum of ledger entries.
import { Prisma } from '@/generated/prisma/client';
import type { DocType, EntryKind } from '@/generated/prisma/enums';
import { db, type Tx } from './db';
import { addDays, atNow, dayStart, fromDbDate, isIsoDate, isoOf, thDate, toDbDate, todayIso } from './dates';
import { alertDate, isNear } from './expiry';
import { byName, drugName, nameKey, PLACES, REASONS, FORMS, UNITS } from './options';

/** A problem the user can fix; its message is shown on the form. */
export class RuleError extends Error {}

const MAX_QTY = 100_000;
const isQty = (n: unknown): n is number => Number.isInteger(n) && (n as number) > 0 && (n as number) <= MAX_QTY;

// ---------- soft delete

/** Ledger entries that count: those of a deleted document or stock check are left out. Every balance and report reads this. */
const LIVE = Prisma.sql`(
  SELECT e.* FROM "LedgerEntry" e
  LEFT JOIN "Document" ed ON ed.id = e."documentId" LEFT JOIN "StockCheck" ec ON ec.id = e."stockCheckId"
  WHERE ed."deletedAt" IS NULL AND ec."deletedAt" IS NULL)`;
/** The same rule for Prisma queries. */
const live = {
  AND: [{ OR: [{ documentId: null }, { document: { deletedAt: null } }] }, { OR: [{ stockCheckId: null }, { stockCheck: { deletedAt: null } }] }],
} satisfies Prisma.LedgerEntryWhereInput;

/** Has this drug been withdrawn, returned or adjusted (deleted records aside)? */
export const drugInUse = async (id: number, tx: Tx = db) => !!(await tx.ledgerEntry.findFirst({ where: { ...live, stockItem: { drugId: id } }, select: { id: true } }));

export async function deleteDrug(userId: number, id: number) {
  await db.$transaction(async (tx) => {
    // createDocument holds a share lock on its drugs, so a document being saved right now is seen here
    await tx.$queryRaw`SELECT id FROM "Drug" WHERE id = ${id} FOR UPDATE`;
    const drug = await tx.drug.findFirst({ where: { id, deletedAt: null } });
    if (!drug) throw new RuleError('ไม่พบยานี้ อาจถูกลบไปแล้ว');
    if (await drugInUse(id, tx)) throw new RuleError(`ลบ ${drugName(drug)} ไม่ได้ เพราะมีรายการเบิก คืน หรือปรับยอดของยานี้แล้ว`);
    await tx.drug.update({ where: { id }, data: { deletedAt: new Date(), nameKey: null } });
    await tx.auditLog.create({ data: { userId, action: 'drug.delete', detail: `${drugName(drug)} (#${id})` } });
  });
}

/** Refuses when stock that came in with this record has already gone out again: the balance would drop below 0, now or on a day since. */
async function mustStayPositive(tx: Tx, what: string, at: Date, entries: { stockItemId: number; qty: number }[]) {
  const added = entries.filter((e) => e.qty > 0);
  const balances = await lockBalances(tx, entries.map((e) => e.stockItemId));
  const lowest = await lowestSince(tx, added.map((e) => e.stockItemId), isoOf(at));
  const bad = added.find((e) => lowest.get(e.stockItemId)!.balance < e.qty);
  if (!bad) return;
  const item = await tx.stockItem.findUniqueOrThrow({ where: { id: bad.stockItemId }, include: { drug: true } }), low = lowest.get(item.id)!, now = balances.get(item.id)!;
  throw new RuleError(`ลบ${what}ไม่ได้ เพราะ ${drugName(item.drug)} หมดอายุ ${thDate(fromDbDate(item.expiry))} ${now < bad.qty ? `คงเหลือ ${now}` : `ณ วันที่ ${thDate(low.day)} เหลือ ${low.balance}`} แต่รายการนี้เพิ่มไว้ ${bad.qty} ต้องลบรายการคืนหรือปรับยอดที่ทำทีหลังก่อน`);
}

export async function deleteDocument(userId: number, id: number) {
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Document" WHERE id = ${id} FOR UPDATE`;
    const doc = await tx.document.findFirst({ where: { id, deletedAt: null }, include: { entries: true } });
    if (!doc) throw new RuleError('ไม่พบเอกสารนี้ อาจถูกลบไปแล้ว');
    await mustStayPositive(tx, `${doc.type === 'WITHDRAW' ? 'ใบเบิก' : 'ใบคืน'} ${doc.no} `, doc.docAt, doc.entries);
    await tx.document.update({ where: { id }, data: { deletedAt: new Date() } });
    await tx.auditLog.create({ data: { userId, action: 'document.delete', detail: doc.no } });
    return doc;
  });
}

export async function deleteStockCheck(userId: number, id: number) {
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "StockCheck" WHERE id = ${id} FOR UPDATE`;
    const check = await tx.stockCheck.findFirst({ where: { id, deletedAt: null }, include: { entries: true } });
    if (!check) throw new RuleError('ไม่พบผลเช็คนี้ อาจถูกลบไปแล้ว');
    await mustStayPositive(tx, 'ผลเช็คนี้', check.at, check.entries);
    await tx.stockCheck.update({ where: { id }, data: { deletedAt: new Date() } });
    await tx.auditLog.create({ data: { userId, action: 'stock-check.delete', detail: `#${id} ${check.at.toISOString()}` } });
  });
}

// ---------- balances

export type Item = { id: number; drugId: number; drug: string; form: string; unit: string; expiry: string; enteredOn: string; balance: number };

/** Everything in stock, earliest expiry first; `asOf` = at the end of that day. */
export async function stockItems(opts: { asOf?: string; drugIds?: number[] } = {}, tx: Tx = db): Promise<Item[]> {
  const until = opts.asOf ? Prisma.sql`AND l.at < ${dayStart(addDays(opts.asOf, 1))}` : Prisma.empty;
  const only = opts.drugIds?.length ? Prisma.sql`WHERE d.id IN (${Prisma.join(opts.drugIds)})` : Prisma.empty;
  const rows = await tx.$queryRaw<{ id: number; drugId: number; generic: string; strength: string; form: string; unit: string; expiry: Date; enteredOn: Date; balance: number }[]>`
    SELECT i.id, i."drugId", d.generic, d.strength, d.form, d.unit, i.expiry, i."enteredOn", SUM(l.qty)::int AS balance
    FROM "StockItem" i
    JOIN "Drug" d ON d.id = i."drugId"
    JOIN ${LIVE} l ON l."stockItemId" = i.id ${until}
    ${only}
    GROUP BY i.id, d.id
    HAVING SUM(l.qty) <> 0
    ORDER BY i.expiry, d.generic, d.strength`;
  return rows.map(({ generic, strength, ...r }) => ({ ...r, drug: drugName({ generic, strength }), expiry: fromDbDate(r.expiry), enteredOn: fromDbDate(r.enteredOn) }));
}

/** Locks the stock items (always in id order, so two saves cannot deadlock) and returns their balances. */
async function lockBalances(tx: Tx, ids: number[]) {
  const balances = new Map<number, number>(ids.map((id) => [id, 0]));
  if (!ids.length) return balances;
  await tx.$queryRaw`SELECT id FROM "StockItem" WHERE id IN (${Prisma.join(ids)}) ORDER BY id FOR UPDATE`;
  const sums = await tx.ledgerEntry.groupBy({ by: ['stockItemId'], where: { ...live, stockItemId: { in: ids } }, _sum: { qty: true } });
  for (const s of sums) balances.set(s.stockItemId, s._sum.qty ?? 0);
  return balances;
}

/** The lowest end-of-day balance of each stock item from `day` until now, and the day it was that low. Call after lockBalances. */
async function lowestSince(tx: Tx, ids: number[], day: string) {
  const entries = await tx.ledgerEntry.findMany({ where: { ...live, stockItemId: { in: ids } }, select: { stockItemId: true, qty: true, at: true }, orderBy: { at: 'asc' } });
  return new Map(ids.map((id) => {
    const mine = entries.filter((e) => e.stockItemId === id), days = [...new Set([day, ...mine.map((e) => isoOf(e.at)).filter((d) => d > day)])];
    const ends = days.map((d) => ({ day: d, balance: mine.reduce((t, e) => (isoOf(e.at) <= d ? t + e.qty : t), 0) }));
    return [id, ends.reduce((a, b) => (b.balance < a.balance ? b : a))] as const;
  }));
}

// ---------- drugs

export type DrugInput = { generic: string; strength: string; form: string; unit: string; required: number };

const cleanDrug = (x: DrugInput) => {
  const d = { generic: x.generic.trim().replace(/\s+/g, ' '), strength: x.strength.trim().replace(/\s+/g, ' '), form: x.form, unit: x.unit, required: x.required };
  if (!d.generic) throw new RuleError('ใส่ชื่อสามัญของยา');
  if (!d.strength) throw new RuleError('ใส่ความแรงของยา');
  if (d.generic.length > 120 || d.strength.length > 60) throw new RuleError('ชื่อยาหรือความแรงยาวเกินไป');
  if (!FORMS.includes(d.form) || !UNITS.includes(d.unit)) throw new RuleError('เลือกรูปแบบและหน่วยนับจากรายการ');
  if (!isQty(d.required)) throw new RuleError('ใส่จำนวนที่ต้องมีเป็นเลขจำนวนเต็มตั้งแต่ 1');
  return { ...d, nameKey: nameKey(d.generic, d.strength) };
};
const isDuplicate = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';

export async function saveDrug(userId: number, input: DrugInput, id?: number) {
  const data = cleanDrug(input);
  try {
    return await db.$transaction(async (tx) => {
      if (id) {
        await tx.$queryRaw`SELECT id FROM "Drug" WHERE id = ${id} FOR UPDATE`;
        const old = await tx.drug.findFirst({ where: { id, deletedAt: null } });
        if (!old) throw new RuleError('ไม่พบยานี้');
        if (old.unit !== data.unit && (await drugInUse(id, tx))) throw new RuleError('ยานี้มีรายการเบิกแล้ว จึงเปลี่ยนหน่วยนับไม่ได้');
        await tx.auditLog.create({ data: { userId, action: 'drug.update', detail: `${drugName(old)} (${old.form}, ${old.unit}, ต้องมี ${old.required ?? '-'}) → ${drugName(data)} (${data.form}, ${data.unit}, ต้องมี ${data.required})` } });
        return tx.drug.update({ where: { id }, data });
      }
      await tx.auditLog.create({ data: { userId, action: 'drug.create', detail: `${drugName(data)} ต้องมี ${data.required}` } });
      return tx.drug.create({ data });
    });
  } catch (e) {
    if (isDuplicate(e)) throw new RuleError(`มี ${drugName(data)} ในระบบแล้ว ถ้าได้ยามาเพิ่ม ให้บันทึกที่ใบเบิก`);
    throw e;
  }
}

// ---------- ใบเบิก / ใบคืน

export type DocInput = { type: DocType; date: string; place: string; note: string; lines: { drugId: number; expiry: string; qty: number }[] };

export async function createDocument(userId: number, x: DocInput, now = new Date()) {
  const kind = x.type === 'WITHDRAW' ? 'เบิก' : 'คืน';
  const today = isoOf(now);
  if (!isIsoDate(x.date)) throw new RuleError(`ใส่วันที่${kind}`);
  if (x.date > today) throw new RuleError(`วันที่${kind}ต้องไม่เกินวันนี้`);
  if (!PLACES.includes(x.place)) throw new RuleError('เลือกสถานที่จากรายการ');
  if (x.note.length > 500) throw new RuleError('หมายเหตุยาวเกิน 500 ตัวอักษร');
  if (!x.lines.length) throw new RuleError('เพิ่มยาอย่างน้อย 1 รายการก่อนบันทึก');
  // same drug + same expiry date = one line
  const lines = new Map<string, { drugId: number; expiry: string; qty: number }>();
  for (const l of x.lines) {
    if (!Number.isInteger(l.drugId) || !isIsoDate(l.expiry) || !isQty(l.qty)) throw new RuleError('ทุกรายการต้องมีวันหมดอายุและจำนวนเป็นเลขจำนวนเต็ม');
    const key = `${l.drugId}|${l.expiry}`;
    lines.set(key, { ...l, qty: l.qty + (lines.get(key)?.qty ?? 0) });
  }
  if ([...lines.values()].some((l) => !isQty(l.qty))) throw new RuleError('จำนวนมากเกินไป');

  return db.$transaction(async (tx) => {
    const drugIds = [...new Set([...lines.values()].map((l) => l.drugId))];
    await tx.$queryRaw`SELECT id FROM "Drug" WHERE id IN (${Prisma.join(drugIds)}) ORDER BY id FOR SHARE`;
    const drugs = new Map((await tx.drug.findMany({ where: { id: { in: drugIds }, deletedAt: null } })).map((d) => [d.id, d]));
    const rows: { id: number; qty: number; label: string }[] = [];
    // always in the same order, so two documents saved together cannot block each other
    for (const [, l] of [...lines].sort(([a], [b]) => (a < b ? -1 : 1))) {
      const drug = drugs.get(l.drugId);
      if (!drug) throw new RuleError('มียาที่ไม่อยู่ในทะเบียน');
      const label = `${drugName(drug)} หมดอายุ ${thDate(l.expiry)}`;
      const key = { drugId: l.drugId, expiry: toDbDate(l.expiry) };
      if (x.type === 'WITHDRAW') {
        if (l.expiry < x.date) throw new RuleError(`${label} หมดอายุก่อนวันที่เบิก ตรวจวันหมดอายุอีกครั้ง`);
        await tx.stockItem.createMany({ data: { ...key, enteredOn: toDbDate(today) }, skipDuplicates: true });
      }
      const item = await tx.stockItem.findUnique({ where: { drugId_expiry: key } });
      if (!item) throw new RuleError(`${label} ไม่มีในคลัง`);
      rows.push({ id: item.id, qty: x.type === 'WITHDRAW' ? l.qty : -l.qty, label });
    }
    const balances = await lockBalances(tx, rows.map((r) => r.id));
    // a back-dated return must fit the stock there was on that day too, not only today's
    const lowest = x.type === 'RETURN' ? await lowestSince(tx, rows.map((r) => r.id), x.date) : null;
    for (const r of rows) {
      const bal = balances.get(r.id)!, low = lowest?.get(r.id);
      if (bal + r.qty < 0) throw new RuleError(`${r.label} คงเหลือ ${bal} คืน ${-r.qty} ไม่ได้`);
      if (low && low.balance + r.qty < 0) throw new RuleError(`${r.label} ณ วันที่ ${thDate(low.day)} มีในคลัง ${low.balance} คืน ${-r.qty} ไม่ได้ ตรวจวันที่คืนอีกครั้ง`);
      if (r.qty > 0 && bal === 0) {
        // back in stock after being empty: it counts as newly arrived, so it can alert again
        await tx.stockItem.update({ where: { id: r.id }, data: { enteredOn: toDbDate(today) } });
        await tx.alertRead.deleteMany({ where: { stockItemId: r.id } });
      }
    }
    const [y, m] = x.date.split('-').map(Number);
    const prefix = `${x.type === 'WITHDRAW' ? 'RQ' : 'RT'}-${String((y + 543) % 100).padStart(2, '0')}${String(m).padStart(2, '0')}`;
    const [{ last }] = await tx.$queryRaw<{ last: number }[]>`
      INSERT INTO "DocCounter" (prefix, last) VALUES (${prefix}, 1) ON CONFLICT (prefix) DO UPDATE SET last = "DocCounter".last + 1 RETURNING last`;
    const at = atNow(x.date, now);
    return tx.document.create({
      data: {
        no: `${prefix}-${String(last).padStart(3, '0')}`, type: x.type, docAt: at, place: x.place, note: x.note.trim(), userId,
        entries: { create: rows.map((r) => ({ stockItemId: r.id, kind: x.type, qty: r.qty, at, userId })) },
      },
    });
  });
}

export async function findDocument(no: string) {
  const doc = await db.document.findUnique({
    where: { no, deletedAt: null },
    include: { user: true, entries: { include: { stockItem: { include: { drug: true } } }, orderBy: { id: 'asc' } } },
  });
  if (!doc) return null;
  const { entries, ...rest } = doc;
  return { ...rest, items: entries.map((e) => ({ id: e.id, drug: drugName(e.stockItem.drug), unit: e.stockItem.drug.unit, expiry: fromDbDate(e.stockItem.expiry), qty: Math.abs(e.qty) })) };
}

const between = (from: string, to: string) => ({ ...(from && { gte: dayStart(from) }), ...(to && { lt: dayStart(addDays(to, 1)) }) });

export async function listDocuments(f: { type: DocType; from: string; to: string; drugIds: number[]; page: number; size: number }) {
  const where: Prisma.DocumentWhereInput = {
    deletedAt: null, type: f.type, docAt: between(f.from, f.to),
    // a document matches when it holds at least one of the picked drugs
    ...(f.drugIds.length && { entries: { some: { stockItem: { drugId: { in: f.drugIds } } } } }),
  };
  const total = await db.document.count({ where });
  const page = clampPage(f.page, total, f.size);
  const docs = await db.document.findMany({
    where, orderBy: [{ docAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * f.size, take: f.size,
    include: { user: true, entries: { select: { stockItem: { select: { drugId: true } } } } },
  });
  return { total, page, rows: docs.map(({ entries, ...d }) => ({ ...d, nDrugs: new Set(entries.map((e) => e.stockItem.drugId)).size })) };
}
export const clampPage = (page: number, total: number, size: number) => Math.min(Math.max(1, page || 1), Math.max(1, Math.ceil(total / size)));

// ---------- เช็ค stock

export type CountInput = { itemId: number; system: number; counted: number; reason: string };

export async function saveStockCheck(userId: number, input: CountInput[], now = new Date()) {
  if (!input.length) throw new RuleError('ไม่มียาให้นับ');
  if (new Set(input.map((c) => c.itemId)).size !== input.length) throw new RuleError('มีรายการซ้ำ เปิดหน้านี้ใหม่แล้วลองอีกครั้ง');
  for (const c of input) {
    if (!Number.isInteger(c.itemId) || !Number.isInteger(c.counted) || c.counted < 0 || c.counted > MAX_QTY) throw new RuleError('จำนวนที่นับต้องเป็นเลขจำนวนเต็มตั้งแต่ 0');
    if (c.counted !== c.system && !REASONS.includes(c.reason)) throw new RuleError('เลือกสาเหตุของรายการที่ไม่ตรง');
  }
  return db.$transaction(async (tx) => {
    const inStock = await tx.$queryRaw<{ id: number }[]>`SELECT i.id FROM "StockItem" i JOIN ${LIVE} l ON l."stockItemId" = i.id GROUP BY i.id HAVING SUM(l.qty) <> 0`;
    const ids = [...new Set([...inStock.map((r) => r.id), ...input.map((c) => c.itemId)])];
    const balances = await lockBalances(tx, ids);
    // someone saved a document while this count was being typed
    if (ids.length !== input.length || input.some((c) => balances.get(c.itemId) !== c.system))
      throw new RuleError('มีการเบิก คืน หรือปรับยอดระหว่างที่นับ โหลดหน้านี้ใหม่เพื่อดูยอดล่าสุดแล้วนับอีกครั้ง');
    // kept with the check, so changing a drug later does not rewrite old results
    const drugs = await tx.drug.findMany({ where: { deletedAt: null, required: { not: null } }, select: { id: true, required: true } });
    return tx.stockCheck.create({
      data: {
        at: now, userId,
        drugs: { create: drugs.map((d) => ({ drugId: d.id, required: d.required! })) },
        lines: { create: input.map((c) => ({ stockItemId: c.itemId, system: c.system, counted: c.counted, reason: c.counted === c.system ? '' : c.reason })) },
        entries: { create: input.filter((c) => c.counted !== c.system).map((c) => ({ stockItemId: c.itemId, kind: 'ADJUST' as const, qty: c.counted - c.system, at: now, reason: c.reason, userId })) },
      },
    });
  });
}

// ---------- แจ้งเตือน

export type Alert = Item & { at: string; unread: boolean };

/** One alert per item still in stock, newest first. */
export async function alertsFor(userId: number, today = todayIso()): Promise<Alert[]> {
  const [items, reads] = await Promise.all([stockItems(), db.alertRead.findMany({ where: { userId } })]);
  const read = new Set(reads.map((r) => r.stockItemId));
  return items
    .filter((i) => isNear(i.expiry, today))
    .map((i) => ({ ...i, at: alertDate(i.expiry, i.enteredOn), unread: !read.has(i.id) }))
    .sort((a, b) => (a.at === b.at ? a.expiry.localeCompare(b.expiry) : b.at.localeCompare(a.at)));
}

export async function markRead(userId: number, itemIds?: number[]) {
  const ids = (await alertsFor(userId)).filter((a) => a.unread && (!itemIds || itemIds.includes(a.id))).map((a) => a.id);
  await db.alertRead.createMany({ data: ids.map((stockItemId) => ({ userId, stockItemId })), skipDuplicates: true });
}

// ---------- รายงาน

export type Sum = { drugId: number; drug: string; unit: string; inQ: number; outQ: number; adj: number; net: number };
export type Range = { from: string; to: string };

export async function movementSums(f: Range & { drugIds?: number[] }): Promise<Sum[]> {
  const cond = [Prisma.sql`TRUE`];
  if (f.from) cond.push(Prisma.sql`l.at >= ${dayStart(f.from)}`);
  if (f.to) cond.push(Prisma.sql`l.at < ${dayStart(addDays(f.to, 1))}`);
  if (f.drugIds?.length) cond.push(Prisma.sql`d.id IN (${Prisma.join(f.drugIds)})`);
  const rows = await db.$queryRaw<{ drugId: number; generic: string; strength: string; unit: string; inQ: number; outQ: number; adj: number }[]>`
    SELECT d.id AS "drugId", d.generic, d.strength, d.unit,
      COALESCE(SUM(l.qty) FILTER (WHERE l.kind = 'WITHDRAW'), 0)::int AS "inQ",
      COALESCE(-SUM(l.qty) FILTER (WHERE l.kind = 'RETURN'), 0)::int AS "outQ",
      COALESCE(SUM(l.qty) FILTER (WHERE l.kind = 'ADJUST'), 0)::int AS adj
    FROM ${LIVE} l JOIN "StockItem" i ON i.id = l."stockItemId" JOIN "Drug" d ON d.id = i."drugId"
    WHERE ${Prisma.join(cond, ' AND ')}
    GROUP BY d.id`;
  return rows.map(({ generic, strength, ...r }) => ({ ...r, drug: drugName({ generic, strength }), net: r.inQ - r.outQ + r.adj })).sort((a, b) => byName(a.drug, b.drug));
}
export const totals = (rows: Sum[]) =>
  rows.reduce((t, r) => ({ inQ: t.inQ + r.inQ, outQ: t.outQ + r.outQ, adj: t.adj + r.adj, net: t.net + r.net }), { inQ: 0, outQ: 0, adj: 0, net: 0 });

export async function transactions(f: Range & { drugIds?: number[]; kind?: EntryKind }) {
  const rows = await db.ledgerEntry.findMany({
    where: { ...live, at: between(f.from, f.to), kind: f.kind, ...(f.drugIds?.length && { stockItem: { drugId: { in: f.drugIds } } }) },
    include: { document: true, user: true, stockItem: { include: { drug: true } } },
    orderBy: [{ at: 'asc' }, { id: 'asc' }],
  });
  return rows.map((e) => ({
    id: e.id, at: e.at, kind: e.kind, qty: e.qty, reason: e.reason, user: e.user, docNo: e.document?.no ?? null, stockCheckId: e.stockCheckId,
    drug: drugName(e.stockItem.drug), unit: e.stockItem.drug.unit, expiry: fromDbDate(e.stockItem.expiry),
  }));
}
export const KIND_NAME: Record<EntryKind, string> = { WITHDRAW: 'เบิก', RETURN: 'คืน', ADJUST: 'ปรับยอด' };
