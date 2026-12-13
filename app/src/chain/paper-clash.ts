// Practice clash against Clashy Bot: the real clash, with practice money. Same live prices (the rollup price feeds the
// crank pushes every second, the ones real clashes settle on), same 60 seconds, same sealed calls, same perps rules
// (each side's P&L is its leverage × the move, capped at the stake; a side whose loss reaches its stake is knocked
// out). The stake comes from the Practice paper balance and nothing is sent on chain: the chain is only read.
//
// Clashy Bot is a bot and is always shown as one. It takes the other side of every call (./clash-rules.ts).
import { useEffect, useState } from 'react';
import { tdPrices } from '@/data/twelvedata';

export const BOT_NAME = 'Clashy Bot';
export const PRACTICE_COINS = ['SOL', 'BTC', 'ETH'] as const;
export type PracticeCoin = (typeof PRACTICE_COINS)[number];
export const CLASH_SECS = 60;
/** 1 is a classic clash (right call takes the stake); more is a perps clash. */
export const PRACTICE_LEVERAGE = [1, 5, 10, 25, 50] as const;
export const PRACTICE_STAKES = [5, 10, 25, 100] as const;
/** A price older than this can't start or settle a practice clash. */
export const FEED_FRESH_S = 10;

import type { Call } from './clash-rules';
export type { Call, PaperClash } from './clash-rules';
export { CASH_OUT_CUT, CASH_OUT_FROM, CASH_OUT_UNTIL, botCall, canCashOut, cashOut, cashOutIsMaxLoss, fairValue, knockout, koPrice, settle, sideReturns, sigmaPerSec } from './clash-rules';

/* ---------- the live price: Twelve Data, through the Clashy Live server (Twelve Data edition) ---------- */
export type FeedPrice = { price: number; at: number };
export async function readFeedPrice(coin: PracticeCoin): Promise<FeedPrice | null> {
  const rows = await tdPrices();
  const q = rows[coin];
  if (!q || q.price == null || q.at == null || q.market_open === false) return null;
  return { price: q.price, at: Math.floor(q.at / 1000) };
}
export const feedFresh = (f?: FeedPrice | null) => !!f && Date.now() / 1000 - f.at <= FEED_FRESH_S;

/** Live feed price for a coin, read once a second, with the prices seen so far (for the bot and the chart). */
export function useFeedPrice(coin: PracticeCoin) {
  const [last, setLast] = useState<FeedPrice | null>(null);
  const [seen, setSeen] = useState<{ t: number; p: number }[]>([]);
  const [error, setError] = useState<string>();
  useEffect(() => {
    let alive = true;
    setLast(null); setSeen([]);
    const run = async () => {
      try {
        const f = await readFeedPrice(coin);
        if (!alive) return;
        if (!f) { setError(`Twelve Data has no live ${coin} price right now.`); return; }
        setLast(f); setError(undefined);
        setSeen((s) => (s.length && s[s.length - 1].t === f.at ? s : [...s, { t: f.at, p: f.price }].slice(-600)));
      } catch (e) { if (alive) setError(`Can't read the ${coin} price from Twelve Data: ${(e as Error).message}`); }
    };
    run();
    const h = setInterval(run, 1000);
    return () => { alive = false; clearInterval(h); };
  }, [coin]);
  return { last, seen, error, fresh: feedFresh(last) };
}
