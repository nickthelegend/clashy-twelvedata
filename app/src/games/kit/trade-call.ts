// A game round's real position (Nov 27). Each engine passes the call its player made to `g.begin(end, call)`; the game
// screen opens the matching on-chain trade in the background (chain/game-trade.ts) and shows its fill and settlement in
// the result. This file is pure (no React, no chain) so node's test runner can check it: the pricing here mirrors the
// program's math.rs exactly, so the app can quote a trade before it is sent and refuse one the program would refuse.

// <markets> generated from chain/markets.json by chain/scripts/sync-markets.py; do not edit by hand
const MARKETS: TradeMarket[] = [
 {
  "sym": "SOL",
  "aka": [],
  "source": "magicblock",
  "pyth": "Crypto.SOL/USD",
  "account": "ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu",
  "expo": -8
 },
 {
  "sym": "BTC",
  "aka": [],
  "source": "magicblock",
  "pyth": "Crypto.BTC/USD",
  "account": "71wtTRDY8Gxgw56bXFt2oc6qeAbTxzStdNiC425Z51sr",
  "expo": -8
 },
 {
  "sym": "ETH",
  "aka": [],
  "source": "magicblock",
  "pyth": "Crypto.ETH/USD",
  "account": "5vaYr1hpv8yrSpu8w3K95x22byYxUJCCNCSYJtqVWPvG",
  "expo": -8
 },
 {
  "sym": "AAPL",
  "aka": [],
  "source": "magicblock",
  "pyth": "Equity.US.AAPL/USD",
  "account": "B3P5AnSryJKeMk3FZcXsmpKVqoNmGYQE1rfE5KaoZNt1",
  "expo": -5
 },
 {
  "sym": "AAVE",
  "aka": [],
  "source": "magicblock",
  "pyth": "Crypto.AAVE/USD",
  "account": "68HiKU8YE1T8qmnGr9heknpt6aigrXsudLsujidvpLqY",
  "expo": -8
 },
 {
  "sym": "ADA",
  "aka": [],
  "source": "magicblock",
  "pyth": "Crypto.ADA/USD",
  "account": "9XuTM9AcQJFRrQSMWKuFx2yWWmpjb4u25njfUJZpLU8D",
  "expo": -8
 },
 {
  "sym": "AVAX",
  "aka": [],
  "source": "magicblock",
  "pyth": "Crypto.AVAX/USD",
  "account": "HVJYkTTj3cK5SBGyfMi6GfuUKWK1zmVSs23nVcRwFhfS",
  "expo": -8
 },
 {
  "sym": "BNB",
  "aka": [],
  "source": "magicblock",
  "pyth": "Crypto.BNB/USD",
  "account": "BYcDWZKZcGo8y3252xkK9ZrLoRoeMFaixWD6SoeW12fs",
  "expo": -8
 },
 {
  "sym": "BONK",
  "aka": [
   "kBONK"
  ],
  "source": "magicblock",
  "pyth": "Crypto.BONK/USD",
  "account": "4WWpu2fva3uZjmZS95fezYFfoydmYi3PU7ApnqG9cYss",
  "expo": -10
 },
 {
  "sym": "DOGE",
  "aka": [],
  "source": "magicblock",
  "pyth": "Crypto.DOGE/USD",
  "account": "Gi5NTTpv9bzBQTgjKyqczJPtSbH1ojebLFgRrP3JKZYZ",
  "expo": -8
 },
 {
  "sym": "ENA",
  "aka": [],
  "source": "magicblock",
  "pyth": "Crypto.ENA/USD",
  "account": "ETMuQ8eqHM8z945iZZ3gnFiSMAVGpgDsHmSXCT2NPX6R",
  "expo": -8
 },
 {
  "sym": "FARTCOIN",
  "aka": [],
  "source": "magicblock",
  "pyth": "Crypto.FARTCOIN/USD",
  "account": "CVFcoSKcJZGMDv9xJWNERXxHjs7KcT3RYBPLCHdG2Jok",
  "expo": -8
 },
 {
  "sym": "HYPE",
  "aka": [],
  "source": "magicblock",
  "pyth": "Crypto.HYPE/USD",
  "account": "CxEkVoCUwSAprvAhdWRPH63JeioQVNDtyZYEMRXuLu6x",
  "expo": -8
 },
 {
  "sym": "JUP",
  "aka": [],
  "source": "magicblock",
  "pyth": "Crypto.JUP/USD",
  "account": "G2kZYbT2e2qig54RH8FY6G5ihq1QsxTZsNVuAZMV7AW2",
  "expo": -8
 },
 {
  "sym": "LINK",
  "aka": [],
  "source": "magicblock",
  "pyth": "Crypto.LINK/USD",
  "account": "7PSQntC3hQvRPxQLgQTMtMM8U6JDFttmzBow3fT57tQT",
  "expo": -8
 },
 {
  "sym": "LTC",
  "aka": [],
  "source": "magicblock",
  "pyth": "Crypto.LTC/USD",
  "account": "FeiZJTC7NNRunM97X3tjDfQpocjx1AS1EGeT4o2DvykP",
  "expo": -8
 },
 {
  "sym": "NEAR",
  "aka": [],
  "source": "magicblock",
  "pyth": "Crypto.NEAR/USD",
  "account": "9Uz4aJ2LKfc6Dt4zByG6qRDVtGbHC2ZBHissoc9x343P",
  "expo": -8
 },
 {
  "sym": "NVDA",
  "aka": [],
  "source": "magicblock",
  "pyth": "Equity.US.NVDA/USD",
  "account": "3AD13yFytFWiLQbcGsnEXDeWZ9GZezSx6Y3NqZRoJMaC",
  "expo": -5
 },
 {
  "sym": "ONDO",
  "aka": [],
  "source": "magicblock",
  "pyth": "Crypto.ONDO/USD",
  "account": "Eptpc3kp9riN679SwGTACsuy2KY4LzHwPdeodGPyTJc2",
  "expo": -8
 },
 {
  "sym": "PENGU",
  "aka": [],
  "source": "magicblock",
  "pyth": "Crypto.PENGU/USD",
  "account": "4guYu7di8tSfFgt7hWntxr2v4ZJLf6yp4X8Dq7ECEbqW",
  "expo": -8
 },
 {
  "sym": "PEPE",
  "aka": [
   "kPEPE"
  ],
  "source": "magicblock",
  "pyth": "Crypto.PEPE/USD",
  "account": "4vNPKfsD743Qixa993s4woso36m69H3uuqcnj6GMdH7x",
  "expo": -10
 },
 {
  "sym": "RENDER",
  "aka": [],
  "source": "magicblock",
  "pyth": "Crypto.RENDER/USD",
  "account": "HZFAA9ddj39Wicd1fY3TFy5fQSQvLy5867UVVLZg8CC4",
  "expo": -8
 },
 {
  "sym": "SHIB",
  "aka": [
   "kSHIB"
  ],
  "source": "magicblock",
  "pyth": "Crypto.SHIB/USD",
  "account": "DVtXxmCXY8YMqrfpiDNRbxmTw8BR6EvMsrrTJ4frLdJ6",
  "expo": -10
 },
 {
  "sym": "SUI",
  "aka": [],
  "source": "magicblock",
  "pyth": "Crypto.SUI/USD",
  "account": "5WLZBMYdJ9PyNLEVxUumz9XZ11446L6dEPHGkPGehJ2j",
  "expo": -8
 },
 {
  "sym": "TAO",
  "aka": [],
  "source": "magicblock",
  "pyth": "Crypto.TAO/USD",
  "account": "2MtF3H7Wzkp3xM6G9gdqJp55Aht1QrQdTagCKmHqJUJj",
  "expo": -8
 },
 {
  "sym": "TRUMP",
  "aka": [],
  "source": "magicblock",
  "pyth": "Crypto.TRUMP/USD",
  "account": "C2UFtZHYkcNR6a1Z7chMd82UwYDZZN2SNVhSFoiksCKZ",
  "expo": -8
 },
 {
  "sym": "TSLA",
  "aka": [],
  "source": "magicblock",
  "pyth": "Equity.US.TSLA/USD",
  "account": "8L7ccCxTBZaLsMMdhAod5fFnpdEWGSDPW4y1td7y3y8N",
  "expo": -5
 },
 {
  "sym": "UNI",
  "aka": [],
  "source": "magicblock",
  "pyth": "Crypto.UNI/USD",
  "account": "7EvsgScoRJepkBvQ5nBX7B3KDsoxq1GV4kV2WNXGkPMZ",
  "expo": -8
 },
 {
  "sym": "USELESS",
  "aka": [],
  "source": "magicblock",
  "pyth": "Crypto.USELESS/USD",
  "account": "Cwq6yGa9oYjp154NGQRrJWqjA2MceS39LKkyXqHaFuAk",
  "expo": -8
 },
 {
  "sym": "WIF",
  "aka": [],
  "source": "magicblock",
  "pyth": "Crypto.WIF/USD",
  "account": "Cy6KSY9DCcJ5HiKL3H4ir6XiSC1PczCCJj7LEe9Y8A7x",
  "expo": -8
 },
 {
  "sym": "XAG",
  "aka": [
   "SILVER"
  ],
  "source": "magicblock",
  "pyth": "Metal.XAG/USD",
  "account": "EB7efVhxL25Jthxf6jJyzFdbJnRvsvJ2CurdRxyGucmS",
  "expo": -5
 },
 {
  "sym": "XAU",
  "aka": [
   "GOLD"
  ],
  "source": "magicblock",
  "pyth": "Metal.XAU/USD",
  "account": "9Eko45pM9kMQpz9N5d6Rcki8FMKUeyFb1tWhvixhBHBn",
  "expo": -3
 },
 {
  "sym": "XRP",
  "aka": [],
  "source": "magicblock",
  "pyth": "Crypto.XRP/USD",
  "account": "6ghNHfjf5YP1aKtpAfdHK1KrtKEm5Ww6SaDffDTxf5xX",
  "expo": -8
 },
 {
  "sym": "ZEC",
  "aka": [],
  "source": "magicblock",
  "pyth": "Crypto.ZEC/USD",
  "account": "6XWQr2Y1XEpJrCdVbYGupnDeb3wkR4YXazVXdgn2Lwpg",
  "expo": -8
 },
 {
  "sym": "SPY",
  "aka": [],
  "source": "clashy",
  "account": "Ar7d8uhVZiKG1CxxGmyY3BdHYTiVWRQH6eKuAAWGavxg",
  "expo": -6
 },
 {
  "sym": "GOOGL",
  "aka": [],
  "source": "clashy",
  "account": "HYisc1bJ9WZEN8NrQHkt3o52Ps1TCQtYXz7a3BDYym74",
  "expo": -6
 }
];
// </markets>

