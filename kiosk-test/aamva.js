// AAMVA DL/ID barcode parser (PDF417 on the back of US and Canadian IDs).
// FR-004: name, date of birth, ID number, expiry, issuing state. Pure functions, no I/O.

const KNOWN = new Set(['DAQ', 'DCS', 'DAC', 'DCT', 'DAD', 'DBB', 'DBA', 'DAJ', 'DCG', 'DAA', 'DBC', 'DAK', 'DAG', 'DAI']);
const MAX_INPUT = 4000; // real barcodes are well under 1 KB

function toIsoDate(raw, country) {
  if (!/^\d{8}$/.test(raw || '')) return null;
  // Month can never be 19 or 20, so a leading 19xx/20xx means year first (Canada, some newer cards).
  const yearFirst = country === 'CAN' || /^(19|20)/.test(raw);
  const [y, m, d] = yearFirst
    ? [raw.slice(0, 4), raw.slice(4, 6), raw.slice(6, 8)]
    : [raw.slice(4, 8), raw.slice(0, 2), raw.slice(2, 4)];
  const date = new Date(Date.UTC(+y, +m - 1, +d));
  if (date.getUTCFullYear() !== +y || date.getUTCMonth() !== +m - 1 || date.getUTCDate() !== +d) return null;
  return `${y}-${m}-${d}`;
}

function clean(v) {
  return (v || '').replace(/[\u0000-\u001f]/g, '').trim();
}

export function parseAamva(text) {
  if (typeof text !== 'string' || text.length === 0) return { ok: false, missing: ['barcode'], reason: 'empty' };
  if (text.length > MAX_INPUT || !text.includes('ANSI') || !text.startsWith('@')) {
    return { ok: false, missing: ['barcode'], reason: 'not an ID barcode' };
  }
  const fields = {};
  for (let line of text.split(/\r\n|\n|\r|\x1e/)) {
    line = line.replace(/^[\x00-\x1f]+/, '');
    // The first element of a subfile is glued to its type, e.g. "DLDAQS123" or "IDDAQX1".
    const ansi = line.indexOf('ANSI ');
    if (ansi !== -1) {
      const m = line.match(/(DL|ID)(DAQ.*)$/);
      if (!m) continue;
      line = m[2];
    } else if (/^(DL|ID|Z[A-Z])/.test(line) && KNOWN.has(line.slice(2, 5)) && !KNOWN.has(line.slice(0, 3))) {
      line = line.slice(2);
    }
    const code = line.slice(0, 3);
    if (KNOWN.has(code) && !(code in fields)) fields[code] = clean(line.slice(3));
  }

  const country = fields.DCG || null;
  let lastName = fields.DCS || '';
  let firstName = fields.DAC || '';
  let middleName = fields.DAD && fields.DAD !== 'NONE' ? fields.DAD : '';
  if (!firstName && fields.DCT) {
    const parts = fields.DCT.split(/[\s,]+/).filter(Boolean);
    firstName = parts.shift() || '';
    middleName = middleName || parts.join(' ');
  }
  if ((!firstName || !lastName) && fields.DAA) {
    const parts = fields.DAA.includes(',') ? fields.DAA.split(',') : fields.DAA.split(/\s+/);
    lastName = lastName || clean(parts[0]);
    firstName = firstName || clean(parts[1]);
    middleName = middleName || clean(parts[2]);
  }

  const result = {
    firstName,
    lastName,
    middleName,
    dob: toIsoDate(fields.DBB, country),
    idNumber: fields.DAQ || '',
    state: fields.DAJ || '',
    expiry: toIsoDate(fields.DBA, country),
    country,
  };
  const missing = ['firstName', 'lastName', 'dob', 'idNumber', 'state', 'expiry'].filter((k) => !result[k]);
  return { ok: missing.length === 0, missing, ...result };
}

// BR-03: an ID is valid through its expiry date. Dates are YYYY-MM-DD strings in school time.
export function isExpired(expiry, today) {
  return expiry < today;
}

// BR-11: whole years of age on a given day.
export function ageOn(dob, day) {
  const [by, bm, bd] = dob.split('-').map(Number);
  const [y, m, d] = day.split('-').map(Number);
  let age = y - by;
  if (m < bm || (m === bm && d < bd)) age -= 1;
  return age;
}
