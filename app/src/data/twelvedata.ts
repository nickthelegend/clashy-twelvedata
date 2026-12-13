// Twelve Data edition (Dec 13, 2026): every game price comes from Twelve Data through the Clashy Live server
// (projects/clashy-twelvedata). The server holds the API key, streams ticks (WebSocket, or REST /price polling when the key
// has no socket), reconciles each closed minute with Twelve Data's own candle, and serves the same data read-only to
// agents (/api/v1/*, /mcp). The app never sees the key.

/** Where the Clashy Live server is. Same origin when the web build is served by it. */
export const TD_BASE = (process.env.EXPO_PUBLIC_CLASHY_TD ?? '').replace(/\/$/, '');

/** Clashy's market symbols ↔ Twelve Data symbols. Only these markets play in this edition. */
export const TD_SYMBOL: Record<string, string> = {
  BTC: 'BTC/USD', ETH: 'ETH/USD', SOL: 'SOL/USD', DOGE: 'DOGE/USD', XRP: 'XRP/USD',
  ADA: 'ADA/USD', AVAX: 'AVAX/USD', LTC: 'LTC/USD', BNB: 'BNB/USD', LINK: 'LINK/USD',
  EURUSD: 'EUR/USD', GBPUSD: 'GBP/USD', USDJPY: 'USD/JPY', GOLD: 'XAU/USD',
  AAPL: 'AAPL', NVDA: 'NVDA', TSLA: 'TSLA', MSFT: 'MSFT', AMZN: 'AMZN', SPY: 'SPY', QQQ: 'QQQ',
};
export const FROM_TD: Record<string, string> = Object.fromEntries(Object.entries(TD_SYMBOL).map(([k, v]) => [v, k]));

export type TdPrice = {
  symbol: string; price: number | null; at: number | null; provider_at: number | null;
  via: 'ws' | 'poll' | null; change_pct: number | null; market_open: boolean | null;
};

async function get<T>(path: string): Promise<T> {
  let r: Response;
  try { r = await fetch(`${TD_BASE}${path}`, { headers: { Accept: 'application/json' } }); }
  catch { throw new Error("Can't reach the Twelve Data price server."); }
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(body.error || `Twelve Data price server answered HTTP ${r.status}`);
  return body as T;
}

/** Every market's live price in one read (no Twelve Data credits are spent per call). Keyed by Clashy symbol. */
export async function tdPrices(): Promise<Record<string, TdPrice>> {
  const { prices } = await get<{ prices: TdPrice[] }>('/api/v1/prices');
  const out: Record<string, TdPrice> = {};
  for (const p of prices) { const sym = FROM_TD[p.symbol]; if (sym) out[sym] = p; }
  return out;
}

export type TdCandle = { t: number; time: string; open: number; high: number; low: number; close: number; final: boolean; source: string };
/** Candles exactly as the chart and the agent API serve them. `final: true` = Twelve Data's own closed candle. */
export async function tdCandles(sym: string, opts: { interval?: string; start?: number; end?: number; limit?: number } = {}) {
  const q = new URLSearchParams({ symbol: TD_SYMBOL[sym] ?? sym, interval: opts.interval ?? '1min' });
  if (opts.start) q.set('start', String(Math.floor(opts.start)));
  if (opts.end) q.set('end', String(Math.floor(opts.end)));
  if (opts.limit) q.set('limit', String(opts.limit));
  return get<{ candles: TdCandle[] }>(`/api/v1/candles?${q}`).then((r) => r.candles);
}

/** The pro chart for a market (served by the same server). */
export const chartUrl = (sym: string, interval = '1min') => `${TD_BASE}/chart/?s=${encodeURIComponent(TD_SYMBOL[sym] ?? sym)}&i=${interval}`;
