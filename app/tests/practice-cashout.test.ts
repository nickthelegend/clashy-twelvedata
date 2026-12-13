// The practice clash's one mid-round decision: cash out early at the round's fair value, less a 10% cut, only between
// 10 s after the start and 10 s before the bell (src/chain/clash-rules.ts). The old rule paid a flat half of the stake
// whatever the lead or the time left, so "cash out on the first green tick" won ~85% of rounds.
// Run: node --test --experimental-strip-types tests/practice-cashout.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as rulesNs from '../src/chain/clash-rules.ts';

const R = ((rulesNs as { default?: typeof rulesNs }).default ?? rulesNs) as typeof rulesNs;
const c = { entry: 100, stake: 10, call: 'up' as const, botCall: 'down' as const };
const SIG = 9e-5;

test('phi is the standard normal CDF', () => {
  assert.ok(Math.abs(R.phi(0) - 0.5) < 1e-7);
  assert.ok(Math.abs(R.phi(1.96) - 0.975) < 1e-4);
  assert.ok(Math.abs(R.phi(-1) - 0.158655) < 1e-5);
});

test('classic: a thin lead with most of the round left is worth little, a big lead near the bell nearly all', () => {
  // +0.017% with 48 s left: about a coin flip, so the offer is a couple of dollars, not the old flat +5
  const thin = R.cashOut({ ...c, lev: 1 }, 100.017, 48, SIG);
  assert.ok(thin.pnl > 0 && thin.pnl < 2.5, `thin lead offer ${thin.pnl}`);
  // +0.2% with 11 s left: almost certain, so close to the whole stake less the 10% cut
  const big = R.cashOut({ ...c, lev: 1 }, 100.2, 11, SIG);
  assert.ok(big.pnl > 8.9 && big.pnl <= 9, `big lead offer ${big.pnl}`);
  // the same lead is worth more as the clock runs down
  assert.ok(R.cashOut({ ...c, lev: 1 }, 100.02, 11, SIG).pnl > R.cashOut({ ...c, lev: 1 }, 100.02, 48, SIG).pnl);
  // level: nothing changes hands
  assert.deepEqual(R.cashOut({ ...c, lev: 1 }, 100, 30, SIG), { pnl: 0, fair: 0, result: 'tie' });
});

test('the cut is always taken from the player: 90% of a lead, 110% of a deficit (down to the stake)', () => {
  for (const [px, left] of [[100.03, 40], [99.97, 40], [100.1, 15], [99.9, 15]] as const) {
    const q = R.cashOut({ ...c, lev: 1 }, px, left, SIG);
    assert.ok(Math.abs(q.pnl - Math.max(-c.stake, q.fair - 0.1 * Math.abs(q.fair))) <= 0.005, `${px}/${left}: ${q.pnl} vs fair ${q.fair}`);
    assert.ok(q.pnl < q.fair || q.pnl === -c.stake, 'cashing out never beats holding in expectation');
  }
  // symmetric: behind by the same amount costs the mirror of the lead's fair value
  const up = R.fairValue({ ...c, lev: 1 }, 100.03, 40, SIG), down = R.fairValue({ ...c, lev: 1 }, 100 / 1.0003, 40, SIG);
  assert.ok(Math.abs(up + down) < 1e-9);
});

test('perps: fair value is the mark-to-market P&L (leverage × move, capped at the stake), less the cut', () => {
  // 0.5% at 10x is +5% of a 10 stake = 0.50; the offer keeps 90% of it
  assert.deepEqual(R.cashOut({ ...c, lev: 10 }, 100.5, 30, SIG), { pnl: 0.45, fair: 0.5, result: 'won' });
  assert.deepEqual(R.cashOut({ ...c, lev: 10 }, 99.5, 30, SIG), { pnl: -0.55, fair: -0.5, result: 'lost' });
  // capped at the stake
  assert.equal(R.cashOut({ ...c, lev: 50 }, 103, 30, SIG).fair, 10);
});

