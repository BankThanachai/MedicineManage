// Filters live in the address, so reload, back and export all see the same list.
import { isIsoDate, todayIso } from './dates';

export type Search = Promise<Record<string, string | string[] | undefined>>;
export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
export const ids = (v: string | string[] | undefined) => [...new Set(one(v).split(',').map(Number).filter((n) => Number.isInteger(n) && n > 0 && n < 2 ** 31))].slice(0, 200);
const date = (v: string | string[] | undefined) => (isIsoDate(one(v)) ? one(v) : '');

/** From/to as chosen; neither in the address = this month so far; present but empty = no limit. */
export function range(p: { from?: string | string[]; to?: string | string[] }, today = todayIso()) {
  if (p.from === undefined && p.to === undefined) return { from: `${today.slice(0, 8)}01`, to: today };
  return { from: date(p.from), to: date(p.to) };
}
export const query = (p: Record<string, string | number | undefined>) => {
  const q = new URLSearchParams(Object.entries(p).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)]));
  return q.size ? `?${q}` : '';
};
export const badRange = (from: string, to: string) => !!from && !!to && from > to;
export const kindOf = (v: string | string[] | undefined) => (['WITHDRAW', 'RETURN', 'ADJUST'] as const).find((k) => k === one(v));
