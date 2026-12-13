// The real trade behind a game round (Nov 27). The game screen calls `start` when an engine begins a round with its call
// and `finish` when the round ends; the trade opens, runs on the MagicBlock rollup and settles on Solana in the
// background while the game plays. Everything shown comes from the chain: the fill (entry), the exit, the payout and the
// transactions. When a round has no matching trade, or the wallet isn't ready, the strip says so plainly.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import type { PublicKey } from '@solana/web3.js';
import { TRADE_COINS, describe, priceOf, quote, type Desk, type NoTrade, type TradeCall } from './trade-call';
import { IS_LOCAL_NET, IS_MAINNET, NET, USDC } from '@/chain/client';
import { finishTrade, openTrade, readDesk, type TradeView } from '@/chain/game-trade';
import { errText, explorer, short, useChain, type Tx } from '@/chain/useChain';
import { Row, Txt } from '@/ui/kit';
import { C, FONT } from '@/ui/tokens';
import { MONEY } from '@/ui/money-copy';
import { useMoneyGate } from '@/ui/money-gate';

export type TradeState =
  | { s: 'idle' }
  | { s: 'none'; why: string }
  | { s: 'setup'; why: string; call?: TradeCall; /** waiting on the one-time 18+ confirmation (src/ui/money-gate.tsx) */ age?: boolean }
  | { s: 'opening' | 'live' | 'settling'; call: TradeCall; key?: PublicKey }
  | { s: 'settled'; call: TradeCall; key: PublicKey; view: TradeView }
  | { s: 'failed'; call: TradeCall; why: string; key?: PublicKey };