test('cashing out behind never costs more than the stake (riding to the bell costs at most the stake)', () => {
  // classic, far behind near the bell: z = -2 gives fair about -9.55; 110% of that would be -10.50 on a 10 stake
  const deep = R.cashOut({ ...c, lev: 1 }, 100 * Math.exp(-2 * SIG * Math.sqrt(11)), 11, SIG);
  assert.ok(deep.fair < -9.5 && deep.fair > -10, `fair ${deep.fair}`);
  assert.equal(deep.pnl, -10, 'clamped at the stake');
  assert.equal(deep.result, 'lost');
  // perps, knocked out (fair at the cap): the offer is the stake, not 110% of it
  assert.equal(R.cashOut({ ...c, lev: 50 }, 97, 30, SIG).pnl, -10);
  // sweep: no price or time left gives an offer below -stake, or above the fair value
  for (let z = -6; z <= 6; z += 0.25) for (const left of [11, 20, 35, 50]) for (const lev of [1, 2, 10, 50]) {
    const q = R.cashOut({ ...c, lev }, 100 * Math.exp(z * SIG * Math.sqrt(left)), left, SIG);
    assert.ok(q.pnl >= -c.stake, `z ${z} left ${left} lev ${lev}: ${q.pnl}`);
    assert.ok(q.pnl <= q.fair + 1e-9);
  }
});

test('first-green-tick strategy has no edge any more (Monte Carlo on a random walk)', () => {
  // the judge's exploit: cash out the first second you are ahead between 10 s and 50 s, else ride to the bell
  let seed = 7;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2 ** 31; return seed / 2 ** 31; };
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() || 1e-12)) * Math.cos(2 * Math.PI * rnd());
  let total = 0;
  const N = 4000;
  for (let i = 0; i < N; i++) {
    let p = 100, done = false;
    for (let s = 1; s <= 60; s++) {
      p *= Math.exp(SIG * gauss());
      if (!done && s >= 10 && s <= 50 && p > 100) { total += R.cashOut({ ...c, lev: 1 }, p, 60 - s, SIG).pnl; done = true; }
    }
    if (!done) total += R.settle({ ...c, lev: 1 }, p).pnl;
  }
  const edge = total / N / c.stake;
  assert.ok(edge < 0.02, `strategy edge ${(edge * 100).toFixed(1)}% of stake (the flat half gave about +30%)`);
});

test('volatility comes from the feed seen so far, with a floor and a fallback', () => {
  assert.equal(R.sigmaPerSec([]), R.FALLBACK_SIGMA);
  assert.equal(R.sigmaPerSec([{ t: 1, p: 100 }, { t: 2, p: 100.01 }]), R.FALLBACK_SIGMA, 'too few prices');
  const flat = Array.from({ length: 30 }, (_, i) => ({ t: i, p: 100 }));
  assert.equal(R.sigmaPerSec(flat), R.FALLBACK_SIGMA / 4, 'a dead-flat stretch is floored');
  const wiggle = Array.from({ length: 61 }, (_, i) => ({ t: i, p: 100 * Math.exp((i % 2 ? 1 : -1) * 2e-4 / 2) }));
  assert.ok(Math.abs(R.sigmaPerSec(wiggle) - 2e-4) < 1e-6);
});

test('open only from 10 s in until 10 s before the bell', () => {
  const r = { startedAt: 0, endsAt: 60_000 };
  assert.equal(R.canCashOut(r, 9_999), false);
  assert.equal(R.canCashOut(r, 10_000), true);
  assert.equal(R.canCashOut(r, 50_000), true);
  assert.equal(R.canCashOut(r, 50_001), false);
});

test('an offer of the whole stake is no offer: the button is off and the bell can only do as well or better', () => {
  // perps 50x, knocked out (a 3% move against you): the offer is capped at −$10, the whole stake
  const q = R.cashOut({ ...c, lev: 50 }, 97, 30, SIG).pnl;
  assert.equal(q, -10);
  assert.equal(R.cashOutIsMaxLoss(10, q), true);
  assert.equal(R.cashOutIsMaxLoss(10, -9.99), true, 'within a cent of the stake is the stake');
  assert.equal(R.cashOutIsMaxLoss(10, -9.98), false);
  assert.equal(R.cashOutIsMaxLoss(10, 2.5), false);
});
