// MIT · Copyright (c) 2026 Nivesh Gajengi
import type { GameRun } from '../../chain/practice';

/** Wins in a row across every game, newest first in `runs`: `now` counts the run of wins ending at the newest round,
 *  `ended` is the run a loss just broke (0 when the newest round is not a loss). Pushes and abandoned rounds are skipped. */
export function winStreak(runs: readonly GameRun[]): { now: number; ended: number } {
  const done = runs.filter((r) => r.result === 'won' || r.result === 'lost');
  const lead = (from: number) => { let n = 0; while (done[from + n]?.result === 'won') n += 1; return n; };
  if (!done.length) return { now: 0, ended: 0 };
  return done[0]!.result === 'won' ? { now: lead(0), ended: 0 } : { now: 0, ended: lead(1) };
}