export function useGameTrade() {
  const chain = useChain();
  const [st, setSt] = useState<TradeState>({ s: 'idle' });
  const [desk, setDesk] = useState<Desk | null | undefined>(undefined);
  const key = useRef<PublicKey | null>(null);
  const opening = useRef<Promise<PublicKey | null> | null>(null);
  const callRef = useRef<TradeCall | null>(null);
  /** Bumps every round, so a previous round's trade (still settling on chain) can't overwrite this round's strip. */
  const gen = useRef(0);
  /** The round whose trade is already settling, so finishing twice (game end + the trade's own bell) is harmless. */
  const finishing = useRef(-1);
  const finishRef = useRef<() => void>(() => undefined);
  const { progs, me, sponsor, onBase, onEr, hasProfile, bal } = chain;
  // a round's trade is a stake: 18+ once, and none where money play is off (practice rounds never ask)
  const gate = useMoneyGate({ check: true });

  useEffect(() => {
    if (!progs) return;
    let alive = true;
    readDesk(progs.base).then((d) => alive && setDesk(d)).catch(() => alive && setDesk(null));
    return () => { alive = false; };
  }, [progs, chain.tick]);

  const env = progs && me && sponsor ? { progs, wallet: me, sponsor, onBase, onEr } : null;

  /** Opens the round's trade in the background; never blocks or fails the game itself. */
  const start = useCallback((call: TradeCall | NoTrade | undefined, stakeUsdc: number, lenSecs: number, game: number) => {
    key.current = null; opening.current = null; callRef.current = null;
    const my = ++gen.current;
    const set = (x: TradeState | ((y: TradeState) => TradeState)) => { if (gen.current === my) setSt(x); };
    if (!call) { set({ s: 'none', why: 'This game has no matching trade yet' }); return; }
    if (call.kind === 'none') { set({ s: 'none', why: call.why }); return; }
    if (!env) { set({ s: 'setup', why: chain.sponsor ? MONEY.signInToPlay : 'Relay offline · no trade sent', call }); return; }
    if (!hasProfile) { set({ s: 'setup', why: MONEY.nameToPlay, call }); return; }
    if (gate.status === 'blocked') { set({ s: 'none', why: 'Not available where you are · practice is' }); return; }
    if (gate.status === 'checking') { set({ s: 'setup', why: 'Checking where you are · this round is practice', call }); return; }
    if (gate.status === 'age') { set({ s: 'setup', why: "Confirm you're 18+ once to trade rounds on chain · this round is practice", call, age: true }); return; }
    if (desk === null) { set({ s: 'setup', why: "Setup required: the house desk isn't open on this network", call }); return; }
    if (!desk) { set({ s: 'setup', why: 'Reading the house desk…', call }); return; }
    const q = quote(call, Math.round(stakeUsdc * USDC), lenSecs, desk);
    if (!q.ok) { set({ s: 'none', why: `No trade: ${q.why}` }); return; }
    if ((bal ?? 0) < stakeUsdc) { set({ s: 'setup', why: `Needs ${stakeUsdc} ${IS_MAINNET ? 'USDC' : 'test USDC'} · you have ${(bal ?? 0).toFixed(2)}`, call }); return; }
    callRef.current = call;
    set({ s: 'opening', call });
    opening.current = openTrade(env, call, game, stakeUsdc, q.lenSecs).then((k) => {
      key.current = k;
      set((x) => (x.s === 'opening' ? { s: 'live', call, key: k } : x));
      // a game can run on past its trade (Price Tower climbs after floor 1): follow the trade to its own bell anyway
      setTimeout(() => { if (gen.current === my) finishRef.current(); }, q.lenSecs * 1000 + 1_500);
      return k;
    }).catch((e) => { set({ s: 'failed', call, why: errText(e) }); return null; });
  }, [env, hasProfile, desk, bal, chain.sponsor, gate.status]); // eslint-disable-line react-hooks/exhaustive-deps

  /** The round ended: settle the trade at its own bell (it started a moment after the round, at the oracle price). */
  const finish = useCallback(() => {
    const call = callRef.current;
    if (!call || !env || !opening.current) return;
    const my = gen.current;
    if (finishing.current === my) return;
    finishing.current = my;
    const set = (x: TradeState) => { if (gen.current === my) setSt(x); };
    opening.current.then(async (k) => {
      if (!k) return;
      set({ s: 'settling', call, key: k });
      try {
        const view = await finishTrade(env, k);
        set({ s: 'settled', call, key: k, view });
        chain.refresh();
      } catch (e) { set({ s: 'failed', call, key: k, why: errText(e) }); }
    });
  }, [env]); // eslint-disable-line react-hooks/exhaustive-deps
  finishRef.current = finish;

  return { st, start, finish, txs: chain.txs, reset: () => { gen.current++; setSt({ s: 'idle' }); } };
}

type Hedge = {
  venue?: 'jupiter-perps' | 'phoenix-perp' | 'phoenix-delta' | 'pacifica-perp' | 'jupiter-spot' | 'jupiter-prediction' | 'paper';
  marked?: { legLeverage?: number | null; entry?: number; mark: number; unrealisedPnlUsd: number }; markError?: string;
  basis?: string; lots?: string;
  prediction?: { outcome: 'up' | 'down'; shares: number; depositUsd: number };
  state: 'skipped' | 'open' | 'closed' | 'failed' | 'waiting' | 'unknown'; reason?: string; setupRequired?: string | null;
  symbol?: string; side?: 'long' | 'short'; baseUnits?: number; notionalUsd?: number; approx?: boolean; pnlUsd?: number;
  open?: { simulated?: boolean; ok: boolean; err?: unknown; entryPrice?: number; sig?: string }; close?: { simulated?: boolean; ok: boolean; err?: unknown; exitPrice?: number; sig?: string };
};
const VENUE: Record<string, string> = { 'jupiter-perps': 'Jupiter Perps', 'phoenix-perp': 'Phoenix perps', 'phoenix-delta': 'Phoenix delta hedge', 'pacifica-perp': 'Pacifica perps', 'jupiter-spot': 'Jupiter spot', 'jupiter-prediction': 'Jupiter Prediction', paper: 'Paper' };
/** The house's mirror position for this trade on a real Solana venue (Phoenix perps, Jupiter spot or Jupiter
 * Prediction, routed by chain/scripts/venues/route.ts), read from the hedger. */
