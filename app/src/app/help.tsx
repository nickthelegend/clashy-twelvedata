// How Clashy works: a plain-words help center. One section per part of the game (Clash, Royale, Squads, the Weekly
// Cup, fees, playing safe, your money), each with its clay art, the key facts and tap-to-open questions.
// The fee rate is read live from the program's config account (the rake on clashes, Royales and squad wars) and from
// the house desk (the edge priced into game-trade payouts, a separate number), and the play-safe section shows your own
// limit and break when you are signed in. Open a section directly with /help?topic=fees (or /help#fees on web).
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { Image } from 'expo-image';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Linking, Platform, Pressable, ScrollView, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, LinearTransition, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { IS_LOCAL_NET, NET, P, PROGRAM_ID, REAL_MONEY } from '@/chain/client';
import { readDesk } from '@/chain/game-trade';
import { readProfile, reader, usePoll } from '@/chain/social';
import { useWallet } from '@/chain/wallet';
import { TourScroll, TourTarget, useScreenTour, useTourScroll } from '@/tour';
import { ClayLoop, type ClayName } from '@/ui/clay';
import { ART, BackBtn, Btn, ErrorLine, Row, Txt } from '@/ui/kit';
import { useDeskColumn } from '@/ui/layout';
import { C, F, FONT, S, fmtUsd } from '@/ui/tokens';
import { MONEY, usdcAmt } from '@/ui/money-copy';

const CARD = '#111116';
const HAIR = '#1F1F27';

