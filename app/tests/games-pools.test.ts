// The game pools and the catalog (src/games): every themed shelf is made of markets the base pools already carry (so
// each has a volatility and a venue), every game can deal the lineup it asks for, and the win streak counts right.
// Run: node --test --experimental-strip-types tests/games-pools.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { POOLS, poolOf, type PoolKey } from '../src/games/pools.ts';
import { GAMES } from '../src/games/catalog.ts';
import { winStreak } from '../src/games/kit/streak.ts';

const BASE: PoolKey[] = ['majors', 'alts', 'memes', 'stocks', 'indexes', 'commodities', 'fx'];
const base = new Set(BASE.flatMap((k) => [...POOLS[k]]));
const ALIASES = new Set(['GOLD', 'SILVER', 'WTIOIL', 'COPPER', 'NATGAS', 'PLATINUM']);

test('themed shelves only use markets from the base pools', () => {
  for (const k of Object.keys(POOLS) as PoolKey[]) {
    if (BASE.includes(k)) continue;
    for (const s of POOLS[k]) assert.ok(base.has(s), `${k}: ${s} is in no base pool`);
  }
});

test('game ids are unique and every game can deal its lineup', () => {
  assert.equal(new Set(GAMES.map((g) => g.id)).size, GAMES.length);
  for (const g of GAMES) {
    const pool = poolOf(g.pool as PoolKey | readonly string[]);
    for (const s of pool) assert.ok(base.has(s) || ALIASES.has(s), `${g.id}: ${s} is not a known market`);
    const need = Math.max(Number(g.p?.n ?? 1), Number(g.p?.tiles ?? 0) > 0 ? 4 : 1);
    assert.ok(pool.length >= need, `${g.id} asks for ${need} markets from ${pool.length}`);
    for (const pair of (g.p?.pairs as string[][] | undefined) ?? []) for (const s of pair) assert.ok(base.has(s) || ALIASES.has(s), `${g.id}: pair market ${s} is not a known market`);
  }
});

test('win streak: wins in a row, and the run a loss ends', () => {
  const r = (result: 'won' | 'lost' | 'push' | 'abandoned') => ({ id: '', gameId: '', name: '', stake: 10, startedAt: 0, result });
  assert.deepEqual(winStreak([]), { now: 0, ended: 0 });
  assert.deepEqual(winStreak([r('won'), r('won'), r('push'), r('won'), r('lost')]), { now: 3, ended: 0 });
  assert.deepEqual(winStreak([r('lost'), r('abandoned'), r('won'), r('won'), r('lost')]), { now: 0, ended: 2 });
  assert.deepEqual(winStreak([r('lost'), r('lost')]), { now: 0, ended: 0 });
});