/** Markets the desk can trade, in desk order (a trade names its market by index): MagicBlock oracle feeds on the
 *  rollup plus Clashy's crank feeds. A copy of chain/markets.json (Nov 27). `aka` are the game symbols that are the
 *  same market (kBONK is 1,000 BONK: the same relative move). `expo` scales the raw on-chain price for display. */
export type TradeMarket = { sym: string; aka: string[]; source: 'magicblock' | 'clashy'; account: string; expo: number; pyth?: string };
export const TRADE_MARKETS: TradeMarket[] = MARKETS;
export const TRADE_COINS = TRADE_MARKETS.map((m) => m.sym);

/** `why` is what the receipt says the trade stands for; `approx` marks a trade that only approximates the game's call
 *  (the game also scores touches or extra moves the program can't); `secs` overrides the round length (for games whose
 *  first call has its own clock). */
type Common = { ticker: string; why: string; gameLev?: number; approx?: boolean; secs?: number };
export type PerpCall = Common & { kind: 'perp'; side: 'long' | 'short'; lev: number };
export type AboveCall = Common & { kind: 'above'; side: 'yes' | 'no'; offsetBps: number };
export type InsideCall = Common & { kind: 'inside'; side: 'yes' | 'no'; bandBps: number };
export type TradeCall = PerpCall | AboveCall | InsideCall;

