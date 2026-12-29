// The same tables feed the PDF and the Excel file.
import { periodText, thDate, thDateTime, todayIso } from '@/lib/dates';
import { db } from '@/lib/db';
import { isNear, timeLeft } from '@/lib/expiry';
import { byName, drugName, shortName } from '@/lib/options';
import { KIND_NAME, movementSums, stockItems, totals, transactions } from '@/lib/stock';
import type { EntryKind } from '@/generated/prisma/enums';

export type Cell = string | number;
export type Column = { label: string; width: number; align?: 'left' | 'center' | 'right'; signed?: boolean };
export type Sheet = { name: string; title: string; columns: Column[]; rows: Cell[][]; total?: Cell[]; empty: string };
/** `pdf` and `xlsx` list the tables each file holds. */
export type Report = { title: string; period: string; file: string; pdf: Sheet[]; xlsx: Sheet[] };

const stamp = (iso: string) => thDate(iso).replace(/\//g, '');
const spanName = (from: string, to: string) => [from, to].filter(Boolean).map(stamp).join('-') || 'ทุกวันที่';

async function transactionSheet(f: { from: string; to: string; drugIds?: number[]; kind?: EntryKind }, withDrug: boolean): Promise<Sheet> {
  const rows = await transactions(f);
  return {
    name: 'ราย transaction', title: 'ราย transaction', empty: 'ไม่มีรายการในช่วงนี้',
    columns: [
      { label: 'วันที่ / เวลา', width: 24 }, { label: 'เลขที่ / ที่มา', width: 18 }, { label: 'ประเภท', width: 11 }, ...(withDrug ? [{ label: 'ยา', width: 26 }] : []),
      { label: 'วันหมดอายุ', width: 17, align: 'center' }, { label: 'จำนวน', width: 10, align: 'right', signed: true }, { label: 'หน่วย', width: 9, align: 'center' }, { label: 'สาเหตุ', width: 16 }, { label: 'ผู้บันทึก', width: 18 },
    ],
    rows: rows.map((e) => [thDateTime(e.at), e.docNo ?? 'เช็ค stock', KIND_NAME[e.kind], ...(withDrug ? [e.drug] : []), thDate(e.expiry), e.qty, e.unit, e.reason, shortName(e.user)]),
  };
}

async function stockSheet(today: string, asOf: string, drugIds?: number[], onlyNear = false): Promise<Sheet> {
  const items = (await stockItems({ asOf, drugIds })).filter((i) => !onlyNear || isNear(i.expiry, today)).sort((a, b) => byName(a.drug, b.drug) || a.expiry.localeCompare(b.expiry));
  return {
    name: 'ยอดคงเหลือแยกวันหมดอายุ', title: `ยอดคงเหลือ แยกตามวันหมดอายุ ณ ${thDate(asOf)}`, empty: 'ไม่มียาคงเหลือ',
    columns: [{ label: 'รายการยา', width: 32 }, { label: 'รูปแบบ', width: 12 }, { label: 'วันหมดอายุ', width: 15, align: 'center' }, { label: 'คงเหลือ', width: 11, align: 'right' }, { label: 'หน่วย', width: 10, align: 'center' }, { label: 'สถานะ', width: 20 }],
    rows: items.map((i) => [i.drug, i.form, thDate(i.expiry), i.balance, i.unit, timeLeft(i.expiry, today).text]),
  };
}

export async function movementReport(f: { from: string; to: string; drugIds: number[] }): Promise<Report> {
  const today = todayIso(), asOf = f.to && f.to < today ? f.to : today;
  const [sums, stock, tx, stockNow] = await Promise.all([movementSums(f), stockItems({ asOf, drugIds: f.drugIds }), transactionSheet(f, true), stockSheet(today, asOf, f.drugIds)]);
  const left = (id: number) => stock.filter((i) => i.drugId === id).reduce((t, i) => t + i.balance, 0), t = totals(sums);
  const summary: Sheet = {
    name: 'สรุปรายตัวยา', title: 'สรุปยอดเบิก – คืน – ปรับยอด รายตัวยา', empty: 'ไม่มีรายการเบิก คืน หรือปรับยอดในช่วงนี้',
    columns: [{ label: 'ลำดับ', width: 7, align: 'center' }, { label: 'รายการยา', width: 28 }, { label: 'หน่วย', width: 10, align: 'center' }, { label: 'เบิก', width: 9, align: 'right' }, { label: 'คืน', width: 9, align: 'right' }, { label: 'ปรับยอด', width: 11, align: 'right', signed: true }, { label: 'สุทธิ', width: 10, align: 'right' }, { label: `คงเหลือ ${thDate(asOf).slice(0, 5)}`, width: 16, align: 'right' }],
    rows: sums.map((s, i) => [i + 1, s.drug, s.unit, s.inQ, s.outQ, s.adj, s.net, left(s.drugId)]),
    total: sums.length ? ['', 'รวม', '', t.inQ, t.outQ, t.adj, t.net, sums.reduce((n, s) => n + left(s.drugId), 0)] : undefined,
  };
  const near = (await stockItems({ drugIds: f.drugIds })).filter((i) => isNear(i.expiry, today));
  const toReturn: Sheet = {
    name: 'ใกล้หมดอายุ', title: `ยาที่เหลืออายุไม่เกิน 6 เดือน ณ ${thDate(today)} (ต้องทำรายการคืน)`, empty: 'ไม่มียาที่เหลืออายุไม่เกิน 6 เดือน',
    columns: [{ label: 'รายการยา', width: 40 }, { label: 'วันหมดอายุ', width: 20, align: 'center' }, { label: 'คงเหลือ', width: 16, align: 'right' }, { label: 'คืนแล้ว / ลงชื่อ', width: 24, align: 'center' }],
    rows: near.map((i) => [i.drug, thDate(i.expiry), `${i.balance} ${i.unit}`, '']),
  };
  return { title: 'รายงานสรุปการเบิก – คืนยา', period: periodText(f.from, f.to), file: `รายงานเบิกคืน_${spanName(f.from, f.to)}`, pdf: [summary, toReturn], xlsx: [summary, tx, stockNow] };
}

export async function drugReport(f: { from: string; to: string; id: number; kind?: EntryKind }): Promise<Report | null> {
  const drug = await db.drug.findUnique({ where: { id: f.id, deletedAt: null } });
  if (!drug) return null;
  const tx = await transactionSheet({ ...f, drugIds: [f.id] }, false), name = drugName(drug);
  const only = f.kind ? ` · เฉพาะ${KIND_NAME[f.kind]}` : '';
  return { title: `รายการเบิก – คืน – ปรับยอด ${name}`, period: periodText(f.from, f.to) + only, file: `รายงานเบิกคืน_${name.replace(/[^\p{L}\p{M}\p{N}.%]+/gu, '-')}_${spanName(f.from, f.to)}`, pdf: [tx], xlsx: [tx] };
}

export async function stockReport(onlyNear: boolean): Promise<Report> {
  const today = todayIso(), sheet = await stockSheet(today, today, undefined, onlyNear);
  return { title: 'รายงานยอดคงเหลือ', period: `ณ วันที่ ${thDate(today)}${onlyNear ? ' · เฉพาะที่เหลืออายุไม่เกิน 6 เดือน' : ''}`, file: `ยอดคงเหลือ_${stamp(today)}`, pdf: [sheet], xlsx: [sheet] };
}
