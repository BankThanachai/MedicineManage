import type { Role } from '@/generated/prisma/enums';

export const HOSPITAL_SYSTEM = 'คลังยาหอผู้ป่วยศัลยกรรมหญิง';

export const PLACES = ['ห้องยาผู้ป่วยใน (IPD)', 'คลังเวชภัณฑ์กลาง'];
export const FORM_UNIT: Record<string, string> = { ยาฉีด: 'vial', ยาเม็ด: 'tab', แคปซูล: 'cap', สารน้ำ: 'ขวด', ยาน้ำ: 'ขวด' };
export const FORMS = Object.keys(FORM_UNIT);
export const UNITS = ['vial', 'amp', 'syringe', 'tab', 'cap', 'ขวด'];
export const REASONS = ['หยิบไปใช้', 'แตก / เสียหาย', 'หมดอายุ ทิ้งแล้ว', 'นับผิดครั้งก่อน', 'หาไม่พบ'];
export const PREFIXES = ['พว.', 'พย.', 'ภก.', 'ภญ.', 'นพ.', 'พญ.', 'นาย', 'นาง', 'นางสาว'];
export const POSITIONS = ['พยาบาลวิชาชีพ', 'พยาบาลเทคนิค', 'หัวหน้าหอผู้ป่วย', 'เภสัชกร', 'ผู้ช่วยพยาบาล'];
export const WARDS = ['ศัลยกรรมหญิง', 'ศัลยกรรมชาย', 'อายุรกรรมหญิง'];

export type Perm = 'view' | 'move' | 'check' | 'drugs' | 'reports' | 'export' | 'users';
export const PERMS: [Perm, string][] = [
  ['view', 'ดูภาพรวมและแจ้งเตือนวันหมดอายุ'],
  ['move', 'บันทึกใบเบิก / ใบคืนยา'],
  ['check', 'เช็คและปรับ stock'],
  ['drugs', 'เพิ่ม / แก้ไขทะเบียนยา'],
  ['reports', 'ดูรายงานเบิก-คืนและยอดคงเหลือ'],
  ['export', 'Export PDF / Excel'],
  ['users', 'จัดการผู้ใช้งาน'],
];
export const ROLES: { id: Role; name: string; desc: string; can: Perm[] }[] = [
  { id: 'ADMIN', name: 'ผู้ดูแลระบบ', desc: 'ทุกเมนู รวมถึงจัดการผู้ใช้และทะเบียนยา', can: ['view', 'move', 'check', 'drugs', 'reports', 'export', 'users'] },
  { id: 'HEAD', name: 'หัวหน้าเวร', desc: 'บันทึกเบิก/คืน เช็ค stock เพิ่มยา ดูและ export รายงาน', can: ['view', 'move', 'check', 'drugs', 'reports', 'export'] },
  { id: 'NURSE', name: 'พยาบาล', desc: 'บันทึกเบิก/คืน เช็ค stock ดูแจ้งเตือนและยอดคงเหลือ', can: ['view', 'move', 'check', 'reports'] },
  { id: 'VIEWER', name: 'ดูรายงานเท่านั้น', desc: 'ดูและ export รายงาน ไม่แก้ไขข้อมูล', can: ['view', 'reports', 'export'] },
];
export const roleOf = (id: Role) => ROLES.find((r) => r.id === id)!;
export const can = (role: Role, perm: Perm) => roleOf(role).can.includes(perm);

export const USERNAME_RE = /^[a-z0-9._]{4,20}$/;
export const nameKey = (generic: string, strength: string) => (generic + strength).toLowerCase().replace(/\s+/g, '');
// upper and lower case together, and 50 mg before 100 mg
export const byName = new Intl.Collator('th', { numeric: true, sensitivity: 'base' }).compare;
export const drugName = (d: { generic: string; strength: string }) => `${d.generic} ${d.strength}`;

type Person = { prefix: string; firstName: string; lastName: string };
export const fullName = (u: Person) => `${u.prefix} ${u.firstName} ${u.lastName}`;
/** "พว. กมลวรรณ ส."; a leading vowel is skipped (เจริญ -> จ.) */
export const shortName = (u: Person) => `${u.prefix} ${u.firstName} ${u.lastName.replace(/^[เแโใไ]/, '').charAt(0)}.`;

/** −3, 0, +5 with a real minus sign */
export const signed = (n: number) => (n > 0 ? `+${n}` : minus(n));
export const minus = (n: number) => (n < 0 ? `−${Math.abs(n)}` : String(n));
