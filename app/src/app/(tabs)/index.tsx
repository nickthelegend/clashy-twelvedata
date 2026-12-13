// Home: the fight first. A Clash card (find a rival, or clash Clashy Bot free) with your record, then clashes live
// right now, then (signed in) your balance, then featured games and the feed: clash results and calls. Calls carry the
// author's position (shares bought through the Stash and what they cost, both on chain, marked to the live price).
// Posts live on the MagicBlock rollup; profiles, positions and prices are read from Solana. Nothing is invented.
import { router, usePathname, type Href } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PublicKey } from '@solana/web3.js';
import { BN, COIN_SYMBOLS, P, FEED_BOARD, faucetUsdc, readPlayer } from '@/chain/client';
import { useFeed, type FeedDuel } from '@/chain/reads';
import { errText, useChain } from '@/chain/useChain';
import { isTestAccount, readHoldings, readPortfolio, readStash, useBoard, usePoll, usePrices, useProfiles, useRakeBps, winnerTakes, type Post } from '@/chain/social';
import { STOCKS } from '@/chain/stocks';
import { GAMES } from '@/games/catalog';
import { GameCard } from '@/games/kit';
import { ProfileAvatar, Thread } from '@/ui/feed';
import { useCreate } from '@/ui/create';
import { DepositSheet } from '@/ui/deposit';
import { BalanceHero } from '@/ui/balance-hero';
import { Rise, RowIn } from '@/ui/motion';
import { PullSearchHint, usePullSearch } from '@/ui/pull-search';
import { Bell, Jar, Plus, Search as SearchI } from '@/ui/icons';
import { Avatar, Btn, Card, ErrorLine, Money, Pending, Row, SkeletonRows, Txt, UnderTabs, Wordmark, ART, rankFor } from '@/ui/kit';
import { ClayLoop } from '@/ui/clay';
import { useDeskColumn, useLayout } from '@/ui/layout';
import { TourScroll, TourTarget, useScreenTour, useTourScroll } from '@/tour';
import { C, F, FONT, S, fmtUsd } from '@/ui/tokens';
import { usdcAmt } from '@/ui/money-copy';

type Tab = 'calls' | 'duels';
const short = (s: string) => `${s.slice(0, 4)}…${s.slice(-4)}`;

