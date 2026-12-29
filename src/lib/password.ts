/** 12 characters without look-alikes (0/O, 1/l/I), in groups that are easy to read out. */
export function newPassword() {
  const set = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789', out: string[] = [];
  while (out.length < 12) for (const b of crypto.getRandomValues(new Uint8Array(24))) if (b < 256 - (256 % set.length) && out.length < 12) out.push(set[b % set.length]);
  return out.join('').replace(/(.{4})(?=.)/g, '$1-');
}
