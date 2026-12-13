// The rules of a practice clash against Clashy Bot, with no dependencies (the chain tests run them): the bot's call,
// each side's return, the knockout, and what the clash pays. Mirrors the real clash: classic pays the stake to the right
// call; perps moves leverage × the move of the stake, capped at the stake, and a side whose loss reaches it is out.

export type Call = 'up' | 'down';
export type PaperClash = {
  id: string; coin: 'SOL' | 'BTC' | 'ETH'; stake: number; lev: number;
  call: Call; botCall: Call; botWhy: string;
  entry: number; startedAt: number; endsAt: number;
  exit?: number; endedAt?: number;
  /** won / lost / tie; ko: someone was knocked out before the bell; abandoned: the app was closed mid-clash (stake back). */
  result?: 'won' | 'lost' | 'tie' | 'abandoned';
  ko?: 'you' | 'bot';
  /** Practice money won (+) or lost (−); the stake itself is returned on top when positive or tie. */
  pnl?: number;
  /** The player cashed out before the bell (cashOut below): settled early at the round's fair value then, less the cut. */
  cashedOut?: boolean;
};

/* ---------- Clashy Bot ---------- */
/** Clashy Bot is the other side of every practice clash, like the counterparty of a trade: you call higher, it
 *  calls lower. So every practice clash has a winner unless the price doesn't move at all. */
export function botCall(call: Call): { call: Call; why: string } {
  return { call: call === 'up' ? 'down' : 'up', why: 'Clashy Bot always takes the other side of your call. Whoever the price moves for wins; if it ends exactly where it started, it is a dead heat.' };
}

/* ---------- the rules ---------- */
const dir = (c: Call) => (c === 'up' ? 1 : -1);
/** Each side's return on its stake at this price (perps: leverage × move, floored at −100%). Classic shows the plain move. */
export function sideReturns(c: Pick<PaperClash, 'entry' | 'lev' | 'call' | 'botCall'>, price: number) {
  const move = price / c.entry - 1;
  const r = (call: Call) => Math.max(-1, dir(call) * move * c.lev);
  return { move, you: r(c.call), bot: r(c.botCall) };
}
/** Knocked out: a perps side whose loss has reached its whole stake. */
export function knockout(c: Pick<PaperClash, 'entry' | 'lev' | 'call' | 'botCall'>, price: number): 'you' | 'bot' | null {
  if (c.lev <= 1 || c.call === c.botCall) return null;
  const s = sideReturns(c, price);
  return s.you <= -1 ? 'you' : s.bot <= -1 ? 'bot' : null;
}
/** What the clash pays you at this exit price. Same calls: a dead heat, stakes back. Classic: the right call takes the
 *  other stake. Perps: the move × leverage on the stake changes hands, capped at the stake. */
export function settle(c: Pick<PaperClash, 'entry' | 'lev' | 'call' | 'botCall' | 'stake'>, exit: number): { pnl: number; result: 'won' | 'lost' | 'tie' } {
  if (c.call === c.botCall || exit === c.entry) return { pnl: 0, result: 'tie' };
  if (c.lev <= 1) {
    const right = (exit > c.entry) === (c.call === 'up');
    return right ? { pnl: c.stake, result: 'won' } : { pnl: -c.stake, result: 'lost' };
  }
  const gain = Math.max(-c.stake, Math.min(c.stake, c.stake * sideReturns(c, exit).you));
  const pnl = Math.round(gain * 100) / 100;
  return { pnl, result: pnl > 0 ? 'won' : pnl < 0 ? 'lost' : 'tie' };
}
/** The one decision inside a round: cash out early. Allowed from CASH_OUT_FROM s after the start until CASH_OUT_UNTIL s
 *  before the bell. It settles now at the position's fair value, less a stated cut, so leaving early is never free:
 *  - classic (the right call takes the stake): fair value is the stake × (2·P(still right at the bell) − 1), where
 *    P comes from the lead in your direction against the coin's recent volatility over the seconds left
 *    (a random walk: Φ(lead / (σ·√t_left))). A thin lead with 48 s to go is worth about nothing; a big lead near the
 *    bell is worth nearly the whole stake.
 *  - perps (leverage × the move, capped at the stake both ways): fair value is the mark-to-market P&L right now. With
 *    both sides knocked out at the cap, that payoff is a fair bet on the price from here, so its value is where it
 *    stands now.
 *  The cut is CASH_OUT_CUT of the fair value's size, always taken from you: ahead you get 90% of the lead's worth,
 *  behind you pay 110% of the deficit's, but never more than the stake: riding to the bell can cost at most the stake,
 *  so cashing out never can either (the cut shrinks to whatever is left below the stake). Insurance, never an edge. */
