// A squad war, for anyone (/war/<war address>): no sign-in, read-only, straight from the chain (src/chain/war-view.ts).
// Both squads face to face with their returns and the result, the stake and the window, who enlisted on each side and
// their share of it, every war trade (call, entry and bell price while its record exists), and the war's transaction
// trail with explorer links. Wars played by the e2e test squads say so; nothing here is sample data.
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NET, PublicKey } from '@/chain/client';
import { useProfiles } from '@/chain/social';
import { errText, short } from '@/chain/useChain';
import { WAR_STATUS, accountLink, readWar, txLink, type WarPage, type WarSide, type WarTrade } from '@/chain/war-view';
import { CoinToken } from '@/ui/clash';
import { SectionHead, SquadVersus, Stat, fmtLeft, fmtSigned } from '@/ui/chest';
import { ART, BackBtn, Bone, ErrorLine, LiveDot, Row, SkeletonRows, Txt } from '@/ui/kit';
import { useDeskColumn } from '@/ui/layout';
import { CARD, GOLD, HAIR } from '@/ui/squads/parts';
import { C, FONT, S, fmtUsd } from '@/ui/tokens';

const usd = (u: number) => u / 1e6;
const pct = (bps: number) => `${bps > 0.5 ? '+' : bps < -0.5 ? '−' : ''}${(Math.abs(bps) / 100).toFixed(2)}%`;
const utc = (t: number) => new Date(t * 1000).toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
const hhmmss = (t: number) => new Date(t * 1000).toISOString().slice(11, 19);
const len = (s: number) => (s >= 86_400 ? `${Math.round(s / 86_400)} day${s >= 172_800 ? 's' : ''}` : s >= 3600 ? `${Math.round(s / 3600)} hour${s >= 7200 ? 's' : ''}` : `${Math.round(s / 60)} min`);
const parseKey = (s?: string | string[]) => { try { return s ? new PublicKey(Array.isArray(s) ? s[0] : s) : null; } catch { return null; } };
const open = (url: string) => void Linking.openURL(url);

type Load = { status: 'loading' } | { status: 'error'; error: string } | { status: 'missing' } | { status: 'ready'; data: WarPage };

export default function WarView() {
  const insets = useSafeAreaInsets();
  const col = useDeskColumn(820);
  const { id } = useLocalSearchParams<{ id?: string }>();
  const key = parseKey(id);
  const [s, setS] = useState<Load>({ status: 'loading' });
  const [n, setN] = useState(0);
  const [now, setNow] = useState(() => Date.now() / 1000);
  const profiles = useProfiles();
  const names = profiles.status === 'ready' ? profiles.data : null;
  const nameOf = (k: PublicKey) => names?.get(k.toBase58())?.name ?? short(k.toBase58());

  // a live or declared war moves: re-read it every 10 s; a finished one is read once
  const moving = useRef(true);
  useEffect(() => {
    if (!key) return;
    let alive = true;
    const run = () => readWar(key).then((data) => { if (!alive) return; moving.current = !data || data.status <= 1; setS(data ? { status: 'ready', data } : { status: 'missing' }); })
      .catch((e) => alive && setS((p) => (p.status === 'ready' ? p : { status: 'error', error: `Cannot read this war from ${NET.label}: ${errText(e)}` })));
    run();
    const h = setInterval(() => { if (moving.current) run(); }, 10_000);
    const c = setInterval(() => setNow(Date.now() / 1000), 1000);
    return () => { alive = false; clearInterval(h); clearInterval(c); };
  }, [id, n]); // eslint-disable-line react-hooks/exhaustive-deps

  const w = s.status === 'ready' ? s.data : null;
  const back = () => (router.canGoBack() ? router.back() : router.replace('/war' as Href));
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ ...col, paddingTop: insets.top + 6, paddingHorizontal: S.gutter, paddingBottom: insets.bottom + 48 }}>
        <Row style={{ gap: 10, marginBottom: 14, minHeight: 44 }}>
          <BackBtn onPress={back} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} style={{ ...FONT.semi, fontSize: 19, color: C.ink, letterSpacing: -0.3 }}>Squad war</Text>
            <Txt v="small" lines={1} style={{ fontSize: 11.5 }}>Read from {NET.label} · no sign-in</Txt>
          </View>
          {key ? (
            <Pressable onPress={() => open(accountLink(key.toBase58()))} accessibilityRole="link" hitSlop={6}
              style={({ pressed }) => ({ height: 36, borderRadius: 18, paddingHorizontal: 12, backgroundColor: pressed ? '#22222A' : CARD, justifyContent: 'center' })}>
              <Txt v="small" color={C.ink} style={{ ...FONT.semi }}>Explorer ↗</Txt>
            </Pressable>
          ) : null}
        </Row>

        {!key ? <ErrorLine msg="That isn't a war address." />
          : s.status === 'loading' ? (<View><Bone w="100%" h={300} r={28} /><View style={{ height: 18 }} /><SkeletonRows n={4} square /></View>)
          : s.status === 'error' ? <ErrorLine msg={s.error} onRetry={() => setN((x) => x + 1)} />
          : s.status === 'missing' ? (
            <View style={{ backgroundColor: CARD, borderRadius: 24, padding: 18, alignItems: 'center', gap: 8 }}>
              <Image source={ART.tileWar} style={{ width: 84, height: 84 }} contentFit="contain" />
              <Txt v="label">No war at this address</Txt>
              <Txt v="small" style={{ textAlign: 'center' }}>{NET.label} has no War record at {short(key.toBase58())}. A war whose record was closed after it ended can't be shown.</Txt>
            </View>
          ) : w ? <WarBody w={w} now={now} nameOf={nameOf} /> : null}
      </ScrollView>
    </View>
  );
}

