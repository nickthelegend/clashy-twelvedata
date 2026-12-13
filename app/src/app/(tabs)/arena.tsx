// Play: the PvP modes first, practice last. The 1v1 Clash is the hero, then the perps clash (each side's own perps
// order on Phoenix's live book, practice today), the squad war (squad chest vs squad chest, calls voted by the members),
// then Royale, the USDC duel showcase and the Weekly Cup, then what is happening on chain
// right now (clashes live on the rollup, top players, results). Practice (vs the bot, and every practice game) closes it.
import type React from 'react';
import { router, type Href } from 'expo-router';
import { Image } from 'expo-image';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COIN_SYMBOLS } from '@/chain/client';
import { useChain } from '@/chain/useChain';
import { useFeed, useLeaderboardOnchain, useLiveCounts, type FeedDuel } from '@/chain/reads';
import { ago, isTestAccount, useProfiles, useRakeBps, winnerTakes, type Profile } from '@/chain/social';
import { Stagger } from '@/ui/motion';
import { ClayLoop } from '@/ui/clay';
import { WarScene } from '@/ui/lottie';
import { CoinToken } from '@/ui/clash';
import { ProfileAvatar } from '@/ui/feed';
import { BotPic } from '@/ui/practice-kit';
import { ART, ErrorLine, LiveDot, Row, SkeletonRows, Txt } from '@/ui/kit';
import { C, F, FONT, S } from '@/ui/tokens';
import { stakeAmt, usdcAmt } from '@/ui/money-copy';
import { TourScroll, TourTarget, useTourScroll } from '@/tour';
import { ENGINE_ART } from '@/games/art';
import { isQuiz } from '@/games/types';
import { GameCard } from '@/games/kit';
import { GAMES } from '@/games/catalog';

/** Monday 00:00 UTC of the current week (the Weekly Cup resets then). */
const cupLeft = () => {
  const now = Date.now() / 1000;
  const d = Math.floor(now / 86_400);
  const end = (d - ((d + 3) % 7)) * 86_400 + 7 * 86_400;
  const left = Math.max(0, end - now);
  const days = Math.floor(left / 86_400), hrs = Math.floor((left % 86_400) / 3600);
  return days ? `${days}d ${hrs}h` : `${hrs}h ${Math.floor((left % 3600) / 60)}m`;
};

const go = (to: string) => () => router.push(to as Href);

function Head({ title, right, onRight }: { title: string; right?: string; onRight?: () => void }) {
  return (
    <Row style={{ justifyContent: 'space-between', marginTop: 26, marginBottom: 12 }}>
      <Text style={{ ...FONT.semi, fontSize: 19, letterSpacing: -0.3, color: C.ink }}>{title}</Text>
      {right ? <Pressable onPress={onRight} hitSlop={10}><Txt v="small" color={C.brandSoft} style={{ ...FONT.semi }}>{right} ›</Txt></Pressable> : null}
    </Row>
  );
}

/** A versus row for a clash: both faces, the coin, the stake and how it ended (or that it is live). */
function VersusRow({ d, names, live }: { d: FeedDuel; names: Map<string, Profile>; live?: boolean }) {
  const a = names.get(d.creator.toBase58()), b = names.get(d.joiner.toBase58());
  const sym = COIN_SYMBOLS[d.coin] ?? 'SOL';
  const won = d.winner === 1 ? a : d.winner === 2 ? b : null;
  const rake = useRakeBps();
  const pot = rake.status === 'ready' ? winnerTakes(d.stake, rake.data) : null;
  return (
    <Pressable onPress={() => router.push(`/match/${d.key.toBase58()}` as Href)}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#111116', borderRadius: 20, padding: 12, marginBottom: 8, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
      <View style={{ width: 74, height: 46 }}>
        <View style={{ position: 'absolute', left: 0, top: 0, borderRadius: 24, borderWidth: 2, borderColor: d.winner === 1 ? C.up : '#111116' }}><ProfileAvatar p={a} size={42} /></View>
        <View style={{ position: 'absolute', left: 30, top: 0, borderRadius: 24, borderWidth: 2, borderColor: d.winner === 2 ? C.up : '#111116' }}><ProfileAvatar p={b} size={42} /></View>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt v="label" lines={1}><Txt v="label" color={d.winner === 1 ? C.up : C.ink}>{a?.name ?? 'someone'}</Txt> <Txt v="small" color={C.dim}>vs</Txt> <Txt v="label" color={d.winner === 2 ? C.up : C.ink}>{b?.name ?? 'someone'}</Txt></Txt>
        <Row style={{ gap: 6, marginTop: 3 }}>
          {live ? <><LiveDot /><Txt v="small" color={C.down} style={{ ...FONT.semi }}>LIVE</Txt></> : <Txt v="small">{ago(d.ts)}</Txt>}
          <Txt v="small">· {usdcAmt(d.stake)} each</Txt>
        </Row>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        <CoinToken sym={sym} size={30} />
        {live ? null : won ? <Txt v="small" color={C.up} style={{ ...FONT.bold }}>{pot === null ? '…' : `+${usdcAmt(pot - d.stake)}`}</Txt> : <Txt v="small">Tie</Txt>}
      </View>
    </Pressable>
  );
}

