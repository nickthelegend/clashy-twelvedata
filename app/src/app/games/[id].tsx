// One game: /games/[id]. The hero says what it is, the engine (../../games/engines) draws the setup and the live round,
// and the result card settles it: the payout lands in the practice balance with a receipt of real prices. Every game
// is practice money on live prices from Phoenix and Pacifica; nothing is sent on chain.
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePractice, type GameRun } from '@/chain/practice';
import { errText } from '@/chain/useChain';
import { REAL_MONEY, IS_MAINNET } from '@/chain/client';
import eligibility from '@/games/perp-markets.json';
import directMarkets from '@/games/perp-direct.json';
import { QUIZ_LABEL, isQuiz } from '@/games/types';
import { GAMES } from '@/games/catalog';
import { ENGINES } from '@/games/engines';
import { useFeed, useInfo } from '@/games/feed';
import { GameHero, MarketClosedBanner, ResultCard, RulesSheet, StakeRow, STAKES, frozenFeed, freezeNow, winStreak, type Frozen, type GameApi, type Line, type Phase } from '@/games/kit';
import type { NoTrade, TradeCall } from '@/games/kit/trade-call';
import { useWallet } from '@/chain/wallet';
import { LEG_ENGINES, directional, realBoard, smallestWeight, type PerpPlan } from '@/games/kit/perp-plan';
import { startVenue, restoreVenue, finishVenue, observeVenue, currentVenue, fetchMinStake } from '@/games/kit/venue-round';
import { TradeStrip, VenueStrip, useGameTrade } from '@/games/kit/useGameTrade';
import { TourScroll, TourTarget, useScreenTour, useTourScroll } from '@/tour';
import { BackBtn, ErrorLine, Pending, Row, Txt } from '@/ui/kit';
import { useDeskColumn, useColumnWidth } from '@/ui/layout';
import { PaperBadge } from '@/ui/practice-kit';
import { C, FONT, S } from '@/ui/tokens';
import { MONEY } from '@/ui/money-copy';
import { useMoneyGate } from '@/ui/money-gate';


const perpMode = REAL_MONEY || (!IS_MAINNET && process.env.EXPO_PUBLIC_CLASHY_PERP_MODE === '1');
const eligibleById: Record<string, string[]> = eligibility;
/** Markets the desk cannot quote but Phoenix lists on cross margin: the call opens a player-signed directional leg. */
const directById: Record<string, string[]> = directMarkets;
const back = () => (router.canGoBack() ? router.back() : router.replace('/games' as Href));
type Result = { run: GameRun; verdict: string };

