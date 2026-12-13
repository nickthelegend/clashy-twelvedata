// A squad war, read-only, for anyone (/war/<war address>): everything the chain still holds about it. The War record
// (sides, stake, window, status, returns, winner), its pool and tickets (who enlisted how much on each side, round 3 on),
// the squads' trade records opened in the war window (entry and bell prices, P&L), and the war's own transaction trail
// (declare, enlist, votes, fired trades, entries, bell marks, settlement, claims), each with its explorer link.
//
// Closed records are gone from chain (round 5 lets the crank close finished proposals and positions to return their
// rent), so a war's trades are rebuilt from its transactions when their records are closed: which squad fired which
// coin and when (the execute_proposal transaction), and the call itself (coin, side, leverage, size) from the propose
// transaction of the proposal it fired. Prices are only shown when a record still holds them; nothing is estimated.
import { BorshInstructionCoder, type Idl } from '@coral-xyz/anchor';
import type { PublicKey as PK } from '@solana/web3.js';
import idl from './idl.json';
import { COIN_SYMBOLS, NET, P, PublicKey, base, clanName } from './client';
import { reader } from './reads';
import { isTestSquadName } from '@/data/hidden';

export type WarHolder = { wallet: PK; amount: number };
export type WarSide = {
  key: PK; name: string; crest: number | null; test: boolean;
  /** War capital (USDC base units): the squad's chest when the war started. */
  capital: number;
  /** Return in basis points: recorded at settlement, live from the squad's score while the war runs, null before. */
  ret: number | null;
  /** Enlisted USDC on this side and who holds it (null for a war from before enlisting, round 3). */
  enlisted: number | null; holders: WarHolder[];
  /** What this side's tickets share after settlement (null before, or for a pre-round-3 war). */
  payout: number | null;
};
export type WarTrade = {
  side: 0 | 1; coin: string; dir: number | null; lev: number | null; sizeBps: number | null;
  /** From the position record while it exists (USDC base units / USD prices). */
  notional: number | null; entry: number | null; exit: number | null; pnl: number | null; open: boolean | null;
  firedAt: number | null; closedAt: number | null; fireSig: string | null; closeSig: string | null;
  /** The record still exists on chain (so its prices are real); false = rebuilt from the transactions. */
  onRecord: boolean;
};
export type WarStep = { sig: string; at: number; what: string; side: 0 | 1 | null; failed: boolean };
export type WarPage = {
  key: PK; status: number; winner: number; stake: number; duration: number; startTs: number; endTs: number;
  sides: [WarSide, WarSide];
  /** Pool state (0 open, 1 live, 2 settled, 3 refund) and the stake each side actually put at risk; null before round 3. */
  pool: { state: number; stake: number } | null;
  trades: WarTrade[]; trail: WarStep[];
};

/** War.status / winner, as state.rs names them. */
export const WAR_STATUS = ['Declared', 'Live', 'Settled', 'Cancelled'] as const;

const coder = new BorshInstructionCoder(idl as Idl);
const IX = (name: string) => (idl as { instructions: { name: string; accounts: { name: string }[] }[] }).instructions.find((i) => i.name === name)!;
const at = (ix: string, acc: string) => IX(ix).accounts.findIndex((a) => a.name === acc);
const EXEC_PROPOSAL = at('execute_proposal', 'proposal');
const EXEC_POSITION = at('execute_proposal', 'position');

/** What each war instruction did, in a word or two. */
const LABEL: Record<string, string> = {
  declare_war: 'War declared', enlist_war: 'Member enlisted', accept_war: 'War accepted · live', propose: 'War trade called', vote: 'Vote',
  execute_proposal: 'War trade fired', mark_war_entries: 'Entries priced (crank)', close_position: 'Trade closed', mark_war_bell: 'Marked at the bell (crank)',
  settle_war: 'War settled', claim_war: 'Payout claimed', cancel_war: 'Declaration withdrawn', void_war: 'War voided', reject_proposal: 'War trade expired',
  cancel_proposal: 'War trade withdrawn', close_war: 'War record closed',
};

/** A Clashy instruction's name and arguments, or null when the IDL can't read it. */
function decodeIx(data: Uint8Array): { name: string; data: Record<string, unknown> } | null {
  try { return (coder.decode(Buffer.from(data)) as { name: string; data: Record<string, unknown> } | null) ?? null; } catch { return null; }
}

type RawTx = { sig: string; at: number; failed: boolean; ixs: { name: string; keys: string[]; data: Record<string, unknown> }[] };

