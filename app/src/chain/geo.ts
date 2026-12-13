// MIT · Copyright (c) 2026 Nivesh Gajengi
// Asks play.clashy.fun/api/geo (app/api/geo.ts) where money play is on for this device. The web app asks its own
// origin; the native app asks play.clashy.fun over HTTPS (EXPO_PUBLIC_CLASHY_GEO overrides both). One request in
// flight at a time; an answer is reused for a few minutes, and a mainnet build fetches a fresh one before its token
// runs out, because the mainnet relay refuses money-opening transactions without it (chain/scripts/geo-gate.ts).
import { Platform } from 'react-native';
import { readGeoAnswer, tokenFresh, type GeoAnswer } from '@/data/money-gate';

export const GEO_URL = process.env.EXPO_PUBLIC_CLASHY_GEO ?? (Platform.OS === 'web' ? '/api/geo' : 'https://play.clashy.fun/api/geo');
const REUSE_MS = 5 * 60_000;
const TIMEOUT_MS = 6_000;

export type GeoFetch = { answer: GeoAnswer | null; why?: string; at: number };
let last: GeoFetch | null = null;
let inflight: Promise<GeoFetch> | null = null;

/** The location answer for this build's network, or `answer: null` with why there is none (offline, not deployed). */
export function fetchGeo(mainnet: boolean, force = false): Promise<GeoFetch> {
  const now = Date.now();
  if (!force && last?.answer && now - last.at < REUSE_MS && (!mainnet || tokenFresh(last.answer, now) || !last.answer.token)) return Promise.resolve(last);
  if (inflight) return inflight;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  inflight = fetch(`${GEO_URL}?net=${mainnet ? 'mainnet' : 'devnet'}`, { signal: ctl.signal, headers: { accept: 'application/json' } })
    .then(async (r) => {
      if (!r.ok) return { answer: null, why: `location check answered HTTP ${r.status}`, at: Date.now() };
      const answer = readGeoAnswer(await r.json().catch(() => null));
      return answer ? { answer, at: Date.now() } : { answer: null, why: 'the location check is not deployed here', at: Date.now() };
    })
    .catch((e: Error) => ({ answer: null, why: e.name === 'AbortError' ? 'the location check timed out' : 'the location check is unreachable', at: Date.now() }))
    .then((f: GeoFetch) => { clearTimeout(timer); last = f; inflight = null; return f; });
  return inflight;
}

/** The signed token for the relay's x-clashy-geo header (mainnet), or null when there is none to send. */
export async function geoTokenForRelay(): Promise<string | null> {
  const f = await fetchGeo(true);
  if (tokenFresh(f.answer)) return f.answer!.token;
  const again = await fetchGeo(true, true);
  return tokenFresh(again.answer) ? again.answer!.token : null;
}