function PhoenixLine({ trade, done, stake, gameLev, hidden }: { hidden?: boolean; trade: PublicKey; done: boolean; stake: number; gameLev?: number }) {
  const [h, setH] = useState<Hedge | null | 'offline'>(null);
  useEffect(() => {
    let alive = true;
    const read = () => fetch(`${NET.phoenix}/hedge/${trade.toBase58()}`).then((r) => r.json()).then((x) => { if (alive) setH(x); }).catch(() => { if (alive) setH('offline'); });
    read();
    const t = setInterval(read, 3000);
    return () => { alive = false; clearInterval(t); };
  }, [trade]);
  if (!h) return null;
  // A band whose hedge never reached one lot simply had no position; that is not a rejection.
  const noPosition = h !== 'offline' && h.state === 'skipped' && h.venue === 'phoenix-delta';
  const rejected = h !== 'offline' && !noPosition && (h.state === 'failed' || h.state === 'skipped');
  if (hidden) {
    if (rejected) return <View testID="failed-leg"><VenueText {...venueText(h, done)} /></View>;
    const confirmed = h !== 'offline' && h.state === 'open' && !h.open?.simulated && !!h.marked?.entry;
    return <View testID={confirmed ? 'confirmed-leg' : undefined}>
      <Txt v="small">{confirmed ? `${VENUE[h.venue!]} · ${h.side} · Position confirmed` : 'Awaiting venue confirmation'}</Txt>
    </View>;
  }
  const filled = h !== 'offline' && !h.open?.simulated && h.open?.ok && h.marked && h.baseUnits != null
    ? Math.abs(h.baseUnits * h.marked.mark) : null;
  const venueLev = h !== 'offline' && !h.open?.simulated ? h.marked?.legLeverage : null;
  const statusId = h !== 'offline' && !h.open?.simulated && h.open?.ok
    ? h.state === 'open' && h.marked?.entry ? 'confirmed-leg' : h.state === 'closed' && h.close?.ok ? 'flat-venue-round' : undefined
    : undefined;
  return <View testID={rejected ? 'failed-leg' : noPosition ? 'no-position' : statusId} style={{ gap: 4 }}>
    <VenueText {...venueText(h, done)} />
    {h !== 'offline' && h.state === 'open' && h.close && !h.close.simulated && !h.close.ok ?
      <View testID="open-leg-error" style={{ gap: 2 }}>{(() => { const e = plainVenueError(h.close.err ?? h.reason); return <>
        <Txt v="small" color={C.down}>{h.symbol} · {h.lots} lots still open. Close failed · {e.line}</Txt>
        {e.detail ? <ErrorDetail detail={e.detail} /> : null}</>; })()}</View> : null}
    {gameLev && gameLev > 1 ? <Txt v="small">{gameLev}× game · {venueLev != null ? `${venueLev.toFixed(2)}× venue` : 'Venue leverage unavailable'}{filled != null && stake > 0 ? ` · ${(filled / stake).toFixed(2)}× game stake` : ''}</Txt> : null}
  </View>;
}

