// A round distributes its stake across its legs. A pair or basket allocates half per side.
import type { GameDef } from '../types';

export type Replication = 'exact' | 'approximate';
export type PerpLeg = { symbol: string; side: 'long' | 'short'; weight: number; replication: Replication };
export type PerpPlan = { kind: 'legs'; legs: PerpLeg[] };
export const LEG_ENGINES = new Set(['race', 'leader', 'draft', 'elim', 'picks', 'snipe', 'royale']);

export function paired(longs: string[], shorts: string[], replication: Replication): PerpPlan {
  return { kind: 'legs', legs: [
    ...longs.map(symbol => ({ symbol, side: 'long' as const, weight: 0.5 / longs.length, replication })),
    ...shorts.map(symbol => ({ symbol, side: 'short' as const, weight: 0.5 / shorts.length, replication })),
  ] };
}

export function directional(symbol: string, side: PerpLeg['side'], replication: Replication): PerpPlan {
  return { kind: 'legs', legs: [{ symbol, side, weight: 1, replication }] };
}

/** The smallest leg weight a game can deal, for the real-mode minimum stake shown before the board exists. */
export function smallestWeight(game: GameDef, pool: string[]): number {
  const p = game.p ?? {};
  const clamp = (v: unknown, lo: number, hi: number, d: number) => Math.min(hi, Math.max(lo, Number.isFinite(Number(v)) ? Math.round(Number(v)) : d));
  if (game.engine === 'draft') { const n = clamp(p.n, 4, 9, 6); return 0.5 / clamp(p.k, 1, Math.floor(n / 2), Math.min(3, Math.floor(n / 2))); }
  if (game.engine === 'picks') return 1 / Math.min(clamp(p.n, 2, 5, 5), Math.max(1, pool.length));
  if (['race', 'leader', 'elim'].includes(game.engine)) return 0.5;
  return 1;
}

// Retain complete matchups. A draft needs two disjoint baskets before a board can be dealt.
export function realBoard(game: GameDef, eligible: string[]): GameDef | null {
  const p = { ...game.p };
  if (Array.isArray(p.pairs)) {
    const pairs = (p.pairs as string[][]).filter(pair => pair.every(symbol => eligible.includes(symbol)));
    return pairs.length ? { ...game, pool: eligible, p: { ...p, pairs } } : null;
  }
  const minimum = game.engine === 'draft' ? 2 * Number(p.k ?? 3) : game.engine === 'picks' ? Number(p.min ?? 2)
    : game.engine === 'elim' ? 3 : ['race', 'leader'].includes(game.engine) ? 2 : 1;
  if (eligible.length < minimum) return null;
  if (game.engine === 'picks') p.directionalLines = true;
  if (typeof p.n === 'number') p.n = Math.min(p.n, eligible.length);
  return { ...game, pool: eligible, p };
}
