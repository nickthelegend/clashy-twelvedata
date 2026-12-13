// A perps clash between two people, practice (Dec 10). The perps clash is each player's OWN order on the same Phoenix
// market for 60 seconds; nothing passes between them and Clashy only keeps score. Against a friend it is async: you
// play your round, then send a link carrying your trade (coin, side, leverage, score). The friend opens the same
// market for their own 60 seconds and the two scores are compared on the result screen; they can send theirs back.
//
// Not the same minute: Phoenix keeps 1-minute candles only (its 1s/5s timeframes answer nothing), so the challenger's
// exact minute can't be replayed second by second, and a replayed past minute is public history anyway. So the link
// also carries WHEN the challenger played and how far the market moved in their minute (mid to mid), and both screens
// show the two minutes side by side and say plainly that the price paths differ.
//
// The score is the return on SIZE: net P&L (price move less Phoenix fees and funding) ÷ the position's size. Two
// traders on the same side of the same move score the same whatever leverage each took, so leverage can't buy the win:
// it only changes how much each makes or loses (and how close each sits to liquidation, which still scores as a loss
// of the whole margin). Clashy Bot rounds use the same score. No dependencies, so the tests can run it.

export const CHALLENGE_COINS = ['SOL', 'BTC', 'ETH'] as const;
export type ChallengeCoin = (typeof CHALLENGE_COINS)[number];
export type OwnChallenge = {
  coin: ChallengeCoin; side: 'long' | 'short'; lev: number;
  /** Score: net P&L ÷ size, in percent. */
  ros: number;
  /** Net P&L ÷ margin, in percent (shown, not scored). */
  roi: number;
  /** The challenger's referral code: their handle, or a guest code (g-…). */
  from?: string;
  /** Their minute: when it started (unix seconds) and the market's move over it, mid to mid, in percent. */
  at?: number; mv?: number;
};

/** Net P&L ÷ size, in percent: the score of a perps clash. */
export const returnOnSize = (net: number, size: number) => (size > 0 ? (net / size) * 100 : 0);

/** Who wins on score. Scores within a hundredth of a basis point are a dead heat. */
export function winnerOf(mine: number, theirs: number): 'you' | 'rival' | 'tie' {
  return Math.abs(mine - theirs) < 1e-4 ? 'tie' : mine > theirs ? 'you' : 'rival';
}

/** One side's numbers, live or at the bell: `ros` (net ÷ size, the score) and `roi` (net ÷ margin, context only). */
export type SideNums = { ros: number; roi: number };
export const sideNums = (net: number, size: number, margin: number): SideNums =>
  ({ ros: returnOnSize(net, size), roi: margin > 0 ? (net / margin) * 100 : 0 });

/** What the live board shows: both sides on the SCORE, so the leader on screen (big numbers, tug bar, colours) is the
 *  side the bell would pick at this price. Return on margin rides along as context; it never decides who leads. */
export function liveBoard(you: SideNums, them: SideNums) {
  return { my: you.ros, their: them.ros, myRoi: you.roi, theirRoi: them.roi, leader: winnerOf(you.ros, them.ros) };
}

/** The link's `vs` value: side.leverage.score.marginReturn, e.g. "l.10.0.0342.0.34". */
export function encodeChallenge(c: Pick<OwnChallenge, 'side' | 'lev' | 'ros' | 'roi'>): string {
  return `${c.side === 'long' ? 'l' : 's'}.${Math.round(c.lev)}.${c.ros.toFixed(4)}.${c.roi.toFixed(2)}`;
}

/** The market's move over a minute, mid to mid, in percent. */
export const minuteMove = (startMid: number, endMid: number) => (startMid > 0 ? (endMid / startMid - 1) * 100 : 0);
/** The link's `at` and `mv` values for the challenger's minute. */
export const encodeMinute = (startMs: number, mv: number) => ({ at: String(Math.floor(startMs / 1000)), mv: mv.toFixed(4) });
/** Reads the challenger's minute from the link; a missing or implausible one is just left out. */
export function decodeMinute(at?: string | null, mv?: string | null): { at: number; mv: number } | null {
  if (!at || !mv || !/^\d{10}$/.test(at) || !/^-?\d{1,2}(\.\d{1,4})?$/.test(mv)) return null;
  const t = Number(at), m = Number(mv);
  // after the perps clash shipped (Dec 2026) and not in the future; a minute's move is under 20%
  if (t < 1_796_000_000 || t > Date.now() / 1000 + 300 || Math.abs(m) >= 20) return null;
  return { at: t, mv: m };
}
/** "12:01:05–12:02:05 UTC" for a 60-second minute. */
export const fmtMinute = (at: number, secs = 60) => {
  const t = (s: number) => new Date(s * 1000).toISOString().slice(11, 19);
  return `${t(at)}–${t(at + secs)} UTC`;
};

/** Reads a challenge from the link (coin, vs, ref, and the minute's at + mv). Anything malformed or out of range is no
 *  challenge; a malformed minute is only dropped. */
export function decodeChallenge(coin?: string | null, vs?: string | null, from?: string | null, at?: string | null, mv?: string | null): OwnChallenge | null {
  if (!coin || !vs || !(CHALLENGE_COINS as readonly string[]).includes(coin)) return null;
  const m = /^([ls])\.(\d{1,2})\.(-?\d{1,3}(?:\.\d{1,4})?)\.(-?\d{1,4}(?:\.\d{1,2})?)$/.exec(vs);
  if (!m) return null;
  const lev = Number(m[2]), ros = Number(m[3]), roi = Number(m[4]);
  if (lev < 1 || lev > 50 || !Number.isFinite(ros) || !Number.isFinite(roi) || ros < -100 || ros > 100) return null;
  const ok = from && /^[A-Za-z0-9_.-]{1,44}$/.test(from) ? from : undefined;
  const minute = decodeMinute(at, mv);
  return { coin: coin as ChallengeCoin, side: m[1] === 'l' ? 'long' : 'short', lev, ros, roi, from: ok, ...(minute ?? {}) };
}

/** How the challenger is named on screen: @handle, or "A friend" for a guest code. */
export const challengerName = (from?: string) => (!from || /^g-/.test(from) ? 'A friend' : `@${from}`);

/** The round trip of a taker order at `takerPct` each way, in percent of size: what a flat minute scores. */
export const roundTripPct = (takerPct: number) => takerPct * 2;

/** "+0.034%" with enough places for a 60-second move. */
export const fmtScore = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(Math.abs(n) < 1 ? 3 : 2)}%`;
