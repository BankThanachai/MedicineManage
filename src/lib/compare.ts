// One stock check seen per drug: what there must be, what the system has, what was counted. Used by the form and by the results.

/** `counted` is null until it is typed in. */
export type Lot = { key: number; expiry: string; system: number; counted: number | null };
export type Group<L extends Lot = Lot> = { drugId: number; drug: string; unit: string; required: number | null; lots: L[] };

/** `gap` compares with the required amount, `diff` with the system. Both are null while a lot is still to be counted. */
export function compare(g: Group) {
  const system = g.lots.reduce((t, l) => t + l.system, 0);
  const counted = g.lots.some((l) => l.counted === null) ? null : g.lots.reduce((t, l) => t + l.counted!, 0);
  return { system, counted, diff: counted === null ? null : counted - system, gap: counted === null || g.required === null ? null : counted - g.required };
}
/** Fewer than the ward must hold; false when that amount is not known. */
export const isShort = (g: Group) => (compare(g).gap ?? 0) < 0;
