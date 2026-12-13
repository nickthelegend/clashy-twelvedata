// MIT · Copyright (c) 2026 Nivesh Gajengi
/**
 * Live mode: real orders on Solana mainnet venues, from the same trade screen as paper trading.
 *
 *   Phoenix perps   the player's own Phoenix trader account (register once, deposit USDC as collateral)
 *   Jupiter Perps   straight from the player's wallet USDC (Jupiter's keeper fills the request in a few seconds)
 *
 * Clashy's order router (chain/scripts/real-router.ts) BUILDS each transaction and simulates it on mainnet; the
 * player's own wallet signs it here and it goes to mainnet. Clashy holds no key and never touches the money. The
 * router's rails: one order is at most 250 USD and 10x the collateral.
 */
import { Buffer } from 'buffer';
import { Connection, PublicKey, VersionedTransaction } from '@solana/web3.js';
import type { WalletSigner } from './client';

export const LIVE = {
  /** Off unless the build sets EXPO_PUBLIC_CLASHY_LIVE=1: real money is Nick's switch (docs/MAINNET.md). */
  on: process.env.EXPO_PUBLIC_CLASHY_LIVE === '1',
  router: process.env.EXPO_PUBLIC_CLASHY_REAL ?? 'https://clashy-real.201-18-198-162.sslip.io',
  /** A mainnet RPC that serves browsers (XORR's proxy: the provider key stays on its server). */
  rpc: process.env.EXPO_PUBLIC_CLASHY_MAINNET_RPC ?? 'https://api.xorr.finance/rpc',
};
export const MAINNET_GENESIS = '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d';
export const USDC_MAINNET = new PublicKey('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v');
const JUP_PERPS = 'https://perps-api.jup.ag/v2';
/** Jupiter Perps refuses a new position with less than 10 USD of collateral. */
export const JUP_MIN_COLLATERAL = 10;
export const solscan = (sig: string) => `https://solscan.io/tx/${sig}`;

let conn: Connection | null = null;
export const mainnet = () => (conn ??= new Connection(LIVE.rpc, 'confirmed'));

export type Venue = 'phoenix' | 'jupiter';
export type PhxPosition = { market: string; side: 'long' | 'short'; size: number | null; entry: number | null; mark: number | null; pnlUsd: number | null };
export type JupPosition = { asset: string; side: 'long' | 'short'; position: string; sizeUsd: number; entry: number | null; mark: number | null; pnlUsd: number | null };
export type LiveAccount = {
  sol: number; usdc: number;
  phoenix: { registered: boolean; collateralUsd: number; positions: PhxPosition[]; maxNotionalUsd: number; maxLev: number; builder: { bps: number } | null };
  jupiter: JupPosition[] | { error: string };
};
type Built = { tx: string; simulation: { ok: boolean; err: unknown; units: number | null }; builder: { bps: number } | null };
export type Order = Built & {
  venue: Venue;
  order: { market?: string; side: 'long' | 'short'; notionalUsd: number; entryPrice?: number; takerFeeUsd?: number; baseUnits?: number; reduceOnly?: boolean };
  execution?: { url: string; action: string };
};

async function router<T>(path: string, body?: object): Promise<T> {
  const r = await fetch(LIVE.router + path, {
    method: body ? 'POST' : 'GET', headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(45_000),
  }).catch(() => { throw new Error("Can't reach Clashy's order router. Check your connection and try again."); });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) throw new Error(plain(j?.error ?? `The order router answered HTTP ${r.status}`));
  return j as T;
}

/** Venue and router errors in words a player reads. */
export function plain(e: string): string {
  if (/register on Phoenix first/i.test(e)) return 'Set up your Phoenix account first.';
  if (/below one .* lot/i.test(e)) return 'That size is under the smallest order Phoenix takes. Go a little bigger.';
  if (/Collateral size must be at least/i.test(e)) return `Jupiter needs at least $${JUP_MIN_COLLATERAL} of margin for a new position.`;
  if (/more than \d+x your/i.test(e)) return 'Not enough Phoenix collateral for that size. Add collateral or go smaller.';
  if (/caps one order/i.test(e)) return 'Live orders are capped at $250 each for now.';
  if (/InvalidAccountForFee|AccountNotFound|no record of a prior credit/i.test(e)) return 'Your wallet has no SOL on mainnet yet. Add about 0.02 SOL for fees and rent, then try again.';
  if (/insufficient (funds|lamports)|0x1\b/i.test(e)) return 'Not enough SOL or USDC in your wallet for this.';
  if (/OrderIocMinimumNotMet/.test(e)) return "The book couldn't fill all of it at once. Try a smaller size.";
  if (/blockhash not found|expired/i.test(e)) return 'The order expired before it was sent. Try again.';
  return e.replace(/^Error:\s*/, '').slice(0, 220);
}

