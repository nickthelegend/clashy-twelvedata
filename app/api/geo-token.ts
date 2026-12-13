// MIT · Copyright (c) 2026 Nivesh Gajengi
// The signed location answer the mainnet relay asks for (Node only: the geo function and chain/scripts/geo-gate.ts).
//
//   g1.<base64url JSON {c, r, iat, exp}>.<base64url HMAC-SHA256(secret, "g1.<payload>")>
//
// The geo function on play.clashy.fun signs one only for a place where real money is allowed (app/src/data/geo.ts),
// valid GEO_TOKEN_TTL_MS. The secret is the env var CLASHY_GEO_SECRET, set on the Vercel project and on the relay;
// it is never in the repo. The relay checks the signature in constant time, the expiry, and the place again against
// the list it was built with, so a list change takes effect even for tokens already handed out.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { decide } from '../src/data/geo.ts';

export const GEO_TOKEN_TTL_MS = 10 * 60_000;
/** Clock skew allowed between the Vercel function and the relay. */
export const GEO_SKEW_MS = 60_000;
/** A secret shorter than this is a setup mistake, not a secret. */
export const GEO_SECRET_MIN = 32;

export type GeoClaims = { c: string; r: string | null; iat: number; exp: number };

export class GeoTokenError extends Error {
  status: number;
  constructor(message: string, status: number) { super(message); this.status = status; }
}

const mac = (secret: string, body: string) => createHmac('sha256', secret).update(body).digest();
const b64 = (b: Buffer | string) => Buffer.from(b).toString('base64url');

export function checkSecret(secret: string | undefined): string {
  if (!secret) throw new GeoTokenError('Setup required: CLASHY_GEO_SECRET is not set, so money play is off', 503);
  if (secret.length < GEO_SECRET_MIN) throw new GeoTokenError(`Setup required: CLASHY_GEO_SECRET must be at least ${GEO_SECRET_MIN} characters`, 503);
  return secret;
}

/** Signs a location answer. Refuses a place where real money is blocked: a blocked answer never carries a token. */
export function signGeo(country: string, region: string | null, secret: string | undefined, now = Date.now()): { token: string; exp: number } {
  const key = checkSecret(secret);
  if (decide(country, region, 'real').money !== 'allowed') throw new GeoTokenError('no token for a blocked location', 451);
  const claims: GeoClaims = { c: country, r: region, iat: now, exp: now + GEO_TOKEN_TTL_MS };
  const body = `g1.${b64(JSON.stringify(claims))}`;
  return { token: `${body}.${b64(mac(key, body))}`, exp: claims.exp };
}

/** Checks a token and returns its claims; throws a GeoTokenError (403 bad/expired, 451 blocked place, 503 setup). */
export function verifyGeo(token: string | undefined, secret: string | undefined, now = Date.now()): GeoClaims {
  const key = checkSecret(secret);
  if (!token) throw new GeoTokenError('money play needs a location check: reopen the app and try again', 403);
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'g1') throw new GeoTokenError('the location check is malformed', 403);
  const body = `${parts[0]}.${parts[1]}`;
  const want = mac(key, body);
  const got = Buffer.from(parts[2], 'base64url');
  if (got.length !== want.length || !timingSafeEqual(got, want)) throw new GeoTokenError('the location check is not signed by Clashy', 403);
  let c: GeoClaims;
  try { c = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')); } catch { throw new GeoTokenError('the location check is malformed', 403); }
  if (typeof c?.c !== 'string' || typeof c.iat !== 'number' || typeof c.exp !== 'number') throw new GeoTokenError('the location check is malformed', 403);
  if (c.exp <= now) throw new GeoTokenError('the location check expired: try again', 403);
  if (c.iat > now + GEO_SKEW_MS || c.exp - c.iat > GEO_TOKEN_TTL_MS) throw new GeoTokenError('the location check has impossible times', 403);
  const d = decide(c.c, c.r ?? null, 'real');
  if (d.money !== 'allowed') throw new GeoTokenError(`Not available where you are: ${d.reason}`, 451);
  return c;
}
