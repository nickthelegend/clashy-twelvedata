// A game round's real position on chain (Nov 27): open on Solana (stake + the house's cover into the trade's vault),
// hand it to the MagicBlock rollup, start it at MagicBlock's live oracle price, check it at the bell, and read the
// settlement the Magic Action pays on Solana. Every step is a real, sponsored transaction; nothing here is simulated.
import type { Program } from '@coral-xyz/anchor';
import { PublicKey, type Transaction } from '@solana/web3.js';
import { BN, NET, P, PROGRAM_ID, USDC, USDC_MINT, base, er, usdcAta } from './client';
import type { Clashy } from './idl-types';
import { coinIndex, type Desk, type TradeCall } from '@/games/kit/trade-call';

/** A market's price account: the desk's own list on chain, which chain/markets.json mirrors. */
const priceAccount = async (prog: Program<Clashy>, market: number) => (await prog.account.desk.fetch(TP_DESK)).markets[market]!;

const pda = (...seeds: (Buffer | Uint8Array)[]) => PublicKey.findProgramAddressSync(seeds, PROGRAM_ID)[0];
const le64 = (n: number | bigint) => new BN(n.toString()).toArrayLike(Buffer, 'le', 8);
const TP_DESK = pda(Buffer.from('desk'));
export const TP = {
  desk: TP_DESK,
  house: pda(Buffer.from('house')),
  trade: (player: PublicKey, nonce: number | bigint) => pda(Buffer.from('gtrade'), player.toBuffer(), le64(nonce)),
  vault: (trade: PublicKey) => pda(Buffer.from('gtvault'), trade.toBuffer()),
};

export const TRADE_STATUS = ['Open', 'Live', 'Finished', 'Settled', 'Cancelled'] as const;
const KIND = { perp: 0, above: 1, inside: 2 } as const;
const sideOf = (c: TradeCall) => (c.side === 'long' || c.side === 'yes' ? 1 : 2);

export type TradeEnv = {
  progs: { base: Program<Clashy>; er: Program<Clashy> };
  wallet: PublicKey;
  sponsor: PublicKey;
  onBase: (label: string, run: () => Promise<string>) => Promise<string>;
  onEr: (label: string, builder: { transaction(): Promise<Transaction> }) => Promise<string>;
};

/** The house desk as the app needs it for quotes; null when the desk isn't set up on this cluster. */
export async function readDesk(prog: Program<Clashy>): Promise<Desk | null> {
  const d = await prog.account.desk.fetchNullable(TP.desk);
  if (!d) return null;
  const info = await base.getAccountInfo(TP.house, 'confirmed');
  return { edgeBps: d.edgeBps, maxMultBps: d.maxMultBps, volBps: [...d.volBps], house: info ? Number(info.data.readBigUInt64LE(64)) : 0 };
}

export type TradeView = {
  key: PublicKey; status: number; onEr: boolean; kind: number; market: number; side: number; lev: number; stake: number; cover: number;
  multBps: number; lenSecs: number; entry: number; exit: number; strikeLo: number; strikeHi: number; startTs: number; endTs: number;
  pnlBps: number; payout: number; fee: number; ko: boolean; voided: boolean;
};

