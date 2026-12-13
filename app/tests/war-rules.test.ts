// A war trade card says "Passed · fire it" only when the round-5 program's execute_proposal would accept the trade
// (src/chain/war-rules.ts): ticket majority, two different yes voters once two or more members are enlisted, inside its
// 120 s window, before the war's last call, one direction per coin, at most 10 positions and one full-size 20× trade.
// Run: node --test --experimental-strip-types tests/war-rules.test.ts
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as ns from '../src/chain/war-rules.ts';

const W = ((ns as { default?: typeof ns }).default ?? ns) as typeof ns;
const USDC = 1_000_000;

// a 1-hour war that started 10 minutes ago; side A: two members enlisted $3 and $2 ($5 in all)
const T0 = 1_796_900_000;
const base: ns.WarTradeInput = {
  now: T0 + 600, deadline: T0 + 660, endTs: T0 + 3600, duration: 3600,
  yes: 0, sideEnlisted: 5 * USDC, sideHolders: 2, yesVoters: 0,
  coin: 0, dir: 1, lev: 10, sizeBps: 5000, capital: 40 * USDC, open: [],
};
const at = (o: Partial<ns.WarTradeInput>) => W.warTradeState({ ...base, ...o });

test('the constants are the program’s (constants.rs)', () => {
  const rs = readFileSync(new URL('../../chain/programs/clashy/src/constants.rs', import.meta.url), 'utf8');
  const c = (name: string) => Number(new RegExp(`pub const ${name}: \\w+ = (\\d+);`).exec(rs)?.[1]);
  assert.equal(c('WAR_LAST_CALL_SECS'), W.WAR_LAST_CALL_SECS);
  assert.equal(c('WAR_EXECUTE_SECS'), W.WAR_EXECUTE_SECS);
  assert.equal(c('WAR_MAX_POSITIONS'), W.WAR_MAX_POSITIONS);
  assert.equal(c('MAX_CLAN_LEV'), W.WAR_MAX_EXPOSURE_X);
});

test('a ticket majority is yes over half of the side’s enlisted USDC, never "more yes than no"', () => {
  assert.equal(W.warQuorum(2.5 * USDC, 5 * USDC), false, 'exactly half is not a majority');
  assert.equal(W.warQuorum(2.5 * USDC + 1, 5 * USDC), true);
  assert.deepEqual(at({ yes: 2 * USDC, yesVoters: 1 }), { kind: 'voting', yesShare: 0.4 });
});

test('the whale alone: a majority from one member of a two-member side is not a pass (NeedTwoVoters)', () => {
  // the $3 holder says yes alone: 60% of tickets, but the program refuses execute_proposal with one yes vote
  assert.deepEqual(at({ yes: 3 * USDC, yesVoters: 1 }), { kind: 'needs-second' });
  assert.match(W.warTradeLine(at({ yes: 3 * USDC, yesVoters: 1 }))!, /one more member/);
  // the $2 holder joins: two different voters and the majority, so it can fire
  assert.deepEqual(at({ yes: 5 * USDC, yesVoters: 2 }), { kind: 'ready' });
  assert.equal(W.warTradeLine({ kind: 'ready' }), null);
});

test('a side with a single enlisted member needs only that member (pool.tickets < 2)', () => {
  assert.deepEqual(at({ sideHolders: 1, sideEnlisted: 3 * USDC, yes: 3 * USDC, yesVoters: 1 }), { kind: 'ready' });
});

test('two yes votes from the same wallet count once', () => {
  assert.equal(W.yesVoterCount([{ voter: 'a', yes: true }, { voter: 'a', yes: true }, { voter: 'b', yes: false }]), 1);
  assert.equal(W.yesVoterCount([{ voter: 'a', yes: true }, { voter: 'b', yes: true }]), 2);
});

test('expired: past its deadline (VotingClosed), the deadline itself still fires, and never after the bell', () => {
  assert.deepEqual(at({ yes: 5 * USDC, yesVoters: 2, now: base.deadline }), { kind: 'ready' });
  assert.deepEqual(at({ yes: 5 * USDC, yesVoters: 2, now: base.deadline + 1 }), { kind: 'expired' });
  assert.deepEqual(at({ yes: 5 * USDC, yesVoters: 2, deadline: T0 + 4000, now: T0 + 3600 }), { kind: 'expired' });
});

test('last call: no war trade in the final minute, or the final quarter of a war under four minutes', () => {
  assert.equal(W.warTradesClose(T0 + 3600, 3600), T0 + 3540);
  assert.equal(W.warTradesClose(T0 + 120, 120), T0 + 90, 'a 2-minute war closes trades 30 s before the bell');
  assert.deepEqual(at({ yes: 5 * USDC, yesVoters: 2, now: T0 + 3539, deadline: T0 + 3599 }), { kind: 'ready' });
  assert.deepEqual(at({ yes: 5 * USDC, yesVoters: 2, now: T0 + 3540, deadline: T0 + 3599 }), { kind: 'last-call', secs: 60 });
  const short = W.warTradeState({ ...base, endTs: T0 + 120, duration: 120, now: T0 + 95, deadline: T0 + 119, yes: 5 * USDC, yesVoters: 2 });
  assert.deepEqual(short, { kind: 'last-call', secs: 30 });
  assert.match(W.warTradeLine({ kind: 'last-call', secs: 60 })!, /final minute/);
  assert.match(W.warTradeLine(short)!, /last 30 s/);
});

test('the side’s book: one direction per coin, at most 10 open, at most one full-size 20× trade in all', () => {
  const pos = (coin: number, side: number, lev = 1, notional = USDC) => ({ coin, side, lev, notional });
  const passed = { yes: 5 * USDC, yesVoters: 2 };
  assert.deepEqual(at({ ...passed, open: [pos(0, 2)] }), { kind: 'opposite' });
  assert.deepEqual(at({ ...passed, open: [pos(0, 1)] }), { kind: 'ready' }, 'adding to the same direction is fine');
  assert.deepEqual(at({ ...passed, open: Array.from({ length: 10 }, () => pos(1, 1)) }), { kind: 'cap', why: 'positions' });
  // capital $40: the cap is $800 of exposure. 50% at 10x = $200; an open $20 x 20x = $400 already: $600, fine
  assert.deepEqual(at({ ...passed, open: [pos(1, 1, 20, 20 * USDC)] }), { kind: 'ready' });
  // 100% at 20x = $800 on top of anything open is past the cap
  assert.deepEqual(at({ ...passed, sizeBps: 10_000, lev: 20, open: [pos(1, 1, 1, USDC)] }), { kind: 'cap', why: 'exposure' });
  assert.deepEqual(at({ ...passed, sizeBps: 10_000, lev: 20 }), { kind: 'ready' }, 'exactly one full-size 20x trade is allowed');
});
