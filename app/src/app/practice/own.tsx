// Perps clash (practice): /practice/own. The business Clashy pitches, playable today with practice money: each side
// opens its OWN perps order on the same Phoenix market, sized and levered as it likes, and nothing passes between the
// two. At the bell both orders close against the live book and the better return on SIZE wins (net P&L ÷ position size,
// so leverage can't buy the win: chain/own-challenge.ts). Clashy only scores.
//
// Rivals: Clashy Bot (opens its own order on the other side at the same moment), or a friend, async: a link carries
// the sharer's trade and score (?coin=SOL&vs=l.10.0.0342.0.34&ref=…) and their minute (&at=<unix s>&mv=<move %>); the
// friend trades the same market for their own 60 seconds and the two scores are compared, with both minutes' market
// moves shown side by side (Phoenix keeps 1-minute candles only, so the challenger's exact minute can't be replayed).
// Either side can send theirs back.
//
// Practice: your order is a paper position in your Practice book (src/chain/practice.ts), filled level by level against
// Phoenix's LIVE order book (the asks for a long, the bids for a short) at Phoenix's taker fee, with Phoenix's funding
// rate; closed the same way at the bell. Clashy Bot opens its own order on the same book at the same moment. Nothing is
// signed or sent to Phoenix: every fill is simulated on real prices, and the screen says so. With mainnet, each player's
// order would be a real Phoenix order from their own wallet and Clashy would earn a builder fee on it, never a pot cut.
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  bookFresh, fillQty, fillUsd, fundingNow, mid, spreadBps, useBookFeed,
} from '@/chain/venues';
import {
  borrowCost, closeFeeAt, isFresh, movePnl, notional, pnlOf, resolveMarket, usePractice, usePrices,
  type Closed, type Market, type Position, type Side,
} from '@/chain/practice';
import { useProfiles, type Profile } from '@/chain/social';
import { errText } from '@/chain/useChain';
import { useWallet } from '@/chain/walletCore';
import { CoinToken, LiveBoard, coinName } from '@/ui/clash';
import { ProfileAvatar } from '@/ui/feed';
import { BackBtn, ErrorLine, LiveChart, LiveDot, Row, Txt } from '@/ui/kit';
import { useColumnWidth, useDeskColumn } from '@/ui/layout';
import { BarBtn, BotPic, BotTag, PaperBadge } from '@/ui/practice-kit';
import { C, FONT, S, fmtUsd } from '@/ui/tokens';
import { countInviteOpen, myRef, trackClashDone } from '@/data/growth';
import { practiceLink, shareUrl } from '@/ui/challenge';
import {
  challengerName, decodeChallenge, encodeChallenge, encodeMinute, fmtMinute, fmtScore, liveBoard, minuteMove, roundTripPct, sideNums, winnerOf, type OwnChallenge,
} from '@/chain/own-challenge';

const COINS = ['SOL', 'BTC', 'ETH'] as const;
type Coin = (typeof COINS)[number];
/** Leverage chips: capped at 50x (and at the market's own cap). */
const LEVS = [2, 5, 10, 25, 50] as const;
const MARGINS = [5, 10, 25, 100] as const;
const ROUND_SECS = 60;
const BOT = 'Clashy Bot';