function WarBody({ w, now, nameOf }: { w: WarPage; now: number; nameOf: (k: PublicKey) => string }) {
  const [A, B] = w.sides;
  const live = w.status === 1, settled = w.status === 2;
  const left = Math.max(0, w.endTs - now);
  const legacy = !w.pool;
  const winnerName = w.winner === 1 ? A.name : w.winner === 2 ? B.name : null;
  const test = A.test || B.test;
  const pill = live ? (left ? `Live · ${fmtLeft(left)} left` : 'Final bell · marking') : settled ? (w.winner === 3 ? 'Final · a tie' : `Final · ${winnerName} won`) : WAR_STATUS[w.status] ?? 'War';
  return (
    <>
      {test ? (
        <View style={{ alignSelf: 'flex-start', backgroundColor: 'rgba(255,201,74,0.12)', borderRadius: 9, paddingHorizontal: 9, paddingVertical: 4, marginBottom: 10 }}>
          <Txt v="small" color={GOLD} style={{ ...FONT.semi, fontSize: 11.5 }}>Devnet test war · Clashy's e2e squads · test USDC</Txt>
        </View>
      ) : null}
      {/* the war card: the same look as the squad screen's war card */}
      <Animated.View entering={FadeInDown.springify()} style={{ borderRadius: 28, backgroundColor: '#0E0E13', borderWidth: 1, borderColor: live ? 'rgba(240,70,140,0.45)' : HAIR, padding: 16, overflow: 'hidden' }}>
        <LinearGradient colors={['rgba(240,70,140,0.18)', 'rgba(14,14,19,0)']} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 160 }} />
        <View style={{ alignItems: 'center', marginBottom: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: live ? 'rgba(240,70,140,0.18)' : '#1A1A20', borderRadius: 14, paddingHorizontal: 12, height: 28 }}>
            {live ? <LiveDot color={C.opp} /> : <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: settled ? C.up : GOLD }} />}
            <Txt v="small" color={C.ink} style={{ ...FONT.semi, fontSize: 12 }}>{pill}</Txt>
          </View>
          <Txt v="small" style={{ marginTop: 8, textAlign: 'center' }}>{w.status === 0 ? `Declared ${w.startTs ? utc(w.startTs) : ''} · a ${len(w.duration)} war` : w.startTs ? `${utc(w.startTs)} · ${len(w.duration)}` : `${len(w.duration)} window`}</Txt>
        </View>
        <SquadVersus us={A.crest} them={B.crest} usName={A.name} themName={B.name}
          usScore={A.ret !== null ? pct(A.ret) : undefined} themScore={B.ret !== null ? pct(B.ret) : undefined}
          usSub={A.ret !== null ? (settled ? 'final return' : 'booked return') : undefined} themSub={B.ret !== null ? (settled ? 'final return' : 'booked return') : undefined} />
        {settled ? (
          <View style={{ marginTop: 14, alignItems: 'center' }}>
            <Txt v="label" color={w.winner === 3 ? C.ink : C.up}>{w.winner === 3 ? 'A tie: both sides refunded' : `${winnerName} took the pot`}</Txt>
          </View>
        ) : null}
        <Row style={{ gap: 8, marginTop: 14 }}>
          <Stat k={w.status === 0 ? 'Up to a side' : 'Stake a side'} v={fmtUsd(usd(w.pool && w.pool.stake ? w.pool.stake : w.stake))} />
          <Stat k={w.status === 0 ? 'Pot up to' : 'Pot'} v={fmtUsd(usd(2 * (w.pool && w.pool.stake ? w.pool.stake : w.stake)))} color={GOLD} />
          <Stat k="War trades" v={String(w.trades.length)} />
        </Row>
        <Txt v="small" style={{ textAlign: 'center', marginTop: 12, lineHeight: 18 }}>
          {legacy
            ? 'This war ran before enlisting (round 3): each captain staked from the squad chest, and the pot went to the winner’s chest.'
            : w.status === 0 ? `Declared with up to ${fmtUsd(usd(w.stake))} a side. Only members who enlist stake; the rest of each chest is never at risk.`
            : 'Only members who enlisted staked. They voted the war trades by ticket, two of them backing each, and the best return takes the pot.'}
        </Txt>
      </Animated.View>

      {/* who staked: the tickets, round 3 on */}
      <SectionHead title="Who staked" sub={legacy ? 'From both chests (before enlisting)' : 'Enlisted members and their share of each side'} />
      {legacy ? (
        <View style={{ backgroundColor: CARD, borderRadius: 20, padding: 14 }}>
          <Txt v="small" style={{ lineHeight: 18 }}>No tickets: {fmtUsd(usd(w.stake))} came out of each squad's chest when the war was accepted. War capital: {A.name} {fmtUsd(usd(A.capital))}, {B.name} {fmtUsd(usd(B.capital))}.</Txt>
        </View>
      ) : (
        <Row style={{ gap: 10, alignItems: 'stretch' }}>
          {[A, B].map((side, i) => <Holders key={i} side={side} nameOf={nameOf} />)}
        </Row>
      )}

      {/* the trades */}
      <SectionHead title="War trades" sub={w.trades.length ? 'Fired by each side, oldest first' : undefined} />
      {w.trades.length ? w.trades.map((t, i) => <TradeRow key={`${t.fireSig ?? i}`} t={t} squad={w.sides[t.side].name} />) : (
        <View style={{ backgroundColor: CARD, borderRadius: 20, padding: 14 }}>
          <Txt v="small">{w.status === 0 ? 'Trades open once the rival captain accepts.' : 'No war trade was fired.'}</Txt>
        </View>
      )}
      {w.trades.some((t) => !t.onRecord) ? (
        <Txt v="small" style={{ marginTop: 6, lineHeight: 18 }}>Trades without prices: their records were closed after the war (their rent went back), so each is rebuilt from its transactions: the call from its propose transaction, the squad and coin from the one that fired it. Tap a row for the transaction.</Txt>
      ) : null}

      {/* result */}
      {settled ? (
        <>
          <SectionHead title="Result" />
          <View style={{ backgroundColor: CARD, borderRadius: 20, padding: 14, gap: 6 }}>
            {[A, B].map((side, i) => (
              <Row key={i} style={{ justifyContent: 'space-between', gap: 8 }}>
                <Txt v="label" lines={1} style={{ flex: 1, minWidth: 0 }}>{side.name}{(w.winner === i + 1) ? ' · winner' : ''}</Txt>
                <Txt v="label" color={(side.ret ?? 0) >= 0 ? C.up : C.down} style={{ fontVariant: ['tabular-nums'] }}>{side.ret !== null ? pct(side.ret) : '—'}</Txt>
                {side.payout !== null ? <Txt v="small" style={{ fontVariant: ['tabular-nums'], minWidth: 74, textAlign: 'right' }}>pays {fmtUsd(usd(side.payout))}</Txt> : null}
              </Row>
            ))}
            <Txt v="small" style={{ lineHeight: 18 }}>Return = the side's booked trade P&L ÷ its war capital (its chest when the war started), recorded on chain at settlement.</Txt>
          </View>
        </>
      ) : null}

      {/* the trail */}
      <SectionHead title="On chain" sub={`${w.trail.length} transaction${w.trail.length === 1 ? '' : 's'} · tap for the explorer`} />
      <View style={{ backgroundColor: CARD, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4 }}>
        {w.trail.map((st, i) => (
          <Pressable key={`${st.sig}-${i}`} onPress={() => open(txLink(st.sig))} accessibilityRole="link"
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, borderBottomWidth: i < w.trail.length - 1 ? 1 : 0, borderBottomColor: HAIR, opacity: pressed ? 0.6 : 1 })}>
            <Txt v="small" style={{ fontVariant: ['tabular-nums'], fontSize: 12, width: 64 }}>{hhmmss(st.at)}</Txt>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Txt v="small" color={C.ink} lines={2} style={{ ...FONT.semi }}>{st.what}{st.side !== null && !/declared|accepted|settled|voided|record/i.test(st.what) ? ` · ${w.sides[st.side].name}` : ''}</Txt>
            </View>
            <Txt v="small" style={{ fontSize: 11.5 }}>{short(st.sig)} ↗</Txt>
          </Pressable>
        ))}
        {!w.trail.length ? <Txt v="small" style={{ paddingVertical: 12 }}>No transactions found for this war.</Txt> : null}
      </View>
    </>
  );
}

