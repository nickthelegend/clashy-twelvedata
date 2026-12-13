// NFT profile pictures from Clashy's social server (server/: PUT /v1/me/pfp, GET /v1/pfp?owners=). The server saves a
// picture only after checking on chain that the wallet holds the NFT, and re-checks it on read. Every avatar on screen
// asks for its wallet here; the asks are batched (50 wallets a request) and the answers kept two minutes. When the
// server can't be reached the avatar shows the initials disc, never a guess.
import { useEffect, useState } from 'react';
import type { WalletSigner } from './client';
import { social } from './social-api';

export type Pfp = { mint: string; name: string; image: string };
const TTL = 120_000, RETRY = 30_000;
const cache = new Map<string, { v: Pfp | null; at: number; ok: boolean }>();
const subs = new Map<string, Set<() => void>>();
const inflight = new Set<string>();
let queue = new Set<string>();
let timer: ReturnType<typeof setTimeout> | null = null;
let ticker: ReturnType<typeof setInterval> | null = null;

const emit = (owner: string) => subs.get(owner)?.forEach((f) => f());
function want(owner: string) {
  const e = cache.get(owner);
  if (inflight.has(owner) || (e && Date.now() - e.at < (e.ok ? TTL : RETRY))) return;
  queue.add(owner);
  timer ??= setTimeout(flush, 30);
}
async function flush() {
  timer = null;
  const list = [...queue];
  queue = new Set();
  for (let i = 0; i < list.length; i += 50) {
    const chunk = list.slice(i, i + 50);
    chunk.forEach((o) => inflight.add(o));
    try {
      const r = await social<{ pfps: Record<string, Pfp> }>(null, `/v1/pfp?owners=${chunk.join(',')}`);
      for (const o of chunk) cache.set(o, { v: r.pfps[o] ?? null, at: Date.now(), ok: true });
    } catch {
      for (const o of chunk) cache.set(o, { v: cache.get(o)?.v ?? null, at: Date.now(), ok: false });
    } finally {
      chunk.forEach((o) => { inflight.delete(o); emit(o); });
    }
  }
}

/** The wallet's NFT picture: undefined while unknown, null when it has none. */
export function usePfp(owner?: string): Pfp | null | undefined {
  const [, bump] = useState(0);
  useEffect(() => {
    if (!owner) return;
    const f = () => bump((x) => x + 1);
    let s = subs.get(owner);
    if (!s) subs.set(owner, (s = new Set()));
    s.add(f);
    want(owner);
    // one timer for every avatar on screen: refresh what's shown once the answers age out
    ticker ??= setInterval(() => { for (const [o, set] of subs) if (set.size) want(o); }, TTL / 2);
    return () => { s!.delete(f); if (!s!.size) subs.delete(owner); };
  }, [owner]);
  return owner ? cache.get(owner)?.v : undefined;
}

/** Sets (or, with null, clears) the signed-in wallet's picture. The server refuses an NFT the wallet doesn't hold. */
export async function saveMyPfp(signer: WalletSigner, mint: string | null): Promise<Pfp | null> {
  const r = await social<{ pfp: Pfp | null }>(signer, '/v1/me/pfp', { method: 'PUT', body: { mint } });
  const owner = signer.publicKey.toBase58();
  cache.set(owner, { v: r.pfp, at: Date.now(), ok: true });
  emit(owner);
  return r.pfp;
}
