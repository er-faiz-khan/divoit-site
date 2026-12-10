// Tests for NFR-008 scoring: an ID counts as passed if it was read on try 1, 2 or 3.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarize } from '../results.js';

test('NFR-008: counts IDs read within 3 tries and the median time', () => {
  const log = [
    { id: 1, try: 1, read: true, secs: 2.0 },
    { id: 2, try: 1, read: false, secs: 15 }, { id: 2, try: 2, read: false, secs: 15 }, { id: 2, try: 3, read: true, secs: 4.0 },
    { id: 3, try: 1, read: false, secs: 15 }, { id: 3, try: 2, read: false, secs: 15 }, { id: 3, try: 3, read: false, secs: 15 }, { id: 3, try: 4, read: true, secs: 1.0 },
    { id: 4, try: 1, read: false, secs: 15 },
  ];
  const s = summarize(log);
  assert.equal(s.ids, 4);
  assert.equal(s.within3, 2);
  assert.equal(s.pct, 50);
  assert.equal(s.median, 2.0);
});

test('NFR-008: empty log', () => {
  assert.deepEqual(summarize([]), { ids: 0, within3: 0, pct: 0, median: null });
});

test('NFR-008: a later try after a read does not change the result', () => {
  const s = summarize([{ id: 1, try: 1, read: true, secs: 3 }, { id: 1, try: 2, read: false, secs: 15 }]);
  assert.equal(s.within3, 1);
});