/** The Clashy instructions in a batch of transactions, decoded with the program's IDL. */
async function readTxs(sigs: { signature: string; blockTime?: number | null; err: unknown }[]): Promise<RawTx[]> {
  if (!sigs.length) return [];
  const txs = await base.getTransactions(sigs.map((s) => s.signature), { maxSupportedTransactionVersion: 0, commitment: 'confirmed' });
  const program = reader.programId.toBase58();
  // a batched read can come back in any order: each transaction carries its own signature and time
  const bySig = new Map(sigs.map((x) => [x.signature, x]));
  return txs.filter((tx): tx is NonNullable<typeof tx> => !!tx).map((tx) => {
    const sig = tx.transaction.signatures[0];
    const out: RawTx = { sig, at: tx.blockTime ?? bySig.get(sig)?.blockTime ?? 0, failed: !!tx.meta?.err || !!bySig.get(sig)?.err, ixs: [] };
    const msg = tx.transaction.message;
    const keys = [...msg.staticAccountKeys, ...(tx.meta?.loadedAddresses?.writable ?? []), ...(tx.meta?.loadedAddresses?.readonly ?? [])].map((k) => k.toBase58());
    for (const ix of msg.compiledInstructions) {
      if (keys[ix.programIdIndex] !== program) continue;
      const d = decodeIx(ix.data);
      if (d) out.ixs.push({ name: d.name, keys: ix.accountKeyIndexes.map((k) => keys[k]), data: d.data });
    }
    return out;
  }).sort((x, y) => x.at - y.at);
}


/** Reads one war. Null when there is no War record at that address. */
export async function readWar(key: PK): Promise<WarPage | null> {
  const w = await reader.account.war.fetchNullable(key);
  if (!w) return null;
  const [clanA, clanB, pool, tickets, sigs] = await Promise.all([
    reader.account.clan.fetchNullable(w.clanA),
    reader.account.clan.fetchNullable(w.clanB),
    reader.account.warPool.fetchNullable(P.warPool(key)),
    reader.account.warTicket.all([{ memcmp: { offset: 8, bytes: key.toBase58() } }]),
    base.getSignaturesForAddress(key, { limit: 100 }, 'confirmed'),
  ]);
  const startTs = Number(w.startTs), endTs = Number(w.endTs);
  // each squad's trade records opened during the war (in a war a squad trades only war trades)
  const [posA, posB] = await Promise.all([w.clanA, w.clanB].map((c) => reader.account.clanPosition.all([{ memcmp: { offset: 8, bytes: c.toBase58() } }])));
  const inWar = (p: { account: { openedAt: unknown } }) => startTs > 0 && Number(p.account.openedAt) >= startTs && Number(p.account.openedAt) <= endTs;

  const sideOf = (k: string): 0 | 1 | null => (k === w.clanA.toBase58() ? 0 : k === w.clanB.toBase58() ? 1 : null);
  const trail = (await readTxs([...sigs].reverse())).flatMap((t) => t.ixs.map((ix) => ({ t, ix })));

  // fired trades from the trail: the squad, the coin (its price feed), the proposal and the position it opened
  const feeds = COIN_SYMBOLS.map((_, i) => P.baseFeed(i).toBase58());
  type Fired = { side: 0 | 1; coin: string; proposal: string; position: string; sig: string; at: number };
  const fired: Fired[] = [];
  const closed = new Map<string, { sig: string; at: number }>();
  for (const { t, ix } of trail) {
    if (t.failed) continue;
    const side = ix.keys.map(sideOf).find((s) => s !== null) ?? null;
    const coinIdx = ix.keys.findIndex((k) => feeds.includes(k));
    const coin = coinIdx >= 0 ? COIN_SYMBOLS[feeds.indexOf(ix.keys[coinIdx])] : '…';
    if (ix.name === 'execute_proposal' && side !== null) fired.push({ side, coin, proposal: ix.keys[EXEC_PROPOSAL], position: ix.keys[EXEC_POSITION], sig: t.sig, at: t.at });
  }
  const firedPos = new Set(fired.map((f) => f.position));
  for (const { t, ix } of trail) if (!t.failed && ix.name === 'close_position') { const p = ix.keys.find((k) => firedPos.has(k)); if (p) closed.set(p, { sig: t.sig, at: t.at }); }

  // the call behind each fired trade whose record is closed: the propose transaction of its proposal
  type Rec = { side: 0 | 1; p: (typeof posA)[number] };
  const records = new Map<string, Rec>([...posA.filter(inWar).map((p): [string, Rec] => [p.publicKey.toBase58(), { side: 0, p }]), ...posB.filter(inWar).map((p): [string, Rec] => [p.publicKey.toBase58(), { side: 1, p }])]);
  const calls = new Map<string, { coin: number; dir: number; lev: number; sizeBps: number }>();
  await Promise.all(fired.filter((f) => !records.has(f.position)).map(async (f) => {
    const ps = await base.getSignaturesForAddress(new PublicKey(f.proposal), { limit: 25 }, 'confirmed').catch(() => []);
    const first = ps.filter((s) => !s.err).at(-1);
    if (!first) return;
    const [tx] = await readTxs([first]).catch(() => []);
    const d = tx?.ixs.find((x) => x.name === 'propose')?.data;
    if (d) calls.set(f.proposal, { coin: Number(d.coin), dir: Number(d.dir), lev: Number(d.lev), sizeBps: Number(d.size_bps ?? d.sizeBps) });
  }));

  const trades: WarTrade[] = [];
  for (const f of fired) {
    const r = records.get(f.position);
    const c = calls.get(f.proposal);
    const cl = closed.get(f.position);
    if (r) records.delete(f.position);
    const a = r?.p.account;
    trades.push({
      side: f.side, coin: a ? COIN_SYMBOLS[a.coin] ?? f.coin : c ? COIN_SYMBOLS[c.coin] ?? f.coin : f.coin,
      dir: a ? a.side : c?.dir ?? null, lev: a ? a.lev : c?.lev ?? null, sizeBps: c?.sizeBps ?? null,
      notional: a ? Number(a.notional) : null, entry: a && Number(a.entryPrice) > 0 ? Number(a.entryPrice) / 1e6 : null,
      exit: a && Number(a.exitPrice) > 0 ? Number(a.exitPrice) / 1e6 : null, pnl: a && !a.open ? Number(a.pnl) : null, open: a ? a.open : cl ? false : null,
      firedAt: f.at, closedAt: a && !a.open ? Number(a.closedAt) : cl?.at ?? null, fireSig: f.sig, closeSig: cl?.sig ?? null, onRecord: !!a,
    });
  }
  // records the trail didn't reach (past its first 100 transactions)
  for (const { side, p } of records.values()) {
    const a = p.account;
    trades.push({
      side, coin: COIN_SYMBOLS[a.coin] ?? '…', dir: a.side, lev: a.lev, sizeBps: null, notional: Number(a.notional),
      entry: Number(a.entryPrice) > 0 ? Number(a.entryPrice) / 1e6 : null, exit: Number(a.exitPrice) > 0 ? Number(a.exitPrice) / 1e6 : null,
      pnl: a.open ? null : Number(a.pnl), open: a.open, firedAt: Number(a.openedAt), closedAt: a.open ? null : Number(a.closedAt), fireSig: null, closeSig: null, onRecord: true,
    });
  }
  trades.sort((x, y) => (x.firedAt ?? 0) - (y.firedAt ?? 0));

  const status = w.status as number;
  const liveRet = (c: typeof clanA, baseScore: number, capital: number) => (c && capital ? ((Number(c.scorePnl) - baseScore) * 10_000) / capital : null);
  const side = (i: 0 | 1): WarSide => {
    const c = i === 0 ? clanA : clanB;
    const k = i === 0 ? w.clanA : w.clanB;
    const name = c ? clanName(c.name) : `${k.toBase58().slice(0, 4)}…`;
    const capital = Number(i === 0 ? w.chestA : w.chestB);
    return {
      key: k, name, crest: c ? c.crest : null, test: isTestSquadName(name), capital,
      ret: status === 2 ? Number(w.returnBps[i]) : status === 1 ? liveRet(c, Number(i === 0 ? w.baseA : w.baseB), capital) : null,
      enlisted: pool ? Number(pool.enlisted[i]) : null,
      holders: tickets.filter((t) => t.account.side === i).map((t) => ({ wallet: t.account.wallet, amount: Number(t.account.amount) })).sort((x, y) => y.amount - x.amount),
      payout: pool && pool.state >= 2 ? Number(pool.payout[i]) : null,
    };
  };
  return {
    key, status, winner: w.winner, stake: Number(w.stake), duration: Number(w.duration), startTs, endTs,
    sides: [side(0), side(1)], pool: pool ? { state: pool.state, stake: Number(pool.stake) } : null, trades,
    trail: trail.map(({ t, ix }) => ({ sig: t.sig, at: t.at, what: LABEL[ix.name] ?? ix.name.replace(/_/g, ' '), side: ix.keys.map(sideOf).find((s) => s !== null) ?? null, failed: t.failed }))
      .filter((s) => !s.failed),
  };
}

