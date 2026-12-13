/** The pools games roll from: every symbol here trades on Phoenix or Pacifica (checked against both venues' live market
 *  lists on Dec 9, 2026). */
/* Twelve Data edition (Dec 13, 2026): the pools hold only markets the Clashy Live server prices from Twelve Data.
 * Crypto trades all weekend; FX, gold and US stocks join when their markets are open (a closed market is never live). */
export const POOLS = {
  majors: ['BTC', 'ETH', 'SOL'],
  alts: ['ETH', 'SOL', 'XRP', 'DOGE', 'ADA', 'AVAX', 'LTC', 'BNB', 'LINK'],
  memes: ['DOGE'],
  stocks: ['AAPL', 'NVDA', 'TSLA', 'MSFT', 'AMZN'],
  indexes: ['SPY', 'QQQ'],
  commodities: ['GOLD'],
  fx: ['EURUSD', 'GBPUSD', 'USDJPY'],
  /* themed shelves: each symbol also sits in one of the pools above */
  ai: ['NVDA'],
  solana: ['SOL'],
  layer1: ['SOL', 'ETH', 'ADA', 'AVAX', 'BNB'],
  defi: ['LINK'],
  chips: ['NVDA'],
  oldschool: ['BTC', 'LTC', 'XRP', 'DOGE'],
} as const;
export type PoolKey = keyof typeof POOLS;
/** The symbols of a game's pool: pool names, exact symbols, or a mix. */
export const poolOf = (k: PoolKey | readonly string[]): string[] => (typeof k === 'string' ? [...POOLS[k]] : [...new Set(k.flatMap((x) => (x in POOLS ? [...POOLS[x as PoolKey]] : [x])))]);

/** A sensible volatility (per √second) before a market has ten minutes of ticks: majors calmest, memecoins wildest. */
export function fallbackSigma(sym: string) {
  const inP = (k: PoolKey) => (POOLS[k] as readonly string[]).includes(sym);
  if (inP('majors')) return 9e-5;
  if (inP('memes')) return 3e-4;
  if (inP('alts')) return 1.6e-4;
  if (inP('stocks') || inP('indexes')) return 1e-4;
  if (inP('commodities')) return 6e-5;
  if (inP('fx')) return 3e-5;
  return 9e-5;
}
