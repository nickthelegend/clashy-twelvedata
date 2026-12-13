// The NFTs a wallet holds on the app's network, for profile pictures. Plain Solana RPC, no paid API: token accounts
// holding exactly 1 of a 0-decimal mint (Token and Token-2022), each with a Metaplex metadata account (PDA
// ["metadata", program, mint]) whose JSON names an image. When the app's RPC also speaks DAS (MagicBlock's devnet RPC
// does), compressed NFTs are listed too and DAS's cached images fill in for metadata hosts that don't answer.
// Nothing is invented: a read that fails says so.
import { PublicKey } from '@solana/web3.js';
import { useCallback, useEffect, useState } from 'react';
import { NET, base } from './client';

export const TOKEN_METADATA = new PublicKey('metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s');
const TOKEN = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
const TOKEN_2022 = new PublicKey('TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb');
/** "devnet", "mainnet" or "the local chain": where the NFT list is read from, said plainly in the UI. */
export const NFT_NETWORK = (() => {
  const n = (process.env.EXPO_PUBLIC_CLASHY_NET ?? 'local').toLowerCase();
  return n.startsWith('mainnet') ? 'mainnet' : n.startsWith('devnet') ? 'devnet' : 'the local chain';
})();

export type WalletNft = { mint: string; name: string; image: string | null; compressed: boolean };

const IPFS = (process.env.EXPO_PUBLIC_CLASHY_IPFS_GATEWAY ?? 'https://gateway.pinata.cloud/ipfs/').replace(/\/?$/, '/');
/** ipfs:// and ar:// to public gateways (and Pinata's dedicated gateways, which refuse other sites); http is dropped. */
export function gateway(uri: string | undefined | null): string | null {
  const u = (uri ?? '').trim();
  if (u.startsWith('ipfs://')) return `${IPFS}${u.slice(7).replace(/^ipfs\//, '')}`;
  if (u.startsWith('ar://')) return `https://arweave.net/${u.slice(5)}`;
  const dedicated = /^https:\/\/[a-z0-9-]+\.mypinata\.cloud\/ipfs\/(\S+)$/i.exec(u);
  if (dedicated) return `${IPFS}${dedicated[1]}`;
  return /^https:\/\/\S+$/.test(u) ? u : null;
}

const metadataPda = (mint: PublicKey) => PublicKey.findProgramAddressSync([Buffer.from('metadata'), TOKEN_METADATA.toBuffer(), mint.toBuffer()], TOKEN_METADATA)[0];
function decodeMetadata(data: Uint8Array): { name: string; uri: string } | null {
  const b = Buffer.from(data);
  if (b.length < 70 || b[0] !== 4) return null;
  let o = 65;
  const str = () => { const n = b.readUInt32LE(o); o += 4; if (n > 512 || o + n > b.length) throw new Error('bad metadata'); const s = b.subarray(o, o + n).toString('utf8').replace(/\0+$/, '').trim(); o += n; return s; };
  try { const name = str(); str(); return { name, uri: str() }; } catch { return null; }
}
async function imageFromJson(uri: string): Promise<string | null> {
  const url = gateway(uri);
  if (!url) return null;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!r.ok) return null;
    const j = (await r.json()) as { image?: unknown };
    return typeof j.image === 'string' ? gateway(j.image) : null;
  } catch { return null; }
}
type DasItem = { id: string; burnt?: boolean; compression?: { compressed?: boolean }; content?: { metadata?: { name?: string }; links?: { image?: string } } };
/** Every asset DAS knows for the owner, or null when the RPC doesn't speak DAS. */
async function dasAssets(owner: string): Promise<DasItem[] | null> {
  try {
    const r = await fetch(NET.base, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(12_000),
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getAssetsByOwner', params: { ownerAddress: owner, page: 1, limit: 500 } }) });
    const j = (await r.json()) as { result?: { items?: DasItem[] } };
    return j.result?.items ?? null;
  } catch { return null; }
}
/** Runs `f` over `xs`, `n` at a time. */
async function pool<T, R>(xs: T[], n: number, f: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(xs.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, xs.length) }, async () => { while (i < xs.length) { const k = i++; out[k] = await f(xs[k]); } }));
  return out;
}

