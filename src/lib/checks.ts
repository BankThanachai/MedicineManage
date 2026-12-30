import { db } from './db';
import { addDays, dayStart } from './dates';

export const deltas = (lines: { system: number; counted: number }[]) =>
  lines.reduce((t, l) => { const d = l.counted - l.system; return { off: t.off + (d ? 1 : 0), short: t.short + Math.min(d, 0), over: t.over + Math.max(d, 0) }; }, { off: 0, short: 0, over: 0 });

/** How many drugs were counted below what the ward must hold; a drug with nothing in stock counts as 0. */
export const shortDrugs = (drugs: { drugId: number; required: number }[], lines: { counted: number; stockItem: { drugId: number } }[]) =>
  drugs.filter((d) => lines.reduce((t, l) => (l.stockItem.drugId === d.drugId ? t + l.counted : t), 0) < d.required).length;

/** Differences found from `days` days ago up to now, today included. */
export async function recentDeltas(today: string, days: number) {
  return deltas(await db.stockCheckLine.findMany({ where: { stockCheck: { deletedAt: null, at: { gte: dayStart(addDays(today, 1 - days)) } } } }));
}
export const checkedToday = (today: string) => db.stockCheck.findFirst({ where: { deletedAt: null, at: { gte: dayStart(today) } }, orderBy: { at: 'desc' } });