const back = () => (router.canGoBack() ? router.back() : router.replace('/practice' as Href));
const usd2 = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const signed = (n: number) => `${n >= 0 ? '+' : '−'}${usd2(Math.abs(n))}`;
const pctS = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(Math.abs(n) < 10 ? 2 : 1)}%`;
const px = (n: number) => fmtUsd(n);

/** One side's order: the paper position (yours is in your Practice book; the bot's lives only on this screen). */
type Leg = { pos: Position; qty: number };
/** Against Clashy Bot `bot` is its order; against a friend `rival` is the trade their link carried. */
type Round = { coin: Coin; marketId: string; takerPct: number; startedAt: number; endsAt: number; you: Leg; bot?: Leg; rival?: OwnChallenge;
  /** The book's mid when the round opened, for the minute's market move. */
  startMid?: number };
/** One side's P&L at the bell, line by line. `ros` (net ÷ size) is the score; `roi` (net ÷ margin) is shown. */
type Score = { exit: number; move: number; fees: number; funding: number; net: number; roi: number; ros: number; liquidated: boolean };
type Done = { round: Round; you: Score; bot?: Score; winner: 'you' | 'rival' | 'tie';
  /** The market's move over this round's minute, mid to mid, in percent (sent with a challenge as "their minute"). */
  move?: number };

// the round in play survives leaving and coming back to this screen (your order also stays in Practice)
let current: Round | null = null;
let lastDone: Done | null = null;

function score(leg: Leg, exit: number, now: number, liquidated: boolean, closedPnl?: number): Score {
  const p = leg.pos;
  const move = movePnl(p, exit);
  const funding = borrowCost(p, now);
  const fees = p.openFee + (liquidated ? 0 : closeFeeAt(p, exit));
  const net = closedPnl ?? (liquidated ? -p.margin - p.openFee : move - funding - fees);
  return { exit, move, fees, funding, net, ...sideNums(net, notional(p), p.margin), liquidated };
}

function Chips<T extends string | number>({ items, value, onChange, label, disabled }: { items: readonly T[]; value: T; onChange: (v: T) => void; label: (v: T) => string; disabled?: (v: T) => boolean }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {items.map((x) => {
        const on = x === value, off = disabled?.(x) ?? false;
        return (
          <Pressable key={String(x)} disabled={off} onPress={() => { Haptics.selectionAsync(); onChange(x); }} accessibilityRole="button" accessibilityState={{ selected: on, disabled: off }}
            style={({ pressed }) => ({ flex: 1, height: 40, borderRadius: 20, backgroundColor: on ? C.ink : '#1A1A20', opacity: off ? 0.35 : 1, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.95 : 1 }] })}>
            <Txt v="label" color={on ? '#000' : C.ink} style={{ fontSize: 14 }}>{label(x)}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

/** One side's order, live or settled: the order, the fills and the P&L math. */
function OrderCard({ who, pic, leg, exit, s, live }: { who: string; pic: ReactNode; leg: Leg; exit?: number; s?: Score; live?: number }) {
  const p = leg.pos;
  const long = p.side === 'long';
  const line = (k: string, v: string, color?: string, strong?: boolean) => (
    <Row style={{ justifyContent: 'space-between', gap: 8, minHeight: 22 }}>
      <Txt v="small" style={{ fontSize: 12.5, flexShrink: 1 }} lines={1}>{k}</Txt>
      <Txt v={strong ? 'label' : 'small'} color={color ?? C.ink} style={{ fontSize: strong ? 15 : 12.5, fontVariant: ['tabular-nums'], flexShrink: 0 }} lines={1}>{v}</Txt>
    </Row>
  );
  return (
    <View style={{ flex: 1, minWidth: 0, backgroundColor: '#111116', borderRadius: 20, padding: 12, gap: 2 }}>
      <Row style={{ gap: 8, marginBottom: 6 }}>
        {pic}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt v="label" lines={1} style={{ fontSize: 14 }}>{who}</Txt>
          <Txt v="small" color={long ? C.up : C.down} style={{ ...FONT.semi, fontSize: 12.5 }} lines={1}>{long ? 'Long' : 'Short'} {p.lev}×</Txt>
        </View>
      </Row>
      {line('Margin', usd2(p.margin))}
      {line('Size', usd2(notional(p)))}
      {line(long ? 'In at ask' : 'In at bid', px(p.entry))}
      {exit !== undefined ? line(s ? (long ? 'Out at bid' : 'Out at ask') : 'Out now', px(exit)) : null}
      {s ? (
        <>
          {line('Price move', s.liquidated ? 'liquidated' : signed(s.move), s.liquidated ? C.down : s.move >= 0 ? C.up : C.down)}
          {line('Phoenix fees', `−${usd2(s.fees)}`, C.muted)}
          {line('Funding', s.funding === 0 ? '$0.00' : signed(-s.funding), C.muted)}
          <View style={{ height: 1, backgroundColor: '#1E1E26', marginVertical: 4 }} />
          {line('Net P&L', signed(s.net), s.net >= 0 ? C.up : C.down, true)}
          {line('On margin', pctS(s.roi), s.roi >= 0 ? C.up : C.down)}
          {line('Score', fmtScore(s.ros), s.ros >= 0 ? C.up : C.down, true)}
        </>
      ) : live !== undefined ? line('P&L now', signed(live), live >= 0 ? C.up : C.down, true) : null}
    </View>
  );
}

/** "+0.042%" for a minute's market move. */
const moveTxt = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(3)}%`;

/** A friend's trade from their link: played earlier on the same market, scored the same way. */
function RivalCard({ c }: { c: OwnChallenge }) {
  const long = c.side === 'long';
  const line = (k: string, v: string, color?: string, strong?: boolean) => (
    <Row style={{ justifyContent: 'space-between', gap: 8, minHeight: 22 }}>
      <Txt v="small" style={{ fontSize: 12.5, flexShrink: 1 }} lines={1}>{k}</Txt>
      <Txt v={strong ? 'label' : 'small'} color={color ?? C.ink} style={{ fontSize: strong ? 15 : 12.5, fontVariant: ['tabular-nums'], flexShrink: 0 }} lines={1}>{v}</Txt>
    </Row>
  );
  return (
    <View style={{ flex: 1, minWidth: 0, backgroundColor: '#111116', borderRadius: 20, padding: 12, gap: 2 }}>
      <Row style={{ gap: 8, marginBottom: 6 }}>
        <ProfileAvatar size={34} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt v="label" lines={1} style={{ fontSize: 14 }}>{challengerName(c.from)}</Txt>
          <Txt v="small" color={long ? C.up : C.down} style={{ ...FONT.semi, fontSize: 12.5 }} lines={1}>{long ? 'Long' : 'Short'} {c.lev}×</Txt>
        </View>
      </Row>
      {line('Market', `${c.coin}-PERP`)}
      {line(c.mv !== undefined ? 'Their move' : 'Played', c.mv !== undefined ? moveTxt(c.mv) : 'own 60 s', c.mv === undefined ? undefined : c.mv >= 0 ? C.up : C.down)}
      {line('On margin', pctS(c.roi), c.roi >= 0 ? C.up : C.down)}
      {line('Score', fmtScore(c.ros), c.ros >= 0 ? C.up : C.down, true)}
    </View>
  );
}

