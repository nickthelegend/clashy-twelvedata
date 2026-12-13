// Practice clash: /practice/clash. The real 60-second clash against Clashy Bot, with practice money and no sign-in:
// the coin is rolled for both sides (as in a real clash), pick a mode (classic, or perps at 5x to 50x) and a stake,
// then call higher or lower. The live price is the rollup price
// feed real clashes settle on; Clashy Bot takes the other side of your call. The stake comes from
// the Practice paper balance; nothing is sent on chain. When you're ready, the result screen sends you to a real clash.
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BOT_NAME, CASH_OUT_CUT, CASH_OUT_FROM, CASH_OUT_UNTIL, CLASH_SECS, PRACTICE_COINS, PRACTICE_LEVERAGE, PRACTICE_STAKES, botCall, canCashOut, cashOut, cashOutIsMaxLoss, feedFresh, knockout, koPrice, sideReturns, sigmaPerSec, useFeedPrice,
  type Call, type PaperClash, type PracticeCoin,
} from '@/chain/paper-clash';
import { usePractice } from '@/chain/practice';
import { useProfiles, type Profile } from '@/chain/social';
import { errText } from '@/chain/useChain';
import { useWallet } from '@/chain/walletCore';
import { feed as gameFeed, useFeed } from '@/games/feed';
import { TourChip, TourScroll, TourTarget, useScreenTour, useTourScroll } from '@/tour';
import { CoinToken, LiveBoard, coinName } from '@/ui/clash';
import { ProfileAvatar } from '@/ui/feed';
import { BackBtn, ErrorLine, LiveChart, LiveDot, Row, Txt } from '@/ui/kit';
import { useDeskColumn, useColumnWidth } from '@/ui/layout';
import { BarBtn, BotPic, BotTag, PaperBadge } from '@/ui/practice-kit';
import { C, F, FONT, S, fmtUsd } from '@/ui/tokens';
import { MONEY } from '@/ui/money-copy';
import { myRef, refFromUrl, track, trackClashDone } from '@/data/growth';
import { practiceLink, shareUrl } from '@/ui/challenge';

/** Set once a friend's practice link has been counted in this page load (dev mode mounts screens twice). */
let inviteSeen = false;
const back = () => (router.canGoBack() ? router.back() : router.replace('/practice' as Href));
const usd2 = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const signed = (n: number) => `${n >= 0 ? '+' : '−'}${usd2(Math.abs(n))}`;