type TopicKey = 'clash' | 'royale' | 'squads' | 'cup' | 'fees' | 'safe' | 'money';
const TOPICS: { key: TopicKey; label: string }[] = [
  { key: 'clash', label: 'Clash' }, { key: 'royale', label: 'Royale' }, { key: 'squads', label: 'Squads' },
  { key: 'cup', label: 'Weekly Cup' }, { key: 'fees', label: 'Fees' }, { key: 'safe', label: 'Play safe' }, { key: 'money', label: 'Your money' },
];
const ALIAS: Record<string, TopicKey> = {
  clash: 'clash', duel: 'clash', royale: 'royale', squads: 'squads', squad: 'squads', stash: 'safe', savings: 'safe', cup: 'cup',
  fees: 'fees', fee: 'fees', safe: 'safe', limits: 'safe', limit: 'safe', responsible: 'safe', break: 'safe', money: 'money', wallet: 'money',
};
const toTopic = (s?: string | string[]) => {
  const v = (Array.isArray(s) ? s[0] : s)?.replace(/^#/, '').toLowerCase();
  return v ? ALIAS[v] ?? null : null;
};

/** The program's fee in basis points, from its config account (set once at launch, readable by anyone). */
async function readRakeBps(): Promise<number> {
  const c = await reader.account.config.fetch(P.config);
  return c.rakeBps;
}
/** Exactly as the program splits a pot: fee = floor(pot × bps / 10 000) in USDC base units. */
const split = (potUsdc: number, bps: number) => {
  const base = Math.round(potUsdc * 1e6);
  const fee = Math.floor((base * bps) / 10_000);
  return { fee: fee / 1e6, rest: (base - fee) / 1e6 };
};
const pct = (bps: number) => `${(bps / 100).toFixed(bps % 100 ? 1 : 0)}%`;
/** What a 5 USDC even-odds game prediction pays on a win with the desk's edge, exactly as the program prices it:
 *  multiplier = floor(2x × (10 000 − edge) / 10 000), payout = floor(stake × multiplier / 10 000). */
const evenOddsPayout = (edgeBps: number) => {
  const m = Math.max(10_000, Math.floor((20_000 * (10_000 - edgeBps)) / 10_000));
  return Math.floor((5_000_000 * m) / 10_000) / 1e6;
};

/* ---------- pieces ---------- */
function Chevron({ color = C.muted }: { color?: string }) {
  return <Svg width={18} height={18} viewBox="0 0 24 24"><Path d="M6 9l6 6 6-6" stroke={color} strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>;
}

function Faq({ q, children, open, onToggle, last }: { q: string; children: ReactNode; open: boolean; onToggle: () => void; last?: boolean }) {
  const rot = useSharedValue(open ? 1 : 0);
  useEffect(() => { rot.value = withTiming(open ? 1 : 0, { duration: 200 }); }, [open, rot]);
  const chev = useAnimatedStyle(() => ({ transform: [{ rotate: `${rot.value * 180}deg` }] }));
  return (
    <Animated.View layout={LinearTransition.duration(220)} style={{ borderTopWidth: 1, borderTopColor: HAIR, overflow: 'hidden', borderBottomLeftRadius: last ? 24 : 0, borderBottomRightRadius: last ? 24 : 0 }}>
      <Pressable onPress={onToggle} accessibilityRole="button" accessibilityState={{ expanded: open }}
        style={({ pressed }) => ({ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: pressed ? '#17171D' : 'transparent' })}>
        <Txt v="label" color={open ? C.ink : '#D6D6DD'} style={{ flex: 1, fontSize: 15, lineHeight: 20 }}>{q}</Txt>
        <Animated.View style={chev}><Chevron color={open ? C.ink : C.muted} /></Animated.View>
      </Pressable>
      {open ? (
        <Animated.View entering={FadeIn.duration(220)} exiting={FadeOut.duration(120)} style={{ paddingHorizontal: 16, paddingBottom: 16, marginTop: -2 }}>
          {children}
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}
const A = ({ children }: { children: ReactNode }) => <Txt v="body" color="#B9B9C3" style={{ fontSize: 14.5, lineHeight: 21 }}>{children}</Txt>;
const B = ({ children, color = C.ink }: { children: ReactNode; color?: string }) => <Text style={{ ...FONT.semi, color }}>{children}</Text>;

function Fact({ text, color = C.ink, bg = '#1C1C23' }: { text: string; color?: string; bg?: string }) {
  return (
    <View style={{ backgroundColor: bg, borderRadius: 10, paddingHorizontal: 10, height: 30, justifyContent: 'center' }}>
      <Txt v="small" color={color} style={{ ...FONT.bold, fontSize: 12 }}>{text}</Txt>
    </View>
  );
}

type Q = { q: string; a: ReactNode };
function Section({ id, title, lead, loop, still, tint, facts, faqs, focus, extra, onLayout }: {
  id: TopicKey; title: string; lead: string; loop: ClayName; still: number; tint: string; facts: { text: string; color?: string; bg?: string }[];
  faqs: Q[]; focus: boolean; extra?: ReactNode; onLayout: (id: TopicKey, e: LayoutChangeEvent) => void;
}) {
  const [open, setOpen] = useState<number | null>(focus ? 0 : null);
  useEffect(() => { if (focus) setOpen((o) => (o === null ? 0 : o)); }, [focus]);
  return (
    <View onLayout={(e) => onLayout(id, e)} style={{ marginTop: 14 }}>
      {/* the tour lights a section's card as help-<topic> */}
      <TourTarget id={`help-${id}`}>
      <Animated.View entering={FadeInDown.duration(320)} style={{ backgroundColor: CARD, borderRadius: 26, borderWidth: focus ? 1.5 : 1, borderColor: focus ? tint + 'AA' : 'transparent' }}>
        <Row style={{ gap: 14, padding: 16, alignItems: 'center' }}>
          <View style={{ width: 84, height: 84, borderRadius: 22, backgroundColor: tint + '1F', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
            {focus ? <ClayLoop name={loop} size={84} style={{ backgroundColor: 'transparent' }} /> : <Image source={still} style={{ width: 76, height: 76 }} contentFit="contain" />}
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt v="title" color={tint} lines={1} style={{ fontSize: 22, lineHeight: 27, letterSpacing: -0.5 }}>{title}</Txt>
            <Txt v="small" color="#C9C9D1" style={{ marginTop: 4, lineHeight: 18, fontSize: 13 }}>{lead}</Txt>
          </View>
        </Row>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: 16, paddingBottom: 14, marginTop: -2 }}>
          {facts.map((f) => <Fact key={f.text} {...f} />)}
        </View>
        {extra ? <View style={{ paddingHorizontal: 16, paddingBottom: 14 }}>{extra}</View> : null}
        {faqs.map((f, i) => (
          <Faq key={f.q} q={f.q} open={open === i} onToggle={() => setOpen((o) => (o === i ? null : i))} last={i === faqs.length - 1}>{f.a}</Faq>
        ))}
      </Animated.View>
      </TourTarget>
    </View>
  );
}

/** Pot math table for the Fees section, computed with the live rate. */
function PotTable({ bps }: { bps: number }) {
  const rows = [5, 10, 25].map((s) => ({ s, ...split(s * 2, bps) }));
  const cell = { flex: 1, textAlign: 'right' as const, fontVariant: ['tabular-nums' as const] };
  // dollars only in a real-money build; the beta's amounts are test USDC (named in the line under the table)
  const amt = (n: number) => (REAL_MONEY ? fmtUsd(n) : n.toFixed(2));
  return (
    <View style={{ backgroundColor: '#17171D', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 }}>
      <Row style={{ height: 32 }}>
        {['Stake', 'Pot', 'Fee', 'Winner gets'].map((h, i) => (
          <Txt key={h} v="small" color={C.dim} style={[{ fontSize: 11.5, ...FONT.semi }, i ? cell : { flex: 0.8 }]}>{h}</Txt>
        ))}
      </Row>
      {rows.map((r) => (
        <Row key={r.s} style={{ height: 36, borderTopWidth: 1, borderTopColor: HAIR }}>
          <Txt v="label" style={{ flex: 0.8, fontVariant: ['tabular-nums'] }}>{REAL_MONEY ? `$${r.s}` : r.s}</Txt>
          <Txt v="label" color="#C9C9D1" style={cell}>{amt(r.s * 2)}</Txt>
          <Txt v="label" color={C.muted} style={cell}>{amt(r.fee)}</Txt>
          <Txt v="label" color={C.up} style={cell}>{amt(r.rest)}</Txt>
        </Row>
      ))}
    </View>
  );
}

/* ---------- screen ---------- */
export default function Help() {
  const insets = useSafeAreaInsets();
  const col = useDeskColumn(720);
  const params = useLocalSearchParams<{ topic?: string }>();
  const wallet = useWallet();
  const me = wallet.signer?.publicKey ?? null;
  const rake = usePoll(readRakeBps, 60_000);
  // game trades don't pay the rake: the house desk prices its edge into each payout (judge 3 round 4, N-M2)
  const desk = usePoll(() => readDesk(reader), 60_000);
  const prof = usePoll(() => (me ? readProfile(me) : Promise.resolve(null)), 10_000, [me?.toBase58()]);

  const hash = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.hash : '';
  const initial = toTopic(params.topic) ?? toTopic(hash);
  const [focus, setFocus] = useState<TopicKey | null>(initial);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const ys = useRef<Partial<Record<TopicKey, number>>>({});
  const jumped = useRef(false);

  useEffect(() => { const t = toTopic(params.topic); if (t) { setFocus(t); jumped.current = false; } }, [params.topic]);
  const jump = (k: TopicKey) => {
    const y = ys.current[k];
    if (y !== undefined) scroll.current?.scrollTo({ y: Math.max(0, y - 8), animated: true });
  };
  const onLayout = (id: TopicKey, e: LayoutChangeEvent) => {
    ys.current[id] = e.nativeEvent.layout.y;
    if (focus === id && !jumped.current) { jumped.current = true; setTimeout(() => jump(id), 60); }
  };
  const pick = (k: TopicKey) => { setFocus(k); jump(k); };

  const bps = rake.status === 'ready' ? rake.data : null;
  const r = bps ?? 300; // examples use the launch rate until the live one is read
  const rate = bps === null ? '…' : pct(bps);
  const edgeBps = desk.status === 'ready' ? desk.data?.edgeBps ?? null : null;
  const noDesk = desk.status === 'ready' && !desk.data;
  const edge = edgeBps === null ? '…' : pct(edgeBps);
  const ten = split(20, r);
  const royale = split(2 * 16, r);
  const p = prof.status === 'ready' ? prof.data : null;
  const now = Date.now() / 1000;
  const usedToday = p && p.day === Math.floor(now / 86_400) ? p.stakedToday : 0;
  const onBreak = !!p && p.breakUntil > now;
  const explorer = () => Linking.openURL(`https://explorer.solana.com/address/${PROGRAM_ID.toBase58()}${IS_LOCAL_NET ? `?cluster=custom&customUrl=${encodeURIComponent(NET.base)}` : ''}`);
  const ts = useTourScroll(scroll);
  // the Fees card grows a line once the live rate is read, so the tour waits for it
  useScreenTour('help', rake.status !== 'loading');

  return (
    <ScrollView ref={scroll} onScroll={ts.onScroll} scrollEventThrottle={16} style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ ...col, paddingTop: insets.top + 8, paddingHorizontal: S.gutter, paddingBottom: insets.bottom + 40 }}>
      <TourScroll value={ts.scroller}>
      <Row style={{ gap: 10 }}><BackBtn onPress={() => (router.canGoBack() ? router.back() : router.replace('/' as Href))} /></Row>

      {/* hero */}
      <View style={{ marginTop: 12, borderRadius: 28, overflow: 'hidden', backgroundColor: CARD }}>
        <ClayLoop name="hero" width="100%" height={180} cover />
        <View style={{ padding: 18, paddingTop: 14 }}>
          <Txt v="title" style={{ fontSize: 30, lineHeight: 35, letterSpacing: -1 }}>How Clashy works</Txt>
          <Txt v="body" color="#B9B9C3" style={{ marginTop: 6, lineHeight: 20 }}>Call the price. Settle it in 60 seconds. {REAL_MONEY ? 'Real USDC.' : 'Beta: practice money and test USDC.'}</Txt>
        </View>
      </View>

      {/* topic jump chips */}
      <TourTarget id="help-topics" style={{ marginTop: 14 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -S.gutter }} contentContainerStyle={{ paddingHorizontal: S.gutter, gap: 8 }}>
        {TOPICS.map((t) => {
          const on = focus === t.key;
          return (
            <Pressable key={t.key} onPress={() => pick(t.key)} accessibilityRole="button" accessibilityState={{ selected: on }}
              style={({ pressed }) => ({ height: 44, paddingHorizontal: 16, borderRadius: 22, justifyContent: 'center', backgroundColor: on ? C.white : pressed ? '#24242C' : C.s2, transform: [{ scale: pressed ? 0.96 : 1 }] })}>
              <Txt v="label" color={on ? '#000' : C.ink} style={{ fontSize: 13.5 }}>{t.label}</Txt>
            </Pressable>
          );
        })}
      </ScrollView>
      </TourTarget>

      <Section id="clash" focus={focus === 'clash'} onLayout={onLayout} title="Clash" tint={C.opp} loop="duel" still={ART.tileDuel}
        lead="1 v 1 sealed calls. Best call takes the pot."
        facts={[{ text: REAL_MONEY ? '$5 · $10 · $25' : `5 · 10 · 25 ${MONEY.usdc}` }, { text: 'Crypto · 60 s', color: C.brandSoft }, { text: 'Perps clash · free practice', color: '#FFC94A' }, { text: bps === 0 ? 'Ties refund' : 'Ties split the pot', color: C.up }]}
        faqs={[
          { q: 'How does it work?', a: <A>Stake <B>5, 10 or 25 {MONEY.usdc}</B> on SOL, BTC or ETH for <B>60 seconds</B>. You each call up or down; the best call at the bell wins.</A> },
          { q: 'Can my rival see my call?', a: <A>No. Calls stay sealed until you both lock in.</A> },
          { q: 'What does the winner get?', a: <A>Both stakes minus the {rate} fee. A 10 {MONEY.usdc} clash pays <B color={C.up}>{usdcAmt(ten.rest)}</B>.</A> },
          // a played tie pays the same fee as a win (program audit M-4); only a clash that couldn't finish is refunded in full
          { q: 'A tie?', a: bps === 0 ? <A>Both stakes back in full: there is no fee on devnet.</A>
            : <A>Both stakes back minus the {rate} fee, split evenly: a 10 {MONEY.usdc} tie returns <B>{usdcAmt(ten.rest / 2)}</B> each. A clash that couldn't finish is refunded in full.</A> },
          { q: 'Nobody joins?', a: <A>Cancel an unjoined clash for a full refund. After 10 idle minutes either player can end it; a no-show forfeits. Or send the clash link to a friend, or practise against Clashy Bot while you wait.</A> },
          { q: 'What is a perps clash?', a: <A>Each of you opens your <B>own</B> perps order on the same market for 60 s. Nothing passes between you: Clashy only keeps score, and the best <B>return on size</B> (net P&L ÷ position size) wins, so leverage can't buy it. Play it free now in Practice, against Clashy Bot or a friend by link (simulated fills on Phoenix's live book, no order sent). With mainnet, each order goes to Phoenix from your own wallet.</A> },
          { q: 'Why is Stocks an hour?', a: <A>A stocks clash is the same sealed 1v1 call on <B>NVIDIA, Tesla, Apple, the S&P 500 or Alphabet</B>, rolled for both of you, on the prices the crank pushes on chain. Stocks move far less than coins in a minute, so it runs <B>one hour</B> instead of 60 s.</A> },
          { q: 'What is a USDC duel?', a: <A>A devnet showcase: the same 60 s clash with leverage <B>up to 50×</B>, test USDC against test USDC, settled on chain. A move against you that eats your whole stake liquidates you on the spot.{REAL_MONEY ? '' : ' No venue order is sent: it settles on the on-chain price.'}</A> },
        ]} />

      <Section id="royale" focus={focus === 'royale'} onLayout={onLayout} title="Royale" tint="#FFC94A" loop="royale" still={ART.tileRoyale}
        lead="Up to 16 players. Wrong call, lose a heart."
        facts={[{ text: `${usdcAmt(2, 0)} entry` }, { text: '2 to 16 seats' }, { text: '1 to 3 hearts', color: C.opp }, { text: '10 s rounds', color: C.brandSoft }]}
        faqs={[
          { q: 'How does it work?', a: <A>Join for <B>{usdcAmt(2, 0)}</B> and call up or down every 10 seconds. A wrong call costs a heart; no hearts, you're out.</A> },
          { q: 'Who wins?', a: <A>The last one standing. If the rounds run out, the most hearts split the pot.</A> },
          { q: 'How big is the pot?', a: <A>Every entry minus the {rate} fee. A full table pays <B color={C.up}>{usdcAmt(royale.rest)}</B>.</A> },
          { q: 'Table never fills?', a: <A>Cancelled before round 1, every entry comes back in full.</A> },
        ]} />

      <Section id="squads" focus={focus === 'squads'} onLayout={onLayout} title="Squads" tint={C.brandSoft} loop="onSquad" still={ART.onSquad}
        lead="Your crew: chat, a shared chest, squad wars."
        facts={[{ text: 'No squad limit' }, { text: 'Free to join', color: C.up }, { text: 'Squad wars', color: C.opp }]}
        faqs={[
          { q: 'What is a squad?', a: <A>Players with a chat, a shared USDC chest and a level. Join <B>as many as you like</B>; starting one is free.</A> },
          { q: 'How does the chest work?', a: <A>Deposit USDC for shares; trades go by share-weighted vote. Cash out any time, and before you leave.</A> },
          { q: 'What is a squad war?', a: <A>Your captain declares on a rival squad. <B>Only members who enlist stake</B>, up to $5 a side from their own share; the rest of the chest is never at risk. They vote war trades by ticket, two of them must back each one, and it enters at the next price. Best return at the bell takes the pot minus the {rate} fee; a tie refunds.</A> },
          { q: 'Who runs it?', a: <A>The captain, who started it, declares wars. Members chat, deposit, vote and clash.</A> },
        ]} />

      <Section id="cup" focus={focus === 'cup'} onLayout={onLayout} title="Weekly Cup" tint="#FFD66B" loop="cupBig" still={ART.cupBig}
        lead="This week's best callers. Fresh every Monday."
        facts={[{ text: 'Resets Monday 00:00 UTC' }, { text: 'No entry fee', color: C.up }]}
        faqs={[
          { q: 'How is it scored?', a: <A>Clash points from this week's settled 1v1 clashes: <B>+25 a win, −15 a loss</B>, wins break ties. Stakes and stocks don't count. All read from the chain.</A> },
          { q: 'When does it reset?', a: <A>Monday 00:00 UTC. Everyone starts the week at zero.</A> },
          { q: 'Do I sign up?', a: <A>No. Finish a clash and you're on the board.</A> },
        ]} />

      <Section id="fees" focus={focus === 'fees'} onLayout={onLayout} title="Fees" tint={C.ink} loop="spend" still={ART.spend}
        lead={REAL_MONEY ? `${bps === null ? 'A small cut' : pct(bps)} of a clash pot, only on payouts${noDesk ? '' : `; games price a ${edge} house edge into each payout`}.`
          : bps === null ? 'Practice is free. Reading the devnet fees…'
          : `Practice is free. ${bps === 0 ? 'Clashes take no fee on devnet: the winner gets the whole test-USDC pot.' : `Clashes keep ${pct(bps)} of a test-USDC pot.`}${noDesk ? '' : ` Games are different: the house desk prices a ${edge} edge into each payout.`}`}
        facts={REAL_MONEY ? [{ text: `Clashes: ${rate} of the pot` }, ...(noDesk ? [] : [{ text: `Games: ${edge} edge` }]), { text: 'Network fees on us', color: C.up }, { text: 'Free in and out', color: C.up }]
          : [{ text: 'Practice: free', color: C.up }, { text: `Clashes: ${rate}` }, ...(noDesk ? [] : [{ text: `Games: ${edge} edge` }]), { text: 'Network fees on us', color: C.up }]}
        extra={(
          <View>
            <PotTable bps={r} />
            {rake.status === 'error' ? <ErrorLine msg={`Live rate unavailable · showing ${pct(r)}`} onRetry={rake.reload} />
              : <Txt v="small" style={{ fontSize: 11.5, marginTop: 8, lineHeight: 16 }}>{bps === null ? 'Reading the rate…' : `Clash pots · live rate ${pct(bps)} · rounded down${REAL_MONEY ? '' : ` · amounts in ${MONEY.usdc}`}`}</Txt>}
            {desk.status === 'error' && <ErrorLine msg="The house desk's edge is unavailable right now" onRetry={desk.reload} />}
          </View>
        )}
        faqs={[
          { q: 'What does Clashy charge?', a: REAL_MONEY ? <A>{rate} of the pot when a game pays out, and of a tied clash's pot. Refunds, cancels, clashes that couldn't finish and tied squad wars are free.</A>
            : <A>Nothing for practice. In the devnet showcase, 1v1 clashes, Royales and squad wars keep <B>{rate}</B> of a test-USDC pot when they pay out or a clash ties. Refunds, cancels, clashes that couldn't finish and tied squad wars are free.</A> },
          ...(noDesk ? [] : [{ q: 'And the games?', a: edgeBps === null
            ? <A>Game trades are priced by the house desk, with its edge built into each payout. Reading the edge…</A>
            : <A>Game trades don't pay the clash fee: you trade against the house desk, which prices a <B>{edge}</B> edge into each payout. A prediction pays fair odds minus {edge} (a 5 {MONEY.usdc} even-odds call that wins pays <B color={C.up}>{usdcAmt(evenOddsPayout(edgeBps))}</B>, not 10), and a perp keeps {edge} of its profit. The multiplier on the trade screen already includes it.</A> }]),
          { q: 'How will Clashy make money?', a: <A>Not from the beta. The plan: a builder fee on perps clashes, where each player trades their own order from their own wallet and Clashy only scores, and sponsored squad seasons that are free to enter. Stake-against-stake duels and Royales stay a devnet showcase with test USDC.</A> },
          { q: 'Network fees?', a: <A>Never. Clashy pays them; you only need USDC.</A> },
          { q: 'Deposit or withdraw fees?', a: <A>None.</A> },
        ]} />

      <Section id="safe" focus={focus === 'safe'} onLayout={onLayout} title="Play safe" tint={C.brand} loop="limits" still={ART.limits}
        lead={REAL_MONEY ? 'Real money. Your limits hold, even against you.' : 'No real money in the beta. Limits still hold.'}
        facts={[{ text: 'On-chain daily limit' }, { text: 'Lowering is instant', color: C.up }, { text: 'Raising waits 24 h', color: '#FFC94A' }]}
        extra={me ? (
          <View style={{ backgroundColor: '#17171D', borderRadius: 18, padding: 14 }}>
            <Txt v="label" color={C.muted} style={{ fontSize: 13 }}>Your limits</Txt>
            {prof.status === 'loading' ? <Txt v="small" style={{ marginTop: 6 }}>Loading…</Txt>
              : prof.status === 'error' ? <ErrorLine msg={prof.error} onRetry={prof.reload} />
              : !p ? <Txt v="small" style={{ marginTop: 6, lineHeight: 18 }}>Pick a name first · starts at $50 a day</Txt> : (
                <>
                  <Row style={{ marginTop: 8, alignItems: 'flex-end' }}>
                    <Txt v="title" style={{ fontSize: 28, fontVariant: ['tabular-nums'] }}>{fmtUsd(p.dailyLimit)}</Txt>
                    <Txt v="small" style={{ marginLeft: 6, marginBottom: 6 }}>a day</Txt>
                    <View style={{ flex: 1 }} />
                    <Txt v="small" style={{ marginBottom: 6 }}>{fmtUsd(usedToday)} used today</Txt>
                  </Row>
                  <View style={{ height: 6, borderRadius: 3, backgroundColor: '#24242C', marginTop: 8, overflow: 'hidden' }}>
                    <View style={{ width: `${Math.min(100, p.dailyLimit ? (usedToday / p.dailyLimit) * 100 : 0)}%`, height: 6, backgroundColor: usedToday >= p.dailyLimit ? C.down : C.brand }} />
                  </View>
                  {p.pendingAt ? <Txt v="small" style={{ marginTop: 8 }}>{fmtUsd(p.pendingLimit)} from {new Date(p.pendingAt * 1000).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</Txt> : null}
                  <Txt v="small" color={onBreak ? C.up : C.muted} style={{ marginTop: 6 }}>{onBreak ? `On a break until ${new Date(p.breakUntil * 1000).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}` : 'No break set'}</Txt>
                  <Btn title="Change limits" kind="ghost" h={44} style={{ marginTop: 12 }} onPress={() => router.push('/stash' as Href)} />
                </>
              )}
          </View>
        ) : undefined}
        faqs={[
          { q: 'What is the daily limit?', a: <A>The most you can stake per UTC day, from <B>$50</B>. The program checks every stake, so no app can pass it.</A> },
          { q: 'Why does raising take 24 h?', a: <A>So a bad moment can't become a bad day. Lowering is instant.</A> },
          { q: 'What is a break?', a: <A>1, 7 or 30 days with no games. It <B>can't be shortened</B>; your wallet stays yours to withdraw from.</A> },
          { q: 'Why do some games say 500× or 2,000×?', a: <A>Those are <B>game multipliers</B> on a price move, practice only. Leverage in Clashy stops at 50×, and real perps clashes will follow the venue's and your region's caps.</A> },
          { q: 'How much should I play with?', a: <A>Only what you can afford to lose. If it stops being fun, take a break and talk to someone you trust.</A> },
        ]} />

      <Section id="money" focus={focus === 'money'} onLayout={onLayout} title="Your money" tint="#5AC8FA" loop="onInvest" still={ART.onInvest}
        lead="Your wallet, your key. Only game rules move stakes."
        facts={[{ text: 'Your own wallet' }, { text: 'USDC only', color: '#5AC8FA' }, { text: 'Key stays yours', color: C.up }]}
        faqs={[
          { q: 'Is this real money?', a: REAL_MONEY ? <A>Yes: USDC on Solana mainnet, in your own wallet.</A>
            : <A><B>No.</B> The beta runs on Solana devnet with practice money and free test USDC. Neither has cash value: no deposits, withdrawals or prizes.</A> },
          { q: 'Is this gambling? Is it legal where I live?', a: <A>The beta stakes nothing of value. Stakes between players on prices count as gambling or a binary option in many places, including the US, the EU, India and the UAE, so Clashy's plan avoids them: perps clashes score trades each player makes from their own wallet, and season prizes come from sponsors, free to enter. Anything with money opens only after legal review, with a region check and an 18+ check. Don't use Clashy where the law doesn't allow it.</A> },
          { q: 'Where is my money?', a: <A>In your own Solana wallet, made at sign-in. No seed phrase, USDC only.</A> },
          { q: 'Where is my stake mid-game?', a: <A>In the program's escrow until the game settles. Beta caveat: one admin key can still upgrade the program; a multisig comes before mainnet.</A> },
          { q: 'Can Clashy use my key?', a: <A>No. It lives with Privy, and you can export it from Settings.</A> },
          { q: 'Can I check all this?', a: <A>Yes. Every stake, payout and fee is a public Solana transaction.</A> },
        ]} />

      <TourTarget id="help-chain" style={{ marginTop: 18 }}>
      <Pressable onPress={explorer} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 20, padding: 14, backgroundColor: '#0E0E12', opacity: pressed ? 0.7 : 1 })}>
        <Image source={ART.levelStar} style={{ width: 40, height: 40 }} contentFit="contain" />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt v="label">Rules run on-chain</Txt>
          <Txt v="small" style={{ marginTop: 2 }}>View the program</Txt>
        </View>
        <Txt v="label" color={C.muted}>›</Txt>
      </Pressable>
      </TourTarget>
      </TourScroll>
    </ScrollView>
  );
}
