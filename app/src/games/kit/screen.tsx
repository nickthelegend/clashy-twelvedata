import { useEffect, useState } from 'react';
// The game screens' building blocks (Nov 21, lifted out of the Games page and the game screen): the hot card and the
// grid card, badges, the practice balance pill, category chips, the "jump back in" chip, a game's hero, the
// market-closed banner, the How to play sheet and the result card with its receipt. A new games screen (a weekly cup,
// a squad games page) is put together from these.
import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { Pressable, ScrollView, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeInDown, FadeOut, ZoomIn, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import type { GameRun } from '@/chain/practice';
import { Row, Txt } from '@/ui/kit';
import { Sheet } from '@/ui/sheet';
import { C, FONT } from '@/ui/tokens';
import { artOf } from '../art';
import { POOLS, poolOf, type PoolKey } from '../feed';
import { CATEGORIES, type Category, type GameDef } from '../types';
import type { Line } from './api';
import { lengthOf, usd } from './format';
import { GS, GT } from './tokens';
import { Sprite } from '@/ui/sprite';
import { CountUp, FX } from '@/ui/fx';
import { winStreak } from './streak';
import { useWallet } from '@/chain/walletCore';
import { countInviteOpen, myRef } from '@/data/growth';
import { practiceLink, shareUrl } from '@/ui/challenge';
export { winStreak };

/** Who you play against, as a card says it. */
export const vsLabel = (g: Pick<GameDef, 'vs'>, short = false) => (g.vs === 'bot' ? (short ? 'vs Bot' : 'vs Clashy Bot') : g.vs === 'bots' ? (short ? '7 bots' : 'vs 7 bots') : 'Solo');
export const catLabel = (c: Category) => CATEGORIES.find((x) => x.key === c)?.label ?? '';
export const openGame = (g: Pick<GameDef, 'id'>) => router.push(`/games/${g.id}` as Href);

/* ---------- cards ---------- */
/** "HOT", "NEW", "TOP": a small solid badge. */
export function Badge({ text }: { text: string }) {
  const color = text === 'Hot' ? GT.hot : text === 'New' ? C.brand : '#FFD60A';
  return (
    <View style={{ alignSelf: 'flex-start', backgroundColor: color, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 }}>
      <Text style={{ ...FONT.bold, fontSize: 10.5, letterSpacing: 0.5, color: GT.onTint }}>{text.toUpperCase()}</Text>
    </View>
  );
}

/** A small info chip (length, vs, category, your record). */
export function InfoChip({ text, color = C.ink, size = 12 }: { text: string; color?: string; size?: number }) {
  return (
    <View style={{ backgroundColor: GT.chip, borderRadius: GS.radius.chip, paddingHorizontal: 9, paddingVertical: 4 }}>
      <Txt v="small" color={color} style={{ ...FONT.semi, fontSize: size, fontVariant: ['tabular-nums'] }}>{text}</Txt>
    </View>
  );
}

/** The big card of the Hot carousel: art, badge, name, hook, length and opponent. */
export function HotCard({ g, i = 0, w, onPress = () => openGame(g) }: { g: GameDef; i?: number; w: number; onPress?: () => void }) {
  return (
    <Animated.View entering={FadeInDown.delay(i * 50).duration(320)}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${g.name}. ${g.hook}`}
        style={({ pressed }) => ({ width: w, height: 184, borderRadius: GS.radius.hero, overflow: 'hidden', backgroundColor: GT.hero, borderWidth: 1.5, borderColor: `${g.tint}55`, padding: 16, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
        <Image source={artOf(g)} style={{ position: 'absolute', right: 8, top: 10, width: 92, height: 92 }} contentFit="contain" />
        <Badge text={g.badge ?? 'Hot'} />
        <View style={{ flex: 1 }} />
        <Text numberOfLines={1} style={{ ...FONT.displayB, fontSize: 26, letterSpacing: -0.8, color: g.tint }}>{g.name}</Text>
        <Txt v="small" color={GT.sub} lines={2} style={{ ...FONT.semi, lineHeight: 17 }}>{g.hook}</Txt>
        <Txt v="small" style={{ marginTop: 3 }}>{lengthOf(g)} · {vsLabel(g)}</Txt>
      </Pressable>
    </Animated.View>
  );
}

/** A game in the grid: art, badge, name in its colour, two lines of hook, length and opponent. */
export function GameCard({ g, w, onPress = () => openGame(g) }: { g: GameDef; w: number; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${g.name}. ${g.hook}`}
      style={({ pressed }) => ({ width: w, minHeight: 196, borderRadius: GS.radius.card, overflow: 'hidden', backgroundColor: pressed ? GT.panelPressed : GT.panel, borderWidth: 1, borderColor: `${g.tint}26`, padding: 12, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Image source={artOf(g)} style={{ width: 64, height: 64 }} contentFit="contain" />
        {g.badge ? <Badge text={g.badge} /> : null}
      </Row>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ ...FONT.bold, fontSize: 18, letterSpacing: -0.4, color: g.tint, marginTop: 8 }}>{g.name}</Text>
      <Txt v="small" color={GT.subCard} lines={2} style={{ marginTop: 2, lineHeight: 17, minHeight: 34 }}>{g.hook}</Txt>
      <View style={{ flex: 1 }} />
      <Row style={{ gap: 5, marginTop: 8, overflow: 'hidden' }}>
        <View style={{ backgroundColor: GT.chip, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3 }}><Txt v="small" lines={1} color={C.ink} style={{ fontSize: 11, ...FONT.semi }}>{lengthOf(g)}</Txt></View>
        <View style={{ backgroundColor: GT.chip, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3 }}><Txt v="small" color={C.muted} style={{ fontSize: 11, ...FONT.semi }}>{vsLabel(g, true)}</Txt></View>
      </Row>
    </Pressable>
  );
}

/** A round chip with the art and the name ("Jump back in"). */
export function GameChip({ g, onPress = () => openGame(g) }: { g: GameDef; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={g.name}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, height: 48, paddingLeft: 6, paddingRight: 14, borderRadius: 24, backgroundColor: pressed ? '#1C1C24' : '#14141A' })}>
      <Image source={artOf(g)} style={{ width: 36, height: 36 }} contentFit="contain" />
      <Txt v="label" color={g.tint} style={{ fontSize: 14 }}>{g.name}</Txt>
    </Pressable>
  );
}

