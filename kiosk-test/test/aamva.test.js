// Tests for FR-004 (read 5 fields from the AAMVA PDF417 barcode), BR-03 (expired ID)
// and BR-11 (under 18). Written before aamva.js. Run: node --test kiosk-test/test/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseAamva, isExpired, ageOn } from '../aamva.js';

// Synthetic test barcodes (not real people), in the shapes real IDs use.
const US_V8 = '@\n\x1e\rANSI 636038080002DL00410270ZM03110007DLDAQS1234567\nDCSAHMED\nDACSARA\nDADNONE\nDBB04021988\nDBA04022029\nDAJMN\nDCGUSA\nDAKS5550000\r';
const US_CRLF = '@\r\n\x1e\r\nANSI 636038080002DL00410270\r\nDLDAQJ1112223\r\nDCSLEE\r\nDACJOHN\r\nDBB01101980\r\nDBA01102028\r\nDAJMN\r\nDCGUSA\r\n';
const CANADA = '@\n\x1e\rANSI 636028080002DL00410270DLDAQA6060606\nDCSALI\nDACOMAR\nDBB20081211\nDBA20301211\nDAJON\nDCGCAN\n';
const OLD_DAA = '@\n\x1e\rANSI 636038030002DL00410270DLDAQC1010101\nDAACOLLINS,MARK,J\nDBB06301975\nDBA06302027\nDAJWI\n';
const DCT_FIRST = '@\n\x1e\rANSI 636038040002DL00410270DLDAQG7654321\nDCSGRANT\nDCTMICHAEL JAMES\nDBB03031970\nDBA03032030\nDAJWI\n';
const ID_CARD = '@\n\x1e\rANSI 636038080002ID00410270IDDAQX1234\nDCSMOSS\nDACLINDA\nDBB05051985\nDBA05052031\nDAJMN\n';
const MISSING = '@\n\x1e\rANSI 636038080002DL00410270DLDAQS1\nDCSAHMED\nDAJMN\n';

test('FR-004: reads the 5 fields from a current US license', () => {
  const r = parseAamva(US_V8);
  assert.equal(r.ok, true);
  assert.equal(r.firstName, 'SARA');
  assert.equal(r.lastName, 'AHMED');
  assert.equal(r.dob, '1988-04-02');
  assert.equal(r.idNumber, 'S1234567');
  assert.equal(r.state, 'MN');
  assert.equal(r.expiry, '2029-04-02');
  assert.equal(r.country, 'USA');
});

test('FR-004: handles Windows line endings', () => {
  const r = parseAamva(US_CRLF);
  assert.equal(r.ok, true);
  assert.deepEqual([r.firstName, r.lastName, r.dob, r.idNumber], ['JOHN', 'LEE', '1980-01-10', 'J1112223']);
});

test('FR-004: Canadian dates are year first', () => {
  const r = parseAamva(CANADA);
  assert.equal(r.dob, '2008-12-11');
  assert.equal(r.expiry, '2030-12-11');
  assert.equal(r.state, 'ON');
});

test('FR-004: older cards with one full-name field (DAA)', () => {
  const r = parseAamva(OLD_DAA);
  assert.equal(r.ok, true);
  assert.equal(r.lastName, 'COLLINS');
  assert.equal(r.firstName, 'MARK');
  assert.equal(r.middleName, 'J');
});

test('FR-004: first name from DCT keeps only the first word', () => {
  const r = parseAamva(DCT_FIRST);
  assert.equal(r.firstName, 'MICHAEL');
  assert.equal(r.middleName, 'JAMES');
});

test('FR-004: state ID cards (ID subfile) work too', () => {
  const r = parseAamva(ID_CARD);
  assert.equal(r.ok, true);
  assert.equal(r.idNumber, 'X1234');
});

test('FR-004: missing fields are reported, never guessed', () => {
  const r = parseAamva(MISSING);
  assert.equal(r.ok, false);
  assert.deepEqual(r.missing.sort(), ['dob', 'expiry', 'firstName'].sort());
});

test('FR-004: non-ID barcodes and junk are refused', () => {
  for (const junk of ['', 'hello', 'https://example.com', null, undefined, 42, '@\nANSI 6360']) {
    const r = parseAamva(junk);
    assert.equal(r.ok, false);
  }
});

test('FR-004: very long input does not crash', () => {
  const r = parseAamva('@\nANSI 636038' + 'DCS' + 'X'.repeat(100000));
  assert.equal(r.ok, false);
});

test('FR-004: impossible dates are rejected', () => {
  const bad = US_V8.replace('DBB04021988', 'DBB13401988');
  const r = parseAamva(bad);
  assert.equal(r.ok, false);
  assert.ok(r.missing.includes('dob'));
});

test('BR-03: expiry is checked against the given day', () => {
  assert.equal(isExpired('2026-12-09', '2026-12-10'), true);
  assert.equal(isExpired('2026-12-10', '2026-12-10'), false, 'valid through its expiry day');
  assert.equal(isExpired('2029-04-02', '2026-12-10'), false);
});

test('BR-11: age on a given day, birthday boundary', () => {
  assert.equal(ageOn('2008-12-11', '2026-12-10'), 17);
  assert.equal(ageOn('2008-12-11', '2026-12-11'), 18);
  assert.equal(ageOn('1988-04-02', '2026-12-10'), 38);
  assert.equal(ageOn('2008-02-29', '2026-02-28'), 17, 'leap-day birthday not reached yet');
  assert.equal(ageOn('2008-02-29', '2026-03-01'), 18);
});
