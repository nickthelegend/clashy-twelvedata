// Positions belong to the signed-in player. Persist public signatures before submission so a reload
// can reconcile an uncertain order before attempting a reduce-only close.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Connection, Transaction } from '@solana/web3.js';
import { utils } from '@coral-xyz/anchor';
import { base, NET, IS_LOCAL_NET, REAL_MONEY, type WalletSigner } from '@/chain/client';
import type { PerpLeg, PerpPlan } from './perp-plan';

type Mark = { lots: string; mark: number; entry: number | null; size: number; unrealisedPnlUsd: number; collateralUsd: number; slot: number };
type Pending = { sig: string; expires: number; before: number; action: 'open' | 'close' };
export type VenueLeg = PerpLeg & { usd: number; window?: number; end?: number; state: 'queued' | 'opening' | 'open' | 'closing' | 'closed' | 'skipped' | 'failed';
  lots?: string; mark?: Mark; feeOnOpen?: number; realised?: number; pending?: Pending; openSig?: string; closeSig?: string; error?: string };
export type VenueRound = { id: string; game: string; end: number; legs: VenueLeg[] };
type Built = { tx: string; genesis: string; lots: string; position: Mark; lastValidBlockHeight: number; skipped?: string };

const fork = new Connection('http://127.0.0.1:8960', 'confirmed');
const cluster = IS_LOCAL_NET ? fork : base;
const mainnet = '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d';
const active = new Map<string, VenueRound>();
const observers = new Set<() => void>();
const running = new Set<string>();
const memoKey = (wallet: WalletSigner) => 'clashy:venue-round:' + NET.base + ':' + wallet.publicKey.toBase58();
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const terminal = (leg: VenueLeg) => ['closed', 'failed', 'skipped'].includes(leg.state) && !leg.pending;
export const observeVenue = (fn: () => void) => { observers.add(fn); return () => { observers.delete(fn); }; };
export const currentVenue = (wallet: WalletSigner) => active.get(memoKey(wallet));
export function finishVenue(wallet: WalletSigner, id: string) {
  const round = currentVenue(wallet);
  if (round?.id === id) {
    round.end = Date.now();
    for (const leg of round.legs) if (leg.end) leg.end = Math.min(leg.end, round.end);
    void AsyncStorage.setItem(memoKey(wallet), JSON.stringify(round));
  }
}

