import assert from 'node:assert/strict';
import test from 'node:test';
import { compare, isShort } from '@/lib/compare';
import { addMonths, atNow, isoOf, isIsoDate, parseThDate, thDate } from '@/lib/dates';
import { alertDate, isNear, timeLeft } from '@/lib/expiry';
import { shortName } from '@/lib/options';
import { giveBack, takeAttempt } from '@/lib/limit';
import { easyToGuess, newPassword, passwordProblem } from '@/lib/password';

test('พ.ศ. and ค.ศ. years both read as the same day', () => {
  assert.equal(parseThDate('08/06/2570'), '2027-06-08');
  assert.equal(parseThDate('8/6/2027'), '2027-06-08');
  for (const bad of ['31/02/2570', '08/13/2570', '08/06/70', 'abc', '']) assert.equal(parseThDate(bad), '', bad);
  assert.equal(thDate('2027-06-08'), '08/06/2570');
  assert.equal(isIsoDate('2027-02-29'), false);
});
test('days follow Thai time, not UTC', () => {
  assert.equal(isoOf(new Date('2026-12-20T17:00:00Z')), '2026-12-21');
  assert.equal(atNow('2026-12-01', new Date('2026-12-20T17:30:00Z')).toISOString(), '2026-11-30T17:30:00.000Z');
});
test('6 calendar months, on the last day when the month is shorter', () => {
  assert.equal(addMonths('2027-08-31', -6), '2027-02-28');
  assert.equal(addMonths('2028-08-31', -6), '2028-02-29');
  assert.equal(addMonths('2027-03-15', -6), '2026-09-15');
});
test('alert starts on the day 6 months are left', () => {
  assert.equal(isNear('2027-06-21', '2026-12-20'), false);
  assert.equal(isNear('2027-06-21', '2026-12-21'), true);
  assert.equal(isNear('2027-08-31', '2027-02-27'), false);
  assert.equal(isNear('2027-08-31', '2027-02-28'), true);
  assert.equal(isNear('2026-01-01', '2026-12-21'), true);
});
test('an item that comes in with less than 6 months alerts that day', () => {
  assert.equal(alertDate('2027-06-21', '2026-11-09'), '2026-12-21');
  assert.equal(alertDate('2027-03-01', '2026-12-21'), '2026-12-21');
});
test('time left', () => {
  const at = (e: string, t = '2026-12-21') => timeLeft(e, t).text;
  assert.equal(at('2027-06-02'), 'อีก 5 เดือน 12 วัน');
  assert.equal(at('2027-06-21'), 'อีก 6 เดือน');
  assert.equal(at('2028-04-30'), 'อีก 1 ปี 4 เดือน');
  assert.equal(at('2026-12-22'), 'อีก 1 วัน');
  assert.equal(at('2026-12-21'), 'หมดอายุวันนี้');
  assert.equal(at('2026-12-20'), 'หมดอายุแล้ว');
  assert.equal(at('2027-03-01', '2026-12-31'), 'อีก 2 เดือน 1 วัน');
  assert.deepEqual([timeLeft('2027-06-21', '2026-12-21').cls, timeLeft('2027-06-22', '2026-12-21').cls, timeLeft('2026-12-21', '2026-12-21').cls], ['st warn', 'st', 'st now']);
});
test('short name skips a leading vowel', () => {
  assert.equal(shortName({ prefix: 'พว.', firstName: 'กมลวรรณ', lastName: 'เจริญ' }), 'พว. กมลวรรณ จ.');
});

test('passwords that are easy to guess', () => {
  for (const p of ['P@ssw0rd123', 'password', 'Password1!', '12345678', '30/12/2569', 'aaaaaaaa', 'admin1234', 'Medicine2026', 'qwerty99', 'Welcome!!1', 'abcd1234', '!!Hospital2569', 'adminadmin', 'somying.k99', 'Somying2026']) assert.ok(easyToGuess(p, 'somying.k'), p);
  for (const p of ['first-pass-1', 'second-pass', 'm2pn-fBgg-GFp2', 'กาแฟเย็นแก้วที่สอง', 'correct horse battery', 'blue-river-42', 'Passport-to-Mars']) assert.ok(!easyToGuess(p, 'somying.k'), p);
  for (let i = 0; i < 2000; i++) assert.ok(!easyToGuess(newPassword(), 'somying.k'));
  assert.match(passwordProblem('', 'a.b'), /8 ตัว/);
  assert.match(passwordProblem('ab-cd-1', 'a.b'), /8 ตัว/);
  assert.match(passwordProblem('ก'.repeat(5) + 'ขคงจฉชซฌญฎฏฐฑฒณดตถทธ', 'a.b'), /ยาวเกินไป/); // 25 letters, 75 bytes
  assert.match(passwordProblem('P@ssw0rd123', 'a.b'), /เดาง่าย/);
  assert.equal(passwordProblem('blue-river-42', 'a.b'), '');
});

test('sign-in attempts per address', () => {
  const t = 1_000_000;
  for (let i = 0; i < 60; i++) assert.ok(takeAttempt('a', t));
  assert.ok(!takeAttempt('a', t));
  assert.ok(takeAttempt('b', t));
  giveBack('a');
  assert.ok(takeAttempt('a', t) && !takeAttempt('a', t));
  assert.ok(takeAttempt('a', t + 5 * 60_000));
});

test('a count is compared with the required amount and with the system', () => {
  const g = (required: number | null, ...lots: [number, number | null][]) => ({ drugId: 1, drug: 'A', unit: 'vial', required, lots: lots.map(([system, counted], key) => ({ key, expiry: '2027-01-01', system, counted })) });
  assert.deepEqual(compare(g(20, [8, 8], [10, 7])), { system: 18, counted: 15, diff: -3, gap: -5 });
  assert.deepEqual(compare(g(10, [8, 8], [4, null])), { system: 12, counted: null, diff: null, gap: null }); // not finished counting
  assert.deepEqual(compare(g(10)), { system: 0, counted: 0, diff: 0, gap: -10 }); // none in stock
  assert.deepEqual([g(10, [9, 9]), g(10, [9, 10]), g(null, [9, 0]), g(10)].map(isShort), [true, false, false, true]);
});
