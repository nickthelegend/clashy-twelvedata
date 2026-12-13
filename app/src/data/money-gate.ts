// MIT · Copyright (c) 2026 Nivesh Gajengi
// The money gate's decisions, without React (tests/money-gate.test.ts runs them): what the location answer means for
// this build, and whether a stake may start. The UI is src/ui/money-gate.tsx; the list is src/data/geo.ts.
//
//   - A mainnet or real-money build fails closed: no answer, a bad answer or an unsigned answer ("Setup required")
//     switches money off.
//   - The devnet test-USDC build fails open with a notice: no answer still lets the showcase run, and says so.
//   - Practice never asks: only staked clashes, duels, Royales, squad wars, chest deposits and game trades do.

/** The 18+ line the player confirms, versioned: changing the words asks everyone again. */
export const AGE_ATTEST = {
  version: 'age18-money-v1',
  text: "I'm 18 or older and allowed to play for money where I live.",
} as const;

/** What /api/geo answers (app/api/geo.ts). */
export type GeoAnswer = {
  country: string | null; region: string | null; net: 'mainnet' | 'devnet';
  money: 'allowed' | 'blocked'; reason: string; token: string | null; exp: number | null; setup?: string;
};
export type GateBuild = { mainnet: boolean; realMoney: boolean };
export type GeoVerdict = { money: 'allowed' | 'blocked'; reason: string; notice: string | null; country: string | null };
export type AgeRecord = { version: string; at: number };
export type GateStatus = 'checking' | 'blocked' | 'age' | 'ok';

/** Parses a /api/geo body; anything that isn't one is "no answer" (null). */
export function readGeoAnswer(x: unknown): GeoAnswer | null {
  const a = x as Partial<GeoAnswer> | null;
  if (!a || (a.money !== 'allowed' && a.money !== 'blocked') || typeof a.reason !== 'string') return null;
  return {
    country: typeof a.country === 'string' ? a.country : null,
    region: typeof a.region === 'string' ? a.region : null,
    net: a.net === 'devnet' ? 'devnet' : 'mainnet',
    money: a.money, reason: a.reason,
    token: typeof a.token === 'string' ? a.token : null,
    exp: typeof a.exp === 'number' ? a.exp : null,
    ...(typeof a.setup === 'string' ? { setup: a.setup } : {}),
  };
}

const failsClosed = (b: GateBuild) => b.mainnet || b.realMoney;

/** What a location answer (or the lack of one) means for this build. */
export function geoVerdict(answer: GeoAnswer | null, build: GateBuild, why?: string): GeoVerdict {
  if (!answer) {
    return failsClosed(build)
      ? { money: 'blocked', country: null, notice: null, reason: `We couldn't check where you are${why ? ` (${why})` : ''}, so money play is off for now.` }
      : { money: 'allowed', country: null, reason: 'Location not checked', notice: "Couldn't check your location · devnet test USDC only, no real money" };
  }
  if (answer.money === 'blocked') return { money: 'blocked', country: answer.country, notice: null, reason: answer.reason };
  if (failsClosed(build) && !answer.token) {
    return { money: 'blocked', country: answer.country, notice: null, reason: answer.setup ?? "Setup required: the location check isn't signed, so money play is off." };
  }
  return { money: 'allowed', country: answer.country, notice: null, reason: answer.reason };
}

/** The stored 18+ confirmation counts only for the current words. */
export const ageConfirmed = (r: AgeRecord | null | undefined) => !!r && r.version === AGE_ATTEST.version && Number.isFinite(r.at);

/** May a stake start right now: still checking, blocked here, needs the 18+ confirmation, or ok. */
export function gateStatus(verdict: GeoVerdict | null, age: AgeRecord | null | undefined): GateStatus {
  if (!verdict) return 'checking';
  if (verdict.money === 'blocked') return 'blocked';
  return ageConfirmed(age) ? 'ok' : 'age';
}

/** A token the relay will still take: at least a minute left. */
export const tokenFresh = (a: GeoAnswer | null, now = Date.now()) => !!a?.token && !!a.exp && a.exp - now > 60_000;