/** A round with no matching position says why, so the result screen can show it instead of pretending. */
export type NoTrade = { kind: 'none'; why: string };

export const MIN_TRADE_SECS = 10;
export const MAX_TRADE_SECS = 3_600;
export const MAX_LEV = 100;

/** A game symbol ("SOL", "kBONK", "GOLD", "btc-perp", "xNVDA") as a desk market index, or null when no market matches. */
export function coinIndex(ticker: string): number | null {
  const raw = ticker.trim();
  const up = raw.toUpperCase().replace(/^X(?=[A-Z]{3,5}$)/, '').replace(/[-/ ].*$/, '').replace(/PERP$/, '');
  const i = TRADE_MARKETS.findIndex((m) => m.sym === up || m.aka.includes(raw) || m.aka.map((a) => a.toUpperCase()).includes(up));
  return i < 0 ? null : i;
}
/** A raw on-chain price as a number in dollars (per unit of the market's own symbol). */
export const priceOf = (market: number, raw: number) => raw * 10 ** (TRADE_MARKETS[market]?.expo ?? 0);

// ------------------------------------------------------------------ pricing, mirrored from chain/programs/clashy/src/math.rs
const PHI_PPM = [
  500_000, 539_828, 579_260, 617_911, 655_422, 691_462, 725_747, 758_036, 788_145, 815_940, 841_345, 864_334, 884_930,
  903_200, 919_243, 933_193, 945_201, 955_435, 964_070, 971_283, 977_250, 982_136, 986_097, 989_276, 991_802, 993_790,
  995_339, 996_533, 997_445, 998_134, 998_650, 999_032, 999_313, 999_517, 999_663, 999_767, 999_841, 999_892, 999_928,
  999_952, 999_968,
];
const tdiv = (a: number, b: number) => Math.trunc(a / b);