export default function GameScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const def = useMemo(() => GAMES.find((x) => x.id === id), [id]);
  const engineDef = useMemo(() => {
    const pool = def && eligibleById[def.id];
    if (!perpMode || !def || isQuiz(def) || !pool?.length) return def;
    return LEG_ENGINES.has(def.engine) ? realBoard(def, pool) ?? def : { ...def, pool };
  }, [def]);
  const insets = useSafeAreaInsets();
  const col = useDeskColumn(720);
  const column = useColumnWidth(720);
  const chartW = column - 2 * S.gutter;
  const pr = usePractice();
  const feed = useFeed();
  const { info } = useInfo();
  const [stake, setStake] = useState(10);
  // Real mode, player-signed legs: the smallest stake at which the worst lineup this game can deal is at least one lot per leg.
  const [minReal, setMinReal] = useState<number | null>(null);
  useEffect(() => {
    const direct = def ? directById[def.id] : undefined;
    const pool = def && (LEG_ENGINES.has(def.engine) ? eligibleById[def.id] : direct);
    if (!perpMode || !def || !pool?.length) return;
    // A direct call is one leg carrying the whole stake.
    const weight = LEG_ENGINES.has(def.engine) ? smallestWeight(def, pool) : 1;
    let live = true;
    fetchMinStake(pool.map(symbol => ({ symbol, weight }))).then(min => { if (live) setMinReal(min); }).catch(e => { if (live) setErr(errText(e)); });
    return () => { live = false; };
  }, [def]);
  useEffect(() => { if (minReal && stake < minReal) setStake(STAKES.find(s => s >= minReal) ?? stake); }, [minReal]); // eslint-disable-line react-hooks/exhaustive-deps
  const [phase, setPhase] = useState<Phase>('setup');
  const [round, setRound] = useState(1);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string>();
  const [result, setResult] = useState<Result | null>(null);
  const [rules, setRules] = useState(false);
  const runId = useRef<string | null>(null);
  // the bell freeze: once the round is settled, the engine draws the prices it was settled on (kit/freeze.ts)
  const [frozen, setFrozen] = useState<Frozen | null>(null);
  const ts = useTourScroll<React.ComponentRef<typeof ScrollView>>();
  const balance = pr.book?.balance ?? 0;
  const gt = useGameTrade();
  const gate = useMoneyGate();
  const { signer } = useWallet();
  const [venue, setVenue] = useState<ReturnType<typeof currentVenue>>();
  const [venueId, setVenueId] = useState<string | null>(null);
  useEffect(() => {
    const update = () => {
      const round = signer && currentVenue(signer);
      setVenue(round ? { ...round, legs: round.legs.map(leg => ({ ...leg })) } : undefined);
    };
    const detach = observeVenue(update);
    update();
    if (signer && perpMode) void restoreVenue(signer).catch(e => setErr(errText(e)));
    return detach;
  }, [signer]);
  const openLegs = (plan: PerpPlan, end: number, window?: number) => {
    const rid = runId.current;
    if (!rid || !def) return;
    const allowed = eligibleById[def.id] ?? [];
    // player-signed perps orders are a stake too: 18+ once, and none where money play is off
    if (signer && perpMode && gate.status === 'age') gate.ask();
    const why = !signer ? MONEY.signInToPlay : !perpMode ? QUIZ_LABEL
      : gate.status === 'blocked' ? 'Not available where you are · practice is'
      : gate.status !== 'ok' ? "Confirm you're 18+ once to send perps orders · practice round"
      : !realBoard(def, allowed) || plan.legs.some(l => !allowed.includes(l.symbol)) ? 'No perp lineup · practice' : null;
    if (why || !signer) {
      gt.start({ kind: 'none', why: why ?? QUIZ_LABEL }, stake, 0, 0);
      return;
    }
    setVenueId(rid);
    void (async () => {
      // Refuse a stake that leaves any leg of this exact lineup under one venue lot; the round stays practice.
      const min = await fetchMinStake(plan.legs.map(l => ({ symbol: l.symbol, weight: l.weight })));
      if (stake < min) {
        setVenueId(null);
        gt.start({ kind: 'none', why: `${MONEY.minOnchain(min)} · practice round` }, stake, 0, 0);
        return;
      }
      await startVenue(signer, rid, def.id, plan, stake, end, window);
    })().catch(e => setErr(errText(e)));
  };
  useScreenTour(def ? `game:${def.id}` : 'game:none', !!def && pr.ready);

  const begin = useCallback(async (endsAt?: number, call?: TradeCall | NoTrade | PerpPlan) => {
    if (!def) return false;
    setErr(undefined); setBusy(true);
    try {
      const run = await pr.startGame({ gameId: def.id, name: def.name, stake, endsAt });
      runId.current = run.id;
      setPhase('live');
      // the round's real trade, in the background: it never blocks or fails the game
      if (call?.kind === 'legs') {
        openLegs(call, endsAt!);
        return true;
      }
      if (perpMode && endsAt && call?.kind === 'above' && directById[def.id]?.includes(call.ticker)) {
        openLegs(directional(call.ticker, call.side === 'yes' ? 'long' : 'short', 'approximate'), endsAt);
        return true;
      }
      const allowed = def && eligibleById[def.id];
      const reason = isQuiz(def) ? QUIZ_LABEL : !allowed?.length ? 'No perp market · practice' : perpMode && call?.kind !== 'none' && (!allowed?.length || (call && !allowed.some(s => (s.startsWith('k') ? s.slice(1) : s) === call.ticker)))
        ? 'No perp for this call · practice' : IS_MAINNET && !REAL_MONEY ? 'Practice round · no order sent' : null;
      gt.start(reason ? { kind: 'none', why: reason } : call, stake, call && call.kind !== 'none' && call.secs ? call.secs : endsAt ? (endsAt - Date.now()) / 1000 : 0, GAMES.indexOf(def));
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      return true;
    } catch (e) { setErr(errText(e)); return false; } finally { setBusy(false); }
  }, [def, pr, stake, gt.start, signer]); // eslint-disable-line react-hooks/exhaustive-deps

  const end = useCallback((mult: number, verdict: string, lines: Line[]) => {
    const rid = runId.current;
    if (!rid) return;
    runId.current = null;
    setFrozen(freezeNow(feed));
    setPhase('done');
    if (signer) finishVenue(signer, rid);
    gt.finish();
    pr.finishGame(rid, mult, lines).then((run) => {
      setResult({ run, verdict });
      Haptics.notificationAsync(run.result === 'won' ? Haptics.NotificationFeedbackType.Success : run.result === 'lost' ? Haptics.NotificationFeedbackType.Error : Haptics.NotificationFeedbackType.Warning);
      setTimeout(() => ts.scroller.by(10_000), 120);
    }).catch((e) => setErr(errText(e)));
  }, [pr, ts.scroller, gt.finish, signer]); // eslint-disable-line react-hooks/exhaustive-deps

  const abandon = useCallback((why: string) => {
    const rid = runId.current;
    if (!rid) return;
    runId.current = null;
    setFrozen(freezeNow(feed));
    setPhase('done');
    if (signer) finishVenue(signer, rid);
    gt.finish(); // the trade still settles at its own bell on the oracle price
    pr.abandonGame(rid).then(() => setResult({ run: { id: rid, gameId: def?.id ?? '', name: def?.name ?? '', stake, startedAt: Date.now(), result: 'abandoned', payout: stake, pnl: 0 }, verdict: why }))
      .catch((e) => setErr(errText(e)));
  }, [pr, def, stake, gt.finish, signer]); // eslint-disable-line react-hooks/exhaustive-deps

  const again = () => { setFrozen(null); gt.reset(); setVenueId(null); setResult(null); setErr(undefined); setPhase('setup'); setRound((r) => r + 1); ts.scroller.by(-10_000); };

  if (!def) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top + 8, paddingHorizontal: S.gutter }}>
        <BackBtn onPress={back} />
        <Pending title="No such game" body="It may have been renamed." action="All games" onAction={() => router.replace('/games' as Href)} />
      </View>
    );
  }

  const Engine = ENGINES[def.engine];
  const api: GameApi = {
    def: engineDef!, feed: phase === 'done' && frozen ? frozenFeed(feed, frozen) : feed, info, stake, balance, phase, busy, round, width: chartW,
    begin, end, abandon, openLegs, fail: setErr,
    stakeRow: <StakeRow value={stake} onChange={setStake} balance={balance} disabled={phase !== 'setup'} minReal={minReal} />,
  };
  const history = (pr.book?.games ?? []).filter((x) => x.gameId === def.id && x.result !== 'abandoned').slice(0, 20);
  const wins = history.filter((x) => x.result === 'won').length;
  const net = history.reduce((a, x) => a + (x.pnl ?? 0), 0);

  return (
    <ScrollView ref={ts.ref} onScroll={ts.onScroll} scrollEventThrottle={16} style={{ flex: 1, backgroundColor: C.bg }}
      contentContainerStyle={[{ paddingTop: insets.top + 8, paddingHorizontal: S.gutter, paddingBottom: insets.bottom + 40 }, col]}>
      <TourScroll value={ts.scroller}>
        <Row style={{ justifyContent: 'space-between' }}>
          <BackBtn onPress={back} />
          <Row style={{ gap: 8 }}>
            {['opening', 'live', 'settling', 'settled'].includes(gt.st.s) || (venue && venue.id === venueId) ? (
              <View style={{ backgroundColor: 'rgba(48,209,88,0.16)', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
                <Txt v="small" color={C.up} style={{ fontSize: 11.5 }}>{REAL_MONEY ? 'Real USDC' : IS_MAINNET ? 'USDC' : 'Devnet test USDC'}</Txt>
              </View>
            ) : <PaperBadge />}
            <TourTarget id="g-rules">
              <Pressable onPress={() => setRules(true)} accessibilityRole="button" accessibilityLabel="How to play" hitSlop={6}
                style={({ pressed }) => ({ height: 38, paddingHorizontal: 14, borderRadius: 19, backgroundColor: pressed ? '#24242C' : C.s2, justifyContent: 'center' })}>
                <Txt v="small" color={C.ink} style={{ ...FONT.semi }}>How to play</Txt>
              </Pressable>
            </TourTarget>
          </Row>
        </Row>

        {/* the hero: what this game is */}
        <TourTarget id="g-hero" style={{ marginTop: 14 }}>
          <GameHero def={def} record={{ wins, played: history.length, net }} />
        </TourTarget>

        {isQuiz(def) ? <Txt v="small" style={{ marginTop: 8 }}>{QUIZ_LABEL}</Txt> : !eligibleById[def.id]?.length ? <Txt v="small" style={{ marginTop: 8 }}>No perp market · practice</Txt> : null}
        <MarketClosedBanner def={def} style={{ marginTop: 10 }} />
        <View testID={`game-${def.id}-${phase}`} style={{ marginTop: 16 }}>
          {!pr.ready ? <Txt v="small">Loading…</Txt> : <Engine key={round} g={api} />}
        </View>
        {feed.error() ? <View style={{ marginTop: 12 }}><ErrorLine msg={`Live prices: ${feed.error()}`} /></View> : null}
        {err ? <View style={{ marginTop: 12 }}><ErrorLine msg={err} /></View> : null}
        {venue && venue.id === venueId && venue.game === def.id ? <VenueStrip round={venue} /> : <TradeStrip stake={stake} hidden={!!def.p?.blind && phase !== 'done'} st={gt.st} txs={gt.txs} />}

        {result ? <ResultCard run={result.run} verdict={result.verdict} tint={def.tint} onAgain={again} streak={winStreak(pr.book?.games ?? [])} /> : null}
      </TourScroll>

      <RulesSheet def={def} open={rules} onClose={() => setRules(false)} />
    </ScrollView>
  );
}

