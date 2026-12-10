// Tests for FR-017 (badge content) and school time zone handling (America/Chicago).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { badgeFields, displayName, newBadgeToken } from '../badge.js';

test('FR-017: first name and last initial, in normal case', () => {
  assert.equal(displayName('SARA', 'AHMED'), 'Sara A.');
  assert.equal(displayName('MARIA JOSE', 'GARCIA-LOPEZ'), 'Maria Jose G.');
  assert.equal(displayName("O'NEIL", "D'ANGELO"), "O'Neil D.");
});

test('FR-017: very long first names are shortened to fit the badge', () => {
  const n = displayName('BARTHOLOMEWALEXANDERCHRISTOPHER', 'SMITH');
  assert.ok(n.length <= 20, n);
  assert.ok(n.endsWith('S.'));
});

test('FR-017: missing names fall back safely', () => {
  assert.equal(displayName('', ''), 'Visitor');
  assert.equal(displayName('SARA', ''), 'Sara');
});

test('FR-017: date and time are in the school time zone', () => {
  // 2026-12-10 21:05 UTC is 3:05 PM in Chicago (CST, UTC-6)
  const f = badgeFields({ firstName: 'SARA', lastName: 'AHMED' }, 'Student pickup', new Date('2026-12-10T21:05:00Z'), 'America/Chicago');
  assert.equal(f.name, 'Sara A.');
  assert.equal(f.reason, 'Student pickup');
  assert.equal(f.time, '3:05 PM');
  assert.equal(f.date, 'DEC 10, 2026');
});

test('FR-017: date rolls over at local midnight, not UTC midnight', () => {
  // 2026-12-11 03:30 UTC is still Dec 10 in Chicago
  const f = badgeFields({ firstName: 'A', lastName: 'B' }, 'Meeting', new Date('2026-12-11T03:30:00Z'), 'America/Chicago');
  assert.equal(f.date, 'DEC 10, 2026');
  assert.equal(f.time, '9:30 PM');
});

test('FR-017: daylight saving time is applied (CDT, UTC-5)', () => {
  const f = badgeFields({ firstName: 'A', lastName: 'B' }, 'Meeting', new Date('2027-03-15T20:00:00Z'), 'America/Chicago');
  assert.equal(f.time, '3:00 PM');
});

test('BR-08: badge tokens are random, URL-safe and not guessable', () => {
  const a = newBadgeToken();
  const b = newBadgeToken();
  assert.notEqual(a, b);
  assert.match(a, /^[A-Za-z0-9_-]{22,}$/);
});

test('FR-017: badge drawing puts name, reason, time and a QR on a 62 x 100 mm label', async () => {
  const { drawBadge, BADGE_W, BADGE_H } = await import('../badge.js');
  const texts = [];
  let cells = 0;
  const ctx = new Proxy({}, {
    get: (t, k) => (k in t ? t[k] : k === 'fillText' ? (s) => texts.push(s) : k === 'fillRect' ? () => { cells += 1; } : () => {}),
    set: (t, k, v) => { t[k] = v; return true; },
  });
  const canvas = { getContext: () => ctx };
  const fakeQr = () => ({ addData() {}, make() {}, getModuleCount: () => 21, isDark: (r, c) => (r + c) % 2 === 0 });
  drawBadge(canvas, { name: 'Sara A.', reason: 'Meeting', date: 'DEC 10, 2026', time: '3:05 PM' }, null, 'tok', fakeQr);
  assert.equal(canvas.width, BADGE_W);
  assert.equal(canvas.height, BADGE_H);
  assert.ok(texts.includes('Sara A.'));
  assert.ok(texts.includes('Meeting · in 3:05 PM'));
  assert.ok(texts.includes('VISITOR · DEC 10, 2026'));
  assert.ok(cells > 200, 'QR modules drawn');
  // with a photo
  drawBadge(canvas, { name: 'X', reason: 'Y', date: 'D', time: 'T' }, { width: 640, height: 480 }, 'tok', fakeQr);
});
