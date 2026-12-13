// MIT · Copyright (c) 2026 Nivesh Gajengi
// Live mode on a market page: the Paper / Live switch, the player's mainnet account (wallet USDC and SOL, Phoenix
// collateral, their real positions on this market) and the sheets that build, simulate, sign and send real orders.
// Every number here is read from Solana mainnet, Phoenix or Jupiter; nothing is shown that the venue didn't say.
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import type { PublicKey } from '@solana/web3.js';
import type { WalletSigner } from '@/chain/client';
import {
  JUP_MIN_COLLATERAL, LIVE, liveVenue, buildClose, buildDeposit, buildOpen, buildRegister, buildWithdraw, liveAccount, plain, signAndSend, solscan,
  type JupPosition, type LiveAccount, type Order, type PhxPosition, type Venue,
} from '@/chain/live';
import { fmtPrice, signedUsd, type Market, type Side } from '@/chain/practice';
import { Keypad, editAmount, type Key } from './keypad';
import { ErrorLine, LiveDot, Row, Txt } from './kit';
import { BarBtn, CARD, Line, MarketLogo } from './practice-kit';
import { Sheet } from './sheet';
import { C } from './tokens';

const usd2 = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const VENUE_NAME: Record<Venue, string> = { phoenix: 'Phoenix perps', jupiter: 'Jupiter Perps' };
const short = (s: string) => `${s.slice(0, 4)}…${s.slice(-4)}`;