function Holders({ side, nameOf }: { side: WarSide; nameOf: (k: PublicKey) => string }) {
  const total = side.enlisted ?? 0;
  return (
    <View style={{ flex: 1, minWidth: 0, backgroundColor: CARD, borderRadius: 20, padding: 12, gap: 6 }}>
      <Txt v="label" lines={1} style={{ fontSize: 14 }}>{side.name}</Txt>
      <Txt v="small" style={{ fontSize: 11.5 }}>{fmtUsd(usd(total))} enlisted · {side.holders.length} member{side.holders.length === 1 ? '' : 's'}</Txt>
      {side.holders.length ? side.holders.slice(0, 8).map((h) => (
        <Row key={h.wallet.toBase58()} style={{ gap: 6, justifyContent: 'space-between' }}>
          <Txt v="small" lines={1} color={C.ink} style={{ flex: 1, minWidth: 0, fontSize: 12.5 }}>{nameOf(h.wallet)}</Txt>
          <Txt v="small" style={{ fontSize: 12.5, fontVariant: ['tabular-nums'] }}>{total ? `${Math.round((h.amount * 100) / total)}%` : '—'}</Txt>
        </Row>
      )) : <Txt v="small" style={{ fontSize: 12 }}>{total ? 'Tickets claimed after the war' : 'Nobody yet'}</Txt>}
      {side.holders.length > 8 ? <Txt v="small" style={{ fontSize: 11 }}>+{side.holders.length - 8} more</Txt> : null}
    </View>
  );
}

