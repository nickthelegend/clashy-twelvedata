// A perps clash between two people (src/chain/own-challenge.ts): the link round-trips the sharer's trade, junk links
// are no challenge, and the score is return on SIZE, so leverage can't buy the win.
// Run: node --test --experimental-strip-types tests/own-challenge.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as ns from '../src/chain/own-challenge.ts';

const O = ((ns as { default?: typeof ns }).default ?? ns) as typeof ns;

test('a challenge round-trips through the link', () => {
  const vs = O.encodeChallenge({ side: 'long', lev: 10, ros: 0.0342, roi: 0.34 });
  assert.equal(vs, 'l.10.0.0342.0.34');
  assert.deepEqual(O.decodeChallenge('SOL', vs, 'nick'), { coin: 'SOL', side: 'long', lev: 10, ros: 0.0342, roi: 0.34, from: 'nick' });
  assert.deepEqual(O.decodeChallenge('ETH', O.encodeChallenge({ side: 'short', lev: 50, ros: -0.1234, roi: -6.17 }), 'g-fx058hvgk6'),
    { coin: 'ETH', side: 'short', lev: 50, ros: -0.1234, roi: -6.17, from: 'g-fx058hvgk6' });
});

test('malformed or out-of-range links are no challenge', () => {
  for (const [c, v] of [['DOGE', 'l.10.0.1.1'], ['SOL', 'x.10.0.1.1'], ['SOL', 'l.0.0.1.1'], ['SOL', 'l.99.0.1.1'], ['SOL', 'l.10.500.1'], ['SOL', ''], [null, 'l.10.0.1.1']] as const) {
    assert.equal(O.decodeChallenge(c, v, 'nick'), null, `${c} ${v}`);
  }
  assert.equal(O.decodeChallenge('SOL', 'l.10.0.1.1', '<script>')?.from, undefined, 'a bad ref is dropped, not shown');
});

test('scored on size: same side, same move, different leverage is a dead heat', () => {
  // a 0.10% move on a long, taker 0.05% in and out (0.10% of size in fees): 2x on $10 vs 50x on $10
  const net = (size: number) => size * 0.001 - size * 0.001;
  assert.equal(O.winnerOf(O.returnOnSize(net(20), 20), O.returnOnSize(net(500), 500)), 'tie');
  const net2 = (size: number) => size * 0.003 - size * 0.001;
  assert.ok(Math.abs(O.returnOnSize(net2(20), 20) - O.returnOnSize(net2(500), 500)) < 1e-12);
  // on margin the 50x side would have won by 25 times as much; on size it can't
  assert.equal(O.winnerOf(0.2, 0.19), 'you');
  assert.equal(O.winnerOf(-0.05, 0.01), 'rival');
});

test('names: a handle shows as @handle, a guest code as "A friend"', () => {
  assert.equal(O.challengerName('nick'), '@nick');
  assert.equal(O.challengerName('g-fx058hvgk6'), 'A friend');
  assert.equal(O.challengerName(undefined), 'A friend');
  assert.equal(O.fmtScore(0.0342), '+0.034%');
  assert.equal(O.fmtScore(-1.5), '−1.50%');
});

test('the live board leads with the side the bell would pick, never the bigger return on margin', () => {
  // round 5's screen: you long 10× on $10 (size $100), the bot short 25× on $10 (size $250). On margin you looked ahead
  // (−1.15% vs −1.35%); on size, the score, the bot was ahead (−0.115% vs −0.054%)
  const you = O.sideNums(-0.115, 100, 10), bot = O.sideNums(-0.135, 250, 10);
  assert.ok(you.roi > bot.roi, 'on margin you look ahead');
  const b = O.liveBoard(you, bot);
  assert.equal(b.leader, 'rival');
  assert.ok(b.my < b.their, 'the big numbers put the bot ahead');
  assert.equal(b.leader, O.winnerOf(you.ros, bot.ros), 'the board leader is the result leader');
  assert.equal(b.myRoi, you.roi);

  // the same at any price: each side's own order (move less 0.05% taker in and out), random leverage, both directions
  const net = (dir: 1 | -1, size: number, entry: number, px: number) => size * dir * (px / entry - 1) - size * 0.001;
  let disagree = 0;
  for (let i = 0; i < 2000; i++) {
    const entry = 60, px = entry * (1 + (Math.random() - 0.5) * 0.004);
    const [la, lb] = [[2, 5, 10, 25, 50][i % 5]!, [2, 5, 10, 25, 50][(i * 7) % 5]!];
    const ma = [5, 10, 25, 100][i % 4]!, dA: 1 | -1 = i % 2 ? 1 : -1, dB: 1 | -1 = (i >> 1) % 2 ? 1 : -1;
    const A = O.sideNums(net(dA, ma * la, entry, px), ma * la, ma), B = O.sideNums(net(dB, ma * lb, entry, px), ma * lb, ma);
    const board = O.liveBoard(A, B);
    assert.equal(board.leader, O.winnerOf(A.ros, B.ros));
    if (O.winnerOf(A.roi, B.roi) !== board.leader) disagree++;
  }
  assert.ok(disagree > 0, 'margin and size really do disagree, so the board must use size');
});

test('the link carries the challenger’s minute (start + market move); a bad minute is dropped, not the challenge', () => {
  const vs = O.encodeChallenge({ side: 'long', lev: 10, ros: -0.138, roi: -1.38 });
  const m = O.encodeMinute(1_796_907_065_400, O.minuteMove(60, 60.02472));
  assert.deepEqual(m, { at: '1796907065', mv: '0.0412' });
  const c = O.decodeChallenge('SOL', vs, 'nick', m.at, m.mv)!;
  assert.equal(c.at, 1_796_907_065);
  assert.equal(c.mv, 0.0412);
  assert.equal(O.fmtMinute(c.at!), '12:51:05–12:52:05 UTC');
  for (const [at, mv] of [['17969070', '0.04'], ['1796907065', '25'], ['1796907065', 'x'], ['1500000000', '0.01'], [null, '0.01']] as const) {
    const d = O.decodeChallenge('SOL', vs, 'nick', at, mv)!;
    assert.ok(d, 'still a challenge');
    assert.equal(d.at, undefined, `${at} ${mv}`);
    assert.equal(d.mv, undefined);
  }
  // Phoenix taker 0.035% each way: a flat minute scores −0.07% of size
  assert.ok(Math.abs(O.roundTripPct(0.035) - 0.07) < 1e-12);
});