/** Reads a trade wherever it lives: the rollup while it is delegated, Solana otherwise. */
export async function readTrade(prog: Program<Clashy>, key: PublicKey): Promise<TradeView | null> {
  const home = await base.getAccountInfo(key, 'confirmed');
  if (!home) return null;
  const onEr = !home.owner.equals(PROGRAM_ID);
  const info = onEr ? await er.getAccountInfo(key, 'confirmed') : home;
  if (!info) return null;
  const t = prog.coder.accounts.decode('gameTrade', info.data);
  const n = (x: { toString(): string }) => Number(x.toString());
  return {
    key, status: t.status, onEr, kind: t.kind, market: t.market, side: t.side, lev: t.lev, stake: n(t.stake), cover: n(t.cover),
    multBps: t.multBps, lenSecs: t.lenSecs, entry: n(t.entryPrice), exit: n(t.exitPrice), strikeLo: n(t.strikeLo),
    strikeHi: n(t.strikeHi), startTs: n(t.startTs), endTs: n(t.endTs), pnlBps: n(t.pnlBps), payout: n(t.payout), fee: n(t.fee),
    ko: t.ko, voided: t.voided,
  };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until<T>(what: string, ms: number, probe: () => Promise<T | null | undefined | false>): Promise<T> {
  const end = Date.now() + ms;
  for (;;) {
    const v = await probe().catch(() => null);
    if (v) return v as T;
    if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`);
    await sleep(700);
  }
}

/** Opens the round's position and starts it on the rollup. Resolves once the entry price is set. */
export async function openTrade(env: TradeEnv, call: TradeCall, game: number, stakeUsdc: number, lenSecs: number): Promise<PublicKey> {
  const coin = coinIndex(call.ticker);
  if (coin === null) throw new Error(`${call.ticker} has no on-chain price feed for trades`);
  const { progs, wallet, sponsor } = env;
  const nonce = Date.now() * 1000 + Math.floor(Math.random() * 1000);
  const trade = TP.trade(wallet, nonce);
  const lev = call.kind === 'perp' ? call.lev : 1;
  const offset = call.kind === 'above' ? call.offsetBps : 0;
  const band = call.kind === 'inside' ? call.bandBps : 0;
  await env.onBase('Open the trade on Solana', () => progs.base.methods
    .openTrade(new BN(nonce), game, KIND[call.kind], coin, sideOf(call), lev, offset, band, Math.round(lenSecs), new BN(Math.round(stakeUsdc * USDC)))
    .accountsPartial({ player: wallet, payer: sponsor, trade, vault: TP.vault(trade), playerUsdc: usdcAta(wallet), usdcMint: USDC_MINT, house: TP.house })
    .rpc());
  await env.onBase('Hand the trade to the rollup', () => progs.base.methods.delegateTrade(wallet, new BN(nonce))
    .accountsPartial({ payer: sponsor, trade }).remainingAccounts([{ pubkey: NET.erValidator, isSigner: false, isWritable: false }]).rpc());
  await until('the trade on the rollup', 30_000, () => er.getAccountInfo(trade));
  const price = await priceAccount(progs.base, coin);
  await env.onEr('Start at the live oracle price', progs.er.methods.startTrade().accountsPartial({ signer: wallet, trade, price }));
  return trade;
}

/** At the bell: waits for the trade to finish on the rollup and come home, then for the Magic Action's settlement
 *  (settling by hand if the action never lands), and returns the settled trade. */
export async function finishTrade(env: TradeEnv, trade: PublicKey): Promise<TradeView> {
  const { progs, sponsor } = env;
  const first = await readTrade(progs.base, trade);
  if (!first) throw new Error('That trade is gone');
  let homeAt = 0;
  for (let i = 0; ; i++) {
    const t = await readTrade(progs.base, trade);
    if (!t) throw new Error('That trade is gone');
    if (t.status === 3 || t.status === 4) return t;
    const now = Date.now() / 1000;
    // the entry and the bell are priced by the keeper's scheduled tick or the price crank (round 3: never by the player)
    if (t.onEr && ((t.status === 1 && now > t.startTs + t.lenSecs + 120) || (t.status === 0 && now > t.startTs + 120))) {
      await env.onEr('Refund a stuck trade', progs.er.methods.voidTrade().accountsPartial({ payer: sponsor, trade })).catch(() => undefined);
    }
    if (!t.onEr && t.status === 2) {
      homeAt ||= Date.now();
      // the settle Magic Action normally pays as the trade lands; by hand only if it hasn't after 8 s
      if (Date.now() - homeAt > 8_000) {
        const cfg = await progs.base.account.config.fetch(P.config);
        await env.onBase('Settle the trade on Solana', () => progs.base.methods.settleTrade()
          .accountsPartial({ trade, vault: TP.vault(trade), playerUsdc: usdcAta(env.wallet), house: TP.house, treasury: cfg.treasury, rentPayer: sponsor })
          .rpc()).catch(() => undefined);
      }
    }
    if (i > 400) throw new Error('The trade did not settle in time; it will be refunded by the crank');
    await sleep(1_000);
  }
}