const num = (x: unknown) => (x == null || x === '' ? null : Number(x));
/** The wallet's mainnet SOL and USDC, its Phoenix account, and its Jupiter Perps positions. */
export async function liveAccount(owner: PublicKey): Promise<LiveAccount> {
  const c = mainnet();
  const ata = PublicKey.findProgramAddressSync([owner.toBuffer(), new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA').toBuffer(), USDC_MAINNET.toBuffer()],
    new PublicKey('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTxkLJA8knL'))[0];
  const [lamports, usdc, phx, jup] = await Promise.all([
    c.getBalance(owner),
    c.getTokenAccountBalance(ata).then((b) => b.value.uiAmount ?? 0).catch((e) => (/could not find account|Invalid param/i.test(String(e)) ? 0 : Promise.reject(e))),
    router<{ registered: boolean; collateralUsd: number; positions: PhxPosition[]; limits: { maxNotionalUsd: number; maxLev: number }; builder: { bps: number } | null }>(`/real/account/${owner.toBase58()}`),
    fetch(`${JUP_PERPS}/positions?walletAddress=${owner.toBase58()}`, { signal: AbortSignal.timeout(20_000) })
      .then((r) => r.json())
      .then((j: { dataList?: { asset: string; side: 'long' | 'short'; positionPubkey: string; sizeUsd: string; entryPriceUsd?: string; markPriceUsd?: string; pnlBeforeFeesUsd?: string }[] }) =>
        (j.dataList ?? []).filter((p) => Number(p.sizeUsd) > 0).map((p) => ({
          asset: p.asset, side: p.side, position: p.positionPubkey, sizeUsd: Number(p.sizeUsd) / 1e6,
          entry: num(p.entryPriceUsd) === null ? null : num(p.entryPriceUsd)! / 1e6,
          mark: num(p.markPriceUsd) === null ? null : num(p.markPriceUsd)! / 1e6,
          pnlUsd: num(p.pnlBeforeFeesUsd) === null ? null : num(p.pnlBeforeFeesUsd)! / 1e6,
        })))
      .catch(() => ({ error: "Couldn't read Jupiter positions" })),
  ]);
  return {
    sol: lamports / 1e9, usdc,
    phoenix: { registered: phx.registered, collateralUsd: phx.collateralUsd, positions: phx.positions, maxNotionalUsd: phx.limits.maxNotionalUsd, maxLev: phx.limits.maxLev, builder: phx.builder },
    jupiter: jup,
  };
}

/** The venue a market trades on in Live mode: Phoenix markets are "phoenix-SOL"; SOL/ETH/BTC-PERP go to Jupiter. */
export function liveVenue(marketId: string): { venue: Venue; symbol: string } | null {
  const phx = /^phoenix-(.+)$/.exec(marketId);
  if (phx) return { venue: 'phoenix', symbol: phx[1] };
  const jup = /^(SOL|ETH|BTC)-PERP$/.exec(marketId);
  if (jup) return { venue: 'jupiter', symbol: jup[1] };
  return null;
}

export const buildOpen = (owner: PublicKey, venue: Venue, symbol: string, side: 'long' | 'short', notionalUsd: number, collateralUsd?: number) =>
  router<Order>('/real/open', { wallet: owner.toBase58(), symbol, side, notionalUsd, venue, collateralUsd });
export const buildClose = (owner: PublicKey, venue: Venue, symbol: string, position?: string) =>
  router<Order>('/real/close', { wallet: owner.toBase58(), symbol, venue, position });
export const buildRegister = (owner: PublicKey) => router<Built>('/real/register', { wallet: owner.toBase58() });
export const buildDeposit = (owner: PublicKey, usd: number) => router<Built>('/real/deposit', { wallet: owner.toBase58(), usd });
export const buildWithdraw = (owner: PublicKey, usd: number) => router<Built>('/real/withdraw', { wallet: owner.toBase58(), usd });

/** Checks a built transaction is the player's own (they pay, nobody else needs to sign unless it is a Jupiter order
 *  that Jupiter already co-signed), then has the player's wallet sign it. */
async function signOwn(b64: string, signer: WalletSigner, coSigned = false) {
  const tx = VersionedTransaction.deserialize(Buffer.from(b64, 'base64'));
  if (!tx.message.staticAccountKeys[0].equals(signer.publicKey)) throw new Error('This order is not for your wallet.');
  if (!coSigned && tx.message.header.numRequiredSignatures !== 1) throw new Error('Unexpected extra signer on this order.');
  return signer.signVersioned(tx);
}

async function sendAndConfirm(tx: VersionedTransaction) {
  const c = mainnet();
  if ((await c.getGenesisHash()) !== MAINNET_GENESIS) throw new Error('The mainnet RPC is not Solana mainnet.');
  const sig = await c.sendRawTransaction(tx.serialize(), { skipPreflight: false, maxRetries: 3 });
  const bh = await c.getLatestBlockhash('confirmed');
  const res = await c.confirmTransaction({ signature: sig, blockhash: tx.message.recentBlockhash, lastValidBlockHeight: bh.lastValidBlockHeight }, 'confirmed');
  if (res.value.err) throw new Error(`The order landed but failed on chain: ${JSON.stringify(res.value.err)}`);
  return sig;
}

/** Signs and sends one built transaction. Returns the mainnet signature. */
export async function signAndSend(b: Built | Order, signer: WalletSigner, kind: 'register' | 'order' = 'order'): Promise<string> {
  if (!b.simulation.ok) throw new Error(plain(`Simulation failed on mainnet: ${JSON.stringify(b.simulation.err)}`));
  const o = b as Order;
  if (kind === 'order' && o.venue === 'jupiter' && o.execution) {
    const tx = await signOwn(b.tx, signer, true);
    const r = await fetch(o.execution.url, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: o.execution.action, serializedTxBase64: Buffer.from(tx.serialize()).toString('base64') }) });
    const j = await r.json().catch(() => null);
    if (!r.ok || !j?.txid) throw new Error(plain(j?.message ?? `Jupiter answered HTTP ${r.status}`));
    return j.txid as string;
  }
  if (kind === 'register') {
    // Phoenix co-signs its onboarding transaction and sends it
    const tx = await signOwn(b.tx, signer, true);
    const j = await router<{ signature?: string; txid?: string }>('/real/register/send', { wallet: signer.publicKey.toBase58(), tx: Buffer.from(tx.serialize()).toString('base64') });
    return j.signature ?? j.txid ?? '';
  }
  return sendAndConfirm(await signOwn(b.tx, signer));
}
