// MIT · Copyright (c) 2026 Nivesh Gajengi
// GET /api/geo on play.clashy.fun (a Vercel function; scripts/deploy-web.sh bundles this file into the web export as
// api/geo.mjs). It answers where money play is on for the connecting device, from the country Vercel reads off the IP
// address (x-vercel-ip-country, x-vercel-ip-country-region), against the one list in src/data/geo.ts:
//
//   { country, region, net, money: "allowed" | "blocked", reason, policy, token, exp, setup? }
//
// ?net=devnet asks about the devnet test-USDC showcase; anything else asks about real money (the strict answer). A
// token comes back only where real money is allowed and CLASHY_GEO_SECRET is set (Vercel env); without the secret the
// answer says "Setup required" and carries no token, so a mainnet build and the mainnet relay keep money off.
// Nothing is stored: no IP, no country, no log line per request.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { GEO_POLICY, decide, normCountry, normRegion } from '../src/data/geo.ts';
import { GeoTokenError, signGeo } from './geo-token.ts';

const one = (h: string | string[] | undefined) => (Array.isArray(h) ? h[0] : h) ?? null;

export function geoAnswer(headers: IncomingMessage['headers'], url: string, secret: string | undefined, now = Date.now()) {
  const country = normCountry(one(headers['x-vercel-ip-country']));
  const region = normRegion(country, one(headers['x-vercel-ip-country-region']));
  const net = new URL(url, 'http://geo').searchParams.get('net') === 'devnet' ? 'devnet' : 'mainnet';
  const d = decide(country, region, net === 'devnet' ? 'test' : 'real');
  let token: string | null = null;
  let exp: number | null = null;
  let setup: string | undefined;
  if (country && decide(country, region, 'real').money === 'allowed') {
    try { ({ token, exp } = signGeo(country, region, secret, now)); } catch (e) {
      if (!(e instanceof GeoTokenError) || e.status !== 503) throw e;
      setup = e.message;
    }
  }
  return { country, region, net, money: d.money, reason: d.reason, policy: GEO_POLICY.status, token, exp, ...(setup ? { setup } : {}) };
}

export default function handler(req: IncomingMessage, res: ServerResponse) {
  res.setHeader('content-type', 'application/json');
  // the answer depends on where the request comes from: never cache it anywhere
  res.setHeader('cache-control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.statusCode = 405; res.end(JSON.stringify({ error: 'GET only' })); return; }
  try {
    const body = geoAnswer(req.headers, req.url ?? '/', process.env.CLASHY_GEO_SECRET);
    res.statusCode = 200;
    res.end(req.method === 'HEAD' ? undefined : JSON.stringify(body));
  } catch (e) {
    res.statusCode = 500;
    res.end(JSON.stringify({ error: (e as Error).message }));
  }
}