export default function Play() {
  const insets = useSafeAreaInsets();
  const chain = useChain();
  const counts = useLiveCounts();
  const feed = useFeed();
  const profiles = useProfiles();
  const board = useLeaderboardOnchain();
  const names = profiles.status === 'ready' ? profiles.data : new Map<string, Profile>();
  const waiting = counts.status === 'ready' ? counts.data.openDuels : null;
  const real = (d: FeedDuel) => !isTestAccount(names.get(d.creator.toBase58())) && !isTestAccount(names.get(d.joiner.toBase58()));
  const live = feed.status === 'ready' ? feed.data.live.filter(real) : [];
  const settled = feed.status === 'ready' ? feed.data.settled.filter((d) => real(d) && d.ts > 0).slice(0, 6) : [];
  const ts = useTourScroll<React.ComponentRef<typeof ScrollView>>();
  const ws = chain.wallet.status;
  const guest = ws === 'out' || ws === 'setup' || ws === 'error';
  const top = board.status === 'ready' ? board.data.filter((p) => names.has(p.owner.toBase58()) && !isTestAccount(names.get(p.owner.toBase58()))).slice(0, 3) : [];

  return (
    <ScrollView ref={ts.ref} onScroll={ts.onScroll} scrollEventThrottle={16} style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: insets.top + 10, paddingHorizontal: S.gutter, paddingBottom: insets.bottom + 148, maxWidth: 1080, width: '100%', alignSelf: 'center' }}>
      <TourScroll value={ts.scroller}>
      <Stagger>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt v="title">Play</Txt>
        <TourTarget id="arena-wallet">
        <Pressable onPress={go('/wallet')} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: C.s2, borderRadius: 20, paddingHorizontal: 14, height: 38, transform: [{ scale: pressed ? 0.96 : 1 }] })}>
          {/* signed in: the wallet's USDC; a guest has no wallet yet, so the pill says how to get one */}
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: guest ? C.dim : C.up }} />
          <Txt v="label">{guest ? 'Sign in' : chain.bal == null ? '…' : usdcAmt(chain.bal)}</Txt>
        </Pressable>
        </TourTarget>
      </Row>

      {/* the hero: Clash */}
      <Animated.View entering={FadeInDown.duration(380)}>
        <TourTarget id="arena-clash">
        <Pressable onPress={go('/clash')} style={({ pressed }) => ({ marginTop: 16, borderRadius: 30, overflow: 'hidden', backgroundColor: '#14101C', borderWidth: 1.5, borderColor: '#3A2340', transform: [{ scale: pressed ? 0.985 : 1 }] })}>
          <View style={{ position: 'absolute', right: 6, top: 10 }}><ClayLoop name="duel" size={118} blend /></View>
          <View style={{ padding: 18, paddingBottom: 0 }}>
            <View>
              <Row style={{ gap: 6 }}>
                {waiting ? <><LiveDot /><Txt v="small" color={C.down} style={{ ...FONT.bold, letterSpacing: 0.6 }}>{waiting} WAITING</Txt></> : <Txt v="small" style={{ ...FONT.bold, letterSpacing: 0.6 }}>1 V 1</Txt>}
              </Row>
              <Text numberOfLines={1} style={{ ...FONT.bold, fontSize: 42, letterSpacing: -1.4, color: '#fff', marginTop: 4, lineHeight: 60 }}>Clash</Text>
              <Txt v="small" color="#C9C3D6" style={{ marginTop: 6, lineHeight: 18, maxWidth: 230 }}>From {stakeAmt(5)} · best call wins</Txt>
            </View>
          </View>
          <View style={{ margin: 14, marginTop: 14, height: 56, borderRadius: 18, backgroundColor: C.opp, alignItems: 'center', justifyContent: 'center', shadowColor: C.opp, shadowOpacity: 0.5, shadowRadius: 18 }}>
            <Text style={{ ...FONT.semi, fontSize: 19, letterSpacing: -0.3, color: '#fff' }}>Find a rival</Text>
          </View>
        </Pressable>
        </TourTarget>
      </Animated.View>

      {/* the perps clash: the pitched model (each side trades its own perps order), playable in practice today */}
      <Animated.View entering={FadeInDown.delay(30).duration(380)}>
        <TourTarget id="arena-own">
        <Pressable onPress={go('/practice/own')} accessibilityRole="button" accessibilityLabel="Perps clash, practice. You and Clashy Bot or a friend each open your own perps order on Phoenix's live order book; best return on size in 60 seconds wins."
          style={({ pressed }) => ({ marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 24, padding: 12, backgroundColor: '#160F1C', borderWidth: 1, borderColor: '#3A2340', transform: [{ scale: pressed ? 0.98 : 1 }] })}>
          <Row style={{ width: 64, justifyContent: 'center' }}><Image source={ART.logoSOL} style={{ width: 36, height: 36 }} /><Image source={ART.logoBTC} style={{ width: 36, height: 36, marginLeft: -12 }} /></Row>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} style={{ ...FONT.semi, fontSize: 21, color: '#FF9ACB' }}>Perps clash</Text>
            <Txt v="small" color="#D6C3CE" lines={2}>Practice · your own order vs a bot or a friend</Txt>
          </View>
          <Txt v="label" color="#FF9ACB">›</Txt>
        </Pressable>
        </TourTarget>
      </Animated.View>

      {/* the squad war: squad vs squad; only members who enlist stake */}
      <Animated.View entering={FadeInDown.delay(60).duration(380)}>
        <TourTarget id="arena-war">
          <Pressable onPress={go('/clans')} accessibilityRole="button" accessibilityLabel="Squad war. Members who enlist stake up to 5 dollars a side, vote each war trade by ticket with two of them backing it, and the better return takes the pot."
            style={({ pressed }) => ({ marginTop: 10, borderRadius: 30, overflow: 'hidden', backgroundColor: '#0F1020', borderWidth: 1.5, borderColor: '#2A2F55', transform: [{ scale: pressed ? 0.985 : 1 }] })}>
            <View style={{ position: 'absolute', right: 10, top: 14 }}><WarScene width={136} height={88} /></View>
            <View style={{ padding: 18, paddingBottom: 0 }}>
              <Txt v="small" color={C.brandSoft} style={{ ...FONT.bold, letterSpacing: 0.6 }}>SQUAD VS SQUAD</Txt>
              <Text numberOfLines={1} style={{ ...FONT.bold, fontSize: 34, letterSpacing: -1.2, color: '#fff', marginTop: 4, lineHeight: 50, maxWidth: '62%' }}>Squad war</Text>
              <Txt v="small" color="#C9C3D6" style={{ marginTop: 4, maxWidth: '58%' }}>Enlisted members stake · best return takes the pot</Txt>
            </View>
            <View style={{ margin: 14, marginTop: 16, height: 52, borderRadius: 18, backgroundColor: C.brand, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ ...FONT.semi, fontSize: 18, letterSpacing: -0.3, color: '#0B0A12' }}>Find your squad</Text>
            </View>
          </Pressable>
        </TourTarget>
        {/* anyone can watch one: the public war page reads a devnet war from chain, no sign-in */}
        <Pressable onPress={go('/war')} accessibilityRole="link" testID="arena-watch-war" hitSlop={6}
          style={({ pressed }) => ({ alignSelf: 'flex-end', minHeight: 36, justifyContent: 'center', paddingHorizontal: 6, opacity: pressed ? 0.6 : 1 })}>
          <Txt v="small" color={C.brandSoft} style={{ ...FONT.semi }}>Watch a real squad war ›</Txt>
        </Pressable>
      </Animated.View>

      {/* Royale and the USDC duel showcase (stake vs stake with leverage, devnet only) */}
      <TourTarget id="arena-games">
      <Row style={{ gap: 10, marginTop: 10, alignItems: 'stretch' }}>
        <TourTarget id="arena-royale" style={{ flex: 1 }}>
        <GameTile title="Royale" sub={`${stakeAmt(2)} in`} line="Up to 16 players" loop="royale" tint="#FFC94A" onPress={go('/onchain-royale')} />
        </TourTarget>
        <TourTarget id="arena-perps" style={{ flex: 1 }}>
        <GameTile title="USDC duel" sub="Up to 50× · 60 s" line="Devnet showcase" art={<Row><Image source={ART.logoSOL} style={{ width: 52, height: 52 }} /><Image source={ART.logoBTC} style={{ width: 52, height: 52, marginLeft: -16 }} /><Image source={ART.logoETH} style={{ width: 52, height: 52, marginLeft: -16 }} /></Row>} tint="#B79BFF" onPress={go('/clash?mode=perps')} />
        </TourTarget>
      </Row>
      </TourTarget>

      {/* the Weekly Cup */}
      <TourTarget id="arena-cup">
      <Pressable onPress={go('/cup')} style={({ pressed }) => ({ marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 24, padding: 12, backgroundColor: '#1A1406', borderWidth: 1, borderColor: '#3D3010', transform: [{ scale: pressed ? 0.98 : 1 }] })}>
        <Image source={ART.cupBig} style={{ width: 64, height: 64 }} contentFit="contain" />
        <View style={{ flex: 1 }}>
          <Text style={{ ...FONT.semi, fontSize: 21, color: '#FFD66B' }}>Weekly Cup</Text>
          <Txt v="small" color="#CDBB8A">Clash points · ends in {cupLeft()}</Txt>
        </View>
        <Txt v="label" color="#FFD66B">›</Txt>
      </Pressable>
      </TourTarget>

      {/* Season 0: the sponsored squad league (practice money, not open yet) */}
      <Pressable onPress={go('/season')} accessibilityRole="button" accessibilityLabel="Season 0. Squad league, free entry, opens January 2027."
        style={({ pressed }) => ({ marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 24, padding: 12, backgroundColor: '#0F1020', borderWidth: 1, borderColor: '#2A2F55', transform: [{ scale: pressed ? 0.98 : 1 }] })}>
        <Image source={ART.tileWar} style={{ width: 64, height: 64 }} contentFit="contain" />
        <View style={{ flex: 1 }}>
          <Text style={{ ...FONT.semi, fontSize: 21, color: C.brandSoft }}>Season 0</Text>
          <Txt v="small" color="#B9B6D6">Squad league · opens Jan 2027</Txt>
        </View>
        <Txt v="label" color={C.brandSoft}>›</Txt>
      </Pressable>

      {/* live on chain */}
      <Head title="Live now" />
      <TourTarget id="arena-live">
      {feed.status === 'loading' ? <SkeletonRows n={2} /> : feed.status === 'error' ? <ErrorLine msg={feed.error} /> : live.length ? (
        live.slice(0, 4).map((d) => <VersusRow key={d.key.toBase58()} d={d} names={names} live />)
      ) : (
        <View style={{ borderRadius: 20, padding: 14, backgroundColor: '#0E0E12' }}>
          <Row style={{ gap: 12 }}>
            <Image source={ART.radar} style={{ width: 44, height: 44 }} contentFit="contain" />
            <Txt v="small" style={{ flex: 1, lineHeight: 18 }}>No clash is live right now. Clashy Bot is always up for one, or send a friend a challenge.</Txt>
          </Row>
          <Row style={{ gap: 8, marginTop: 12 }}>
            <Pressable onPress={go('/practice/clash')} accessibilityRole="button" style={({ pressed }) => ({ flex: 1, height: 44, borderRadius: 22, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
              <Txt v="label" color="#000" style={{ fontSize: 14.5 }}>Clash Clashy Bot now</Txt>
            </Pressable>
            <Pressable onPress={go('/clash')} accessibilityRole="button" style={({ pressed }) => ({ flex: 1, height: 44, borderRadius: 22, backgroundColor: C.s2, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
              <Txt v="label" style={{ fontSize: 14.5 }}>Challenge a friend</Txt>
            </Pressable>
          </Row>
        </View>
      )}
      </TourTarget>

      <Head title="Top players" right="Leaderboard" onRight={go('/leaderboard')} />
      {board.status === 'loading' ? <SkeletonRows n={1} /> : top.length ? (
        <TourTarget id="arena-top">
        <Row style={{ gap: 8 }}>
          {top.map((p, i) => {
            const prof = names.get(p.owner.toBase58());
            return (
              <Pressable key={p.owner.toBase58()} onPress={() => router.push(`/u/${p.owner.toBase58()}` as Href)} style={({ pressed }) => ({ flex: 1, alignItems: 'center', borderRadius: 22, paddingVertical: 14, backgroundColor: i === 0 ? '#1B1708' : C.s1, borderWidth: 1, borderColor: i === 0 ? '#4A3B10' : 'transparent', transform: [{ scale: pressed ? 0.96 : 1 }] })}>
                <Text style={{ ...FONT.semi, fontSize: 15, color: i === 0 ? '#FFD66B' : C.muted }}>#{i + 1}</Text>
                <View style={{ marginTop: 6 }}><ProfileAvatar p={prof} size={52} /></View>
                <Txt v="label" lines={1} style={{ marginTop: 8, maxWidth: '90%' }}>{prof?.name}</Txt>
                <Txt v="small">{p.wins}W · {p.losses}L</Txt>
              </Pressable>
            );
          })}
        </Row>
        </TourTarget>
      ) : <Txt v="small">Win a clash to rank.</Txt>}

      <Head title="Recent results" />
      {feed.status === 'ready' && settled.length ? settled.map((d) => <VersusRow key={d.key.toBase58()} d={d} names={names} />) : feed.status === 'ready' ? <Txt v="small">No settled clashes yet.</Txt> : null}

      {/* practice: free, on practice money */}
      <Head title="Practice" />
      <Row style={{ gap: 10, alignItems: 'stretch' }}>
        <TourTarget id="arena-practice" style={{ flex: 1 }}>
        <GameTile title="vs Clashy Bot" sub="Free · live prices" art={<BotPic size={56} />} tint={C.brandSoft} onPress={go('/practice/clash')} />
        </TourTarget>
        <TourTarget id="arena-allgames" style={{ flex: 1 }}>
        <GameTile title={`${GAMES.length} games`} sub="Memes, perps, stocks"
          art={<Row>{(['royale', 'cashout', 'race'] as const).map((e, i) => <Image key={e} source={ENGINE_ART[e]} style={{ width: 54, height: 54, marginLeft: i ? -14 : 0 }} contentFit="contain" />)}</Row>}
          tint="#FFC94A" onPress={go('/games')} />
        </TourTarget>
      </Row>

      <Head title="Quiz" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 8 }}>
        {GAMES.filter(g => isQuiz(g)).slice(0, 6).map(g => <GameCard key={g.id} g={g} w={160} />)}
      </ScrollView>
      <Pressable accessibilityRole="button" onPress={go('/games?shelf=quiz')} style={{ minHeight: 44, justifyContent: 'center' }}>
        <Txt v="label" color={C.brandSoft}>All quiz games ›</Txt>
      </Pressable>
      </Stagger>
      </TourScroll>
    </ScrollView>
  );
}

function GameTile({ title, sub, line, loop, art, tint, onPress }: { title: string; sub: string; line?: string; loop?: 'royale' | 'war' | 'line'; art?: React.ReactNode; tint: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flex: 1, borderRadius: 26, padding: 14, backgroundColor: '#111116', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      {loop ? <ClayLoop name={loop} size={96} blend style={{ alignSelf: 'center' }} /> : <View style={{ height: 96, alignItems: 'center', justifyContent: 'center' }}>{art}</View>}
      <Text numberOfLines={1} style={{ ...FONT.semi, fontSize: 20, color: tint, marginTop: 10 }}>{title}</Text>
      <Txt v="small" color={C.ink} style={{ ...FONT.semi, marginTop: 2 }}>{sub}</Txt>
      {line ? <Txt v="small" style={{ marginTop: 2 }}>{line}</Txt> : null}
    </Pressable>
  );
}