/** The practice balance pill (opens the Practice screen). */
export function BalancePill({ balance, onPress = () => router.push('/practice' as Href) }: { balance: number | null; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="Practice balance"
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: C.s2, borderRadius: 20, paddingHorizontal: 14, height: 38, transform: [{ scale: pressed ? 0.96 : 1 }] })}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.brand }} />
      <Txt v="label" style={{ fontVariant: ['tabular-nums'] }}>{balance === null ? '…' : usd(balance)}</Txt>
      <Txt v="small">practice</Txt>
    </Pressable>
  );
}

/** Category chips with counts; the selected one is white. */
export function CategoryChips<K extends string>({ items, value, onChange }: { items: { key: K; label: string; n?: number }[]; value: K; onChange: (k: K) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      {items.map((c) => {
        const on = c.key === value;
        return (
          <Pressable key={c.key} onPress={() => onChange(c.key)} accessibilityRole="tab" accessibilityState={{ selected: on }}
            style={({ pressed }) => ({ height: 40, paddingHorizontal: 16, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: on ? C.ink : pressed ? '#1C1C24' : '#15151B' })}>
            <Txt v="label" color={on ? '#000' : C.ink} style={{ fontSize: 14 }}>{c.label}</Txt>
            {c.n !== undefined ? <Txt v="small" color={on ? '#444' : C.dim} style={{ fontSize: 12, ...FONT.semi }}>{c.n}</Txt> : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/* ---------- one game ---------- */
/** A game's hero: art, name, hook, then chips (length, opponent, category and your record). */
export function GameHero({ def, record }: { def: GameDef; record?: { wins: number; played: number; net: number } }) {
  // a friend's game link (?ref=): count the open once per device
  useEffect(() => { countInviteOpen(); }, []);
  return (
    <Animated.View entering={FadeInDown.duration(320)} style={{ borderRadius: GS.radius.hero, overflow: 'hidden', backgroundColor: GT.hero, borderWidth: 1.5, borderColor: `${def.tint}44`, padding: 16 }}>
      <Row style={{ gap: 14, alignItems: 'center' }}>
        <Image source={artOf(def)} style={{ width: 84, height: 84 }} contentFit="contain" />
        <View style={{ flex: 1, minWidth: 0 }}>
          {/* web ignores adjustsFontSizeToFit, so long names step down a size instead of being cut off */}
          <Text numberOfLines={1} adjustsFontSizeToFit style={{ ...FONT.displayB, fontSize: def.name.length > 14 ? 26 : 32, letterSpacing: -1, color: def.tint, lineHeight: 38 }}>{def.name}</Text>
          <Txt v="small" color={GT.sub} style={{ ...FONT.semi, fontSize: 14, lineHeight: 19, marginTop: 2 }}>{def.hook}</Txt>
        </View>
      </Row>
      <Row style={{ gap: 6, marginTop: 12, flexWrap: 'wrap' }}>
        {[lengthOf(def), vsLabel(def), catLabel(def.cat)].map((t) => <InfoChip key={t} text={t} />)}
        {record?.played ? <InfoChip text={`${record.wins}/${record.played} won · ${record.net >= 0 ? '+' : '−'}${usd(Math.abs(record.net))}`} color={record.net >= 0 ? C.up : C.down} /> : null}
      </Row>
    </Animated.View>
  );
}

/** Whether the US stock market is open now (9:30–16:00 New York time, Monday to Friday; holidays not counted). */
export function usMarketOpen(now = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(now);
    const get = (t: string) => parts.find((x) => x.type === t)?.value ?? '';
    const day = get('weekday'), mins = Number(get('hour')) % 24 * 60 + Number(get('minute'));
    return !['Sat', 'Sun'].includes(day) && mins >= 570 && mins < 960;
  } catch { return true; }
}
const STOCKY = new Set<string>([...POOLS.stocks, ...POOLS.indexes]);
/** Mostly US stocks: they barely move outside market hours. */
export const isStocky = (def: Pick<GameDef, 'pool'>) => {
  const pool = poolOf(def.pool as PoolKey | readonly string[]);
  return pool.filter((x) => STOCKY.has(x)).length > pool.length / 2;
};

/** A yellow banner line (the US market is closed…). */
export function WarnBanner({ text }: { text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: GT.warnBg, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 10 }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: GT.warn }} />
      <Txt v="small" color={GT.warnInk} style={{ flex: 1, lineHeight: 18 }}>{text}</Txt>
    </View>
  );
}
/** Shown on stock games while the US market is closed. */
export function MarketClosedBanner({ def, style }: { def: Pick<GameDef, 'pool'>; style?: StyleProp<ViewStyle> }) {
  if (!isStocky(def) || usMarketOpen()) return null;
  return <View style={style}><WarnBanner text="US market closed · opens 9:30 ET" /></View>;
}

/** How to play: the three numbered lines from the catalog and who you're up against. */
export function RulesSheet({ def, open, onClose }: { def: GameDef; open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title={def.name} sub={def.hook}>
      <View style={{ gap: 12, paddingBottom: 8 }}>
        {def.how.map((line, i) => (
          <Row key={i} style={{ gap: 12, alignItems: 'flex-start' }}>
            <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: `${def.tint}2E`, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ ...FONT.bold, fontSize: 13, color: def.tint }}>{i + 1}</Text>
            </View>
            <Txt v="body" style={{ flex: 1, lineHeight: 22 }}>{line}</Txt>
          </Row>
        ))}
        <Txt v="small" style={{ marginTop: 4, lineHeight: 18 }}>Practice money · live prices{def.vs === 'bot' ? ' · bot picks at random' : def.vs === 'bots' ? ' · bots call at random' : ''}</Txt>
      </View>
    </Sheet>
  );
}

/** Coins fly out behind the mascot on a win (off under reduce motion). */
function CoinPop() {
  const reduce = useReducedMotion();
  const o = useSharedValue(0), k = useSharedValue(0.4);
  useEffect(() => {
    if (reduce) return;
    o.value = withSequence(withTiming(1, { duration: 160 }), withDelay(900, withTiming(0, { duration: 600 })));
    k.value = withTiming(1.25, { duration: 900 });
  }, [o, k, reduce]);
  const st = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ scale: k.value }] }));
  if (reduce) return null;
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', right: -10, top: -18 }, st]}><Image source={FX.coins} style={{ width: 150, height: 140 }} contentFit="contain" /></Animated.View>;
}