async function read<T>(wallet: WalletSigner, leg: VenueLeg, action: 'open' | 'close' | 'mark'): Promise<T> {
  const query = new URLSearchParams({ wallet: wallet.publicKey.toBase58(), symbol: leg.symbol, action, side: leg.side,
    usd: String(leg.usd), lots: leg.lots ?? '0' });
  const response = await fetch(NET.phoenix + '/game-leg?' + query, { signal: AbortSignal.timeout(8000) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? 'Phoenix read failed');
  return data as T;
}

/** Real mode: the smallest stake at which every leg is at least one venue lot (the venue's own lot size and mark). */
export async function fetchMinStake(legs: { symbol: string; weight: number }[]): Promise<number> {
  const query = legs.map(l => `${encodeURIComponent(l.symbol)}:${l.weight}`).join(',');
  const response = await fetch(NET.phoenix + '/min-stake?legs=' + query, { signal: AbortSignal.timeout(8000) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? 'Minimum stake read failed');
  return data.minStakeUsd as number;
}

async function manage(wallet: WalletSigner, round: VenueRound) {
  const key = memoKey(wallet);
  if (running.has(key)) return;
  running.add(key);
  const save = async () => {
    await AsyncStorage.setItem(key, JSON.stringify(round));
    observers.forEach(fn => fn());
  };
  const order = async (leg: VenueLeg, action: 'open' | 'close') => {
    const built = await read<Built>(wallet, leg, action);
    if (built.skipped) { leg.state = 'skipped'; leg.error = built.skipped; return; }
    if (built.genesis !== await cluster.getGenesisHash() || (IS_LOCAL_NET ? built.genesis === mainnet : built.genesis !== mainnet)) throw new Error('Venue and wallet networks differ');
    if (action === 'open' && Date.now() >= (leg.end ?? round.end)) throw new Error('Window closed before entry');
    const signed = await wallet.signTransaction(Transaction.from(Buffer.from(built.tx, 'base64')));
    if (!signed.signature) throw new Error('Wallet did not sign the venue order');
    if (action === 'open' && Date.now() >= (leg.end ?? round.end)) throw new Error('Window closed before the signed order was sent');
    leg.pending = { sig: utils.bytes.bs58.encode(signed.signature), expires: built.lastValidBlockHeight, action, before: built.position.collateralUsd };
    leg.state = action === 'open' ? 'opening' : 'closing';
    await save();
    await cluster.sendRawTransaction(signed.serialize(), { maxRetries: 2, skipPreflight: true });
  };
  const reconcile = async (leg: VenueLeg) => {
    const p = leg.pending!;
    const status = (await cluster.getSignatureStatuses([p.sig], { searchTransactionHistory: true })).value[0];
    if (!status || status.confirmationStatus === 'processed') {
      if (status || await cluster.getBlockHeight() <= p.expires) return;
      delete leg.pending;
      throw new Error('Venue signature expired without confirmation');
    }
    if (status.err) { delete leg.pending; throw new Error(JSON.stringify(status.err)); }
    const mark = await read<Mark>(wallet, leg, 'mark');
    if (mark.slot < status.slot) return;
    delete leg.pending;
    if (p.action === 'open') {
      leg.openSig = p.sig;
      if (BigInt(mark.lots) * (leg.side === 'long' ? 1n : -1n) <= 0n) throw new Error('No confirmed position');
      leg.lots = String(BigInt(mark.lots) < 0n ? -BigInt(mark.lots) : BigInt(mark.lots));
      leg.feeOnOpen = mark.collateralUsd - p.before;
      leg.state = 'open'; leg.mark = mark;
    } else {
      leg.closeSig = p.sig;
      if (mark.lots !== '0') throw new Error('Venue close left residual exposure');
      leg.realised = Number((mark.collateralUsd - p.before + (leg.feeOnOpen ?? 0)).toFixed(6));
      leg.state = 'closed';
    }
    delete leg.error;
  };
  try {
    let lastMark = 0;
    while (round.legs.some(l => !terminal(l))) {
      const updateMarks = Date.now() - lastMark >= 1500;
      if (updateMarks) lastMark = Date.now();
      const pending = round.legs.find(l => l.pending);
      // A later Royale window waits for its predecessor to flatten the same market.
      const firstWindow = round.legs.find(l => !terminal(l))?.window;
      const ready = pending ? [pending] : round.legs.filter(l => !firstWindow || l.window === firstWindow);
      for (const leg of ready) {
        if (terminal(leg)) continue;
        try {
          if (leg.pending) await reconcile(leg);
          else if (leg.state === 'queued') {
            if (Date.now() >= (leg.end ?? round.end)) { leg.state = 'skipped'; leg.error = 'Window closed before entry'; }
            else await order(leg, 'open');
            if (leg.state === 'skipped' && !leg.window) round.end = Date.now();
          } else if (leg.state === 'open') {
            if (Date.now() >= (leg.end ?? round.end)) await order(leg, 'close');
            else if (updateMarks) leg.mark = await read<Mark>(wallet, leg, 'mark');
          }
        } catch (e) {
          leg.error = (e as Error).message;
          if (!leg.pending) {
            leg.state = leg.lots ? 'open' : 'failed';
            if (!leg.window) round.end = Date.now();
          }
        }
        await save();
        // Serial confirmations isolate collateral changes for per-leg realised P&L.
        if (leg.pending) break;
      }
      await wait(round.legs.some(l => l.error && l.state === 'open') ? 4000 : 300);
    }
  } finally {
    running.delete(key);
    const next = active.get(key);
    if (next && next !== round) void manage(wallet, next);
  }
}

export async function restoreVenue(wallet: WalletSigner) {
  if (!REAL_MONEY && !IS_LOCAL_NET) return;
  const key = memoKey(wallet);
  if (active.has(key)) return;
  const saved = await AsyncStorage.getItem(key);
  if (saved && !active.has(key)) {
    const round: VenueRound = JSON.parse(saved);
    active.set(key, round);
    observers.forEach(fn => fn());
    void manage(wallet, round);
  }
}

export async function startVenue(wallet: WalletSigner, id: string, game: string, plan: PerpPlan, stake: number, end: number, window?: number) {
  if (!REAL_MONEY && !IS_LOCAL_NET) throw new Error('Venue orders need the local fork or real-money mode');
  await restoreVenue(wallet);
  const key = memoKey(wallet);
  const existing = active.get(key);
  const legs: VenueLeg[] = plan.legs.map(l => ({ ...l, usd: stake * l.weight, state: 'queued', ...(window ? { window, end } : {}) }));
  if (existing?.id === id) {
    if (!window || existing.legs.some(l => l.window === window)) return;
    existing.end = Math.max(existing.end, end);
    existing.legs.push(...legs);
    await AsyncStorage.setItem(key, JSON.stringify(existing));
    observers.forEach(fn => fn());
    void manage(wallet, existing);
    return;
  }
  if (existing?.legs.some(l => !terminal(l))) throw new Error('Previous venue round still has an outstanding order');
  const round: VenueRound = { id, game, end, legs };
  active.set(key, round);
  await AsyncStorage.setItem(key, JSON.stringify(round));
  observers.forEach(fn => fn());
  void manage(wallet, round);
}

// For the localhost film build, the device signs its own registration and test-USDC deposit.
export async function prepareCaptureWallet(wallet: WalletSigner) {
  if (!IS_LOCAL_NET || wallet.kind !== 'device') throw new Error('Use the local device wallet');
  const genesis = await fork.getGenesisHash();
  if (genesis === mainnet) throw new Error('Local genesis required');
  for (let step = 0; step < 3; step++) {
    const response = await fetch(NET.phoenix + '/capture-wallet?wallet=' + wallet.publicKey.toBase58());
    const built = await response.json();
    if (!response.ok) throw new Error(built.error ?? 'Fork onboarding unavailable');
    if (built.ready) return;
    if (built.genesis !== genesis) throw new Error('Capture validator changed');
    const transaction = await wallet.signTransaction(Transaction.from(Buffer.from(built.tx, 'base64')));
    const signature = await fork.sendRawTransaction(transaction.serialize());
    const check = await fork.confirmTransaction({ signature, blockhash: built.blockhash, lastValidBlockHeight: built.lastValidBlockHeight }, 'confirmed');
    if (check.value.err) throw new Error(JSON.stringify(check.value.err));
  }
  throw new Error('The local trader has no confirmed deposit');
}