/** The NFTs this wallet holds on the app's network (at most 60), and whether compressed NFTs could be listed. */
export async function readWalletNfts(owner: PublicKey): Promise<{ nfts: WalletNft[]; compressedListed: boolean }> {
  const [classic, t22, das] = await Promise.all([
    base.getParsedTokenAccountsByOwner(owner, { programId: TOKEN }),
    base.getParsedTokenAccountsByOwner(owner, { programId: TOKEN_2022 }).catch(() => ({ value: [] })),
    dasAssets(owner.toBase58()),
  ]);
  const mints = [...new Set([...classic.value, ...t22.value].filter((a) => {
    const t = (a.account.data as { parsed?: { info?: { tokenAmount?: { amount: string; decimals: number } } } }).parsed?.info?.tokenAmount;
    return t?.amount === '1' && t.decimals === 0;
  }).map((a) => (a.account.data as { parsed: { info: { mint: string } } }).parsed.info.mint))].slice(0, 100);
  const metas: { mint: string; name: string; uri: string }[] = [];
  for (let i = 0; i < mints.length; i += 100) {
    const chunk = mints.slice(i, i + 100);
    const infos = await base.getMultipleAccountsInfo(chunk.map((m) => metadataPda(new PublicKey(m))));
    infos.forEach((info, k) => { const m = info && info.owner.equals(TOKEN_METADATA) ? decodeMetadata(info.data) : null; if (m) metas.push({ mint: chunk[k], ...m }); });
  }
  const dasById = new Map((das ?? []).map((a) => [a.id, a]));
  const regular = await pool(metas.slice(0, 60), 6, async (m): Promise<WalletNft> => ({
    mint: m.mint, name: m.name || 'Untitled NFT', compressed: false,
    image: gateway(dasById.get(m.mint)?.content?.links?.image) ?? (await imageFromJson(m.uri)),
  }));
  const compressed: WalletNft[] = (das ?? []).filter((a) => a.compression?.compressed && !a.burnt).slice(0, Math.max(0, 60 - regular.length))
    .map((a) => ({ mint: a.id, name: a.content?.metadata?.name || 'Untitled NFT', image: gateway(a.content?.links?.image), compressed: true }));
  return { nfts: [...regular, ...compressed], compressedListed: das !== null };
}

type NftState = { status: 'idle' | 'loading' | 'ready' | 'error'; nfts: WalletNft[]; compressedListed: boolean; error?: string };
const recent = new Map<string, { at: number; v: { nfts: WalletNft[]; compressedListed: boolean } }>();
/** The signed-in wallet's NFTs, read once per screen (kept a minute so moving between screens doesn't re-read). */
export function useWalletNfts(owner: PublicKey | null | undefined) {
  const key = owner?.toBase58();
  const [s, setS] = useState<NftState>({ status: key ? 'loading' : 'idle', nfts: [], compressedListed: false });
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!key) { setS({ status: 'idle', nfts: [], compressedListed: false }); return; }
    const hit = recent.get(key);
    if (hit && Date.now() - hit.at < 60_000 && n === 0) { setS({ status: 'ready', ...hit.v }); return; }
    let alive = true;
    setS((p) => ({ ...p, status: 'loading', error: undefined }));
    readWalletNfts(new PublicKey(key))
      .then((v) => { recent.set(key, { at: Date.now(), v }); if (alive) setS({ status: 'ready', ...v }); })
      .catch((e: Error) => alive && setS({ status: 'error', nfts: [], compressedListed: false, error: `Can't read this wallet's NFTs on ${NFT_NETWORK}: ${e.message}` }));
    return () => { alive = false; };
  }, [key, n]);
  const reload = useCallback(() => setN((x) => x + 1), []);
  return { ...s, reload };
}
