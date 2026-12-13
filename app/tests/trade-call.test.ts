// The app's copy of the program's trade pricing must give the same numbers as chain/programs/clashy/src/math.rs (the
// same cases as its trade_tests), so a quote shown before a round is what the program locks and pays.
// Run: node --test --experimental-strip-types tests/trade-call.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TRADE_COINS, above, coinIndex, priceOf, inside, multBps, perp, perpPayout, phiPpm, quote, sigmaBps, winPpm } from '../src/games/kit/trade-call.ts';

const desk = { edgeBps: 300, maxMultBps: 100_000, volBps: [20, 20, 20, ...Array(45).fill(0)], house: 1_000_000_000 };

test('phi, sigma and odds match the program', () => {
  assert.equal(phiPpm(0), 500_000);
  assert.equal(phiPpm(1_000), 841_345);
  assert.equal(phiPpm(-1_000), 158_655);
  assert.equal(phiPpm(1_960), 974_863);
  assert.equal(sigmaBps(20, 60), 20);
  assert.equal(sigmaBps(20, 240), 40);
  assert.equal(sigmaBps(20, 15), 10);
  assert.equal(winPpm(above('SOL', 'yes', 0, ''), 20), 500_000);
  assert.equal(multBps(500_000, 300, 100_000), 19_400);
  assert.equal(winPpm(above('SOL', 'yes', 20, ''), 20), 158_655);
  assert.equal(winPpm(inside('SOL', 'yes', 20, ''), 20), 682_690);
  assert.equal(multBps(winPpm(above('SOL', 'no', -60, ''), 20)!, 300, 100_000), null);
});

test('perp payouts match the program', () => {
  assert.deepEqual(perpPayout(10_000_000, 2_500, 300), [12_425_000, 75_000]);
  assert.deepEqual(perpPayout(10_000_000, -2_500, 300), [7_500_000, 0]);
  assert.deepEqual(perpPayout(10_000_000, 50_000, 300), [19_700_000, 300_000]);
  assert.deepEqual(perpPayout(10_000_000, -50_000, 300), [0, 0]);
});

test('tickers map to on-chain coins, others are refused with a reason', () => {
  assert.equal(coinIndex('SOL'), 0);
  assert.equal(coinIndex('btc-perp'), 1);
  assert.equal(coinIndex('ETH/USD'), 2);
  assert.equal(TRADE_COINS[coinIndex('xNVDA')!], 'NVDA');
  assert.equal(TRADE_COINS[coinIndex('kBONK')!], 'BONK', 'kBONK is 1,000 BONK: the same market');
  assert.equal(TRADE_COINS[coinIndex('GOLD')!], 'XAU');
  assert.equal(TRADE_COINS[coinIndex('SPY')!], 'SPY');
  assert.equal(coinIndex('EURUSD'), null, 'no fx feed on the rollup');
  assert.equal(coinIndex('MSFT'), null);
  const q = quote(perp('MSFT', 'long', 10, ''), 5_000_000, 60, desk);
  assert.equal(q.ok, false);
});

test('raw prices scale by each market\'s exponent', () => {
  assert.equal(priceOf(0, 7_206_500_148), 72.06500148);
  assert.ok(Math.abs(priceOf(TRADE_COINS.indexOf('BONK'), 21_600) - 2.16e-6) < 1e-12);
});

test('quotes: cover, payout cap, length, leverage, odds and house limits', () => {
  const p = quote(perp('SOL', 'long', 25, ''), 5_000_000, 60, desk);
  assert.deepEqual(p, { ok: true, coin: 0, lenSecs: 60, cover: 5_000_000, multBps: null, maxPayout: 9_850_000 });
  const u = quote(above('BTC', 'yes', 0, ''), 5_000_000, 60, desk);
  assert.deepEqual(u, { ok: true, coin: 1, lenSecs: 60, cover: 4_700_000, multBps: 19_400, maxPayout: 9_700_000 });
  assert.equal(quote(perp('SOL', 'long', 25, ''), 5_000_000, 5, desk).ok, false, 'under 10 s');
  assert.equal(quote({ kind: 'perp', ticker: 'SOL', side: 'long', lev: 101, why: '' }, 5_000_000, 60, desk).ok, false, 'over 100x');
  assert.equal(quote(above('NVDA', 'yes', 0, ''), 5_000_000, 60, desk).ok, false, 'no volatility set for NVDA');
  assert.equal(quote(perp('NVDA', 'long', 5, ''), 5_000_000, 60, desk).ok, true, 'perps need no volatility');
  assert.equal(quote(above('SOL', 'no', -60, ''), 5_000_000, 60, desk).ok, false, 'a near-certainty has no fair odds');
  assert.equal(quote(perp('SOL', 'long', 5, ''), 5_000_000, 60, { ...desk, house: 1 }).ok, false, 'house short');
});
