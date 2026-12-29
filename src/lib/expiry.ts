import { addDays, addMonths } from './dates';

export const ALERT_MONTHS = 6;

/** 6 months or less left (also true once expired). */
export const isNear = (expiry: string, today: string) => addMonths(expiry, -ALERT_MONTHS) <= today;

/** One alert per item: the day it has 6 months left, or the day it came in when it already had less. */
export const alertDate = (expiry: string, enteredOn: string) => {
  const six = addMonths(expiry, -ALERT_MONTHS);
  return six > enteredOn ? six : enteredOn;
};

export type Left = { text: string; cls: 'st' | 'st warn' | 'st now' };

/** Time left in calendar months and days, e.g. "อีก 5 เดือน 12 วัน", "อีก 1 ปี 4 เดือน". */
export function timeLeft(expiry: string, today: string): Left {
  if (expiry < today) return { text: 'หมดอายุแล้ว', cls: 'st now' };
  if (expiry === today) return { text: 'หมดอายุวันนี้', cls: 'st now' };
  let n = 0;
  while (addMonths(today, n + 1) <= expiry) n++;
  let d = 0;
  while (addDays(addMonths(today, n), d) < expiry) d++;
  const part = (v: number, u: string) => (v ? ` ${v} ${u}` : '');
  const text = 'อีก' + (n >= 12 ? part(Math.floor(n / 12), 'ปี') + part(n % 12, 'เดือน') : part(n, 'เดือน') + part(d, 'วัน'));
  return { text, cls: isNear(expiry, today) ? 'st warn' : 'st' };
}