export type WarListRow = { key: PK; a: string; b: string; status: number; winner: number; endTs: number; startTs: number; test: boolean };
/** Every war on this network, live first, then newest. */
export async function readWars(): Promise<WarListRow[]> {
  const [wars, clans] = await Promise.all([reader.account.war.all(), reader.account.clan.all()]);
  const names = new Map(clans.map((c) => [c.publicKey.toBase58(), clanName(c.account.name)]));
  return wars.map(({ publicKey, account: w }) => {
    const a = names.get(w.clanA.toBase58()) ?? `${w.clanA.toBase58().slice(0, 4)}…`, b = names.get(w.clanB.toBase58()) ?? `${w.clanB.toBase58().slice(0, 4)}…`;
    return { key: publicKey, a, b, status: w.status as number, winner: w.winner, endTs: Number(w.endTs), startTs: Number(w.startTs), test: isTestSquadName(a) || isTestSquadName(b) };
  }).sort((x, y) => Number(y.status === 1) - Number(x.status === 1) || y.endTs - x.endTs);
}

/** A devnet / mainnet explorer link for a transaction. */
export const txLink = (sig: string) => `https://explorer.solana.com/tx/${sig}${/devnet/.test(NET.base) ? '?cluster=devnet' : ''}`;
export const accountLink = (k: string) => `https://explorer.solana.com/address/${k}${/devnet/.test(NET.base) ? '?cluster=devnet' : ''}`;