/** One venue position as a line of text: what was ordered where, or why nothing was. */
function venueText(h: Hedge | 'offline', done: boolean): { text: string; color: string; link?: string; detail?: string } {
  let text: string, color: string = C.muted, link: string | undefined, detail: string | undefined;
  const fmt = (n?: number) => (n == null ? '?' : n >= 1 ? n.toLocaleString('en-US', { maximumFractionDigits: 2 }) : n.toPrecision(4));
  const v = h !== 'offline' && h.venue ? VENUE[h.venue] : 'Real venue';
  if (h === 'offline') text = 'Real venue: Setup required · hedger offline';
  else if (h.state === 'unknown' || h.state === 'waiting') text = h.reason ?? (h.setupRequired ? `${v}: Setup required: ${h.setupRequired}` : done ? `${v}: none for this round` : `${v}: placing…`);
  else if (h.state === 'skipped') text = `${v}: ${h.reason}`;
  else if (h.state === 'failed') {
    const e = plainVenueError(h.reason ?? h.close?.err ?? h.open?.err);
    text = `${v} order failed: ${e.line}`; color = C.down; detail = e.detail;
  }
  else {
    const sim = h.open?.simulated ? h.venue === 'pacifica-perp' ? ' · book quote only' : ' · simulated, nothing sent' : '';
    const size = h.venue === 'jupiter-prediction' ? `${h.prediction?.outcome === 'up' ? 'Up' : 'Down'} ${fmt(h.prediction?.shares)} shares in ${h.symbol}`
      : h.venue === 'jupiter-spot' ? `bought $${fmt(h.notionalUsd)} of ${h.symbol}${h.approx ? ' ≈' : ''}`
      : h.venue === 'phoenix-delta' ? (h.lots === '0' ? 'flat · band delta is zero lots' : `${BigInt(h.lots ?? '0') < 0n ? 'short' : 'long'} ${h.symbol} · ${h.lots} lots · band delta`)
      : h.baseUnits == null ? `${h.side} $${fmt(h.notionalUsd)} ${h.symbol}-PERP`
      : `${h.side} ${fmt(h.baseUnits)} ${h.symbol}-PERP${h.approx ? ' ≈' : ''}`;
    const hedgeLabel = h.approx && h.venue?.endsWith('perp') && h.basis?.startsWith('delta of') ? ' · delta hedge' : '';
    const at = h.marked?.entry != null ? ` · entry ${fmt(h.marked.entry)}` : h.open?.entryPrice != null ? ` @ ${fmt(h.open.entryPrice)}` : '';
    text = h.state === 'open' || h.venue === 'jupiter-prediction' ? `${v}: ${size}${hedgeLabel}${at}${sim}`
      : `${v}: ${size}, ${h.pnlUsd == null ? 'P&L unavailable' : ((h.venue === 'phoenix-perp' || h.venue === 'pacifica-perp') ? 'estimated ' : '') + (h.pnlUsd >= 0 ? '+$' : '−$') + Math.abs(h.pnlUsd).toFixed(4)}${sim}`;
    if (h.state === 'open' && h.marked) text += ` · house mark ${fmt(h.marked.mark)}, unrealised $${fmt(h.marked.unrealisedPnlUsd)}`;
    else if (h.state === 'closed' && h.marked?.entry != null) text += ` · entry ${fmt(h.marked.entry)} · last mark ${fmt(h.marked.mark)}`;
    else if (h.state === 'open' && h.markError) text += ' · ' + h.markError;
    color = C.ink;
    const signature = h.close?.sig ?? h.open?.sig;
    if (signature && /^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(signature)) link = signature;
  }
  return { text, color, link, detail };
}

/** Signed dollars with a real minus sign: −$0.0072, +$0.0100. */
const pnl = (n: number) => (n < 0 ? '−$' : '+$') + Math.abs(n).toFixed(4);

/** A venue rejection as one plain line; the raw program log stays available under Details. */
export function plainVenueError(raw: unknown): { line: string; detail?: string } {
  const s = (typeof raw === 'string' ? raw : JSON.stringify(raw)) || 'see the hedger log';
  const stage = /^\s*close\b/i.test(s) ? 'close ' : /^\s*open\b/i.test(s) ? 'open ' : '';
  if (/OrderIocMinimumNotMet|"Custom":\s*24578|0x6002\b/.test(s)) return { line: `${stage}not filled: no liquidity on the book at that price`, detail: s };
  if (/below one (base )?lot/i.test(s)) return { line: `${stage}size is under one venue lot`, detail: s };
  if (/insufficient (funds|collateral|margin)/i.test(s)) return { line: `${stage}not enough margin`, detail: s };
  if (s.length > 90) return { line: `${stage}rejected by the venue`, detail: s };
  return { line: s };
}