/** Phi(z) in ppm, z in thousandths (the program's linear table). */
export function phiPpm(zMilli: number): number {
  if (zMilli < 0) return 1_000_000 - phiPpm(-zMilli);
  const i = Math.trunc(zMilli / 100);
  if (i >= 40) return PHI_PPM[40];
  return PHI_PPM[i] + tdiv((PHI_PPM[i + 1] - PHI_PPM[i]) * (zMilli % 100), 100);
}

export function sigmaBps(vol60sBps: number, lenSecs: number): number {
  return tdiv(vol60sBps * Math.floor(Math.sqrt(tdiv(lenSecs * 1_000_000, 60))), 1_000);
}

/** Win probability (ppm) of a prediction; null when the coin has no volatility set (no predictions on it). */
export function winPpm(call: AboveCall | InsideCall, sigma: number): number | null {
  if (sigma <= 0) return null;
  const pYes = call.kind === 'above'
    ? phiPpm(tdiv(-call.offsetBps * 1_000, sigma))
    : 2 * phiPpm(tdiv(call.bandBps * 1_000, sigma)) - 1_000_000;
  const p = call.side === 'yes' ? pYes : 1_000_000 - pYes;
  return Math.min(1_000_000, Math.max(0, p));
}

/** A prediction's payout on a win in bps of the stake, or null outside 5%..95% (the program refuses those). */
export function multBps(pPpm: number, edgeBps: number, capBps: number): number | null {
  if (pPpm < 50_000 || pPpm > 950_000) return null;
  const fair = Math.floor((10_000 * 1_000_000) / pPpm);
  return Math.max(10_000, Math.min(capBps, Math.floor((fair * (10_000 - edgeBps)) / 10_000)));
}

/** The program's perp settlement: [payout, fee] in USDC units for a stake and a P&L in bps. */
export function perpPayout(stake: number, pnlBps: number, edgeBps: number): [number, number] {
  const pnl = Math.max(-10_000, Math.min(10_000, pnlBps));
  const gross = tdiv(stake * (10_000 + pnl), 10_000);
  const fee = Math.floor((Math.max(0, gross - stake) * edgeBps) / 10_000);
  return [gross - fee, fee];
}