/** A story bubble: one duel live on the rollup right now. */
const Story = ({ d }: { d: FeedDuel }) => (
  <Pressable onPress={() => router.push('/onchain')} style={{ width: 62, alignItems: 'center' }}>
    <View style={{ width: 58, height: 58, borderRadius: 29, padding: 2.5, backgroundColor: C.brand }}>
      <View style={{ flex: 1, borderRadius: 27, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' }}>
        <Txt v="label" color="#fff" style={{ fontSize: 12 }}>{COIN_SYMBOLS[d.coin] ?? '…'}</Txt>
      </View>
    </View>
    <Txt v="small" color={C.ink} style={{ marginTop: 5, fontSize: 11 }} lines={1}>{d.stake * 2} USDC</Txt>
  </Pressable>
);

function DuelResult({ d, name }: { d: FeedDuel; name: (k: PublicKey) => string }) {
  const rake = useRakeBps();
  const tie = d.winner === 3;
  const [w, l] = d.winner === 1 ? [d.creator, d.joiner] : [d.joiner, d.creator];
  const wi = d.winner === 1 ? 0 : 1;
  const koed = !tie && !!(d.ko & (1 << (1 - wi)));
  return (
    <Pressable onPress={() => router.push(`/match/${d.key.toBase58()}` as Href)}><Card style={{ padding: 14, marginBottom: 8 }}>
      <Row style={{ gap: 10 }}>
        <Avatar name={(tie ? d.creator : w).toBase58()} size={38} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt v="label" lines={2}>{tie ? `${name(d.creator)} and ${name(d.joiner)} drew` : `${name(w)} ${koed ? 'knocked out' : 'beat'} ${name(l)}`} on {COIN_SYMBOLS[d.coin] ?? '?'}</Txt>
          <Txt v="small" style={{ marginTop: 2 }}>{fmtUsd(d.entry)} → {fmtUsd(d.exit)} · {tie ? 'both refunded' : `won ${rake.status === 'ready' ? usdcAmt(winnerTakes(d.stake, rake.data)) : '…'}`}</Txt>
        </View>
        {!tie ? <Txt v="label" color={C.up}>{(d.pnlBps[wi] / 100 >= 0 ? '+' : '') + (d.pnlBps[wi] / 100).toFixed(2)}%</Txt> : null}
      </Row>
    </Card></Pressable>
  );
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const col = useDeskColumn();
  const { desk } = useLayout();
  const [selectedTab, setTab] = useState<Tab | null>(null);
  const { openCall, openSave, openSearch } = useCreate();
  // pull down past the top and hold: search opens
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const pullSearch = usePullSearch(openSearch, scrollRef);
  const tourScroll = useTourScroll(scrollRef);
  const [liking, setLiking] = useState<number | null>(null);
  const [likeErr, setLikeErr] = useState<string>();
  const chain = useChain();
  const { me, wallet, bal, hasProfile, progs, onEr, faucet, busy, guard, refresh } = chain;
  const [depositing, setDepositing] = useState(false);
  const getTest = guard('faucet', async () => { await faucetUsdc(me!, wallet.signer); refresh(); });
  const tab = selectedTab ?? 'duels';
  const board = useBoard();
  const profiles = useProfiles();
  const prices = usePrices();
  const feed = useFeed();
  const posts = board.status === 'ready' ? board.data : [];
  const profMap = profiles.status === 'ready' ? profiles.data : new Map();
  const myProfile = me ? profMap.get(me.toBase58()) : undefined;

  // every (author, stock) on a call, plus my own positions for the composer
  const pairs = useMemo(() => {
    const seen = new Set<string>();
    const out: { owner: PublicKey; mint: PublicKey }[] = [];
    const add = (owner: PublicKey, mint: PublicKey) => { const k = `${owner.toBase58()}:${mint.toBase58()}`; if (!seen.has(k)) { seen.add(k); out.push({ owner, mint }); } };
    posts.filter((p) => p.kind === 1).forEach((p) => add(p.author, p.refkey));
    if (me) STOCKS.forEach((s) => add(me, new PublicKey(s.mint)));
    return out;
  }, [posts.map((p) => p.seq).join(','), me?.toBase58()]); // eslint-disable-line react-hooks/exhaustive-deps
  const holdings = usePoll(() => readHoldings(pairs), 6000, [pairs.map((x) => `${x.owner.toBase58()}${x.mint.toBase58()}`).join(',')]);
  const stash = usePoll(() => (me ? readStash(me) : Promise.resolve(null)), 6000, [me?.toBase58()]);
  const holdMap = holdings.status === 'ready' ? holdings.data : new Map();
  const px = prices.status === 'ready' ? prices.data : {};

  // net worth: wallet USDC + Stash + stocks at the live price (all read from chain)
  const portfolio = usePoll(() => (me ? readPortfolio(me) : Promise.resolve([])), 6000, [me?.toBase58()]);
  // your clash record for the fight card (on chain; null before your first clash)
  const record = usePoll(() => (me ? readPlayer(me) : Promise.resolve(null)), 15000, [me?.toBase58()]);
  const rec = record.status === 'ready' ? record.data : null;
  const stashBal = stash.status === 'ready' && stash.data ? stash.data.balance : 0;
  const pos = portfolio.status === 'ready' ? portfolio.data : [];
  const stockVal = pos.reduce((a, x) => a + x.shares * (px[x.stock.symbol] ?? 0), 0);
  const worth = (bal ?? 0) + stashBal + stockVal;
  // unrealized P&L on the stocks held, against what they cost (only priced positions count)
  const priced = pos.filter((x) => x.shares > 0 && px[x.stock.symbol]);
  const stockCost = priced.reduce((a, x) => a + x.cost, 0);
  const pnlUsd = priced.reduce((a, x) => a + x.shares * px[x.stock.symbol], 0) - stockCost;
  const pnl = stockCost > 0 ? { usd: pnlUsd, pct: (pnlUsd / stockCost) * 100 } : null;
  const top = posts.filter((p) => p.replyTo === null || !posts.some((q) => q.seq === p.replyTo));
  const repliesOf = (seq: number) => posts.filter((p) => p.replyTo === seq).sort((a, b) => a.seq - b.seq);
  const nameOf = (k: PublicKey) => profMap.get(k.toBase58())?.name ?? short(k.toBase58());

  const like = async (p: Post) => {
    if (!progs || !me) { wallet.login?.(); return; }
    setLiking(p.seq); setLikeErr(undefined);
    try {
      await onEr('Like', progs.er.methods.like(new BN(p.seq)).accountsPartial({ liker: me, board: P.board(FEED_BOARD) }));
      board.reload();
    } catch (e) { setLikeErr(errText(e)); } finally { setLiking(null); }
  };
  // signed in without a name: finish onboarding first
  useEffect(() => { if (me && hasProfile === false) router.replace('/welcome?step=name' as Href); }, [me?.toBase58(), hasProfile]); // eslint-disable-line react-hooks/exhaustive-deps
  // clashes between accounts from the automated test suites stay off the public results
  const realDuel = (d: { creator: PublicKey; joiner: PublicKey }) => !isTestAccount(profMap.get(d.creator.toBase58())) && !isTestAccount(profMap.get(d.joiner.toBase58()));
  const f = feed.status === 'ready' ? { ...feed.data, settled: feed.data.settled.filter(realDuel) } : null;
  // first run: the guided tour, once onboarding is done (signed out, or signed in with a name)
  const path = usePathname();
  useScreenTour('main', path === '/' && wallet.status !== 'loading' && !(me && hasProfile !== true));

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
    <ScrollView ref={scrollRef} {...pullSearch.scrollProps} onScroll={(e) => { pullSearch.scrollProps.onScroll(e); tourScroll.onScroll(e); }} style={{ flex: 1, backgroundColor: C.bg, transform: [{ translateY: pullSearch.slide }] }} contentContainerStyle={{ ...col, paddingTop: insets.top + 8, paddingHorizontal: S.gutter, paddingBottom: 28 }} keyboardShouldPersistTaps="handled">
      <TourScroll value={tourScroll.scroller}>
      <Row style={{ justifyContent: 'space-between', marginBottom: 14 }}>
        {myProfile ? (
          <Pressable onPress={() => router.push('/profile')} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <ProfileAvatar p={myProfile} size={38} />
            <View><Txt v="small" style={{ fontSize: 12 }}>gm,</Txt><Txt v="label">@{myProfile.name}</Txt></View>
          </Pressable>
        ) : desk ? <Txt v="title">Home</Txt> : <Wordmark height={24} />}
        {wallet.status === 'out' ? (
          <Row style={{ gap: 8 }}>
            <TourTarget id="home-search">
            <Pressable onPress={() => openSearch()} accessibilityRole="button" accessibilityLabel="Search" style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#15151B', alignItems: 'center', justifyContent: 'center' }}>
              <SearchI size={18} color={C.ink} />
            </Pressable>
            </TourTarget>
            <TourTarget id="home-signin"><Btn title="Sign in" h={36} onPress={() => wallet.login?.()} /></TourTarget>
          </Row>
        ) : (
          <Row style={{ gap: 8 }}>
            <TourTarget id="home-search">
            <Pressable onPress={() => openSearch()} accessibilityRole="button" accessibilityLabel="Search" style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#15151B', alignItems: 'center', justifyContent: 'center' }}>
              <SearchI size={18} color={C.ink} />
            </Pressable>
            </TourTarget>
            <TourTarget id="home-bell">
            <Pressable onPress={() => router.push('/inbox' as Href)} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#15151B', alignItems: 'center', justifyContent: 'center' }}>
              <Bell size={18} color={C.ink} />
            </Pressable>
            </TourTarget>
            <TourTarget id="home-add">
            <Pressable onPress={openSave} style={({ pressed }) => ({ height: 40, paddingHorizontal: 18, borderRadius: 20, backgroundColor: C.up, justifyContent: 'center', transform: [{ scale: pressed ? 0.96 : 1 }] })}>
              <Txt v="label" color="#04120A">Add</Txt>
            </Pressable>
            </TourTarget>
          </Row>
        )}
      </Row>

      {/* the hero: the fight. Find a rival, or clash Clashy Bot for free with no sign-in */}
      <TourTarget id="home-clash" style={{ marginBottom: 16 }}>
      <Rise i={0}>
        <View style={{ borderRadius: 30, overflow: 'hidden', backgroundColor: '#14101C', borderWidth: 1.5, borderColor: '#3A2340' }}>
          <View style={{ position: 'absolute', right: 6, top: 10 }}><ClayLoop name="duel" size={112} blend /></View>
          <Pressable onPress={() => router.push('/clash' as Href)} accessibilityRole="button" accessibilityLabel="Clash. Find a rival" style={{ padding: 18, paddingBottom: 0 }}>
            <Txt v="small" style={{ ...FONT.bold, letterSpacing: 0.6 }}>{rec && rec.wins + rec.losses > 0 ? `${rec.wins}W · ${rec.losses}L${rec.streak >= 2 ? ` · ${rec.streak} in a row` : ''} · ${rankFor(rec.rp).label}` : '1 V 1 · 60 SECONDS'}</Txt>
            <Text numberOfLines={1} style={{ ...FONT.bold, fontSize: 42, letterSpacing: -1.4, color: '#fff', marginTop: 4, lineHeight: 56 }}>Clash</Text>
            <Txt v="small" color="#C9C3D6" style={{ marginTop: 2, lineHeight: 18, maxWidth: 220 }}>Call it higher or lower. Settle it in 60 seconds.</Txt>
          </Pressable>
          <View style={{ flexDirection: 'row', gap: 8, margin: 14, marginTop: 14 }}>
            <Pressable onPress={() => router.push('/clash' as Href)} accessibilityRole="button"
              style={({ pressed }) => ({ flex: 1, height: 52, borderRadius: 18, backgroundColor: C.opp, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
              <Text style={{ ...FONT.semi, fontSize: 17, letterSpacing: -0.3, color: '#fff' }}>Find a rival</Text>
            </Pressable>
            <Pressable onPress={() => router.push('/practice/clash' as Href)} accessibilityRole="button"
              style={({ pressed }) => ({ flex: 1, height: 52, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
              <Text numberOfLines={1} style={{ ...FONT.semi, fontSize: 16, letterSpacing: -0.3, color: '#fff' }}>vs Clashy Bot · free</Text>
            </Pressable>
          </View>
        </View>
      </Rise>
      </TourTarget>
      {f && f.live.length ? (
        <TourTarget id="home-live" style={{ marginBottom: 12 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -S.gutter }} contentContainerStyle={{ paddingHorizontal: S.gutter, gap: 10 }}>
          {f.live.map((d, i) => <RowIn key={d.key.toBase58()} i={i}><Story d={d} /></RowIn>)}
        </ScrollView>
        </TourTarget>
      ) : null}

      {/* signed in: your balance, below the fight (devnet: test USDC, labelled on the card) */}
      {me ? (
        <TourTarget id="home-worth" style={{ marginBottom: 20 }}>
        <Rise i={1}>
          <BalanceHero
            signedIn
            loading={bal == null || portfolio.status === 'loading'}
            worth={worth} wallet={bal ?? 0} stash={stashBal} stocks={stockVal} pnl={pnl}
            onBalance={() => router.push('/portfolio' as Href)}
            onDeposit={() => setDepositing(true)}
            onPlay={() => router.push('/arena')}
            onStash={() => router.push('/stash' as Href)}
            onStocks={() => router.push('/portfolio' as Href)}
          />
        </Rise>
        </TourTarget>
      ) : null}
      <DepositSheet open={depositing} onClose={() => setDepositing(false)} me={me} onTestUsdc={faucet ? getTest : undefined} testBusy={busy === 'faucet'} />

      {<TourTarget id="home-pitch" style={{ gap: 8, marginBottom: 14 }}>
        <Rise i={2}><Txt v="h2">Featured games</Txt></Rise>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
          {GAMES.filter(g => g.badge === 'Hot').slice(0, 6).map((g, i) => <Rise key={g.id} i={3 + i}><GameCard g={g} w={164} /></Rise>)}
        </ScrollView>
      </TourTarget>}

      <Rise i={4}><View style={{ marginTop: 8, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <TourTarget id="home-tabs"><UnderTabs<Tab> value={tab} onChange={setTab} items={[{ key: 'duels', label: 'Clash results' }, { key: 'calls', label: 'Calls' }]} /></TourTarget>
        {/* post a new call: opens the call drawer */}
        <TourTarget id="home-call">
        <Pressable onPress={() => (myProfile ? openCall(null) : wallet.login?.())} accessibilityRole="button" accessibilityLabel="Post a call" hitSlop={8}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 4, height: 30, paddingHorizontal: 12, borderRadius: 15, backgroundColor: C.brand, opacity: pressed ? 0.85 : 1 })}>
          <Plus size={14} color={C.onBrand} />
          <Txt v="small" color={C.onBrand} style={{ ...FONT.semi, fontSize: 13 }}>Call</Txt>
        </Pressable>
        </TourTarget>
      </View></Rise>
      {likeErr ? <ErrorLine msg={likeErr} /> : null}

      {tab === 'calls' ? (
        board.status === 'loading' ? <SkeletonRows n={4} /> : board.status === 'error' ? <ErrorLine msg="Calls are offline right now." onRetry={board.reload} /> : top.length === 0 ? (
          <Pending art={ART.chat} title="No calls yet" body="" />
        ) : top.map((p, i) => {
          const thread = <Thread key={p.seq} post={p} replies={repliesOf(p.seq)} profiles={profMap} holdings={holdMap} prices={px} me={myProfile}
            onReply={(x) => (myProfile ? openCall(x) : wallet.login?.())} onLike={like} liking={liking} />;
          return i === 0 ? <TourTarget key={p.seq} id="home-feed"><RowIn i={i}>{thread}</RowIn></TourTarget> : <RowIn key={p.seq} i={i}>{thread}</RowIn>;
        })
      ) : feed.status === 'loading' ? <SkeletonRows n={3} /> : feed.status === 'error' ? <ErrorLine msg="Clashes are offline right now." /> : (
        <>
          {f!.settled.length === 0 ? <Pending art={ART.duels} title="No clashes yet" body="" action="Start a clash" onAction={() => router.push('/onchain')} />
            : f!.settled.map((d, i) => <RowIn key={d.key.toBase58()} i={i}><DuelResult d={d} name={nameOf} /></RowIn>)}
        </>
      )}
      </TourScroll>
    </ScrollView>
    <PullSearchHint pull={pullSearch.pull} top={insets.top} />
    </View>
  );
}
