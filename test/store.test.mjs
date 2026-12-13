import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Series } from '../server/store.mjs';

const bar = (t, o, h, l, c) => ({ t, open: o, high: h, low: l, close: c, volume: null, asOfMs: 0 });

test('closed REST bars are final, the open one is forming', () => {
  const s = new Series('BTC/USD', '1min');
  s.mergeRest([bar(0, 1, 2, 0.5, 1.5), bar(60, 1.5, 3, 1, 2)], 90);
  assert.equal(s.bars[0].final, true);
  assert.equal(s.bars[1].final, false);
});

test('ticks never finalize a bar; a new bucket opens a provisional bar', () => {
  const s = new Series('BTC/USD', '1min');
  s.mergeRest([bar(0, 1, 2, 0.5, 1.5)], 30); // forming
  s.applyTick(2.5, 40, 1);
  assert.deepEqual([s.bars[0].high, s.bars[0].close, s.bars[0].final], [2.5, 2.5, false]);
  const b = s.applyTick(2.4, 61, 2);
  assert.equal(b.t, 60);
  assert.equal(b.final, false);
  assert.equal(s.bars[0].final, false, 'previous bar stays provisional until REST confirms');
});

test('REST replaces a tick-built bar after close and records the correction', () => {
  const s = new Series('BTC/USD', '1min');
  s.mergeRest([bar(0, 1, 2, 0.5, 1.5)], 30);
  s.applyTick(1.7, 61, 1);  // tick-built bar at 60, open 1.7
  s.applyTick(1.9, 70, 2);
  const r = s.mergeRest([bar(0, 1, 2, 0.5, 1.5), bar(60, 1.6, 1.95, 1.55, 1.8)], 125);
  const b60 = s.bars.find((b) => b.t === 60);
  assert.equal(b60.final, true);
  assert.equal(b60.source, 'rest');
  assert.equal(b60.open, 1.6);
  assert.equal(r.corrections.length, 1);
  assert.deepEqual(r.corrections[0].fields.sort(), ['close', 'high', 'low', 'open']);
});

test('late ticks for a final bar are ignored', () => {
  const s = new Series('BTC/USD', '1min');
  s.mergeRest([bar(0, 1, 2, 0.5, 1.5), bar(60, 1.5, 1.6, 1.4, 1.55)], 200); // both closed
  assert.equal(s.applyTick(9, 30, 1), null);
  assert.equal(s.bars[0].high, 2);
});

test('provider forming bar keeps newer tick extremes', () => {
  const s = new Series('BTC/USD', '1min');
  s.mergeRest([bar(60, 1, 1.2, 0.9, 1.1)], 70);
  s.applyTick(1.5, 80, 5000);
  s.mergeRest([{ ...bar(60, 1, 1.3, 0.9, 1.2), asOfMs: 4000 }], 85);
  const b = s.last();
  assert.equal(b.high, 1.5);
  assert.equal(b.close, 1.5);
  assert.equal(b.source, 'rest+ticks');
});

test('REST fills bars missed during an outage', () => {
  const s = new Series('BTC/USD', '1min');
  s.mergeRest([bar(0, 1, 1, 1, 1)], 70);
  const r = s.mergeRest([bar(60, 1, 1, 1, 1), bar(120, 1, 1, 1, 1), bar(180, 1, 1, 1, 1)], 250);
  assert.equal(r.inserted, 3);
  assert.deepEqual(s.bars.map((b) => b.t), [0, 60, 120, 180]);
});

test('slice returns the newest bars in range', () => {
  const s = new Series('BTC/USD', '1min');
  s.mergeRest([0, 60, 120, 180, 240].map((t) => bar(t, 1, 1, 1, 1)), 1000);
  assert.deepEqual(s.slice({ from: 60, to: 180 }).map((b) => b.t), [60, 120, 180]);
  assert.deepEqual(s.slice({ limit: 2 }).map((b) => b.t), [180, 240]);
});
