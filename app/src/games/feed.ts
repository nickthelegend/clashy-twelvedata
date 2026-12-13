// Live prices for the games. Twelve Data edition (Dec 13, 2026): one read a second of every market the Clashy Live server
// tracks (crypto, FX, gold, US stocks) from Twelve Data, through that server, which holds the key. Every game screen
// shares that one stream, and each market keeps the last 20 minutes of ticks so a chart starts full.
//
// Prices are Twelve Data's real prices. Nothing here fills in a price it didn't receive: a market that stops answering
// or is closed goes stale, and the games refuse to start or settle on a stale price.
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { TD_SYMBOL, tdPrices } from '@/data/twelvedata';

export type Tick = { t: number; p: number };
export type Mark = { p: number; t: number; ch24?: number };

const POLL_MS = 1000;
/** A price older than this can't start or settle a round (REST polling on a small key refreshes each market every few s). */
export const STALE_MS = 15_000;
const KEEP_MS = 20 * 60_000;

const marks = new Map<string, Mark>();
const hist = new Map<string, Tick[]>();
let error: string | undefined;
let version = 0;
const subs = new Set<() => void>();
let users = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

const emit = () => { version += 1; subs.forEach((f) => f()); };
function push(sym: string, p: number, t: number, ch24?: number) {
  const prev = marks.get(sym);
  marks.set(sym, { p, t, ch24: ch24 ?? prev?.ch24 });
  const h = hist.get(sym) ?? [];
  if (!h.length || h[h.length - 1]!.p !== p || t - h[h.length - 1]!.t > 4000) h.push({ t, p });
  while (h.length && t - h[0]!.t > KEEP_MS) h.shift();
  hist.set(sym, h);
}

async function poll() {
  const rows = await tdPrices().catch((e: Error) => e);
  if (rows instanceof Error) { error = rows.message; emit(); return; }
  let any = false;
  for (const [sym, q] of Object.entries(rows)) {
    // A closed market keeps answering with its last trade; it must not look live.
    if (q.price == null || q.at == null || q.market_open === false) { marks.delete(sym); continue; }
    any = true;
    push(sym, q.price, q.at, q.change_pct ?? undefined);
  }
  error = any ? undefined : 'Twelve Data has no open market priced right now.';
  emit();
}

function loop() {
  timer = setTimeout(async () => {
    try { await poll(); } catch (e) { error = (e as Error).message; emit(); }
    if (users > 0) loop();
  }, POLL_MS);
}
function start() {
  users += 1;
  if (users === 1) { void poll().catch((e: Error) => { error = e.message; emit(); }); loop(); }
  return () => { users -= 1; if (users <= 0 && timer) { clearTimeout(timer); timer = undefined; } };
}

const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const snap = () => version;
/** Subscribes to the live stream while the screen is open; re-renders on every tick. The object it returns is new on
 *  every tick (same methods), so anything derived from it, including what React Compiler memoizes, is worked out again
 *  on fresh prices instead of being cached against an object that never changed. */
export function useFeed(): Feed {
  useEffect(start, []);
  const v = useSyncExternalStore(subscribe, snap, snap);
  return useMemo(() => ({ ...feed, v }), [v]);
}

export const feed = {
  mark: (sym: string) => marks.get(sym),
  price: (sym: string) => marks.get(sym)?.p,
  fresh: (sym: string) => { const m = marks.get(sym); return !!m && Date.now() - m.t < STALE_MS; },
  /** Ticks since `from` (ms), oldest first. */
  since: (sym: string, from = 0) => (hist.get(sym) ?? []).filter((x) => x.t >= from),
  error: () => error,
  /** A copy of every market's current mark (the game screen freezes a settled round on it, see kit/freeze.ts). */
  snapshot: (): Map<string, Mark> => new Map(marks),
  /** Has the market moved at all in the last few minutes? US stocks barely move outside market hours. */
  moving: (sym: string, ms = 180_000) => {
    const h = (hist.get(sym) ?? []).filter((x) => Date.now() - x.t < ms);
    if (h.length < 3) return true;
    const lo = Math.min(...h.map((x) => x.p)), hi = Math.max(...h.map((x) => x.p));
    return hi / lo - 1 > 0.00005;
  },
};
export type Feed = typeof feed & { v?: number };