/** The end of a round: YOU WON / LOST / PUSH, the P&L counting up, the win streak, the verdict, the receipt of real
 *  prices, and what's next. */
export function ResultCard({ run, verdict, tint, onAgain, onMore = () => router.push('/games' as Href), streak }: { run: GameRun; verdict: string; tint: string; onAgain: () => void; onMore?: () => void; streak?: { now: number; ended: number } }) {
  const won = run.result === 'won', lost = run.result === 'lost';
  const color = won ? C.up : lost ? C.down : C.muted;
  const amount = Math.abs(run.pnl ?? 0);
  const big = (v: number) => (won ? `+${usd(v)}` : lost ? `−${usd(v)}` : 'Stake back');
  const hot = won && (streak?.now ?? 0) >= 2;
  const broke = lost && (streak?.ended ?? 0) >= 2;
  // The big number says what happened; the round's numbers open on a tap.
  const [open, setOpen] = useState(false);
  // Share: a practice card for this game (clashy.fun/p/game-<id>-<result>) with the player's code (wallet start or guest)
  const w = useWallet();
  const [shareNote, setShareNote] = useState<string>();
  const share = async () => {
    const ref = await myRef(w.signer?.publicKey.toBase58().slice(0, 8));
    const r = won ? 'won' : lost ? 'lost' : 'tie';
    const pct = run.stake > 0 ? ((run.pnl ?? 0) / run.stake) * 100 : undefined;
    const text = won ? `I won ${run.name} on Clashy (${big(amount)} practice money). Your turn, free ⚔️` : `${run.name} on Clashy: think you read it better? Free practice, no sign-in ⚔️`;
    const how = await shareUrl(practiceLink(ref, { slug: `game-${run.gameId}-${r}`, pct, name: run.name }), text);
    setShareNote(how === 'copied' ? 'Link copied · send it to a friend' : how === 'shared' ? 'Sent · your friend plays free' : undefined);
  };
  return (
    <Animated.View entering={ZoomIn.springify().damping(14)} style={{ marginTop: 18, borderRadius: GS.radius.hero, backgroundColor: GT.result, borderWidth: 1.5, borderColor: `${color}66`, padding: 18 }}>
      {won ? <CoinPop /> : null}
      <Sprite name={won ? ((run.payout ?? 0) >= 3 * run.stake ? 'bo-trophy' : 'bo-win') : lost ? 'bo-lose' : run.result === 'push' ? 'bo-shrug' : 'bo-idle'} size={92} style={{ position: 'absolute', right: 14, top: 10 }} />
      <Txt v="small" color={color} style={{ ...FONT.bold, letterSpacing: 1.2 }}>{won ? 'YOU WON' : lost ? 'YOU LOST' : run.result === 'push' ? 'PUSH' : 'NO RESULT'}</Txt>
      {won || lost
        ? <CountUp to={amount} ms={won ? 900 : 500} format={big} style={{ ...FONT.displayB, fontSize: 46, letterSpacing: -1.6, color, marginTop: 2, fontVariant: ['tabular-nums'] }} />
        : <Text style={{ ...FONT.displayB, fontSize: 46, letterSpacing: -1.6, color, marginTop: 2, fontVariant: ['tabular-nums'] }}>{big(0)}</Text>}
      <Txt v="body" color={C.ink} style={{ marginTop: 2, marginRight: 96 }}>{verdict}</Txt>
      {hot || broke ? (
        <Animated.View entering={ZoomIn.delay(500).springify().damping(10)} exiting={FadeOut} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 10, paddingLeft: 4, paddingRight: 12, height: 32, borderRadius: 16, backgroundColor: hot ? 'rgba(255,159,10,0.16)' : C.s2 }}>
          <Image source={hot ? FX.fire : FX.heartBroken} style={{ width: 26, height: 26 }} contentFit="contain" />
          <Txt v="small" color={hot ? '#FFB340' : C.muted} style={{ ...FONT.bold }}>{hot ? `${streak!.now} wins in a row` : `${streak!.ended}-win streak over`}</Txt>
        </Animated.View>
      ) : null}
      {run.lines?.length ? (
        <Pressable onPress={() => setOpen((o) => !o)} accessibilityRole="button" hitSlop={6} style={{ marginTop: 10, alignSelf: 'flex-start', minHeight: 28, justifyContent: 'center' }}>
          <Txt v="small" color={C.brandSoft}>{open ? 'Hide the round' : 'See the round ›'}</Txt>
        </Pressable>
      ) : null}
      {open && run.lines?.length ? (
        <View style={{ marginTop: 6, borderTopWidth: 1, borderTopColor: GT.hair, paddingTop: 10, gap: 7 }}>
          {[...run.lines, ['Stake', usd(run.stake)] as Line, ['Paid out', usd(run.payout ?? 0)] as Line].map(([k, v]) => (
            <Row key={k} style={{ justifyContent: 'space-between', gap: 12 }}>
              <Txt v="small">{k}</Txt>
              <Txt v="small" color={C.ink} lines={1} style={{ ...FONT.semi, flexShrink: 1, textAlign: 'right', fontVariant: ['tabular-nums'] }}>{v}</Txt>
            </Row>
          ))}
        </View>
      ) : null}
      <Row style={{ gap: 10, marginTop: 16 }}>
        <Pressable onPress={onMore} accessibilityRole="button" style={({ pressed }) => ({ flex: 1, height: GS.h.result, borderRadius: 26, backgroundColor: pressed ? GT.pressed : C.s2, alignItems: 'center', justifyContent: 'center' })}>
          <Txt v="label" color={C.ink}>More games</Txt>
        </Pressable>
        <Pressable onPress={onAgain} accessibilityRole="button" style={({ pressed }) => ({ flex: 1.3, height: GS.h.result, borderRadius: 26, backgroundColor: tint, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
          <Txt v="label" color={GT.onTint} style={{ ...FONT.bold }}>Play again</Txt>
        </Pressable>
      </Row>
      {run.result === 'won' || run.result === 'lost' || run.result === 'push' ? (
        <Pressable onPress={share} accessibilityRole="button" hitSlop={6} style={{ marginTop: 10, alignSelf: 'center', minHeight: 36, justifyContent: 'center', paddingHorizontal: 12 }}>
          <Txt v="label" color={C.brandSoft}>{shareNote ?? (won ? 'Share this win ›' : 'Challenge a friend ›')}</Txt>
        </Pressable>
      ) : null}
    </Animated.View>
  );
}