export type Desk = { edgeBps: number; maxMultBps: number; volBps: number[]; house: number };
export type Quote =
  | { ok: true; coin: number; lenSecs: number; cover: number; multBps: number | null; maxPayout: number }
  | { ok: false; why: string };

/** What the program would lock and pay for this call, or why it would refuse it. Units are USDC base units. */
export function quote(call: TradeCall, stake: number, lenSecs: number, desk: Desk): Quote {
  const coin = coinIndex(call.ticker);
  if (coin === null) return { ok: false, why: `${call.ticker} has no on-chain price feed for trades` };
  const len = Math.round(lenSecs);
  if (len < MIN_TRADE_SECS || len > MAX_TRADE_SECS) return { ok: false, why: `a trade runs ${MIN_TRADE_SECS} s to ${MAX_TRADE_SECS / 60} min; this round is ${len} s` };
  if (call.kind === 'perp') {
    if (!(call.lev >= 1 && call.lev <= MAX_LEV)) return { ok: false, why: `leverage ${call.lev}x is outside 1–${MAX_LEV}x` };
    if (desk.house < stake) return { ok: false, why: "the house vault can't cover this trade right now" };
    return { ok: true, coin, lenSecs: len, cover: stake, multBps: null, maxPayout: 2 * stake - Math.floor((stake * desk.edgeBps) / 10_000) };
  }
  if (call.kind === 'inside' && !(call.bandBps > 0)) return { ok: false, why: 'a band must be wider than zero' };
  const p = winPpm(call, sigmaBps(desk.volBps[coin] ?? 0, len));
  if (p === null) return { ok: false, why: `predictions aren't open on ${TRADE_COINS[coin]} (perps are)` };
  const m = multBps(p, desk.edgeBps, desk.maxMultBps);
  if (m === null) return { ok: false, why: `no fair odds: a ${(p / 10_000).toFixed(1)}% chance is outside 5–95%` };
  const cover = Math.floor((stake * (m - 10_000)) / 10_000);
  if (desk.house < cover) return { ok: false, why: "the house vault can't cover this trade right now" };
  return { ok: true, coin, lenSecs: len, cover, multBps: m, maxPayout: Math.floor((stake * m) / 10_000) };
}

/** Helpers engines use to state their call. */
type Opts = { gameLev?: number; approx?: boolean; secs?: number };
export const perp = (ticker: string, side: 'long' | 'short', lev: number, why: string, o: Opts = {}): PerpCall => ({ kind: 'perp', ticker, side, lev: Math.max(1, Math.min(MAX_LEV, Math.round(lev))), gameLev: lev, why, ...o });
export const above = (ticker: string, side: 'yes' | 'no', offsetBps: number, why: string, o: Opts = {}): AboveCall => ({ kind: 'above', ticker, side, offsetBps: Math.round(offsetBps), why, ...o });
export const inside = (ticker: string, side: 'yes' | 'no', bandBps: number, why: string, o: Opts = {}): InsideCall => ({ kind: 'inside', ticker, side, bandBps: Math.max(1, Math.round(bandBps)), why, ...o });
export const noTrade = (why: string): NoTrade => ({ kind: 'none', why });
/** A target price as a signed offset from the live price, in bps. */
export const offsetOf = (target: number, live: number) => (live > 0 ? ((target / live) - 1) * 10_000 : 0);

/** One line for the receipt: what was traded. */
export function describe(call: TradeCall): string {
  return `${call.approx ? '≈ ' : ''}${describeRaw(call)}`;
}
function describeRaw(call: TradeCall): string {
  if (call.kind === 'perp') return `${call.side === 'long' ? 'Long' : 'Short'} ${call.ticker} ${call.lev}x`;
  if (call.kind === 'above') {
    const at = call.offsetBps === 0 ? 'now' : `${call.offsetBps > 0 ? '+' : ''}${(call.offsetBps / 100).toFixed(2)}%`;
    return `${call.side === 'yes' ? 'Yes' : 'No'}: ${call.ticker} ends above ${at}`;
  }
  return `${call.side === 'yes' ? 'Yes' : 'No'}: ${call.ticker} ends within ±${(call.bandBps / 100).toFixed(2)}%`;
}