function TradeRow({ t, squad }: { t: WarTrade; squad: string }) {
  const up = t.dir === 1;
  const pending = t.open === true && t.entry === null;
  return (
    <Pressable onPress={() => (t.fireSig ? open(txLink(t.fireSig)) : undefined)} disabled={!t.fireSig} accessibilityRole="link"
      style={({ pressed }) => ({ backgroundColor: CARD, borderRadius: 20, padding: 12, marginBottom: 8, opacity: pressed ? 0.8 : 1 })}>
      <Row style={{ gap: 12, alignItems: 'flex-start' }}>
        <CoinToken sym={t.coin} size={40} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Row style={{ gap: 8 }}>
            <Txt v="label" lines={1} color={t.dir === null ? C.ink : up ? C.up : C.down} style={{ flex: 1, minWidth: 0 }}>
              {t.dir === null ? t.coin : `${up ? '▲ Long' : '▼ Short'} ${t.coin}`}{t.lev ? ` ${t.lev}×` : ''}
            </Txt>
            {t.pnl !== null ? <Txt v="label" color={t.pnl > 0 ? C.up : t.pnl < 0 ? C.down : C.ink} style={{ fontVariant: ['tabular-nums'] }}>{fmtSigned(usd(t.pnl))}</Txt> : null}
            {pending ? <Tagish text="PENDING" color={GOLD} bg="rgba(255,201,74,0.14)" /> : t.open ? <Tagish text="LIVE" color={C.up} bg={C.upBg} /> : <Tagish text="Closed" color={C.muted} bg={C.s2} />}
          </Row>
          <Txt v="small" lines={1} style={{ marginTop: 2 }}>{squad}{t.sizeBps ? ` · ${t.sizeBps / 100}% of capital` : ''}</Txt>
          <Txt v="small" lines={1} style={{ marginTop: 1, fontVariant: ['tabular-nums'] }}>{t.firedAt ? hhmmss(t.firedAt) : '…'}{t.closedAt ? ` → ${hhmmss(t.closedAt)}` : ''} UTC{t.fireSig ? ' ↗' : ''}</Txt>
          {t.onRecord ? (
            <Txt v="small" lines={1} style={{ marginTop: 1, fontVariant: ['tabular-nums'] }}>
              {t.notional !== null ? `${fmtUsd(usd(t.notional))} · ` : ''}{t.entry !== null ? `entry ${fmtUsd(t.entry)}` : 'entry at the next price'}{t.exit !== null ? ` → ${t.open ? '' : 'bell '}${fmtUsd(t.exit)}` : ''}
            </Txt>
          ) : null}
        </View>
      </Row>
    </Pressable>
  );
}

const Tagish = ({ text, color, bg }: { text: string; color: string; bg: string }) => (
  <View style={{ borderRadius: 9, paddingHorizontal: 8, height: 24, justifyContent: 'center', backgroundColor: bg }}>
    <Txt v="small" color={color} style={{ ...FONT.bold, fontSize: 11, letterSpacing: 0.3 }}>{text}</Txt>
  </View>
);