/* ---------- the switch in the header ---------- */
export function ModeSwitch({ live, onChange }: { live: boolean; onChange: (live: boolean) => void }) {
  return (
    <View style={{ flexDirection: 'row', backgroundColor: '#1B1B21', borderRadius: 10, padding: 2 }} accessibilityRole="tablist">
      {([false, true] as const).map((on) => {
        const sel = live === on;
        return (
          <Pressable key={String(on)} onPress={() => { Haptics.selectionAsync(); onChange(on); }} accessibilityRole="tab" accessibilityState={{ selected: sel }}
            accessibilityLabel={on ? 'Live: real orders on Solana mainnet' : 'Practice money'}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 5, height: 28, paddingHorizontal: 9, borderRadius: 8, backgroundColor: sel ? (on ? 'rgba(48,209,88,0.16)' : 'rgba(171,159,242,0.18)') : 'transparent' }}>
            {on ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: sel ? C.up : C.dim }} /> : null}
            <Txt v="small" color={sel ? (on ? C.up : C.brandSoft) : C.dim} style={{ fontSize: 12 }}>{on ? 'Live' : 'Paper'}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------- the account, polled while Live is on ---------- */
export function useLiveAccount(owner: PublicKey | undefined, on: boolean) {
  const [acct, setAcct] = useState<LiveAccount>();
  const [error, setError] = useState<string>();
  const [n, setN] = useState(0);
  const key = owner?.toBase58();
  useEffect(() => {
    if (!on || !owner) return;
    let alive = true;
    const run = () => liveAccount(owner).then((a) => { if (alive) { setAcct(a); setError(undefined); } })
      .catch((e) => alive && setError(plain((e as Error).message)));
    void run();
    const h = setInterval(run, 12_000);
    return () => { alive = false; clearInterval(h); };
  }, [key, on, n]); // eslint-disable-line react-hooks/exhaustive-deps
  return { acct, error, reload: useCallback(() => setN((x) => x + 1), []) };
}

export type Tx = { title: string; lines?: [string, string][]; build: () => Promise<Order | { tx: string; simulation: Order['simulation']; builder: Order['builder'] }>; kind?: 'register' | 'order'; done: string; after?: string };

/* ---------- the panel under the chart ---------- */
export function LivePanel({ m, venue, symbol, acct, error, signer, onTx, onTrade }: {
  m: Market; venue: Venue; symbol: string; acct?: LiveAccount; error?: string; signer: WalletSigner | null;
  onTx: (t: Tx) => void; onTrade: (side: Side) => void;
}) {
  const [funds, setFunds] = useState<'deposit' | 'withdraw' | null>(null);
  if (!signer) return <View style={{ backgroundColor: CARD, borderRadius: 24, padding: 16, marginTop: 14 }}><Txt v="label">Sign in to trade live</Txt><Txt v="small" style={{ marginTop: 4 }}>Your Clashy wallet signs every order.</Txt></View>;
  const phx = acct?.phoenix;
  const mine: (PhxPosition | JupPosition)[] = !acct ? [] : venue === 'phoenix'
    ? acct.phoenix.positions.filter((p) => p.market === symbol)
    : Array.isArray(acct.jupiter) ? acct.jupiter.filter((p) => p.asset === symbol) : [];
  const jupErr = acct && !Array.isArray(acct.jupiter) ? acct.jupiter.error : undefined;
  const me = signer.publicKey;

  const close = (p: PhxPosition | JupPosition) => onTx({
    title: `Close ${p.side} ${symbol}`, kind: 'order', done: 'Closed', after: venue === 'jupiter' ? "Jupiter's keeper settles the close in a few seconds." : undefined,
    lines: [['Venue', VENUE_NAME[venue]], ['Order', 'Market, reduce-only, whole position']],
    build: () => buildClose(me, venue, symbol, 'position' in p ? p.position : undefined),
  });

  return (
    <View style={{ marginTop: 14, gap: 10 }}>
      <View style={{ backgroundColor: CARD, borderRadius: 24, padding: 16, borderWidth: 1, borderColor: 'rgba(48,209,88,0.22)' }}>
        <Row style={{ gap: 8 }}>
          <LiveDot color={C.up} />
          <Txt v="label" style={{ flex: 1 }}>Live on Solana mainnet</Txt>
          <Pressable onPress={() => Linking.openURL(`https://solscan.io/account/${me.toBase58()}`)} hitSlop={8} accessibilityRole="link">
            <Txt v="small" color={C.brandSoft}>{short(me.toBase58())}</Txt>
          </Pressable>
        </Row>
        {!acct ? (error ? <ErrorLine msg={error} /> : <ActivityIndicator color={C.muted} style={{ marginTop: 14 }} />) : (
          <>
            <Row style={{ gap: 8, marginTop: 12 }}>
              <Fig label="Wallet USDC" value={usd2(acct.usdc)} />
              <Fig label="SOL for fees" value={acct.sol.toLocaleString('en-US', { maximumFractionDigits: 4 })} warn={acct.sol < 0.01} />
              {venue === 'phoenix' ? <Fig label="On Phoenix" value={phx!.registered ? usd2(phx!.collateralUsd) : '–'} /> : null}
            </Row>
            {acct.sol < 0.01 ? <Txt v="small" color="#FFB84D" style={{ marginTop: 8 }}>Add a little SOL (0.01 or more) to this wallet for network fees.</Txt> : null}
            {venue === 'phoenix' && !phx!.registered ? (
              <View style={{ marginTop: 12 }}>
                <Txt v="small" style={{ lineHeight: 18 }}>One-time Phoenix account. Phoenix keeps about 0.0084 SOL as rent.</Txt>
                <View style={{ flexDirection: 'row', marginTop: 10 }}>
                  <BarBtn title="Set up Phoenix" bg={C.ink} fg="#000" h={48} onPress={() => onTx({
                    title: 'Set up your Phoenix account', kind: 'register', done: 'Phoenix account ready',
                    lines: [['What', 'Phoenix trader account'], ['Rent', '≈ 0.0084 SOL']], build: () => buildRegister(me),
                  })} />
                </View>
              </View>
            ) : venue === 'phoenix' ? (
              <Row style={{ gap: 8, marginTop: 12 }}>
                <BarBtn title="Add collateral" bg={C.ink} fg="#000" h={44} onPress={() => setFunds('deposit')} />
                <BarBtn title="Withdraw" bg="#24242B" fg={C.ink} h={44} onPress={() => setFunds('withdraw')} disabled={!(phx!.collateralUsd > 0)} />
              </Row>
            ) : (
              <Txt v="small" style={{ marginTop: 10, lineHeight: 18 }}>Margin comes straight from your wallet USDC. At least ${JUP_MIN_COLLATERAL} for a new position.</Txt>
            )}
            {error ? <ErrorLine msg={error} /> : null}
          </>
        )}
      </View>

      {mine.map((p) => <LivePosition key={'position' in p ? p.position : p.market} p={p} m={m} onClose={() => close(p)} />)}
      {acct && !mine.length && (venue === 'jupiter' || phx!.registered) ? (
        <Pressable onPress={() => onTrade('long')} accessibilityRole="button"
          style={({ pressed }) => ({ backgroundColor: '#0E0E12', borderRadius: 24, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
          <MarketLogo m={m} size={48} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt v="label">No live {symbol} position</Txt>
            <Txt v="small" style={{ marginTop: 3 }}>Real order on {VENUE_NAME[venue]}</Txt>
          </View>
          <Txt v="label" color={C.dim}>›</Txt>
        </Pressable>
      ) : null}
      {jupErr && venue === 'jupiter' ? <ErrorLine msg={jupErr} /> : null}

      <FundsSheet mode={funds} max={funds === 'deposit' ? acct?.usdc ?? 0 : phx?.collateralUsd ?? 0} onClose={() => setFunds(null)} onGo={(usd) => {
        const dep = funds === 'deposit';
        setFunds(null);
        onTx({ title: dep ? `Add ${usd2(usd)} to Phoenix` : `Withdraw ${usd2(usd)} from Phoenix`, done: dep ? 'Collateral added' : 'Withdrawn',
          lines: [['From', dep ? 'Your wallet USDC' : 'Phoenix collateral'], ['To', dep ? 'Phoenix collateral' : 'Your wallet USDC']],
          build: () => (dep ? buildDeposit(me, usd) : buildWithdraw(me, usd)) });
      }} />
    </View>
  );
}

function Fig({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <View style={{ flex: 1, backgroundColor: '#17171D', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 10 }}>
      <Txt v="small" style={{ fontSize: 11.5 }}>{label}</Txt>
      <Txt v="label" color={warn ? '#FFB84D' : C.ink} style={{ marginTop: 2, fontVariant: ['tabular-nums'] }} lines={1}>{value}</Txt>
    </View>
  );
}

function LivePosition({ p, m, onClose }: { p: PhxPosition | JupPosition; m: Market; onClose: () => void }) {
  const size = 'sizeUsd' in p ? usd2(p.sizeUsd) : p.size !== null ? `${p.size.toLocaleString('en-US', { maximumFractionDigits: 6 })} ${p.market}` : '–';
  const col = p.side === 'long' ? C.up : C.down;
  return (
    <View style={{ backgroundColor: CARD, borderRadius: 24, padding: 14 }}>
      <Row style={{ gap: 10 }}>
        <MarketLogo m={m} size={36} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Row style={{ gap: 6 }}>
            <View style={{ backgroundColor: p.side === 'long' ? C.upBg : C.downBg, borderRadius: 7, paddingHorizontal: 7, paddingVertical: 2 }}>
              <Txt v="small" color={col} style={{ fontSize: 12 }}>{p.side === 'long' ? '▲ Long' : '▼ Short'}</Txt>
            </View>
            <Txt v="small" lines={1}>{size}</Txt>
          </Row>
          <Txt v="small" style={{ marginTop: 4, fontVariant: ['tabular-nums'] }} lines={1}>
            {p.entry !== null ? fmtPrice(p.entry) : '–'} → {p.mark !== null ? fmtPrice(p.mark) : '–'}
          </Txt>
        </View>
        <Txt v="label" color={p.pnlUsd === null ? C.muted : p.pnlUsd >= 0 ? C.up : C.down} style={{ fontVariant: ['tabular-nums'] }}>{p.pnlUsd === null ? '–' : signedUsd(p.pnlUsd)}</Txt>
      </Row>
      <View style={{ flexDirection: 'row', marginTop: 12 }}>
        <BarBtn title="Close position" bg="#24242B" fg={C.ink} h={44} onPress={onClose} />
      </View>
    </View>
  );
}

/* ---------- add or withdraw Phoenix collateral ---------- */
function FundsSheet({ mode, max, onClose, onGo }: { mode: 'deposit' | 'withdraw' | null; max: number; onClose: () => void; onGo: (usd: number) => void }) {
  const [v, setV] = useState('');
  const [err, setErr] = useState<string>();
  useEffect(() => { if (mode) { setV(''); setErr(undefined); } }, [mode]);
  const amt = Number(v || '0');
  const go = () => {
    if (!(amt >= 1)) return setErr('At least $1');
    if (amt > max + 1e-9) return setErr(`You have ${usd2(max)}`);
    onGo(amt);
  };
  return (
    <Sheet open={!!mode} onClose={onClose} title={mode === 'withdraw' ? 'Withdraw to your wallet' : 'Add collateral'} sub={`${mode === 'withdraw' ? 'On Phoenix' : 'Wallet USDC'}: ${usd2(max)}`}>
      <Txt v="hero" color={v ? C.ink : C.dim} style={{ textAlign: 'center', fontSize: 52, letterSpacing: -2 }} lines={1}>${v || '0'}</Txt>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
        {[10, 25, 50].map((x) => (
          <Pressable key={x} onPress={() => { setV(String(x)); setErr(undefined); }} style={{ flex: 1, height: 44, borderRadius: 22, backgroundColor: Number(v) === x ? C.ink : '#1F1F26', alignItems: 'center', justifyContent: 'center' }}>
            <Txt v="label" color={Number(v) === x ? '#000' : C.ink}>${x}</Txt>
          </Pressable>
        ))}
        <Pressable onPress={() => { setV(String(Math.floor(max * 100) / 100)); setErr(undefined); }} style={{ flex: 1, height: 44, borderRadius: 22, backgroundColor: '#1F1F26', alignItems: 'center', justifyContent: 'center' }}>
          <Txt v="label">Max</Txt>
        </Pressable>
      </View>
      <View style={{ marginTop: 12 }}><Keypad compact onKey={(k: Key) => { setErr(undefined); setV((x) => editAmount(x, k, 2, 1_000_000)); }} onClear={() => setV('')} onEnter={go} active={!!mode} /></View>
      {err ? <ErrorLine msg={err} /> : null}
      <View style={{ flexDirection: 'row', marginTop: 12 }}>
        <BarBtn title={v ? 'Review' : 'Enter an amount'} bg={v ? C.ink : '#2A2A31'} fg={v ? '#000' : C.muted} onPress={go} disabled={!v} h={56} />
      </View>
    </Sheet>
  );
}

/* ---------- a real order: size it, then build → simulate → sign → send ---------- */
const LEVS = [2, 3, 5, 10];
export function LiveOrderSheet({ open, side: side0, onClose, m, venue, symbol, acct, price, owner, onTx }: {
  open: boolean; side: Side; onClose: () => void; m: Market; venue: Venue; symbol: string; acct?: LiveAccount; price?: number; owner?: PublicKey; onTx: (t: Tx) => void;
}) {
  const [side, setSide] = useState<Side>(side0);
  const [lev, setLev] = useState(5);
  const [v, setV] = useState('');
  const [err, setErr] = useState<string>();
  useEffect(() => { if (open) { setSide(side0); setErr(undefined); setV(''); } }, [open, side0]);
  const levs = LEVS.filter((x) => x <= Math.min(m.maxLev, acct?.phoenix.maxLev ?? 10));
  const L = levs.includes(lev) ? lev : levs[levs.length - 1] ?? 1;
  const amt = Number(v || '0');
  const notional = amt * L;
  const have = venue === 'phoenix' ? acct?.phoenix.collateralUsd ?? 0 : acct?.usdc ?? 0;
  const go = () => {
    if (!owner) return setErr('Sign in to trade live.');
    if (!acct) return setErr('Reading your mainnet account…');
    if (venue === 'phoenix' && !acct.phoenix.registered) return setErr('Set up your Phoenix account first.');
    if (venue === 'jupiter' && amt < JUP_MIN_COLLATERAL) return setErr(`Jupiter needs at least $${JUP_MIN_COLLATERAL} of margin.`);
    if (!(amt >= 1)) return setErr('At least $1');
    if (amt > have + 1e-9) return setErr(venue === 'phoenix' ? `You have ${usd2(have)} on Phoenix. Add collateral first.` : `You have ${usd2(have)} USDC in your wallet.`);
    if (notional > 250) return setErr('Live orders are capped at $250 of position size for now.');
    onClose();
    onTx({
      title: `${side === 'long' ? 'Long' : 'Short'} ${symbol} ${L}x`, kind: 'order', done: venue === 'jupiter' ? 'Order sent' : 'Filled',
      after: venue === 'jupiter' ? "Jupiter's keeper fills the request in a few seconds." : undefined,
      lines: [['Venue', VENUE_NAME[venue]], ['Margin', usd2(amt)], ['Position size', usd2(notional)]],
      build: () => buildOpen(owner, venue, symbol, side, notional, venue === 'jupiter' ? amt : undefined),
    });
  };
  const actColor = side === 'long' ? C.up : C.down;
  return (
    <Sheet open={open} onClose={onClose}>
      <Row style={{ gap: 12 }}>
        <MarketLogo m={m} size={40} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt v="title" lines={1} style={{ fontSize: 22 }}>{side === 'long' ? 'Long' : 'Short'} {symbol}</Txt>
          <Txt v="small" lines={1}>{price !== undefined ? `${fmtPrice(price)} live` : 'Reading the price'} · {VENUE_NAME[venue]}</Txt>
        </View>
        <View style={{ backgroundColor: 'rgba(48,209,88,0.16)', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}><Txt v="small" color={C.up} style={{ fontSize: 11.5 }}>Live</Txt></View>
      </Row>
      <View style={{ flexDirection: 'row', backgroundColor: '#1B1B21', borderRadius: 16, padding: 3, gap: 3, marginTop: 14 }}>
        {(['long', 'short'] as Side[]).map((sd) => (
          <Pressable key={sd} onPress={() => { Haptics.selectionAsync(); setSide(sd); setErr(undefined); }} accessibilityRole="button" accessibilityState={{ selected: side === sd }}
            style={{ flex: 1, height: 44, borderRadius: 13, backgroundColor: side === sd ? (sd === 'long' ? C.up : C.down) : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
            <Txt v="label" color={side === sd ? (sd === 'long' ? '#04120A' : '#fff') : C.muted}>{sd === 'long' ? 'Long' : 'Short'}</Txt>
          </Pressable>
        ))}
      </View>
      <Txt v="small" style={{ marginTop: 12 }}>Leverage</Txt>
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
        {levs.map((x) => (
          <Pressable key={x} onPress={() => { Haptics.selectionAsync(); setLev(x); setErr(undefined); }} accessibilityRole="button" accessibilityLabel={`${x}x leverage`}
            style={{ flex: 1, height: 44, borderRadius: 12, backgroundColor: L === x ? C.ink : '#1F1F26', alignItems: 'center', justifyContent: 'center' }}>
            <Txt v="label" color={L === x ? '#000' : C.ink} style={{ fontSize: 13.5 }}>{x}x</Txt>
          </Pressable>
        ))}
      </View>
      <Txt v="small" style={{ textAlign: 'center', marginTop: 14 }}>Margin, from {venue === 'phoenix' ? 'your Phoenix collateral' : 'your wallet USDC'} · {usd2(have)}</Txt>
      <Txt v="hero" color={v ? C.ink : C.dim} style={{ textAlign: 'center', fontSize: 52, letterSpacing: -2 }} lines={1}>${v || '0'}</Txt>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
        {(venue === 'jupiter' ? [10, 15, 25] : [5, 10, 25]).map((x) => (
          <Pressable key={x} onPress={() => { setV(String(x)); setErr(undefined); }} style={{ flex: 1, height: 44, borderRadius: 22, backgroundColor: Number(v) === x ? C.ink : '#1F1F26', alignItems: 'center', justifyContent: 'center' }}>
            <Txt v="label" color={Number(v) === x ? '#000' : C.ink}>${x}</Txt>
          </Pressable>
        ))}
      </View>
      <View style={{ marginTop: 12 }}><Keypad compact onKey={(k: Key) => { setErr(undefined); setV((x) => editAmount(x, k, 2, 100_000)); }} onClear={() => setV('')} onEnter={go} active={open} /></View>
      <View style={{ backgroundColor: '#1B1B21', borderRadius: 18, padding: 14, marginTop: 12, gap: 9 }}>
        <Line k="Position size" v={usd2(notional)} />
        <Line k="Order" v="Market · fills now or not at all" />
      </View>
      {err ? <ErrorLine msg={err} /> : null}
      <View style={{ flexDirection: 'row', marginTop: 12 }}>
        <BarBtn title={v ? `Review ${L}x ${side}` : 'Enter an amount'} bg={v ? actColor : '#2A2A31'} fg={v ? (side === 'short' ? '#fff' : '#04120A') : C.muted} onPress={go} disabled={!v} h={56} />
      </View>
      <Txt v="small" style={{ textAlign: 'center', marginTop: 8 }}>Mainnet · your own wallet · you sign every order</Txt>
    </Sheet>
  );
}

/* ---------- build → simulate on mainnet → the player signs → sent ---------- */
export function TxSheet({ t, signer, onClose, onDone }: { t: Tx | null; signer: WalletSigner | null; onClose: () => void; onDone: () => void }) {
  const [stage, setStage] = useState<'build' | 'review' | 'sign' | 'done' | 'error'>('build');
  const [built, setBuilt] = useState<Awaited<ReturnType<Tx['build']>>>();
  const [sig, setSig] = useState<string>();
  const [err, setErr] = useState<string>();
  useEffect(() => {
    if (!t) return;
    let alive = true;
    setStage('build'); setBuilt(undefined); setSig(undefined); setErr(undefined);
    t.build().then((b) => {
      if (!alive) return;
      if (!b.simulation.ok) { setErr(plain(`Mainnet simulation failed: ${JSON.stringify(b.simulation.err)}`)); setStage('error'); return; }
      setBuilt(b); setStage('review');
    }).catch((e) => { if (alive) { setErr(plain((e as Error).message)); setStage('error'); } });
    return () => { alive = false; };
  }, [t]);
  const send = async () => {
    if (!built || !signer || !t) return;
    setStage('sign'); setErr(undefined);
    try {
      const s = await signAndSend(built, signer, t.kind ?? 'order');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSig(s); setStage('done'); onDone();
    } catch (e) { setErr(plain((e as Error).message)); setStage('error'); }
  };
  const o = built as Order | undefined;
  return (
    <Sheet open={!!t} onClose={stage === 'sign' ? () => {} : onClose}>
      {stage === 'done' ? (
        <View style={{ alignItems: 'center', paddingVertical: 12 }}>
          <Animated.View entering={ZoomIn.springify().damping(10)} style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: C.up, alignItems: 'center', justifyContent: 'center' }}>
            <Txt v="title" color="#04120A" style={{ fontSize: 34 }}>✓</Txt>
          </Animated.View>
          <Animated.View entering={FadeIn.delay(120)} style={{ alignItems: 'center' }}>
            <Txt v="h2" style={{ marginTop: 14 }}>{t?.done}</Txt>
            <Txt v="small" style={{ marginTop: 4 }}>{t?.title} · Solana mainnet</Txt>
            {t?.after ? <Txt v="small" style={{ marginTop: 4, textAlign: 'center' }}>{t.after}</Txt> : null}
            {sig ? (
              <Pressable onPress={() => Linking.openURL(solscan(sig))} accessibilityRole="link" style={{ marginTop: 12, backgroundColor: '#1B1B21', borderRadius: 12, paddingHorizontal: 14, height: 44, justifyContent: 'center' }}>
                <Txt v="small" color={C.brandSoft}>{short(sig)} · View on Solscan ↗</Txt>
              </Pressable>
            ) : null}
          </Animated.View>
          <View style={{ alignSelf: 'stretch', flexDirection: 'row', marginTop: 18 }}><BarBtn title="Done" bg={C.ink} fg="#000" onPress={onClose} h={56} /></View>
        </View>
      ) : (
        <View>
          <Txt v="title" style={{ fontSize: 22 }}>{t?.title}</Txt>
          <View style={{ backgroundColor: '#1B1B21', borderRadius: 18, padding: 14, marginTop: 14, gap: 9 }}>
            {(t?.lines ?? []).map(([k, v]) => <Line key={k} k={k} v={v} />)}
            {o?.order?.entryPrice ? <Line k="Fill price, est." v={fmtPrice(o.order.entryPrice)} /> : null}
            {o?.order?.takerFeeUsd !== undefined ? <Line k="Venue fee" v={`$${o.order.takerFeeUsd.toFixed(4)}`} /> : null}
            {built?.builder ? <Line k="Clashy fee" v={`${built.builder.bps / 100}% of size`} /> : null}
          </View>
          <Row style={{ gap: 8, marginTop: 12, minHeight: 24 }}>
            {stage === 'build' ? <><ActivityIndicator color={C.muted} size="small" /><Txt v="small">Building and simulating on mainnet…</Txt></>
              : stage === 'review' ? <><Txt v="small" color={C.up}>✓</Txt><Txt v="small">Simulated on Solana mainnet{built?.simulation.units ? ` · ${built.simulation.units.toLocaleString('en-US')} CU` : ''}</Txt></>
                : stage === 'sign' ? <><ActivityIndicator color={C.muted} size="small" /><Txt v="small">Signing and sending…</Txt></> : null}
          </Row>
          {err ? <ErrorLine msg={err} /> : null}
          <View style={{ flexDirection: 'row', marginTop: 12 }}>
            {stage === 'error'
              ? <BarBtn title="Close" bg="#24242B" fg={C.ink} onPress={onClose} h={56} />
              : <BarBtn title={stage === 'sign' ? 'Sending…' : 'Sign and send'} bg={stage === 'review' ? C.up : '#2A2A31'} fg={stage === 'review' ? '#04120A' : C.muted} onPress={send} disabled={stage !== 'review'} h={56} />}
          </View>
          <Txt v="small" style={{ textAlign: 'center', marginTop: 8 }}>Your own funds on Solana mainnet. Clashy never holds them.</Txt>
        </View>
      )}
    </Sheet>
  );
}

/* ---------- one hook + one layer per market page ---------- */
/** Live mode for a market page: whether this market can trade live, the switch, the account and the open sheets. */
export function useLiveMode(m: Market, signer: WalletSigner | null) {
  const where = LIVE.on ? liveVenue(m.id) : null;
  const [live, setLive] = useState(false);
  const { acct, error, reload } = useLiveAccount(signer?.publicKey, live && !!where);
  const [tx, setTx] = useState<Tx | null>(null);
  const [order, setOrder] = useState<Side | null>(null);
  return { available: !!where, venue: where?.venue ?? 'phoenix' as Venue, symbol: where?.symbol ?? m.symbol, live: live && !!where, setLive, acct, error, reload, tx, setTx, order, setOrder, signer };
}
export type LiveMode = ReturnType<typeof useLiveMode>;

/** The live panel for the page body. */
export function LiveBody({ lv, m }: { lv: LiveMode; m: Market }) {
  return <LivePanel m={m} venue={lv.venue} symbol={lv.symbol} acct={lv.acct} error={lv.error} signer={lv.signer} onTx={lv.setTx} onTrade={lv.setOrder} />;
}

/** The live sheets, rendered once at the end of the page. */
export function LiveLayer({ lv, m, price }: { lv: LiveMode; m: Market; price?: number }) {
  if (!lv.available) return null;
  return (
    <>
      <LiveOrderSheet open={lv.order !== null} side={lv.order ?? 'long'} onClose={() => lv.setOrder(null)} m={m} venue={lv.venue} symbol={lv.symbol}
        acct={lv.acct} price={price} owner={lv.signer?.publicKey} onTx={lv.setTx} />
      <TxSheet t={lv.tx} signer={lv.signer} onClose={() => lv.setTx(null)} onDone={lv.reload} />
    </>
  );
}
