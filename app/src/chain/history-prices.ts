// (Twelve Data edition: see readPriceHistory.) Originally: price history recorded by Clashy's own crank: one sample a minute of the prices it pushed on chain, kept 7 days in
// chain/.localnet/price-history.jsonl and served read-only by the sponsor relay at GET /history. Nothing is
// backfilled or interpolated: before the crank's first sample there is no history, and the app says so.
import { useEffect, useState } from 'react';
import { TD_SYMBOL, tdCandles, tdPrices } from '@/data/twelvedata';

export type PriceRange = '1h' | '24h' | '7d';
/** t: unix seconds; p: USD price per symbol (SOL, BTC, ETH, NVDA, TSLA, AAPL, SPY, GOOGL). */
export type PricePoint = { t: number; p: Record<string, number> };
export type PriceHistory = {
  range: PriceRange;
  points: PricePoint[];
  /** The oldest sample the crank still keeps (unix seconds), across all ranges; null when there is none. */
  first: number | null;
  /** Seconds between samples. */
  every: number;
};

// Twelve Data edition: history is Twelve Data's own candles (closes), for every market the Clashy Live server lists.
// Markets it doesn't list simply have no history. Cached 5 minutes per range so polling costs no extra credits.
const TD_RANGE: Record<PriceRange, { interval: string; limit: number; every: number }> = {
  '1h': { interval: '1min', limit: 60, every: 60 },
  '24h': { interval: '15min', limit: 96, every: 900 },
  '7d': { interval: '4h', limit: 42, every: 14_400 },
};
const histCache = new Map<PriceRange, { at: number; data: PriceHistory }>();

export async function readPriceHistory(range: PriceRange): Promise<PriceHistory> {
  const hit = histCache.get(range);
  if (hit && Date.now() - hit.at < 5 * 60_000) return hit.data;
  const { interval, limit, every } = TD_RANGE[range];
  const live = await tdPrices().catch((e: Error) => { throw new Error(`Price history: Twelve Data server unreachable (${e.message})`); });
  const syms = HISTORY_SYMS.filter((s) => TD_SYMBOL[s] && live[s]);
  const byT = new Map<number, Record<string, number>>();
  const got = await Promise.allSettled(syms.map(async (s) => {
    for (const c of await tdCandles(s, { interval, limit })) {
      const row = byT.get(c.t) ?? {}; row[s] = c.close; byT.set(c.t, row);
    }
  }));
  if (syms.length && got.every((g) => g.status === 'rejected')) {
    throw new Error(`Price history: Twelve Data candles failed (${(got[0] as PromiseRejectedResult).reason?.message ?? 'unknown'})`);
  }
  const points = [...byT.entries()].sort((a, b) => a[0] - b[0]).map(([t, p]) => ({ t, p }));
  const data: PriceHistory = { range, points, first: points[0]?.t ?? null, every };
  histCache.set(range, { at: Date.now(), data });
  return data;
}

/** The symbols the crank records (its on-chain price feeds). */
export const HISTORY_SYMS = ['SOL', 'BTC', 'ETH', 'NVDA', 'TSLA', 'AAPL', 'SPY', 'GOOGL'] as const;
/** The crank's symbol for a market symbol: NVDAx → NVDA, SOL-PERP → SOL, SOL → SOL; null when the crank doesn't record it. */
export function historySym(sym: string): string | null {
  const s = sym.toUpperCase().replace(/-PERP$/, '');
  const base = (HISTORY_SYMS as readonly string[]).includes(s) ? s : s.endsWith('X') ? s.slice(0, -1) : s;
  return (HISTORY_SYMS as readonly string[]).includes(base) ? base : null;
}

/** The crank's history for one range; refetched every minute (one new sample a minute) and reset on a range change. */
export function usePriceHistory(range: PriceRange | null) {
  const [s, setS] = useState<{ range: PriceRange | null; data?: PriceHistory; error?: string }>({ range });
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!range) return;
    let alive = true;
    setS((p) => (p.range === range ? p : { range }));
    const run = () => readPriceHistory(range)
      .then((data) => alive && setS({ range, data }))
      .catch((e: Error) => alive && setS((p) => ({ range, data: p.range === range ? p.data : undefined, error: e.message })));
    run();
    const h = setInterval(run, 60_000);
    return () => { alive = false; clearInterval(h); };
  }, [range, n]);
  return { ...(s.range === range ? s : { range }), reload: () => setN((x) => x + 1) };
}
