// Wrong sign-ins from one address. Kept in memory: the app runs as one process, and a restart may start over.
// High enough for a whole shift behind the hospital's single address; each account has its own lock as well.
const MAX = 60, WINDOW = 5 * 60_000;
const seen = new Map<string, { n: number; until: number }>();

/** Counts an attempt before the password is checked; false when the address has used them all. */
export function takeAttempt(ip: string, now = Date.now()) {
  if (seen.size > 5000) for (const [k, v] of seen) if (v.until <= now) seen.delete(k);
  let a = seen.get(ip);
  if (!a || a.until <= now) seen.set(ip, (a = { n: 0, until: now + WINDOW }));
  if (a.n >= MAX) return false;
  a.n++;
  return true;
}
/** A correct password does not count. */
export function giveBack(ip: string) {
  const a = seen.get(ip);
  if (a && a.n > 0) a.n--;
}
