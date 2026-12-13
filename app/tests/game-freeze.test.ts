// The bell freeze (src/games/kit/freeze.ts): once a round is settled, the board an engine draws must keep the prices
// it was settled on. Meme Sprint once said "YOU WON" over tiles that had re-ranked on live prices after the bell.
// Run: node --test --experimental-strip-types tests/game-freeze.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as ns from '../src/games/kit/freeze.ts';

const F = ((ns as { default?: typeof ns }).default ?? ns) as typeof ns;
type Mark = { p: number; t: number };

/** A feed like src/games/feed.ts: marks plus a tick history, advanced by hand. */
function fakeFeed() {
  const marks = new Map<string, Mark>();
  const hist = new Map<string, { t: number; p: number }[]>();
  const push = (sym: string, p: number, t: number) => { marks.set(sym, { p, t }); hist.set(sym, [...(hist.get(sym) ?? []), { t, p }]); };
  const feed = {
    mark: (s: string) => marks.get(s),
    price: (s: string) => marks.get(s)?.p,
    fresh: () => true,
    since: (s: string, from = 0) => (hist.get(s) ?? []).filter((x) => x.t >= from),
    error: () => undefined,
    snapshot: () => new Map(marks),
    moving: () => true,
  };
  return { feed, push };
}

// Meme Sprint's measure: the biggest gain since entry ranks first (engines/race.tsx)
const rank = (f: { price: (s: string) => number | undefined }, entry: Record<string, number>) =>
  Object.keys(entry).sort((a, b) => (f.price(b)! / entry[b]! - 1) - (f.price(a)! / entry[a]! - 1));

test('after the bell the board keeps its bell ranking while live prices move on', () => {
  const { feed, push } = fakeFeed();
  const entry = { USELESS: 1, kSHIB: 1, kPEPE: 1, DOGE: 1 };
  for (const s of Object.keys(entry)) push(s, 1, 1_000);
  // the bell: USELESS leads
  push('USELESS', 1.0009, 61_000); push('kSHIB', 1.0004, 61_000); push('kPEPE', 1.0006, 61_000); push('DOGE', 0.9998, 61_000);
  const settledOn = rank(feed, entry);
  assert.deepEqual(settledOn, ['USELESS', 'kPEPE', 'kSHIB', 'DOGE']);
  const frozen = F.frozenFeed(feed as never, F.freezeNow(feed, 61_000));
  // the feed keeps polling after the round is done: kSHIB rips, USELESS fades
  push('kSHIB', 1.0009 + 0.0003, 62_500); push('USELESS', 1.0006, 62_500); push('kPEPE', 1.0006, 64_000);
  assert.deepEqual(rank(feed, entry), ['kSHIB', 'USELESS', 'kPEPE', 'DOGE'], 'the live board has re-ranked');
  assert.deepEqual(rank(frozen, entry), settledOn, 'the frozen board has not');
  assert.equal(frozen.price('USELESS'), 1.0009);
  assert.deepEqual(frozen.mark('kSHIB'), { p: 1.0004, t: 61_000 });
});

test('the frozen history stops at the settle moment, and unknown markets never read a later price', () => {
  const { feed, push } = fakeFeed();
  push('SOL', 100, 1_000); push('SOL', 101, 30_000);
  const fz = F.freezeNow(feed, 30_000);
  push('SOL', 105, 31_000); push('ETH', 3000, 31_000);
  const frozen = F.frozenFeed(feed as never, fz);
  assert.deepEqual(frozen.since('SOL', 0).map((x) => x.p), [100, 101]);
  assert.equal(frozen.price('ETH'), undefined, 'ETH had no price at the settle moment');
  assert.equal(feed.price('SOL'), 105);
});