export default function OwnTradeClash() {
  const insets = useSafeAreaInsets();
  const col = useDeskColumn(720);
  const chartW = useColumnWidth(720) - 2 * S.gutter;
  const pr = usePractice();
  const w = useWallet();
  const profiles = useProfiles();
  const me: Profile | undefined = w.signer && profiles.status === 'ready' ? profiles.data.get(w.signer.publicKey.toBase58()) : undefined;

  // a friend's link: their trade to beat, on their market (?coin=…&vs=…&ref=…); ?coin= alone just picks the market
  const params = useLocalSearchParams<{ coin?: string; vs?: string; ref?: string; at?: string; mv?: string }>();
  const linked = useMemo(() => decodeChallenge(params.coin, params.vs, params.ref, params.at, params.mv), [params.coin, params.vs, params.ref, params.at, params.mv]);
  const [vs, setVs] = useState<OwnChallenge | null>(current ? current.rival ?? null : linked);
  const [round, setRound] = useState<Round | null>(current);
  const [done, setDone] = useState<Done | null>(current ? null : linked ? null : lastDone);
  const [coin, setCoin] = useState<Coin>(current?.coin ?? linked?.coin ?? ((COINS as readonly string[]).includes(params.coin ?? '') ? params.coin as Coin : 'SOL'));
  // a new challenge link opened while this screen is up (and no round in play) replaces the old one
  useEffect(() => { if (linked && !current) { setVs(linked); setDone(null); setCoin(linked.coin); } }, [linked]); // eslint-disable-line react-hooks/exhaustive-deps
  const [side, setSide] = useState<Side>('long');
  const [lev, setLev] = useState<number>(10);
  const [margin, setMargin] = useState<number>(10);
  const [err, setErr] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [shareNote, setShareNote] = useState<string>();
  useEffect(() => { countInviteOpen(); }, []);

  // the Phoenix market (fees, leverage cap) and its live order book, price and funding
  const [m, setM] = useState<Market | null>(null);
  const [mErr, setMErr] = useState<string>();
  useEffect(() => {
    let alive = true;
    setM(null); setMErr(undefined);
    resolveMarket(`phoenix-${coin}`).then((x) => { if (!alive) return; if (x) setM(x); else setMErr(`Phoenix has no ${coin} perp right now.`); })
      .catch((e) => alive && setMErr(errText(e)));
    return () => { alive = false; };
  }, [coin]);
  const feed = useBookFeed('phoenix', coin);
  const book = bookFresh(feed.book) ? feed.book : null;
  const { prices, error: pxErr } = usePrices(m ? [m.mint] : [], 3000);
  const mark = m ? prices[m.mint] : undefined;
  const [funding, setFunding] = useState<number>();
  useEffect(() => {
    let alive = true;
    setFunding(undefined);
    const run = () => fundingNow('phoenix', coin).then((f) => alive && setFunding(f)).catch(() => {});
    run();
    const h = setInterval(run, 60_000);
    return () => { alive = false; clearInterval(h); };
  }, [coin]);

  // the mid, for the chart
  const [seen, setSeen] = useState<number[]>([]);
  const m0 = book ? mid(book) : undefined;
  useEffect(() => { setSeen([]); }, [coin]);
  useEffect(() => { if (m0) setSeen((s) => (s[s.length - 1] === m0 ? s : [...s, m0].slice(-240))); }, [m0]);

  const maxLev = Math.min(50, m?.maxLev ?? 50);
  useEffect(() => { if (lev > maxLev) setLev(LEVS.filter((x) => x <= maxLev).at(-1) ?? 2); }, [maxLev]); // eslint-disable-line react-hooks/exhaustive-deps
  const size = margin * lev;
  const preview = book ? fillUsd(side === 'long' ? book.asks : book.bids, size) : undefined;
  const fee = m?.takerPct !== undefined ? (size * m.takerPct) / 100 : undefined;
  const cash = pr.book?.balance ?? 0;
  const ready = !!m && !!book && isFresh(mark) && funding !== undefined && pr.ready;

  const open = async () => {
    setErr(undefined); setShareNote(undefined);
    if (!m || m.takerPct === undefined) { setErr('Waiting for Phoenix’s market list.'); return; }
    if (!book) { setErr('Waiting for Phoenix’s live order book.'); return; }
    if (!mark || !isFresh(mark)) { setErr('Waiting for a fresh Phoenix mark price.'); return; }
    if (funding === undefined) { setErr('Waiting for Phoenix’s funding rate.'); return; }
    // both orders take the same book snapshot: yours, then Clashy Bot's own order on the other side
    const mine = fillUsd(side === 'long' ? book.asks : book.bids, size);
    if (!mine.complete) { setErr(`Only ${usd2(mine.usd)} on the book · go smaller`); return; }
    const botSide: Side = side === 'long' ? 'short' : 'long';
    const botLev = LEVS.filter((x) => x <= maxLev)[Math.floor(Math.random() * LEVS.filter((x) => x <= maxLev).length)] ?? 2;
    const botFill = fillUsd(botSide === 'long' ? book.asks : book.bids, margin * botLev);
    if (!vs && !botFill.complete) { setErr('The book is too thin for Clashy Bot’s order right now. Try again.'); return; }
    setBusy(true);
    try {
      const p = await pr.open(m, { side, lev, margin, price: mark, openFeePct: m.takerPct, borrowPctHr: side === 'long' ? funding : -funding, fillPrice: mine.vwap });
      const t = Date.now();
      const botPos: Position = {
        ...p, id: 'bot', side: botSide, lev: botLev, entry: botFill.vwap, openedAt: t,
        openFee: Math.round(((margin * botLev * m.takerPct) / 100) * 100) / 100, borrowPctHr: botSide === 'long' ? funding : -funding,
      };
      const r: Round = {
        coin, marketId: m.id, takerPct: m.takerPct, startedAt: t, endsAt: t + ROUND_SECS * 1000, you: { pos: p, qty: notional(p) / p.entry }, startMid: mid(book),
        ...(vs ? { rival: vs } : { bot: { pos: botPos, qty: notional(botPos) / botPos.entry } }),
      };
      current = r; lastDone = null;
      setRound(r); setDone(null);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  };

  // the round: closes at the bell (or when a side is liquidated) against the live book
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!round) return; const h = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(h); }, [round]);
  const settling = useRef(false);
  const exitOf = (leg: Leg) => (book ? fillQty(leg.pos.side === 'long' ? book.bids : book.asks, leg.qty) : undefined);
  const youExit = round ? exitOf(round.you) : undefined;
  const botExit = round?.bot ? exitOf(round.bot) : undefined;
  useEffect(() => {
    if (!round || settling.current || !book || !mark) return;
    const t = Date.now();
    const markPx = mark.usdPrice;
    const liqYou = round.you.pos.margin + movePnl(round.you.pos, markPx) - borrowCost(round.you.pos, t) <= 0;
    const rb = round.bot;
    const liqBot = !!rb && rb.pos.margin + movePnl(rb.pos, markPx) - borrowCost(rb.pos, t) <= 0;
    if (t < round.endsAt && !liqYou && !liqBot) return;
    if (!youExit?.complete || (rb && !botExit?.complete) || !isFresh(mark)) return;
    settling.current = true;
    const yx = youExit.vwap, bx = botExit?.vwap ?? markPx;
    pr.close(round.you.pos.id, mark, liqYou ? 'liquidated' : 'closed', liqYou ? undefined : yx)
      .then((c: Closed) => {
        const you = score(round.you, liqYou ? markPx : yx, t, liqYou, c.pnl);
        const bot = rb ? score(rb, liqBot ? markPx : bx, t, liqBot) : undefined;
        const theirs = bot ? bot.ros : round.rival!.ros;
        const endMid = book ? mid(book) : undefined;
        const d: Done = { round, you, bot, winner: winnerOf(you.ros, theirs), move: round.startMid && endMid ? minuteMove(round.startMid, endMid) : undefined };
        current = null; lastDone = d;
        setRound(null); setDone(d); trackClashDone();
        Haptics.notificationAsync(d.winner === 'you' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
      })
      .catch((e) => {
        // closed elsewhere (Practice's Close button, or a liquidation there): the round ends without a score
        if (/already closed/i.test(String((e as Error).message))) { current = null; setRound(null); setErr('Your order was closed in Practice before the bell, so this round has no score.'); }
        else setErr(errText(e));
      })
      .finally(() => { settling.current = false; });
  }, [now, book?.t, mark?.t]); // eslint-disable-line react-hooks/exhaustive-deps

  const left = round ? Math.max(0, (round.endsAt - now) / 1000) : null;
  const liveYou = round && youExit?.complete ? pnlOf(round.you.pos, youExit.vwap, now) : undefined;
  const liveBot = round?.bot && botExit?.complete ? pnlOf(round.bot.pos, botExit.vwap, now) : undefined;
  const stale = round && left === 0 && (!book || !isFresh(mark));

  /** "Share result": a card of this round. "Challenge a friend": a link carrying your trade and score, so the friend
   *  plays the same market for their own 60 seconds and the two scores are compared (chain/own-challenge.ts). */
  const share = async (d: Done, challenge: boolean) => {
    const ref = await myRef(me?.name);
    const pos = d.round.you.pos;
    const rivalName = d.round.rival ? challengerName(d.round.rival.from) : BOT;
    if (challenge) {
      const text = `Perps clash on Clashy: I went ${pos.side} ${pos.lev}× on ${d.round.coin}-PERP and scored ${fmtScore(d.you.ros)} on size in 60 s. Open your own order on the same market and beat it. Free practice ⚔️`;
      // the link also carries this round's minute (when, and the market's move), shown next to the friend's own minute
      const q = { vs: encodeChallenge({ side: pos.side, lev: pos.lev, ros: d.you.ros, roi: d.you.roi }), ...(d.move !== undefined ? encodeMinute(d.round.startedAt, d.move) : {}) };
      const how = await shareUrl(practiceLink(ref, { slug: `pvp-${d.round.coin}`, q }), text);
      setShareNote(how === 'copied' ? 'Link copied · your friend trades the same market and tries to beat your score' : how === 'shared' ? 'Sent · your friend trades the same market and tries to beat your score' : undefined);
      return;
    }
    const theirs = d.bot ? d.bot.ros : d.round.rival!.ros;
    const text = d.winner === 'you' ? `My own ${pos.lev}× ${pos.side} on ${coinName(d.round.coin)} beat ${rivalName}'s trade: ${fmtScore(d.you.ros)} vs ${fmtScore(theirs)} on size (practice). Your turn ⚔️`
      : d.winner === 'rival' ? `${rivalName}'s trade beat my ${pos.lev}× ${pos.side} on ${coinName(d.round.coin)}: ${fmtScore(d.you.ros)} vs ${fmtScore(theirs)} on size (practice). Think you trade it better? ⚔️`
      : `Dead heat on ${coinName(d.round.coin)}: ${fmtScore(d.you.ros)} each on size (practice) ⚔️`;
    const result = d.winner === 'you' ? 'won' : d.winner === 'rival' ? 'lost' : 'tie';
    const how = await shareUrl(practiceLink(ref, { slug: `own-${d.round.coin}-${result}`, pct: d.you.ros }), text);
    setShareNote(how === 'copied' ? 'Link copied · send it to a friend' : how === 'shared' ? 'Sent · your friend gets a free practice round' : undefined);
  };

  const label = (s: Side) => (s === 'long' ? 'Long ▲' : 'Short ▼');
  const r = round;
  // the order ticket (no round, no result): its one action sits in a bar pinned to the bottom, so it never needs a scroll
  const ticket = !r && !done;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ ...col, paddingTop: insets.top + 8, paddingHorizontal: S.gutter, paddingBottom: insets.bottom + (ticket ? 120 : 40) }}>
        <Row style={{ gap: 12 }}>
          <BackBtn onPress={back} />
          <Txt v="h2" style={{ flex: 1 }} lines={1}>Perps clash</Txt>
          <PaperBadge />
        </Row>
        <View style={{ alignSelf: 'flex-start', marginTop: 10, backgroundColor: 'rgba(255,122,69,0.14)', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
          <Txt v="small" color="#FF9A6B" style={{ fontSize: 11.5, ...FONT.semi }}>Practice · simulated fill · no order sent</Txt>
        </View>

        {r ? (
          /* ---------- the round ---------- */
          <Animated.View entering={FadeIn.duration(220)} style={{ marginTop: 16 }}>
            {(() => {
              // the board runs on the SCORE (net ÷ size), the same number the bell decides on, so the leader on screen is
              // the leader at the bell; return on margin is context only. Yours moves; a friend's is the final score their
              // link carried.
              const zero = { ros: 0, roi: 0 };
              const mine = liveYou !== undefined ? sideNums(liveYou, notional(r.you.pos), r.you.pos.margin) : zero;
              const theirs = r.rival ? { ros: r.rival.ros, roi: r.rival.roi } : r.bot && liveBot !== undefined ? sideNums(liveBot, notional(r.bot.pos), r.bot.pos.margin) : zero;
              const b = liveBoard(mine, theirs);
              const theirSide = r.rival ? r.rival.side : r.bot!.pos.side;
              const ahead = b.leader !== 'rival';
              return (
                <>
                  <LiveBoard me={me} rival={{ name: r.rival ? challengerName(r.rival.from).replace(/^@/, '') : BOT } as Profile} rivalPic={r.rival ? <ProfileAvatar size={56} /> : <BotPic />}
                    myPnl={b.my} theirPnl={b.their}
                    myCall={r.you.pos.side === 'long' ? 1 : 2} theirCall={theirSide === 'long' ? 1 : 2}
                    sym={r.coin} price={m0 ?? null} entry={r.you.pos.entry} left={left} onRollup={left !== null && left > 0}
                    perps={{ myLev: r.you.pos.lev, theirLev: r.rival ? r.rival.lev : r.bot!.pos.lev, myKo: false, theirKo: false, onSize: { myRoi: b.myRoi, theirRoi: b.theirRoi } }} />
                  <Txt v="small" style={{ textAlign: 'center', marginTop: 10 }}>
                    {b.leader === 'tie' ? 'Level on size right now' : b.leader === 'you' ? 'You lead on size' : `${r.rival ? challengerName(r.rival.from) : BOT} leads on size`} · leverage doesn’t count
                  </Txt>
                  <View style={{ marginTop: 10, marginHorizontal: -4 }}>
                    {seen.length > 1 ? <LiveChart data={seen} w={chartW + 8} h={170} refLine={r.you.pos.entry} refLabel="your entry" color={ahead ? C.brand : C.opp} minSpan={0.0006} /> : <View style={{ height: 170 }} />}
                  </View>
                </>
              );
            })()}
            <Row style={{ gap: 10, marginTop: 12, alignItems: 'stretch' }}>
              <OrderCard who={me?.name ? `@${me.name}` : 'Your order'} pic={<ProfileAvatar p={me} size={34} />} leg={r.you} exit={youExit?.complete ? youExit.vwap : undefined} live={liveYou} />
              {r.rival ? <RivalCard c={r.rival} /> : <OrderCard who={BOT} pic={<BotPic size={34} />} leg={r.bot!} exit={botExit?.complete ? botExit.vwap : undefined} live={liveBot} />}
            </Row>
            <Txt v="small" style={{ textAlign: 'center', marginTop: 10, lineHeight: 18 }}>Each side’s P&L stays its own. Best return on size at the bell wins, so leverage can’t buy it.</Txt>
            {stale ? <ErrorLine msg="Waiting for Phoenix’s live book to close both orders…" /> : null}
            {feed.error ? <ErrorLine msg={feed.error} /> : null}
            {err ? <ErrorLine msg={err} /> : null}
          </Animated.View>
        ) : done ? (
          /* ---------- the result: both P&Ls, side by side, with the math ---------- */
          <Animated.View entering={FadeInDown.duration(260)} style={{ marginTop: 18 }}>
            <View style={{ alignItems: 'center' }}>
              <Animated.View entering={ZoomIn.springify().damping(11)} style={{ width: 92, height: 92, borderRadius: 46, alignItems: 'center', justifyContent: 'center', backgroundColor: done.winner === 'you' ? C.up : done.winner === 'rival' ? C.down : C.s2 }}>
                <Text style={{ ...FONT.bold, fontSize: 38, color: done.winner === 'you' ? '#04120A' : '#fff' }}>{done.winner === 'you' ? '✓' : done.winner === 'rival' ? '✕' : '='}</Text>
              </Animated.View>
              <Txt v="title" style={{ marginTop: 14, fontSize: 28, textAlign: 'center' }}>
                {done.winner === 'tie' ? 'Dead heat' : done.round.rival
                  ? (done.winner === 'you' ? `You beat ${challengerName(done.round.rival.from)}’s trade` : `${challengerName(done.round.rival.from)}’s trade won`)
                  : (done.winner === 'you' ? 'Your trade won' : 'Clashy Bot’s trade won')}
              </Txt>
              <Txt v="small" style={{ marginTop: 4, textAlign: 'center' }}>{fmtScore(done.you.ros)} vs {fmtScore(done.bot ? done.bot.ros : done.round.rival!.ros)} on size · {coinName(done.round.coin)} on Phoenix</Txt>
              {done.winner === 'you' && done.you.net < 0 ? <Txt v="small" color={C.ink} style={{ marginTop: 2, textAlign: 'center' }}>Both trades lost money; yours lost less for its size.</Txt> : null}
            </View>
            <Row style={{ gap: 10, marginTop: 18, alignItems: 'stretch' }}>
              <OrderCard who={me?.name ? `@${me.name}` : 'Your order'} pic={<ProfileAvatar p={me} size={34} />} leg={done.round.you} exit={done.you.exit} s={done.you} />
              {done.round.rival ? <RivalCard c={done.round.rival} /> : <OrderCard who={BOT} pic={<BotPic size={34} />} leg={done.round.bot!} exit={done.bot!.exit} s={done.bot!} />}
            </Row>
            <View style={{ backgroundColor: '#0E0E13', borderRadius: 18, padding: 12, marginTop: 10, gap: 4 }}>
              <Txt v="small" color={C.ink} style={{ lineHeight: 18, ...FONT.semi }}>How it’s scored: net P&L ÷ position size. Two traders on the same side of the same move score the same at 2× or 50×, so leverage can’t buy the win; it only changes how much each makes or loses.</Txt>
              <Txt v="small" style={{ lineHeight: 18 }}>Price move = size ÷ entry × (exit − entry), short the other way. A liquidation scores the whole margin lost.</Txt>
              <Txt v="small" color={C.ink} style={{ lineHeight: 18 }}>Fees: Phoenix taker {done.round.takerPct.toFixed(3)}% in + {done.round.takerPct.toFixed(3)}% out = {roundTripPct(done.round.takerPct).toFixed(3)}% of size round trip: on a flat minute a trade scores −{roundTripPct(done.round.takerPct).toFixed(3)}% before the spread. In a quiet minute both sides can end down; the smaller loss for its size still wins.</Txt>
              {done.round.rival ? (
                <View style={{ backgroundColor: '#15151B', borderRadius: 12, padding: 10, gap: 8, marginVertical: 2 }}>
                  {([['Your minute', Math.floor(done.round.startedAt / 1000), done.move], ['Their minute', done.round.rival.at, done.round.rival.mv]] as const).map(([k, t, mv]) => (
                    <Row key={k} style={{ justifyContent: 'space-between', gap: 8 }}>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Txt v="small" color={C.ink} style={{ ...FONT.semi }}>{k} · {done.round.coin} on Phoenix</Txt>
                        <Txt v="small" lines={1} style={{ fontSize: 11.5, fontVariant: ['tabular-nums'] }}>{t ? fmtMinute(t) : 'time not in this link'}</Txt>
                      </View>
                      <Txt v="label" color={mv === undefined ? C.muted : mv >= 0 ? C.up : C.down} style={{ fontVariant: ['tabular-nums'] }}>{mv === undefined ? '—' : moveTxt(mv)}</Txt>
                    </Row>
                  ))}
                </View>
              ) : done.move !== undefined ? (
                <Txt v="small" style={{ lineHeight: 18 }}>This minute {done.round.coin} moved {moveTxt(done.move)} on Phoenix (mid to mid).</Txt>
              ) : null}
              <Txt v="small" style={{ lineHeight: 18 }}>{done.round.rival
                ? `Not the same minute: ${challengerName(done.round.rival.from)} traded this market in their own 60 seconds, so the price paths differ. Phoenix keeps only 1-minute candles, so their exact minute can't be replayed; compare the two moves above. Nothing passed between you.`
                : 'Nothing passed between you and the bot: your net went to your practice balance.'} Fills simulated on Phoenix’s live book; no order was sent.</Txt>
            </View>
            <View style={{ gap: 10, marginTop: 16 }}>
              <View style={{ flexDirection: 'row' }}><BarBtn title={done.round.rival ? 'Play Clashy Bot' : 'Trade again'} bg={C.ink} fg="#000" onPress={() => { lastDone = null; setVs(null); setDone(null); setShareNote(undefined); if (params.vs) router.setParams({ vs: undefined, at: undefined, mv: undefined }); }} h={56} /></View>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <BarBtn title="Share result" bg={C.s2} fg={C.ink} onPress={() => share(done, false)} h={50} />
                <BarBtn title={done.round.rival ? 'Send yours back' : 'Challenge a friend'} bg={C.s2} fg={C.ink} onPress={() => share(done, true)} h={50} />
              </View>
              <Txt v="small" style={{ textAlign: 'center', lineHeight: 18 }}>{shareNote ?? 'Your friend trades the same market for 60 s and tries to beat your score · free, no sign-in'}</Txt>
            </View>
          </Animated.View>
        ) : (
          /* ---------- the order ticket ---------- */
          <Animated.View entering={FadeIn.duration(220)}>
            {vs ? (
              <View testID="own-challenge" style={{ marginTop: 12, backgroundColor: '#160F1C', borderRadius: 20, borderWidth: 1, borderColor: '#3A2340', padding: 14, gap: 6 }}>
                <Row style={{ gap: 8 }}>
                  <CoinToken sym={vs.coin} size={24} />
                  <Txt v="label" color="#FF9ACB" style={{ flex: 1 }} lines={1}>{challengerName(vs.from)} challenged you</Txt>
                </Row>
                <Txt v="body" color={C.ink} style={{ lineHeight: 21 }}>Their trade: {vs.side === 'long' ? 'Long' : 'Short'} {vs.lev}× on {vs.coin}-PERP, score <Txt v="body" color={vs.ros >= 0 ? C.up : C.down} style={{ ...FONT.semi }}>{fmtScore(vs.ros)}</Txt> on size. Open your own order on the same market and beat it in 60 s.</Txt>
                {vs.mv !== undefined && vs.at ? (
                  <Txt v="small" style={{ lineHeight: 18 }}>Their minute: {vs.coin} <Txt v="small" color={vs.mv >= 0 ? C.up : C.down} style={{ ...FONT.semi }}>{moveTxt(vs.mv)}</Txt> ({fmtMinute(vs.at)}). You get your own minute, not a replay of theirs.</Txt>
                ) : <Txt v="small" style={{ lineHeight: 18 }}>You trade your own minute, not a replay of theirs.</Txt>}
                <Pressable onPress={() => { setVs(null); router.setParams({ vs: undefined, at: undefined, mv: undefined }); }} accessibilityRole="button" hitSlop={6}>
                  <Txt v="small" color={C.muted}>Play Clashy Bot instead ›</Txt>
                </Pressable>
              </View>
            ) : (
              <Txt v="body" color="#C9C3D6" style={{ marginTop: 12, lineHeight: 21 }}>
                You and {BOT} each open your <Txt v="body" color={C.ink} style={{ ...FONT.semi }}>own</Txt> perps order on the same market. No stakes change hands: at the bell, the better return on size wins.
              </Txt>
            )}
            {/* on a challenge the market is the challenger's, already named in the banner, so no picker */}
            {vs ? null : <Row style={{ justifyContent: 'center', gap: 10, marginTop: 16 }}>
              {COINS.map((c) => (
                <Pressable key={c} onPress={() => { Haptics.selectionAsync(); setCoin(c); }} accessibilityRole="button" accessibilityState={{ selected: c === coin }}
                  style={{ alignItems: 'center', width: 96, paddingVertical: 9, borderRadius: 20, backgroundColor: c === coin ? '#1C1C24' : 'transparent', borderWidth: 2, borderColor: c === coin ? '#FFC94A' : 'transparent', opacity: c === coin ? 1 : 0.5 }}>
                  <CoinToken sym={c} size={38} />
                  <Txt v="label" style={{ marginTop: 5 }}>{c}-PERP</Txt>
                </Pressable>
              ))}
            </Row>}
            <View style={{ marginTop: 12, backgroundColor: '#111116', borderRadius: 18, padding: 12 }}>
              <Row style={{ gap: 6 }}>
                <LiveDot color={book ? C.up : C.dim} />
                <Txt v="small" style={{ flex: 1 }} lines={1}>Phoenix {coin}-PERP · {book ? (feed.mode === 'stream' ? 'live book' : 'book every 2 s') : feed.book ? 'book is stale' : 'reading the book…'}</Txt>
                {m?.takerPct !== undefined ? <Txt v="small">taker {m.takerPct.toFixed(3)}%</Txt> : null}
              </Row>
              <Row style={{ marginTop: 8, gap: 8 }}>
                <View style={{ flex: 1 }}><Txt v="small" style={{ fontSize: 11.5 }}>Best bid</Txt><Txt v="label" color={C.up} style={{ fontVariant: ['tabular-nums'] }}>{book?.bids[0] ? px(book.bids[0][0]) : '…'}</Txt></View>
                <View style={{ flex: 1 }}><Txt v="small" style={{ fontSize: 11.5 }}>Best ask</Txt><Txt v="label" color={C.down} style={{ fontVariant: ['tabular-nums'] }}>{book?.asks[0] ? px(book.asks[0][0]) : '…'}</Txt></View>
                <View style={{ flex: 1 }}><Txt v="small" style={{ fontSize: 11.5 }}>Spread</Txt><Txt v="label" style={{ fontVariant: ['tabular-nums'] }}>{book && spreadBps(book) !== undefined ? `${spreadBps(book)!.toFixed(1)} bps` : '…'}</Txt></View>
              </Row>
            </View>
            <View style={{ marginTop: 8, marginHorizontal: -4 }}>
              {seen.length > 1 ? <LiveChart data={seen} w={chartW + 8} h={90} color={C.brand} minSpan={0.0006} /> : (
                <View style={{ height: 90, alignItems: 'center', justifyContent: 'center' }}><Txt v="small" color={C.dim}>Drawing the price from Phoenix’s book…</Txt></View>
              )}
            </View>

            <Txt v="small" style={{ marginTop: 12, marginBottom: 6 }}>Your side</Txt>
            <Chips items={['long', 'short'] as const} value={side} onChange={setSide} label={label} />
            <Txt v="small" style={{ marginTop: 12, marginBottom: 6 }}>Leverage · up to {maxLev}×</Txt>
            <Chips items={LEVS} value={lev as (typeof LEVS)[number]} onChange={setLev} label={(x) => `${x}×`} disabled={(x) => x > maxLev} />
            <Txt v="small" style={{ marginTop: 12, marginBottom: 6 }}>Margin · {usd2(cash)} practice balance</Txt>
            <Chips items={MARGINS} value={margin as (typeof MARGINS)[number]} onChange={setMargin} label={(x) => `$${x}`} />

            <View style={{ marginTop: 12, backgroundColor: '#0F0F13', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 12, gap: 6 }}>
              <Row style={{ justifyContent: 'space-between' }}><Txt v="small">Size</Txt><Txt v="label" style={{ fontVariant: ['tabular-nums'] }}>{usd2(size)}</Txt></Row>
              <Row style={{ justifyContent: 'space-between' }}><Txt v="small">Fills at the {side === 'long' ? 'ask' : 'bid'}</Txt><Txt v="label" style={{ fontVariant: ['tabular-nums'] }}>{preview?.complete ? px(preview.vwap) : '…'}</Txt></Row>
              <Row style={{ justifyContent: 'space-between' }}><Txt v="small">Phoenix fee in</Txt><Txt v="label" style={{ fontVariant: ['tabular-nums'] }}>{fee !== undefined ? usd2(fee) : '…'}</Txt></Row>
              <Row style={{ justifyContent: 'space-between' }}><Txt v="small">{vs ? challengerName(vs.from) : BOT}</Txt><Txt v="small" color={C.ink}>{vs ? `Score to beat ${fmtScore(vs.ros)}` : 'Opens its own order, other side'}</Txt></Row>
            </View>
            <Txt v="small" style={{ textAlign: 'center', marginTop: 12, lineHeight: 18 }}>
              With mainnet, each player’s order goes to Phoenix from their own wallet and Clashy earns a builder fee. Not live yet.
            </Txt>
            {vs ? null : (
              <Row style={{ gap: 8, marginTop: 18, justifyContent: 'center' }}>
                <BotPic size={22} /><BotTag /><Txt v="small">{BOT} is a bot and always shown as one.</Txt>
              </Row>
            )}
          </Animated.View>
        )}
      </ScrollView>
      {ticket ? (
        <View testID="own-open-bar" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.94)', borderTopWidth: 1, borderTopColor: '#1A1A20', paddingTop: 10, paddingBottom: insets.bottom + 10 }}>
          <View style={[col, { gap: 8, paddingHorizontal: S.gutter }]}>
            {mErr ? <ErrorLine msg={mErr} /> : feed.error && !book ? <ErrorLine msg={feed.error} /> : pxErr && !isFresh(mark) ? <ErrorLine msg={pxErr} /> : null}
            {err ? <ErrorLine msg={err} /> : null}
            <View style={{ flexDirection: 'row' }}>
              <BarBtn title={busy ? 'Opening…' : `Open my ${side} · ${ROUND_SECS} s${vs ? ` · beat ${fmtScore(vs.ros)}` : ''}`} bg={side === 'long' ? C.up : C.down} fg={side === 'long' ? '#04120A' : '#fff'} onPress={open} disabled={busy || !ready} h={56} />
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );
}