/* ---------- names and logos ---------- */
export type Info = { sym: string; name: string; icon?: string; assetClass?: string; maxLev: number };
const CG = 'https://assets.coingecko.com/coins/images';
const ICON: Record<string, string> = {
  BTC: `${CG}/1/large/bitcoin.png`, ETH: `${CG}/279/large/ethereum.png`, SOL: `${CG}/4128/large/solana.png`,
  DOGE: `${CG}/5/large/dogecoin.png`, XRP: `${CG}/44/large/xrp-symbol-white-128.png`, ADA: `${CG}/975/large/cardano.png`,
  AVAX: `${CG}/12559/large/Avalanche_Circle_RedWhite_Trans.png`, LTC: `${CG}/2/large/litecoin.png`, BNB: `${CG}/825/large/bnb-icon2_2x.png`,
  LINK: `${CG}/877/large/chainlink-new-logo.png`,
};
const CLASS: Record<string, string> = { EURUSD: 'fx', GBPUSD: 'fx', USDJPY: 'fx', GOLD: 'commodity', AAPL: 'stock', NVDA: 'stock', TSLA: 'stock', MSFT: 'stock', AMZN: 'stock', SPY: 'index', QQQ: 'index' };
let infoP: Promise<Map<string, Info>> | null = null;
function loadInfo() {
  infoP ??= Promise.resolve(new Map(Object.keys(TD_SYMBOL).map((sym) => [sym, { sym, name: NICE[sym] ?? sym, icon: ICON[sym], assetClass: CLASS[sym] ?? 'crypto', maxLev: CLASS[sym] ? 20 : 50 }])));
  return infoP;
}

const NICE: Record<string, string> = {
  kBONK: 'Bonk', kPEPE: 'Pepe', kSHIB: 'Shiba Inu', FARTCOIN: 'Fartcoin', PUMP: 'Pump', WIF: 'dogwifhat', PENGU: 'Pudgy Penguins',
  TRUMP: 'Official Trump', PIPPIN: 'Pippin', USELESS: 'Useless', ANSEM: 'Ansem', SOL: 'Solana', BTC: 'Bitcoin', ETH: 'Ethereum',
  GOLD: 'Gold', SILVER: 'Silver', DOGE: 'Dogecoin', XRP: 'XRP', ADA: 'Cardano', AVAX: 'Avalanche', LTC: 'Litecoin', BNB: 'BNB', LINK: 'Chainlink', AAPL: 'Apple', NVDA: 'NVIDIA', TSLA: 'Tesla', MSFT: 'Microsoft', AMZN: 'Amazon', WTIOIL: 'Crude oil', SPY: 'S&P 500', QQQ: 'Nasdaq 100', EURUSD: 'Euro / dollar', GBPUSD: 'Pound / dollar', USDJPY: 'Dollar / yen',
};
/** The display name and logo of each symbol (Phoenix's metadata), loaded once and shared. */
export function useInfo(): { info: Map<string, Info> | null; error?: string } {
  const [state, set] = useState<{ info: Map<string, Info> | null; error?: string }>({ info: null });
  useEffect(() => {
    let alive = true;
    loadInfo().then((info) => alive && set({ info })).catch((e: Error) => alive && set({ info: null, error: e.message }));
    return () => { alive = false; };
  }, []);
  return state;
}
export const nameOf = (info: Map<string, Info> | null, sym: string) => NICE[sym] ?? info?.get(sym)?.name ?? sym;
/** What a symbol is shown as: kBONK is a 1,000-BONK contract on the venues and its price is for 1,000, so it's 1000BONK. */
export const tickerOf = (sym: string) => (/^k[A-Z]/.test(sym) ? `1000${sym.slice(1)}` : sym);
/** The coin itself (BONK for kBONK), for logos. */
export const coinOf = (sym: string) => (/^k[A-Z]/.test(sym) ? sym.slice(1) : sym);

export { POOLS, poolOf, fallbackSigma, type PoolKey } from './pools';
import { poolOf, type PoolKey } from './pools';

/** Symbols in the pool that have a fresh price right now, so a game never rolls a market that isn't answering. */
export function useLivePool(keys: PoolKey | PoolKey[] | readonly string[]) {
  const f = useFeed();
  const list = useMemo(() => poolOf(keys as PoolKey | readonly string[]), [keys]);
  return list.filter((s) => f.fresh(s));
}