export const CASH_OUT_CUT = 0.1;
export const CASH_OUT_FROM = 10;
export const CASH_OUT_UNTIL = 10;
/** A coin's per-second volatility when the feed hasn't shown enough of its own yet (SOL, BTC, ETH: games/pools.ts). */
export const FALLBACK_SIGMA = 9e-5;

/** The standard normal CDF (Abramowitz–Stegun 7.1.26, |error| < 1.5e-7). */
export function phi(x: number): number {
  const t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(x * x) / 2);
  return x >= 0 ? (1 + y) / 2 : (1 - y) / 2;
}

/** Per-second volatility from the feed prices seen so far (t in seconds): realised over the last `windowS` seconds,
 *  floored at a quarter of the fallback so a quiet stretch can't make a thin lead look certain. */
export function sigmaPerSec(seen: readonly { t: number; p: number }[], windowS = 300): number {
  const last = seen[seen.length - 1];
  if (!last) return FALLBACK_SIGMA;
  const xs = seen.filter((x) => x.t >= last.t - windowS);
  let sum = 0, dt = 0, n = 0;
  for (let i = 1; i < xs.length; i++) {
    const d = xs[i]!.t - xs[i - 1]!.t;
    if (d <= 0 || !(xs[i]!.p > 0) || !(xs[i - 1]!.p > 0)) continue;
    const r = Math.log(xs[i]!.p / xs[i - 1]!.p);
    sum += r * r; dt += d; n++;
  }
  if (n < 10 || dt <= 0) return FALLBACK_SIGMA;
  return Math.max(Math.sqrt(sum / dt), FALLBACK_SIGMA / 4);
}

/** What the round is worth to you right now: the expected P&L at the bell from this price, `secsLeft` before it. */
export function fairValue(c: Pick<PaperClash, 'entry' | 'lev' | 'call' | 'botCall' | 'stake'>, price: number, secsLeft: number, sigma: number): number {
  if (c.call === c.botCall) return 0;
  if (c.lev > 1 || secsLeft <= 0) return settle(c, price).pnl;
  const lead = dir(c.call) * Math.log(price / c.entry);
  if (lead === 0) return 0;
  const z = lead / (Math.max(sigma, 1e-9) * Math.sqrt(secsLeft));
  return c.stake * (2 * phi(z) - 1);
}

/** The cash-out offer: fair value less the cut, rounded to the cent. */
export function cashOut(c: Pick<PaperClash, 'entry' | 'lev' | 'call' | 'botCall' | 'stake'>, price: number, secsLeft: number, sigma: number): { pnl: number; fair: number; result: 'won' | 'lost' | 'tie' } {
  const fair = fairValue(c, price, secsLeft, sigma);
  const pnl = Math.round(Math.max(-c.stake, fair - CASH_OUT_CUT * Math.abs(fair)) * 100) / 100;
  return { pnl: pnl === 0 ? 0 : pnl, fair, result: pnl > 0 ? 'won' : pnl < 0 ? 'lost' : 'tie' };
}
/** An offer of the whole stake (within a cent) is no offer: taking it locks the most the round can lose, while riding
 *  it to the bell can only do as well or better. The button is disabled then. */
export const cashOutIsMaxLoss = (stake: number, pnl: number) => pnl <= -stake + 0.01;
/** Whether cashing out is open at this moment of the round. */
export const canCashOut = (c: Pick<PaperClash, 'startedAt' | 'endsAt'>, now: number) =>
  now >= c.startedAt + CASH_OUT_FROM * 1000 && now <= c.endsAt - CASH_OUT_UNTIL * 1000;
/** The price at which a perps side is knocked out. */
export const koPrice = (entry: number, call: Call, lev: number) => (call === 'up' ? entry * (1 - 1 / lev) : entry * (1 + 1 / lev));