function Chips<T extends string | number>({ items, value, onChange, label, h = 42 }: { items: readonly T[]; value: T; onChange: (v: T) => void; label: (v: T) => string; h?: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {items.map((x) => {
        const on = x === value;
        return (
          <Pressable key={String(x)} onPress={() => { Haptics.selectionAsync(); onChange(x); }} accessibilityRole="button" accessibilityState={{ selected: on }}
            style={({ pressed }) => ({ flex: 1, height: h, borderRadius: h / 2, backgroundColor: on ? C.ink : '#1A1A20', alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.95 : 1 }] })}>
            <Txt v="label" color={on ? '#000' : C.ink} style={{ fontSize: 14 }}>{label(x)}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function PracticeClash() {
  const insets = useSafeAreaInsets();
  // short phones (375×667 is about iPhone Safari's visible height) tighten the lobby so Higher/Lower stay above the fold
  const { height: winH } = useWindowDimensions();
  const tight = winH < 720, compact = winH < 900;
  const gap = (big: number, mid: number, small: number) => (tight ? small : compact ? mid : big);
  const col = useDeskColumn(720);
  const column = useColumnWidth(720);
  const chartW = column - 2 * S.gutter;
  const pr = usePractice();
  const w = useWallet();
  const profiles = useProfiles();
  const me: Profile | undefined = w.signer && profiles.status === 'ready' ? profiles.data.get(w.signer.publicKey.toBase58()) : undefined;

  const live = pr.book?.liveClash ?? null;
  // a friend's link (?coin=ETH) lands the first roll on the coin they played
  const { coin: linkCoin } = useLocalSearchParams<{ coin?: string }>();
  const firstCoin = useRef<PracticeCoin | null>((PRACTICE_COINS as readonly string[]).includes(linkCoin ?? '') ? linkCoin as PracticeCoin : null);
  const [coin, setCoin] = useState<PracticeCoin>(live?.coin ?? 'SOL');
  const [lev, setLev] = useState<number>(1);
  const [stake, setStake] = useState<number>(10);
  const [err, setErr] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<PaperClash | null>(null);
  const [shareNote, setShareNote] = useState<string>();
  // a friend's practice link (?ref=handle): count the open once per device for the growth scorecard
  useEffect(() => { const r = refFromUrl(); if (r && !inviteSeen) { inviteSeen = true; void track('invite_open', { once: true, ref: r }); } }, []);
  useEffect(() => { if (live) setCoin(live.coin); }, [live?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // the coin is rolled for both sides before each round, like a real clash: a short spin, then it lands
  useFeed(); // keeps the Twelve Data feed polling so the roll can see which coins are live
  const [spin, setSpin] = useState<number | null>(null);
  useEffect(() => {
    if (live || result || !pr.ready) return;
    const linked = firstCoin.current;
    firstCoin.current = null;
    let n = 0;
    setSpin(0);
    const h = setInterval(() => {
      n++;
      if (n >= 10) {
        clearInterval(h); setSpin(null);
        // Twelve Data edition: land only on a coin Twelve Data is pricing right now (all three, on a full key)
        const liveNow = PRACTICE_COINS.filter((c) => gameFeed.fresh(c));
        const from = liveNow.length ? liveNow : PRACTICE_COINS;
        setCoin(linked && (!liveNow.length || liveNow.includes(linked)) ? linked : from[Math.floor(Math.random() * from.length)]!);
        Haptics.selectionAsync(); return;
      }
      setSpin(n % PRACTICE_COINS.length);
    }, 90);
    return () => clearInterval(h);
  }, [live?.id, result, pr.ready]); // eslint-disable-line react-hooks/exhaustive-deps
  const rolling = spin !== null;
  const feed = useFeedPrice(coin);
  const price = feed.last?.price ?? null;

  const history = pr.book?.clashes ?? [];
  const rec = useMemo(() => {
    const done = history.filter((c) => c.result && c.result !== 'abandoned');
    const won = done.filter((c) => c.result === 'won').length, lost = done.filter((c) => c.result === 'lost').length;
    let streak = 0;
    for (const c of done) { if (c.result === 'won') streak++; else if (c.result === 'lost') break; }
    return { won, lost, streak, net: done.reduce((a, c) => a + (c.pnl ?? 0), 0) };
  }, [history]);

  // the round: tick every 250 ms, knock out or ring the bell on a fresh price
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!live) return; const h = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(h); }, [live?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const settling = useRef<string | null>(null);
  useEffect(() => {
    if (!live || settling.current === live.id) return;
    const end = (exit: number, ko?: 'you' | 'bot') => {
      settling.current = live.id;
      pr.finishClash(live.id, exit, ko).then((c) => { setResult(c); trackClashDone(); Haptics.notificationAsync(c.result === 'won' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning); })
        .catch((e) => { settling.current = null; setErr(errText(e)); });
    };
    const f = feed.last;
    // closed through the bell (no price was seen at it): the stake comes back
    if (Date.now() > live.endsAt + 30_000 && (!f || f.at * 1000 < live.endsAt)) {
      settling.current = live.id;
      pr.abandonClash(live.id).then(() => setResult({ ...live, result: 'abandoned', pnl: 0 })).catch(() => { settling.current = null; });
      return;
    }
    if (!f || !feedFresh(f) || f.at * 1000 < live.startedAt) return;
    const ko = knockout(live, f.price);
    if (ko) return end(f.price, ko);
    if (f.at * 1000 >= live.endsAt) end(f.price);
  }, [feed.last, live?.id, now]); // eslint-disable-line react-hooks/exhaustive-deps

  /** The round's one decision: cash out now, at the round's fair value at the live price, less the stated cut. */
  const sigma = sigmaPerSec(feed.seen);
  const cashOutNow = () => {
    const f = feed.last;
    const at = Date.now();
    if (!live || settling.current === live.id || !f || !feedFresh(f) || !canCashOut(live, at)) return;
    // never lock in the whole stake: the bell can only do as well or better
    if (cashOutIsMaxLoss(live.stake, cashOut(live, f.price, (live.endsAt - at) / 1000, sigma).pnl)) return;
    settling.current = live.id;
    pr.finishClash(live.id, f.price, undefined, { at, sigma }).then((c) => { setResult(c); trackClashDone(); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); })
      .catch((e) => { settling.current = null; setErr(errText(e)); });
  };

  const start = async (call: Call) => {
    setErr(undefined); setResult(null);
    const f = feed.last;
    if (!f || !feedFresh(f)) { setErr(`Waiting for a live ${coin} price. The crank pushes one every second; if this lasts, it is stopped.`); return; }
    const bot = botCall(call);
    setBusy(true);
    try {
      const t = Date.now();
      await pr.startClash({ coin, stake, lev, call, botCall: bot.call, botWhy: bot.why, entry: f.price, startedAt: t, endsAt: t + CLASH_SECS * 1000 });
      settling.current = null;
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  };

  const cash = pr.book?.balance ?? 0;
  /** Share this round (or, with null, just a practice challenge). The link unfurls as a card for this round and carries
   *  the player's code: their handle when signed in, else a stable guest code, so every share can be credited. */
  const share = async (c: PaperClash | null) => {
    const ref = await myRef(me?.name);
    const coinN = c ? coinName(c.coin) : coinName(coin);
    const text = !c ? 'Settle it in 60 seconds: clash me in a free practice round on Clashy ⚔️'
      : c.cashedOut ? `I cashed out ${c.result === 'won' ? 'ahead' : c.result === 'lost' ? 'behind' : 'level'} against Clashy Bot on ${coinN} (${signed(c.pnl ?? 0)} practice money). Think you read it better? ⚔️`
      : c.result === 'won' ? `I ${c.ko === 'bot' ? 'knocked Clashy Bot out' : 'beat Clashy Bot'} on ${coinN} in 60 seconds (${signed(c.pnl ?? 0)} practice money). Think you read it better? ⚔️`
      : c.result === 'lost' ? `Clashy Bot ${c.ko === 'you' ? 'knocked me out' : 'beat me'} on ${coinN} this round. Think you read it better? ⚔️`
      : `I just played a 60-second practice clash on ${coinN}. Think you read it better? ⚔️`;
    const done = c && (c.result === 'won' || c.result === 'lost' || c.result === 'tie') ? c.result : null;
    // the card says "cashed out" for an early exit, with the price move next to the share of the stake
    const mv = c && c.exit ? ((c.exit / c.entry - 1) * 100).toFixed(3) : undefined;
    const how = await shareUrl(practiceLink(ref, c && done ? { slug: `bot-${c.coin}-${done}${c.cashedOut ? '-cashout' : ''}`, pct: ((c.pnl ?? 0) / c.stake) * 100, q: mv ? { mv } : undefined } : undefined), text);
    setShareNote(how === 'copied' ? 'Link copied · send it to a friend' : how === 'shared' ? 'Sent · your friend gets a free practice clash' : undefined);
  };
  const left = live ? Math.max(0, (live.endsAt - now) / 1000) : null;
  const since = live ? feed.seen.filter((x) => x.t * 1000 >= live.startedAt - 1000).map((x) => x.p) : [];
  const ret = live && price !== null ? sideReturns(live, price) : null;
  const ts = useTourScroll<ComponentRef<typeof ScrollView>>();
  // the tour lights the lobby's pickers, so it waits for the paper book and plays outside a round
  useScreenTour('practiceclash', pr.ready && !live && !result);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView ref={ts.ref} onScroll={ts.onScroll} scrollEventThrottle={16} style={{ flex: 1 }} contentContainerStyle={{ ...col, paddingTop: insets.top + 8, paddingHorizontal: S.gutter, paddingBottom: insets.bottom + 40 }}>
        <TourScroll value={ts.scroller}>
        <Row style={{ gap: 12 }}>
          <BackBtn onPress={back} />
          <Txt v="h2" style={{ flex: 1 }}>Practice clash</Txt>
          <PaperBadge />
          {!live && !result ? <TourChip id="practiceclash" /> : null}
        </Row>

        {live ? (
          /* ---------- the round ---------- */
          <Animated.View entering={FadeIn.duration(220)} style={{ marginTop: 18 }}>
            <LiveBoard me={me} rival={{ name: BOT_NAME } as Profile} rivalPic={<BotPic />}
              myPnl={ret ? ret.you * 100 : 0} theirPnl={ret ? ret.bot * 100 : 0} myCall={live.call === 'up' ? 1 : 2} theirCall={live.botCall === 'up' ? 1 : 2}
              sym={live.coin} price={price} entry={live.entry} left={left} onRollup={left !== null && left > 0}
              perps={live.lev > 1 ? { myLev: live.lev, theirLev: live.lev, myKo: false, theirKo: false } : undefined} />
            {(() => {
              // the one decision, above the chart so it never needs a scroll: from 10 s in until 10 s before the bell,
              // settle now at the round's fair value less the cut; the offer moves with the price and the clock
              const quote = price !== null ? cashOut(live, price, (live.endsAt - now) / 1000, sigma).pnl : 0;
              // an offer of the whole stake is no offer: cashing out could only lose against riding it to the bell
              const maxLoss = price !== null && cashOutIsMaxLoss(live.stake, quote);
              const open = price !== null && feed.fresh && canCashOut(live, now) && !maxLoss;
              const el = (now - live.startedAt) / 1000;
              // inside the window but no fresh price: the offer is only paused, not closed
              const inWindow = canCashOut(live, now);
              const title = open ? `Cash out now · ${signed(quote)}` : el < CASH_OUT_FROM ? `Cash out opens in ${Math.ceil(CASH_OUT_FROM - el)} s`
                : inWindow && maxLoss && feed.fresh ? 'No offer · ride it to the bell' : inWindow ? 'Cash out · waiting for a fresh price…' : 'Cash out closed · ride it to the bell';
              return (
                <View style={{ marginTop: 12 }} testID="pc-cashout">
                  <View style={{ flexDirection: 'row' }}>
                    <BarBtn title={title}
                      bg={open ? (quote >= 0 ? '#FFC94A' : C.s2) : '#15151B'} fg={open && quote >= 0 ? '#1A1206' : C.ink} onPress={cashOutNow} disabled={!open} h={52} />
                  </View>
                  <Txt v="small" style={{ textAlign: 'center', marginTop: 6, lineHeight: 17 }}>{inWindow && maxLoss && feed.fresh
                    ? 'The offer is your whole stake: ride it to the bell, cashing out can only lose'
                    : `Offer = what your position is worth now, less a ${Math.round(CASH_OUT_CUT * 100)}% cut · closes ${CASH_OUT_UNTIL} s before the bell`}</Txt>
                </View>
              );
            })()}
            <View style={{ marginTop: 16, marginHorizontal: -4 }}>
              {price !== null ? (
                <LiveChart data={[live.entry, ...since, price]} w={chartW + 8} h={220} refLine={live.entry} refLabel="start" color={ret && ret.you >= ret.bot ? C.brand : C.opp} />
              ) : <View style={{ height: 220 }} />}
            </View>
            {live.lev > 1 ? (
              <Row style={{ justifyContent: 'space-between', marginTop: 8 }}>
                <Txt v="small">Your knockout <Txt v="small" color={C.down}>{fmtUsd(koPrice(live.entry, live.call, live.lev))}</Txt></Txt>
                <Txt v="small">Bot's <Txt v="small" color={C.down}>{fmtUsd(koPrice(live.entry, live.botCall, live.lev))}</Txt></Txt>
              </Row>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: '#111116', borderRadius: 18, padding: 12, marginTop: 14 }}>
              <BotPic size={36} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Row style={{ gap: 6 }}><Txt v="label">{BOT_NAME} called {live.botCall === 'up' ? 'higher ▲' : 'lower ▼'}</Txt><BotTag /></Row>
                <Txt v="small" style={{ marginTop: 2, lineHeight: 17 }}>{live.botWhy}</Txt>
              </View>
            </View>
            <Txt v="small" style={{ marginTop: 10, textAlign: 'center' }}>{usd2(live.stake)} in play · {live.lev > 1 ? `perps ${live.lev}x` : 'classic'}</Txt>
            {feed.error ? <ErrorLine msg={feed.error} /> : !feed.fresh && feed.last ? <ErrorLine msg="Feed quiet · ends on the next price" /> : null}
            {err ? <ErrorLine msg={err} /> : null}
          </Animated.View>
        ) : result ? (
          /* ---------- the result ---------- */
          <Animated.View entering={FadeInDown.duration(260)} style={{ alignItems: 'center', marginTop: 28 }}>
            <Animated.View entering={ZoomIn.springify().damping(11)} style={{ width: 104, height: 104, borderRadius: 52, alignItems: 'center', justifyContent: 'center', backgroundColor: result.result === 'won' ? C.up : result.result === 'lost' ? C.down : C.s2 }}>
              <Text style={{ ...FONT.bold, fontSize: 42, color: result.result === 'won' ? '#04120A' : '#fff' }}>{result.result === 'won' ? '✓' : result.result === 'lost' ? '✕' : '='}</Text>
            </Animated.View>
            <Txt v="title" style={{ marginTop: 16, fontSize: 28 }}>
              {result.cashedOut ? (result.result === 'won' ? 'Cashed out ahead' : result.result === 'lost' ? 'Cashed out behind' : 'Cashed out level')
                : result.result === 'won' ? (result.ko === 'bot' ? 'Knocked the bot out' : 'You beat the bot') : result.result === 'lost' ? (result.ko === 'you' ? 'Knocked out' : 'The bot won this one') : result.result === 'abandoned' ? 'Clash abandoned' : 'Dead heat'}
            </Txt>
            <Txt v="hero" color={(result.pnl ?? 0) > 0 ? C.up : (result.pnl ?? 0) < 0 ? C.down : C.ink} style={{ fontSize: 50, fontVariant: ['tabular-nums'] }}>{signed(result.pnl ?? 0)}</Txt>
            <Txt v="small" style={{ textAlign: 'center', lineHeight: 19, marginTop: 4 }}>
              {result.result === 'abandoned' ? 'Closed through the bell · stake back'
                : `${coinName(result.coin)} ${fmtUsd(result.entry)} → ${fmtUsd(result.exit ?? result.entry)} (${(((result.exit ?? result.entry) / result.entry - 1) * 100).toFixed(3)}%)\nyou\u00A0${result.call === 'up' ? '▲' : '▼'} · bot\u00A0${result.botCall === 'up' ? '▲' : '▼'}${result.lev > 1 ? ` · ${result.lev}x` : ''}`}
            </Txt>
            <Txt v="small" style={{ marginTop: 6 }}>{result.cashedOut ? `Cashed out before the bell at its worth then, less the ${Math.round(CASH_OUT_CUT * 100)}% cut · practice money` : 'Practice money'}</Txt>
            <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 24 }}>
              <View style={{ flexDirection: 'row' }}><BarBtn title="Rematch" bg={C.ink} fg="#000" onPress={() => { setShareNote(undefined); setResult(null); }} h={56} /></View>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <BarBtn title="Share result" bg={C.s2} fg={C.ink} onPress={() => share(result)} h={50} />
                <BarBtn title="Challenge a friend" bg={C.s2} fg={C.ink} onPress={() => share(null)} h={50} />
              </View>
              <Txt v="small" style={{ textAlign: 'center', lineHeight: 18 }}>{shareNote ?? 'Your friend gets a free practice clash · no sign-in'}</Txt>
              {w.status === 'out' ? (
                <>
                  <View style={{ flexDirection: 'row' }}><BarBtn title="Sign in to clash a real player" bg={C.brand} fg={C.onBrand} onPress={() => w.login?.()} h={56} /></View>
                  <Txt v="small" style={{ textAlign: 'center', lineHeight: 18 }}>Sign in for real rivals, squads and an on-chain record. Practice stays free.</Txt>
                </>
              ) : (
                <View style={{ flexDirection: 'row' }}><BarBtn title={MONEY.playReal} bg={C.brand} fg={C.onBrand} onPress={() => router.push(`/clash?mode=${result.lev > 1 ? 'perps' : 'crypto'}` as Href)} h={56} /></View>
              )}
            </View>
          </Animated.View>
        ) : (
          /* ---------- the lobby ---------- */
          <Animated.View entering={FadeIn.duration(220)}>
            <Row style={{ marginTop: gap(22, 14, 8), justifyContent: 'center', gap: 18 }}>
              <View style={{ alignItems: 'center', width: 110 }}>
                <ProfileAvatar p={me} size={gap(64, 54, 44)} />
                <Txt v="label" lines={1} style={{ marginTop: 8 }}>{me?.name ? `@${me.name}` : 'You'}</Txt>
                <Txt v="small">{rec.won} won</Txt>
              </View>
              <Text style={{ ...FONT.display, fontSize: 26, color: C.dim, marginTop: gap(18, 14, 8) }}>vs</Text>
              <View style={{ alignItems: 'center', width: 110 }}>
                <BotPic size={gap(64, 54, 44)} />
                <Row style={{ gap: 5, marginTop: 8 }}><Txt v="label">{BOT_NAME}</Txt></Row>
                <Row style={{ gap: 5 }}><BotTag /><Txt v="small">{rec.lost} won</Txt></Row>
              </View>
            </Row>
            {rec.won + rec.lost > 0 ? (
              <Txt v="small" style={{ textAlign: 'center', marginTop: gap(10, 8, 4) }}>
                {rec.streak >= 2 ? `${rec.streak} wins in a row · ` : ''}{signed(rec.net)} net against the bot
              </Txt>
            ) : <Txt v="small" style={{ textAlign: 'center', marginTop: gap(10, 8, 4), lineHeight: 18 }}>Practice money · live prices</Txt>}

            <TourTarget id="pc-coins" style={{ marginTop: gap(22, 14, 8) }}>
            <Row style={{ justifyContent: 'center', gap: 10 }}>
              {PRACTICE_COINS.map((c, i) => {
                const on = rolling ? i === spin : c === coin;
                return (
                  <View key={c} style={{ alignItems: 'center', width: 96, paddingVertical: gap(12, 9, 5), borderRadius: 20, backgroundColor: on ? '#1C1C24' : 'transparent', borderWidth: 2, borderColor: on && !rolling ? '#FFC94A' : 'transparent', opacity: on ? 1 : 0.45 }}>
                    <CoinToken sym={c} size={gap(44, 40, 34)} />
                    <Txt v="label" style={{ marginTop: gap(6, 5, 3) }}>{c}</Txt>
                  </View>
                );
              })}
            </Row>
            </TourTarget>
            <Txt v="small" color={rolling ? C.muted : '#FFC94A'} style={{ textAlign: 'center', marginTop: 8 }}>{rolling ? 'Rolling the coin for both of you…' : `${coinName(coin)} rolled for both of you`}</Txt>
            <Row style={{ justifyContent: 'center', gap: 6, marginTop: 6 }}>
              <LiveDot color={feed.fresh ? C.up : C.dim} />
              <Txt v="small" style={{ fontVariant: ['tabular-nums'] }}>{rolling ? ' ' : price !== null ? `${coinName(coin)} ${fmtUsd(price)} · ${feed.fresh ? 'live' : 'feed is quiet'}` : 'Reading the live price'}</Txt>
            </Row>
            <View style={{ marginTop: gap(10, 8, 4), marginHorizontal: -4 }}>
              {feed.seen.length > 1 ? <LiveChart data={feed.seen.map((x) => x.p)} w={chartW + 8} h={gap(150, 110, 70)} color={C.brand} minSpan={0.0006} /> : <View style={{ height: gap(150, 110, 70) }} />}
            </View>

            <TourTarget id="pc-mode" style={{ marginTop: gap(18, 14, 8) }}>
              <Txt v="small" style={{ marginBottom: gap(8, 6, 4) }}>Mode</Txt>
              <Chips items={PRACTICE_LEVERAGE} value={lev as (typeof PRACTICE_LEVERAGE)[number]} onChange={setLev} label={(x) => (x === 1 ? 'Classic' : `${x}x`)} h={gap(42, 40, 36)} />
            </TourTarget>
            <Txt v="small" style={{ marginTop: gap(8, 6, 4), lineHeight: 17 }}>
              {lev === 1 ? 'Right call in 60 s wins' : `KO at a ${(100 / lev).toFixed(lev > 25 ? 1 : 0)}% move against you`}
            </Txt>
            <TourTarget id="pc-stake" style={{ marginTop: gap(16, 12, 8) }}>
              <Txt v="small" style={{ marginBottom: gap(8, 6, 4) }}>Stake · balance {usd2(cash)} practice money</Txt>
              <Chips items={PRACTICE_STAKES} value={stake as (typeof PRACTICE_STAKES)[number]} onChange={setStake} label={(x) => `$${x}`} h={gap(42, 40, 36)} />
            </TourTarget>

            <Txt v="small" style={{ marginTop: gap(22, 14, 10), textAlign: 'center' }}>Where will {coinName(coin)} be in 60 seconds?</Txt>
            <TourTarget id="pc-call" style={{ marginTop: gap(10, 8, 6) }}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <BarBtn title="Higher ▲" bg={C.up} fg="#04120A" onPress={() => start('up')} disabled={busy || rolling || !pr.ready || !feed.fresh} h={60} />
              <BarBtn title="Lower ▼" bg={C.down} fg="#fff" onPress={() => start('down')} disabled={busy || rolling || !pr.ready || !feed.fresh} h={60} />
            </View>
            </TourTarget>
            {feed.error ? <ErrorLine msg={feed.error} /> : !feed.fresh && feed.last ? <ErrorLine msg={`${coin} price is stale. Try again soon.`} /> : null}
            {err ? <ErrorLine msg={err} /> : null}
          </Animated.View>
        )}

        {!live && history.length ? (
          <>
            <Txt v="h2" style={{ marginTop: 30, marginBottom: 10 }}>History</Txt>
            <TourTarget id="pc-history">
            <View style={{ backgroundColor: '#111116', borderRadius: 22, overflow: 'hidden' }}>
              {history.slice(0, 8).map((c, i) => (
                <Row key={c.id} style={{ gap: 12, minHeight: 58, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: '#18181E' }}>
                  <CoinToken sym={c.coin} size={32} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Txt v="label" lines={1}>{c.result === 'won' ? 'Won' : c.result === 'lost' ? 'Lost' : c.result === 'abandoned' ? 'Abandoned' : 'Dead heat'}{c.ko ? ' · knockout' : ''}{c.cashedOut ? ' · cashed out' : ''}</Txt>
                    <Txt v="small" lines={1}>{c.coin} · {c.lev > 1 ? `${c.lev}x` : 'classic'} · you {c.call === 'up' ? '▲' : '▼'} bot {c.botCall === 'up' ? '▲' : '▼'}</Txt>
                  </View>
                  <Txt v="label" color={(c.pnl ?? 0) > 0 ? C.up : (c.pnl ?? 0) < 0 ? C.down : C.muted} style={{ fontVariant: ['tabular-nums'] }}>{signed(c.pnl ?? 0)}</Txt>
                </Row>
              ))}
            </View>
            </TourTarget>
          </>
        ) : null}
        </TourScroll>
      </ScrollView>
    </View>
  );
}
