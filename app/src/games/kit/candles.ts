// Real past candles for the replay games: the last few hours of 1-minute or 5-minute candles of a market, so an instant
// game can show a stretch of real history and ask what came next. Twelve Data edition: Twelve Data's own closed candles
// (final: true) from the Clashy Live server, the same candles its chart and agent API serve. Nothing is made up: a market
// whose candles don't load is skipped, and the game says so.
import { useEffect, useState } from 'react';
import { tdCandles } from '@/data/twelvedata';
import { sample } from '../odds';

export type GCandle = { t: number; o: number; h: number; l: number; c: number };
export type CandleTf = '1m' | '5m';
const TF_MS: Record<CandleTf, number> = { '1m': 60_000, '5m': 300_000 };
const ok = (k: GCandle) => [k.o, k.h, k.l, k.c].every((v) => Number.isFinite(v) && v > 0);


const cache = new Map<string, { at: number; p: Promise<GCandle[]> }>();
/** The last `n` closed candles of `sym`, oldest first. Throws a readable error when neither venue sends them. */
export function loadGameCandles(sym: string, tf: CandleTf, n = 120): Promise<GCandle[]> {
  const key = `${sym}:${tf}:${n}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 60_000) return hit.p;
  const p = (async () => {
    const rows = await tdCandles(sym, { interval: tf === '1m' ? '1min' : '5min', limit: n + 1 });
    // Only Twelve Data's own closed candles: a bar still built from live ticks is never shown as history.
    const out: GCandle[] = rows.filter((k) => k.final).map((k) => ({ t: k.t * 1000, o: k.open, h: k.high, l: k.low, c: k.close })).filter(ok);
    out.sort((a, b) => a.t - b.t);
    // the last candle is still open: drop it, so every candle shown is final
    const closed = out.filter((k) => k.t + TF_MS[tf] <= Date.now());
    if (closed.length < 20) throw new Error(`Not enough ${tf} candles for ${sym} right now.`);
    return closed.slice(-n);
  })();
  cache.set(key, { at: Date.now(), p });
  p.catch(() => cache.delete(key));
  return p;
}

/** A stretch of history: `show` candles you see, then `hide` candles that decide the answer. */
export type Window = { sym: string; tf: CandleTf; seen: GCandle[]; hidden: GCandle[] };
/** A random window of real history inside the last `n` candles. */
export function pickWindow(sym: string, tf: CandleTf, all: GCandle[], show: number, hide: number): Window | null {
  if (all.length < show + hide) return null;
  const start = Math.floor(Math.random() * (all.length - show - hide + 1));
  return { sym, tf, seen: all.slice(start, start + show), hidden: all.slice(start + show, start + show + hide) };
}

/** Candles for several markets at once (the ones that load); `need` is how many must load for the game to start. */
export function useGameCandles(syms: readonly string[] | null, tf: CandleTf, n = 120, need = 1) {
  const [state, set] = useState<{ data: Record<string, GCandle[]> | null; error?: string }>({ data: null });
  const [k, setK] = useState(0);
  const key = syms?.join(',') ?? '';
  useEffect(() => {
    if (!syms?.length) return;
    let alive = true;
    set({ data: null });
    Promise.allSettled(syms.map((s) => loadGameCandles(s, tf, n))).then((rs) => {
      if (!alive) return;
      const data: Record<string, GCandle[]> = {};
      rs.forEach((r, i) => { if (r.status === 'fulfilled') data[syms[i]!] = r.value; });
      const firstErr = rs.find((r): r is PromiseRejectedResult => r.status === 'rejected');
      if (Object.keys(data).length >= need) set({ data });
      else set({ data: null, error: `${(firstErr?.reason as Error | undefined)?.message ?? 'No candles came back.'} The past prices couldn't load.` });
    });
    return () => { alive = false; };
  }, [key, tf, n, need, k]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ...state, retry: () => setK((x) => x + 1) };
}

/** `k` random symbols from a pool, for a candle game that needs a few markets. */
export const candleSyms = (pool: readonly string[], k: number) => sample(pool, Math.min(k, pool.length));
/** A candle's time as "2:41 PM". */
export const candleTime = (t: number) => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
