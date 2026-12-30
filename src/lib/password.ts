const COMMON = ['password', 'passwd', 'passw', 'pass', 'admin', 'administrator', 'root', 'user', 'test', 'demo', 'login', 'welcome', 'letmein', 'changeme', 'secret', 'master', 'qwerty', 'qwertyuiop', 'asdfgh', 'asdfghjkl', 'zxcvbn', 'zxcvbnm', 'abc', 'abcd', 'abcdef', 'abcdefgh', 'iloveyou', 'monkey', 'dragon', 'football', 'sunshine', 'princess', 'superman', 'thailand', 'bangkok', 'hospital', 'nurse', 'doctor', 'pharmacy', 'medicine', 'ward'];
const LOOKS: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's', '!': 'i' };

/** Passwords that are among the first to be guessed: P@ssw0rd123, Medicine2026, 12345678, or the username. */
export function easyToGuess(password: string, username: string) {
  const low = password.toLowerCase(), plain = (s: string) => s.replace(/[013457@$!]/g, (c) => LOOKS[c]).replace(/[^a-z]/g, '');
  if (new Set(low).size < 5 || /^[\x20-\x60\x7b-\x7e]*$/.test(low)) return true;
  // without the numbers and signs people add at either end, and with 0 read as o, @ as a …
  const core = [low, low.replace(/^[^a-z@$]+/, ''), low.replace(/[^a-z]+$/, ''), low.replace(/^[^a-z@$]+|[^a-z]+$/g, '')].map(plain);
  if (core.some((c) => COMMON.includes(c) || (c.length > 0 && COMMON.includes(c.slice(0, c.length / 2)) && c.slice(0, c.length / 2).repeat(2) === c))) return true;
  return username.split(/[._]/).some((part) => part.length >= 4 && low.includes(part));
}

/** Why this password cannot be used, or ''. The forms show it; the server checks it again. */
export function passwordProblem(password: string, username: string) {
  if (password.length < 8) return 'รหัสผ่านต้องมีอย่างน้อย 8 ตัว';
  if (new TextEncoder().encode(password).length > 72) return 'รหัสผ่านยาวเกินไป'; // bcrypt reads no further
  return easyToGuess(password, username) ? 'รหัสผ่านนี้เดาง่ายเกินไป อย่าใช้ชื่อบัญชี ตัวเลขล้วน หรือคำที่ใช้กันบ่อย เช่น password' : '';
}

/** 12 characters without look-alikes (0/O, 1/l/I), in groups that are easy to read out. */
export function newPassword() {
  const set = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789', out: string[] = [];
  while (out.length < 12) for (const b of crypto.getRandomValues(new Uint8Array(24))) if (b < 256 - (256 % set.length) && out.length < 12) out.push(set[b % set.length]);
  return out.join('').replace(/(.{4})(?=.)/g, '$1-');
}