function ErrorDetail({ detail }: { detail: string }) {
  const [open, setOpen] = useState(false);
  return <View>
    <Pressable onPress={() => setOpen((o) => !o)} accessibilityRole="button" accessibilityState={{ expanded: open }} hitSlop={6}>
      <Txt v="small" color={C.muted}>{open ? 'Hide details' : 'Details'}</Txt>
    </Pressable>
    {open ? <Txt v="small" color={C.muted} lines={8}>{detail}</Txt> : null}
  </View>;
}

function VenueText({ text, color, link, detail }: { text: string; color: string; link?: string; detail?: string }) {
  if (link) return <Pressable onPress={() => Linking.openURL(`https://solscan.io/tx/${link}`)} accessibilityRole="link" hitSlop={4}><Txt v="small" color={C.brandSoft}>{text} ↗</Txt></Pressable>;
  return detail ? <View style={{ gap: 2 }}><Txt v="small" color={color}>{text}</Txt><ErrorDetail detail={detail} /></View> : <Txt v="small" color={color}>{text}</Txt>;
}

/** A live duel's two calls as they would fill on real Solana venues (each player's side, stake x leverage on the
 * duel's coin), read from the hedger's GET /duel/<duel>. A preview: the duel's stakes stay in the pot, and the orders
 * are simulated on mainnet (nothing is sent). Backing a call with a real position is a planned opt-in. */
export function DuelVenues({ duel, me, done }: { duel: PublicKey; me: 0 | 1; done: boolean }) {
  const [legs, setLegs] = useState<(Hedge | 'offline')[] | null>(null);
  useEffect(() => {
    let alive = true;
    const read = () => fetch(`${NET.phoenix}/duel/${duel.toBase58()}`).then((r) => r.json())
      .then((x) => { if (alive) setLegs((x.legs as Hedge[]).map((l) => (l.state === 'unknown' && x.setupRequired ? { ...l, setupRequired: x.setupRequired } : l))); })
      .catch(() => { if (alive) setLegs(['offline', 'offline']); });
    read();
    const t = setInterval(read, 3000);
    return () => { alive = false; clearInterval(t); };
  }, [duel]);
  if (!legs) return null;
  const row = (who: string, h: Hedge | 'offline') => {
    const v = venueText(h, done);
    return (
      <Row key={who} style={{ gap: 10, alignItems: 'flex-start' }}>
        <Txt v="small" style={{ ...FONT.semi, width: 52 }}>{who}</Txt>
        <View style={{ flex: 1 }}><VenueText {...v} /></View>
      </Row>
    );
  };
  return (
    <View style={{ marginTop: 14, backgroundColor: '#0E0E13', borderRadius: 20, paddingVertical: 12, paddingHorizontal: 16, gap: 8 }}>
      <Txt v="small" color={C.muted} style={{ ...FONT.semi, letterSpacing: 1 }}>REAL MARKETS · PREVIEW, NOT YOUR STAKE</Txt>
      {row('You', legs[me])}
      {row('Rival', legs[1 - me])}
    </View>
  );
}

const pxOf = (market: number, raw: number) => { const v = priceOf(market, raw); return v >= 1 ? v.toLocaleString('en-US', { maximumFractionDigits: 2 }) : v.toPrecision(4); };
const usdc = (units: number) => `${(units / USDC).toFixed(2)} USDC`;

