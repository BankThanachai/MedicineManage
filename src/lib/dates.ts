// Calendar dates travel as 'YYYY-MM-DD' strings; screens show dd/mm/พ.ศ.
const TZ = '+07:00'; // Thailand has no daylight saving time

const pad = (n: number) => String(n).padStart(2, '0');
const parts = (iso: string) => iso.split('-').map(Number) as [number, number, number];
const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

export const isIsoDate = (s: unknown): s is string => {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = parts(s);
  return y >= 1900 && y <= 2200 && m >= 1 && m <= 12 && d >= 1 && d <= daysIn(y, m);
};

/** The calendar date in Thailand at this moment. */
export const isoOf = (at: Date) => new Date(at.getTime() + 7 * 3600_000).toISOString().slice(0, 10);
export const todayIso = () => isoOf(new Date());

/** First moment of the day in Thailand. */
export const dayStart = (iso: string) => new Date(`${iso}T00:00:00${TZ}`);
/** The chosen day, at the time of day it is now. */
export const atNow = (iso: string, now = new Date()) =>
  new Date(`${iso}T${new Date(now.getTime() + 7 * 3600_000).toISOString().slice(11, 23)}${TZ}`);

/** For @db.Date columns, which Prisma reads and writes as midnight UTC. */
export const toDbDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
export const fromDbDate = (d: Date) => d.toISOString().slice(0, 10);

export const addDays = (iso: string, n: number) => {
  const [y, m, d] = parts(iso);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

/** Same day n months away; the last day of the month when that day does not exist (31 Aug − 6 = 28 Feb). */
export const addMonths = (iso: string, n: number) => {
  const [y, m, d] = parts(iso);
  const k = y * 12 + (m - 1) + n;
  const yy = Math.floor(k / 12);
  const mm = (k % 12) + 1;
  return `${yy}-${pad(mm)}-${pad(Math.min(d, daysIn(yy, mm)))}`;
};

export const thDate = (iso: string) => {
  const [y, m, d] = parts(iso);
  return `${pad(d)}/${pad(m)}/${y + 543}`;
};
export const thDateTime = (at: Date) =>
  `${thDate(isoOf(at))} ${new Date(at.getTime() + 7 * 3600_000).toISOString().slice(11, 16)}`;

/** What someone typed as dd/mm/yyyy, in พ.ศ. or ค.ศ. (drug boxes print ค.ศ.). '' when it is not a date. */
export const parseThDate = (text: string) => {
  const x = text.trim().match(/^(\d{1,2})[/\-. ](\d{1,2})[/\-. ](\d{4})$/);
  if (!x) return '';
  const y = Number(x[3]);
  const iso = `${y >= 2400 ? y - 543 : y}-${pad(Number(x[2]))}-${pad(Number(x[1]))}`;
  return isIsoDate(iso) ? iso : '';
};

export const MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const WEEKDAYS = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
export const thLongDate = (iso: string) => {
  const [y, m, d] = parts(iso);
  return `${WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${d} ${MONTHS[m - 1]} ${y + 543}`;
};

export const periodText = (from: string, to: string) =>
  from && to ? `${thDate(from)} – ${thDate(to)}` : from ? `ตั้งแต่ ${thDate(from)}` : to ? `ถึง ${thDate(to)}` : 'ทุกวันที่';