/** One line under the game while the trade runs, and its settlement when it's done. */
export function TradeStrip({ st, txs, hidden, stake = 0 }: { stake?: number; hidden?: boolean; st: TradeState; txs: Tx[] }) {
  const gate = useMoneyGate();
  const [revealed, setRevealed] = useState<string | null>(null);
  // One line while it plays and the net at the end; the numbers and transactions sit behind one tap.
  const [details, setDetails] = useState(false);
  if (st.s === 'idle') return null;
  if (hidden) {
    const key = 'key' in st && st.key ? st.key : null;
    const audit = IS_LOCAL_NET && process.env.EXPO_PUBLIC_CLASHY_CAPTURE === '1';
    const shown = Boolean(audit && key && revealed === key.toBase58());
    return <View testID="round-strip" style={{ marginTop: 12, backgroundColor: C.s2, borderRadius: 18, padding: 12 }}>
      <Txt v="label">Mystery market</Txt>
      {st.s === 'failed' ? <View testID="failed-leg"><Txt v="small" color={C.down}>{st.why}</Txt></View> :
        <Txt v="small">{st.s === 'setup' || st.s === 'none' ? 'No venue position.' : shown ? 'Market revealed for signed local proof.' : 'Revealed at the bell.'}</Txt>}
      {audit && key && !shown ? <Pressable testID="reveal-local-venue" accessibilityRole="button" onPress={() => setRevealed(key.toBase58())}
        style={{ minHeight: 44, justifyContent: 'center' }}><Txt v="small" color={C.brandSoft}>Reveal venue for local proof</Txt></Pressable> : null}
      {key ? <PhoenixLine trade={key} done={false} stake={stake} hidden={!shown} /> : null}
    </View>;
  }
  // No position behind this round (practice money): one quiet line, not a receipt panel.
  if (st.s === 'none' || (st.s === 'setup' && /^(Sign in|Pick a name)/.test(st.why))) {
    return (
      <View testID="round-strip" style={{ marginTop: 12, gap: 8, paddingHorizontal: 4, flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: C.dim }} />
        <Txt v="small" color={C.muted} style={{ flex: 1 }} lines={2}>Practice money · no venue trade · {st.why}</Txt>
      </View>
    );
  }
  const head = st.s === 'setup' ? 'NO VENUE TRADE'
    : st.s === 'failed' && !st.key ? 'TRADE OPEN UNCONFIRMED'
    : IS_LOCAL_NET ? 'ROUND TRADE · LOCAL FORK' : IS_MAINNET ? 'ROUND TRADE · MAINNET' : 'ROUND TRADE · DEVNET';
  const call = 'call' in st && st.call ? describe(st.call) : null;
  const line = (k: string, v: string, color: string = C.ink) => (
    <Row key={k} style={{ justifyContent: 'space-between', gap: 12 }}>
      <Txt v="small">{k}</Txt>
      <Txt v="small" color={color} lines={1} style={{ ...FONT.semi, flexShrink: 1, textAlign: 'right', fontVariant: ['tabular-nums'] }}>{v}</Txt>
    </Row>
  );
  let body: React.ReactNode;
  if (st.s === 'setup') {
    body = <>
      <Txt v="small" color={C.muted}>{st.why}{call ? ` (${call})` : ''}</Txt>
      {st.age && gate.status === 'age' ? (
        <Pressable testID="confirm-age" onPress={gate.ask} accessibilityRole="button" hitSlop={6} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
          <Txt v="label" color={C.brandSoft}>Confirm 18+ ›</Txt>
        </Pressable>
      ) : null}
    </>;
  }
  else if (st.s === 'failed') body = <View testID="failed-leg"><Txt v="small" color={C.down}>{call}: {st.why}</Txt></View>;
  else if (st.s !== 'settled') {
    const what = st.s === 'opening' ? 'opening on Solana…' : st.s === 'live' ? 'live on the MagicBlock rollup' : 'settling on Solana…';
    body = <Txt v="small" color={C.ink}>{call} · {what}</Txt>;
  } else {
    const v = st.view;
    const net = v.payout - v.stake;
    const sym = TRADE_COINS[v.market] ?? '?';
    const px = (raw: number) => pxOf(v.market, raw);
    body = (
      <View style={{ gap: 6 }}>
        <Txt v="small" color={C.ink} style={{ ...FONT.semi }}>{call}{v.voided ? ' · voided, stake refunded' : v.ko ? ' · knocked out' : ''}</Txt>
        {line('Net', `${net >= 0 ? '+' : '−'}${usdc(Math.abs(net))}`, net > 0 ? C.up : net < 0 ? C.down : C.muted)}
        {details ? <>
        {line(`${sym} entry (oracle)`, px(v.entry))}
        {line(`${sym} exit`, px(v.exit))}
        {v.kind !== 0 ? line('Strike', v.kind === 1 ? px(v.strikeLo) : `${px(v.strikeLo)} – ${px(v.strikeHi)}`) : line('P&L', `${(v.pnlBps / 100).toFixed(2)}% of stake`)}
        {line('Stake', usdc(v.stake))}
        {line('Paid to you', usdc(v.payout))}
        {v.fee ? line('Fee', usdc(v.fee)) : null}
        </> : null}
      </View>
    );
  }
  const mine = txs.filter((t) => /trade|oracle/i.test(t.label)).slice(0, 4);
  return (
    <View testID="round-strip" style={{ marginTop: 12, borderRadius: 18, backgroundColor: C.s2, padding: 12, gap: 8 }}>
      <Txt v="small" color={C.muted} style={{ ...FONT.bold, letterSpacing: 1 }}>{head}</Txt>
      {body}
      {'call' in st && (st.call?.gameLev ?? 0) > 1 && !('key' in st && st.key) ? <Txt v="small">{st.call!.gameLev}× game · No confirmed venue exposure</Txt> : null}
      {'key' in st && st.key ? <PhoenixLine stake={stake} gameLev={st.call.gameLev} trade={st.key} done={st.s === 'settled'} /> : null}
      {mine.length || st.s === 'settled' ? (
        <Pressable onPress={() => setDetails((d) => !d)} accessibilityRole="button" hitSlop={6} style={{ alignSelf: 'flex-start', minHeight: 28, justifyContent: 'center' }}>
          <Txt v="small" color={C.brandSoft}>{details ? 'Hide details' : `Details${mine.length ? ` · ${mine.length} transactions` : ''} ›`}</Txt>
        </Pressable>
      ) : null}
      {details && mine.length ? (
        <View style={{ gap: 4 }}>
          {mine.map((t) => (
            <Pressable key={t.sig} onPress={() => Linking.openURL(explorer(t.sig, t.layer))} accessibilityRole="link" hitSlop={4}>
              <Txt v="small" color={C.brandSoft} lines={1}>{t.label} · {t.layer} · {short(t.sig)} ↗</Txt>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function VenueStrip({ round }: { round: import('./venue-round').VenueRound }) {
  return <View testID="venue-round" style={{ backgroundColor: C.s2, borderRadius: 18, padding: 12, gap: 8, marginTop: 12 }}>
    <Txt v="label">{IS_MAINNET ? 'ROUND TRADE · MAINNET' : 'ROUND TRADE · LOCAL FORK'}</Txt>
    {round.legs.length > 0 && round.legs.every(l => !l.pending && ['closed', 'skipped', 'failed'].includes(l.state)) && round.legs.some(l => l.closeSig) ?
      <View testID="flat-venue-round"><Txt v="small">Venue positions closed</Txt></View> : null}
    {round.legs.map((leg, i) => <View key={i} testID={leg.state === 'failed' || leg.state === 'skipped' ? 'failed-leg' : leg.state === 'open' && leg.mark?.entry ? 'confirmed-leg' : undefined}>
      <Txt v="label">{leg.window ? `Window ${leg.window} · ` : ''}Phoenix · {leg.symbol} · {leg.side} · {leg.replication}</Txt>
      <View testID={leg.state === 'open' && leg.error ? 'open-leg-error' : undefined}>
        <Txt v="small" color={C.ink}>{leg.state}{leg.mark?.entry != null ? ` · Entry ${leg.mark.entry.toPrecision(6)} · Mark ${leg.mark.mark.toPrecision(6)} · P&L ${pnl(leg.realised ?? leg.mark.unrealisedPnlUsd)}` : ''}{leg.error ? ' · ' + plainVenueError(leg.error).line : ''}</Txt>
        {leg.error && plainVenueError(leg.error).detail ? <ErrorDetail detail={plainVenueError(leg.error).detail as string} /> : null}
      </View>
    </View>)}
  </View>;
}
