// Squad chest: a shared USDC chest on Solana, trades proposed by any member, votes weighted by each member's
// chest shares, and the captain executing passed votes at the live oracle price. Positions are scored at the
// oracle price (paper P&L on the chest's notional); that P&L is the squad's score in squad wars.
// Wars: a captain declares on a rival squad and only members who enlist put money in (up to $5 a side, from their own
// chest shares). In a live war the enlisted members propose, vote (by ticket; two of them must back a trade) and fire
// its trades, each entering at the next price the crank pushes; the better return at the bell takes the pot.
// Opened from the Squads tab with ?clan=<pubkey>. Creating and joining squads lives in /squads/discover.
import { Buffer } from 'buffer';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BN, COIN_SYMBOLS, NET, P, PROGRAM_ID, PublicKey, USDC, USDC_MINT, usdcAta, base, basePriceOf, byClan, clanName, pnlBps,
} from '@/chain/client';
import { reader } from '@/chain/reads';
import { clanLevel, readClanServer, usePoll, useProfiles, type Profile } from '@/chain/social';
import { TxStrip, WalletCard, errText, short, useChain } from '@/chain/useChain';
import { TourScroll, TourTarget, useScreenTour, useTourScroll } from '@/tour';
import { AmountSheet } from '@/ui/amount';
import {
  ArtCard, BigGo, CallSteps, CoinTile, DirPick, HeadAction, MemberRow, PastWar, Pills, PnlPill, PositionCard, RivalRow, SectionHead, SquadVersus, Stat, TradeCard, fmtLeft,
} from '@/ui/chest';
import { ClayLoop } from '@/ui/clay';
import { WarScene } from '@/ui/lottie';
import { ART, BackBtn, Btn, ErrorLine, LiveDot, Money, Row, SearchBar, SkeletonRows, Bone, Txt } from '@/ui/kit';
import { useDeskColumn } from '@/ui/layout';
import { Sheet } from '@/ui/sheet';
import { CARD, GOLD, HAIR, crestSrc } from '@/ui/squads/parts';
import { C, F, FONT, S, fmtUsd } from '@/ui/tokens';
import { useMoneyGate } from '@/ui/money-gate';
import { warTradeLine, warTradeState, yesVoterCount } from '@/chain/war-rules';
import { LiteCopyButton, LiteSquadCalls, useLiteSquadCalls } from '@/ui/lite-squad';

type ClanView = { key: PublicKey; name: string; captain: PublicKey; crest: number; members: number; chest: number; shares: number; openVotes: number; positionsOpen: number; score: number; proposals: number; war: PublicKey; wins: number; losses: number };
type PropView = { key: PublicKey; id: number; proposer: PublicKey; coin: number; side: number; lev: number; sizeBps: number; yes: number; no: number; deadline: number; status: number; myVote: boolean;
  /** War trades: how many different members voted yes (round 5: two must, once two or more are enlisted). */
  yesVoters: number };
type WarView = { key: PublicKey; a: PublicKey; b: PublicKey; nonce: number; stake: number; startTs: number; endTs: number; duration: number; baseA: number; baseB: number; chestA: number; chestB: number; returnBps: number[]; status: number; winner: number;
  rentPayer: PublicKey;
  /** The enlisted pot (null on a pre-round-3 war): state 0 open, 1 live, 2 settled, 3 refund; per side enlisted USDC. */
  pool: { state: number; enlisted: number[]; tickets: number[] } | null;
  /** This wallet's enlisted ticket in the war, if any. */
  myTicket: { side: number; amount: number } | null;
  /** Every enlisted ticket (round 5, R5-2: who holds how much of each side, shown read-only on the war card). */
  holders: { wallet: PublicKey; side: number; amount: number }[] };
type PosView = { key: PublicKey; id: number; coin: number; side: number; lev: number; notional: number; entry: number; exit: number; pnl: number; open: boolean; closedAt: number };
/** Where an action's error is shown: next to the thing that was tapped. */
type Spot = 'chest' | 'trades' | 'war' | 'leave';

/** USDC base units to dollars. */
const usd = (u: number) => u / USDC;
const VOTE_SECS = 60;
/** Proposal status of a war trade (round 4): voted by tickets, see chain/programs/clashy/src/state.rs. */
const WAR_OPEN = 3;
/** Each squad's war stake, in USDC (at most half its chest). */
const WAR_STAKE_USDC = 5;
const WAR_LENGTHS = [{ key: '120', label: '2 min' }, { key: '3600', label: '1 hour' }, { key: '86400', label: '1 day' }] as const;
const SIZES = [{ key: '2500', label: '25%' }, { key: '5000', label: '50%' }, { key: '10000', label: '100%' }] as const;
const LEVS = [{ key: '1', label: '1×' }, { key: '5', label: '5×' }, { key: '10', label: '10×' }, { key: '20', label: '20×' }] as const;
const retBps = (score: number, base: number, chest: number) => (chest ? ((score - base) * 10_000) / chest : 0);
const pctTxt = (bps: number) => `${bps > 0.5 ? '+' : bps < -0.5 ? '−' : ''}${(Math.abs(bps) / 100).toFixed(2)}%`;

export default function OnchainClan() {
  const insets = useSafeAreaInsets();
  const col = useDeskColumn(820);
  const chain = useChain();
  const { me: wallet, sponsor, progs, bal, busy, guard, onBase, err, setErr, tick, txs } = chain;
  const gate = useMoneyGate();
  // ?clan=<pubkey>: act on that squad (players can be in many); otherwise the main squad (Player.clan)
  const { clan: wantClan } = useLocalSearchParams<{ clan?: string }>();

  const [clans, setClans] = useState<ClanView[]>([]);
  const [mine, setMine] = useState<ClanView | null>(null);
  const [myDeposit, setMyDeposit] = useState(0);
  const [myShares, setMyShares] = useState(0);
  const [props, setProps] = useState<PropView[]>([]);
  const [positions, setPositions] = useState<PosView[]>([]);
  const [prices, setPrices] = useState<(number | null)[]>([null, null, null]);
  const [now, setNow] = useState(Date.now() / 1000);
  const [loadErr, setLoadErr] = useState<string>();
  /** Which wallet + squad the last completed read was for (so the empty state never flashes before the first read). */
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [publicWars, setPublicWars] = useState<{ id: string; names: string; pot: number }[]>([]);
  const [wars, setWars] = useState<WarView[]>([]);
  const [rival, setRival] = useState<string>('');
  const [rivalQ, setRivalQ] = useState('');
  const [warLen, setWarLen] = useState<'120' | '3600' | '86400'>('120');
  const [spot, setSpot] = useState<Spot | null>(null);
  // drawers
  const [proof, setProof] = useState(false);
  const [amt, setAmt] = useState<'add' | 'out' | null>(null);
  const [proposing, setProposing] = useState(false);
  const [challenging, setChallenging] = useState(false);

  // proposal form
  const [coin, setCoin] = useState<'0' | '1' | '2'>('0');
  const [dir, setDir] = useState<1 | 2>(1);
  // the squad votes on the leverage with the call (the program allows up to 20×); a loss is capped at the trade's size
  const [lev, setLev] = useState<'1' | '5' | '10' | '20'>('10');
  const [size, setSize] = useState<'2500' | '5000' | '10000'>('5000');

  const profiles = useProfiles();
  const names: Map<string, Profile> = profiles.status === 'ready' ? profiles.data : new Map();
  const loadKey = `${wallet?.toBase58() ?? 'none'}:${wantClan ?? ''}`;

  useEffect(() => {
    // squads are public: read them whether or not this device has signed in
    const rp = progs?.base ?? reader;
    let alive = true;
    const load = async () => {
      try {
        const toView = (key: PublicKey, c: any): ClanView => ({
          key, name: clanName(c.name), captain: c.captain, crest: c.crest, members: c.members, chest: Number(c.chest), shares: Number(c.shares), openVotes: c.openVotes, positionsOpen: c.positionsOpen,
          score: Number(c.scorePnl), proposals: Number(c.proposals), war: c.war, wins: c.wins, losses: c.losses,
        });
        const all = (await rp.account.clan.all()).map((a) => toView(a.publicKey, a.account));
        if (!wallet) {
          const active = (await rp.account.war.all()).filter(w => w.account.status === 1);
          const names = new Map(all.map(c => [c.key.toBase58(), c.name]));
          if (alive) setPublicWars(active.map(({ publicKey, account }) => ({
            id: publicKey.toBase58(), names: [account.clanA, account.clanB].map(k => names.get(k.toBase58()) ?? k.toBase58().slice(0, 6)).join(' vs '),
            pot: Number(account.stake) * 2 / 1e6,
          })));
        }
        const player = wallet ? await rp.account.player.fetch(P.player(wallet)).catch(() => null) : null;
        let myKey = player && !player.clan.equals(PublicKey.default) ? player.clan : null;
        if (wantClan && wallet) {
          let want: PublicKey | null = null;
          try { want = new PublicKey(wantClan); } catch { want = null; }
          if (want && (await base.getAccountInfo(P.member(want, wallet)))) myKey = want;
        }
        const my = myKey ? all.find((c) => c.key.equals(myKey)) ?? null : null;
        const px = await Promise.all([0, 1, 2].map((i) => basePriceOf(rp, i).catch(() => null)));
        if (!alive) return;
        setClans(all.sort((a, b) => b.chest - a.chest));
        setMine(my);
        setPrices(px);
        setLoadErr(undefined);
        if (!my || !wallet) { setProps([]); setPositions([]); setMyDeposit(0); setMyShares(0); setWars([]); setLoadedFor(loadKey); return; }
        const [m, ps, pos, warsA, warsB] = await Promise.all([
          rp.account.member.fetch(P.member(my.key, wallet)).catch(() => null),
          rp.account.proposal.all(byClan(my.key)),
          rp.account.clanPosition.all(byClan(my.key)),
          rp.account.war.all([{ memcmp: { offset: 8, bytes: my.key.toBase58() } }]),
          rp.account.war.all([{ memcmp: { offset: 40, bytes: my.key.toBase58() } }]),
        ]);
        const [votes, warVotes] = await Promise.all([
          base.getMultipleAccountsInfo(ps.map((p) => P.vote(p.publicKey, wallet))),
          // a war trade's votes (Vote.proposal sits right after the discriminator): who said yes, for the two-voter rule
          Promise.all(ps.map((p) => (p.account.status === WAR_OPEN ? rp.account.vote.all([{ memcmp: { offset: 8, bytes: p.publicKey.toBase58() } }]) : Promise.resolve([])))),
        ]);
        if (!alive) return;
        setMyDeposit(m ? Number(m.deposit) : 0);
        setMyShares(m ? Number(m.shares) : 0);
        const warRows = [...warsA, ...warsB];
        const [pools, tickets, allTickets] = await Promise.all([
          rp.account.warPool.fetchMultiple(warRows.map((w) => P.warPool(w.publicKey))),
          rp.account.warTicket.fetchMultiple(warRows.map((w) => P.warTicket(w.publicKey, wallet))),
          // the active wars' tickets (WarTicket.war sits right after the discriminator)
          Promise.all(warRows.map((w) => (w.account.status <= 1 ? rp.account.warTicket.all([{ memcmp: { offset: 8, bytes: w.publicKey.toBase58() } }]) : Promise.resolve([])))),
        ]);
        if (!alive) return;
        setWars(warRows.map((w, i) => ({
          key: w.publicKey, a: w.account.clanA, b: w.account.clanB, nonce: Number(w.account.nonce), stake: Number(w.account.stake),
          startTs: Number(w.account.startTs), endTs: Number(w.account.endTs), duration: Number(w.account.duration), baseA: Number(w.account.baseA), baseB: Number(w.account.baseB),
          chestA: Number(w.account.chestA), chestB: Number(w.account.chestB), returnBps: w.account.returnBps.map((x: BN) => Number(x)),
          status: w.account.status, winner: w.account.winner, rentPayer: w.account.rentPayer,
          pool: pools[i] ? { state: pools[i]!.state, enlisted: pools[i]!.enlisted.map((x: BN) => Number(x)), tickets: pools[i]!.tickets } : null,
          myTicket: tickets[i] ? { side: tickets[i]!.side, amount: Number(tickets[i]!.amount) } : null,
          holders: allTickets[i]!.map((t) => ({ wallet: t.account.wallet, side: t.account.side, amount: Number(t.account.amount) })).sort((x, y) => y.amount - x.amount),
        })).sort((x, y) => y.nonce - x.nonce));
        setProps(ps.map((p, i) => ({
          key: p.publicKey, id: Number(p.account.id), proposer: p.account.proposer, coin: p.account.coin, side: p.account.side, lev: p.account.lev,
          sizeBps: p.account.sizeBps, yes: Number(p.account.yes), no: Number(p.account.no), deadline: Number(p.account.deadline), status: p.account.status, myVote: !!votes[i],
          yesVoters: yesVoterCount(warVotes[i]!.map((v) => ({ voter: v.account.voter.toBase58(), yes: v.account.yes }))),
        })).sort((a, b) => b.id - a.id));
        setPositions(pos.map((p) => ({
          key: p.publicKey, id: Number(p.account.proposal), coin: p.account.coin, side: p.account.side, lev: p.account.lev, notional: Number(p.account.notional),
          entry: Number(p.account.entryPrice) / 1e6, exit: Number(p.account.exitPrice) / 1e6, pnl: Number(p.account.pnl), open: p.account.open, closedAt: Number(p.account.closedAt),
        })).sort((a, b) => Number(b.open) - Number(a.open) || b.id - a.id));
        setLoadedFor(loadKey);
      } catch (e) { if (alive) { setLoadErr(`Cannot read squads from ${NET.label}: ${errText(e)}`); setLoadedFor(loadKey); } }
    };
    load();
    const h = setInterval(load, 2000);
    const c = setInterval(() => setNow(Date.now() / 1000), 500);
    return () => { alive = false; clearInterval(h); clearInterval(c); };
  }, [progs, wallet, tick, wantClan]); // eslint-disable-line react-hooks/exhaustive-deps

  // members (and their names) for the avatar row
  const server = usePoll(() => (mine ? readClanServer(mine.key) : Promise.resolve(null)), 6000, [mine?.key.toBase58(), tick]);
  // Mainnet Lite: this squad's calls copied on mainnet, each member's own position (src/ui/lite-squad.tsx)
  const lite = useLiteSquadCalls(mine?.key.toBase58());

  const captain = !!(mine && wallet && mine.captain.equals(wallet));
  // round 5 (R5-4): Clan.war is set from the declaration (the captaincy is frozen from then), not only once it's live
  const warLocked = !!mine && !mine.war.equals(PublicKey.default);
  // round 4 (R4-1/R4-2): in a live war, trades are proposed, voted and fired by the enlisted members, weighted by their
  // tickets (the war and my ticket go along with each call); positions are marked at the bell by the crank. While the
  // war is only declared the squad trades its chest as usual (the war still goes along, so the program can tell).
  const myWar = warLocked ? wars.find((w) => w.key.equals(mine!.war)) ?? null : null;
  const warLive = myWar?.status === 1;
  const warSide = myWar && mine ? (myWar.a.equals(mine.key) ? 0 : 1) : 0;
  const ro = (pubkey: PublicKey) => ({ pubkey, isSigner: false, isWritable: false });
  const seat = () => [ro(mine!.war), ro(P.warTicket(mine!.war, wallet!))];

  /** Runs a guarded action and remembers where its error belongs. */
  const at = (s: Spot, fn: () => Promise<void>) => { setSpot(s); return fn(); };

  const leave = guard('leave', () => onBase(`Leave ${mine!.name}`, () => progs!.base.methods.leaveClan().accountsPartial({ wallet: wallet!, clan: mine!.key, member: P.member(mine!.key, wallet!), rentPayer: sponsor! }).rpc()));
  const propose = guard('propose', async () => {
    const prop = P.proposal(mine!.key, mine!.proposals);
    const what = `${dir === 1 ? "Long" : "Short"} ${COIN_SYMBOLS[+coin]} ${lev}× · ${+size / 100}% of chest`;
    await onBase(`Propose ${what}`, () => progs!.base.methods.propose(+coin, dir, +lev, +size, new BN(VOTE_SECS)).accountsPartial({ wallet: wallet!, payer: sponsor!, clan: mine!.key, member: P.member(mine!.key, wallet!), proposal: prop }).remainingAccounts(warLocked ? seat() : []).rpc());
    setProposing(false);
  });
  const vote = (p: PropView, yes: boolean) => guard(`vote-${p.id}`, () => onBase(`Vote ${yes ? 'yes' : 'no'} on #${p.id}`, () => progs!.base.methods.vote(yes).accountsPartial({ wallet: wallet!, payer: sponsor!, clan: mine!.key, member: P.member(mine!.key, wallet!), proposal: p.key, vote: P.vote(p.key, wallet!) }).remainingAccounts(p.status === WAR_OPEN && warLocked ? [...seat(), ro(P.warPool(mine!.war))] : []).rpc()))();
  /** Round 5 (R5-1/R5-2): a war trade also carries every open position of the squad (one direction per coin, at most a
   *  full-size 20× trade in all) and two members' yes votes; its entry is set by the crank's next price push. */
  const execute = (p: PropView) => guard(`exec-${p.id}`, async () => {
    const war = p.status === WAR_OPEN;
    const extra = war ? [
      ro(P.warTicket(mine!.war, wallet!)), ro(P.warPool(mine!.war)),
      ...positions.filter((x) => x.open).map((x) => ro(x.key)),
      ...(await progs!.base.account.vote.all([{ memcmp: { offset: 8, bytes: p.key.toBase58() } }])).filter((v) => v.account.yes).slice(0, 2).map((v) => ro(v.publicKey)),
    ] : [];
    await onBase(war ? `Fire war trade #${p.id} (entry at the next price)` : `Execute #${p.id} at the oracle price`, () => progs!.base.methods.executeProposal().accountsPartial({ captain: wallet!, payer: sponsor!, clan: mine!.key, proposal: p.key, position: P.position(mine!.key, p.id), price: P.baseFeed(p.coin), war: warLocked ? mine!.war : null })
      .remainingAccounts(extra).rpc());
  })();
  const reject = (p: PropView) => guard(`rej-${p.id}`, () => onBase(`Close failed vote #${p.id}`, () => progs!.base.methods.rejectProposal().accountsPartial({ clan: mine!.key, proposal: p.key }).rpc()))();
  const closePos = (p: PosView) => guard(`close-${p.id}`, () => onBase(`Close position #${p.id}`, () => progs!.base.methods.closePosition().accountsPartial({ closer: wallet!, clan: mine!.key, position: p.key, price: P.baseFeed(p.coin), war: warLocked ? mine!.war : null }).rpc()))();

  const byKey = (k: PublicKey) => clans.find((c) => c.key.equals(k));
  const declare = guard('declare', async () => {
    if (!(await gate.ensure())) return; // 18+ once, and not where money play is off (src/ui/money-gate.tsx)
    const b = clans.find((c) => c.name === rival);
    if (!b) throw new Error('Pick a rival squad');
    const nonce = Date.now();
    const war = PublicKey.findProgramAddressSync([Buffer.from('war'), mine!.key.toBuffer(), b.key.toBuffer(), new BN(nonce).toArrayLike(Buffer, 'le', 8)], PROGRAM_ID)[0];
    // declaring moves no money: members of both squads enlist their own shares, up to the stake per side
    await onBase(`Declare war on ${b.name}`, () => progs!.base.methods.declareWar(new BN(nonce), new BN(WAR_STAKE_USDC * USDC), new BN(+warLen))
      .accountsPartial({ captain: wallet!, payer: sponsor!, clanA: mine!.key, clanB: b.key, war, pool: P.warPool(war), vault: P.vault(war), usdcMint: USDC_MINT, termA: P.squadTerm(mine!.key) }).rpc());
    setChallenging(false);
  });
  const acceptWar = (w: WarView) => guard(`accept-${w.nonce}`, async () => (await gate.ensure()) && onBase(`Accept war from ${byKey(w.a)?.name ?? 'rival'}`, () => progs!.base.methods.acceptWar()
    .accountsPartial({
      captain: wallet!, clanA: w.a, clanB: w.b, war: w.key, pool: P.warPool(w.key), termA: P.squadTerm(w.a), termB: P.squadTerm(w.b),
      aCaptainInB: P.member(w.b, byKey(w.a)!.captain), bCaptainInA: P.member(w.a, byKey(w.b)!.captain),
    }).rpc()))();
  const cancelWar = (w: WarView) => guard(`cancelwar-${w.nonce}`, () => onBase('Withdraw the declaration', () => progs!.base.methods.cancelWar()
    .accountsPartial({ captain: wallet!, clanA: w.a, chestA: P.chest(w.a), war: w.key, vault: P.vault(w.key), rentPayer: w.rentPayer, pool: P.warPool(w.key) }).rpc()))();
  /** Enlists my shares in a declared war, up to one stake's worth (round 4: a side may enlist past the stake; only the
   *  stake is at risk and the rest comes back pro rata). */
  const enlistWar = (w: WarView) => guard(`enlist-${w.nonce}`, async () => {
    if (!(await gate.ensure())) return;
    const shares = Math.min(myShares, Math.floor((w.stake * mine!.shares) / Math.max(1, mine!.chest)));
    if (shares <= 0) throw new Error('Add to the chest first');
    await onBase('Enlist my shares in the war', () => progs!.base.methods.enlistWar(new BN(shares))
      .accountsPartial({ wallet: wallet!, payer: sponsor!, clan: mine!.key, member: P.member(mine!.key, wallet!), chest: P.chest(mine!.key), war: w.key, pool: P.warPool(w.key), vault: P.vault(w.key), ticket: P.warTicket(w.key, wallet!) }).rpc());
  })();
  /** Takes my ticket back before the war starts, or claims my payout after it. */
  const claimWar = (w: WarView) => guard(`claim-${w.nonce}`, async () => {
    const cfg = await progs!.base.account.config.fetch(P.config);
    const t = await progs!.base.account.warTicket.fetch(P.warTicket(w.key, wallet!));
    const pool = await progs!.base.account.warPool.fetch(P.warPool(w.key));
    await onBase(w.pool?.state === 0 ? 'Take my ticket back' : 'Claim my war payout', () => progs!.base.methods.claimWar()
      .accountsPartial({ signer: wallet!, pool: P.warPool(w.key), ticket: P.warTicket(w.key, wallet!), ticketRentPayer: t.rentPayer, vault: P.vault(w.key), walletUsdc: usdcAta(wallet!), treasury: cfg.treasury, poolRentPayer: pool.rentPayer })
      .remainingAccounts(pool.state === 0 ? [ro(w.key)] : []).rpc()); // before the war: the war says when the roster closes
  })();
  const settleWar = (w: WarView) => guard(`settlewar-${w.nonce}`, async () => {
    const cfg = await progs!.base.account.config.fetch(P.config);
    await onBase('Settle the war', () => progs!.base.methods.settleWar()
      .accountsPartial({ clanA: w.a, clanB: w.b, chestA: P.chest(w.a), chestB: P.chest(w.b), war: w.key, vault: P.vault(w.key), treasury: cfg.treasury, rentPayer: w.rentPayer, pool: P.warPool(w.key) }).rpc());
  })();

  // chest moves from the number pad: the drawer shows the program's error itself, so these throw instead of guarding
  const addToChest = async (n: number) => {
    if (!progs || !wallet || !mine) throw new Error('Sign in first');
    await onBase(`Deposit ${n} USDC to the chest`, () => progs.base.methods.depositChest(new BN(Math.round(n * USDC))).accountsPartial({ wallet, clan: mine.key, member: P.member(mine.key, wallet), chest: P.chest(mine.key), walletUsdc: usdcAta(wallet) }).rpc());
  };
  const myWorth = mine && mine.shares ? Math.floor((myShares * mine.chest) / mine.shares) : 0;
  const takeOut = async (n: number) => {
    if (!progs || !wallet || !mine) throw new Error('Sign in first');
    if (mine.openVotes > 0) throw new Error('Take-outs wait until every open vote is closed.');
    const want = Math.round(n * USDC);
    // shares are redeemed pro rata; within a cent of everything means all of them (no dust left behind)
    const shares = want >= myWorth - 10_000 ? myShares : Math.min(myShares, Math.floor((want * mine.shares) / mine.chest));
    if (shares <= 0) throw new Error('That is less than one share of the chest. Try a bigger amount.');
    await onBase(shares === myShares ? 'Cash out my shares' : `Cash out ${n} USDC of my shares`, () => progs.base.methods.withdrawChest(new BN(shares)).accountsPartial({ wallet, clan: mine.key, member: P.member(mine.key, wallet), chest: P.chest(mine.key), walletUsdc: usdcAta(wallet) }).rpc());
  };

  const activeWars = wars.filter((w) => w.status <= 1);
  const pastWars = wars.filter((w) => w.status === 2).slice(0, 3);
  /** Finished or cancelled wars still holding my ticket (the crank also pays these out on its own). */
  const toClaim = wars.filter((w) => w.myTicket && w.pool && w.pool.state >= 2);
  const rivals = clans.filter((c) => mine && !c.key.equals(mine.key) && c.war.equals(PublicKey.default) && (!rivalQ.trim() || c.name.toLowerCase().includes(rivalQ.trim().toLowerCase()))).slice(0, 8);

  const openProps = props.filter((p) => p.status === 0 || p.status === WAR_OPEN);
  const pastProps = props.filter((p) => p.status !== 0 && p.status !== WAR_OPEN).slice(0, 4);
  const nameOf = (k: PublicKey) => (wallet && k.equals(wallet) ? 'you' : names.get(k.toBase58())?.name ?? short(k.toBase58()));

  const status = chain.wallet.status;
  const loading = status === 'loading' || status === 'creating' || (status === 'in' && (!wallet || loadedFor !== loadKey));
  const level = mine ? clanLevel(mine.wins, mine.members, usd(mine.chest)) : null;
  const memberKeys = server.status === 'ready' && server.data && mine && server.data.key.equals(mine.key) ? server.data.members : null;
  const sharePct = mine && mine.shares ? (myShares / mine.shares) * 100 : 0;
  const errHere = (s: Spot) => (err && spot === s ? <ErrorLine msg={err} /> : null);
  const ts = useTourScroll<ComponentRef<typeof ScrollView>>();
  // members only: signed out or squadless there's only a sign-in / discover card, so the tour waits for a squad
  useScreenTour('clan', !loading && !!mine && !proof && amt === null && !proposing && !challenging);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView ref={ts.ref} onScroll={ts.onScroll} scrollEventThrottle={16} contentContainerStyle={{ ...col, paddingTop: insets.top + 6, paddingHorizontal: S.gutter, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
        <TourScroll value={ts.scroller}>
        {/* header: back, crest + name + level, wallet pill */}
        <Row style={{ gap: 10, marginBottom: 14, minHeight: 44 }}>
          <BackBtn onPress={() => (router.canGoBack() ? router.back() : router.replace('/clans' as Href))} />
          {mine ? (
            <Row style={{ flex: 1, minWidth: 0, gap: 10 }}>
              <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: CARD, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                <Image source={crestSrc(mine.crest)} style={{ width: 36, height: 36 }} contentFit="contain" />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={{ ...FONT.semi, fontSize: 19, color: C.ink, letterSpacing: -0.3 }}>{mine.name}</Text>
                <Row style={{ gap: 6 }}>
                  <Txt v="small" color={GOLD} style={{ ...FONT.displayB, fontSize: 11.5 }}>LV {level?.level ?? 1}</Txt>
                  <Txt v="small" lines={1} style={{ fontSize: 11.5, flexShrink: 1 }}>{mine.members} member{mine.members === 1 ? '' : 's'}{captain ? ' · you lead' : ''}</Txt>
                </Row>
              </View>
            </Row>
          ) : <View style={{ flex: 1 }} />}
          <TourTarget id="clan-wallet">
          <Pressable onPress={() => (chain.wallet.status === 'out' ? chain.wallet.login?.() : setProof(true))} hitSlop={6} accessibilityLabel={chain.wallet.status === 'out' ? 'Sign in' : 'Wallet and transactions'} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: pressed ? '#22222A' : CARD, borderRadius: 17, paddingHorizontal: 12, height: 36 })}>
            {chain.wallet.status === 'out' ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.dim }} /> : <LiveDot color={C.up} />}
            <Txt v="small" color={C.ink} style={{ ...FONT.semi }}>{chain.wallet.status === 'out' ? 'Sign in' : bal === null ? '…' : fmtUsd(bal)}</Txt>
          </Pressable>
          </TourTarget>
        </Row>
        {err && !spot ? <ErrorLine msg={err} /> : null}
        {loadErr ? <ErrorLine msg={loadErr} /> : null}

        {loading ? (
          <View>
            <Bone w="100%" h={280} r={28} />
            <View style={{ height: 18 }} />
            <SkeletonRows n={3} square />
          </View>
        ) : status === 'setup' || status === 'error' ? (
          <ArtCard art={<ClayLoop name="stash" size={110} style={{ borderRadius: 24 }} />} title="Setup required" body={chain.wallet.error ?? 'The wallet could not start on this device.'} />
        ) : status === 'out' ? (
          <><View style={{ padding: 16, gap: 8, backgroundColor: CARD, borderRadius: 20, marginBottom: 12 }}>
            <Txt v="h2">Live wars</Txt>
            {publicWars.map(w => <Pressable key={w.id} onPress={() => router.push(`/war/${w.id}` as Href)} accessibilityRole="button"><Txt>{w.names} · {w.pot.toFixed(2)} USDC ›</Txt></Pressable>)}
            {!publicWars.length && !loadErr && <Txt v="small">No live wars</Txt>}
            <Pressable onPress={() => router.push('/war' as Href)} accessibilityRole="button" style={{ minHeight: 36, justifyContent: 'center' }}><Txt v="small" color={C.brandSoft} style={{ ...FONT.semi }}>Every war, live and past ›</Txt></Pressable>
          </View><ArtCard art={<ClayLoop name="clubhouse" size={150} style={{ borderRadius: 28 }} />} title="Sign in to see your squad" body="">
            <Btn title="Sign in" kind="white" h={52} onPress={() => chain.wallet.login?.()} />
          </ArtCard></>
        ) : !mine ? (
          <ArtCard art={<ClayLoop name="clubhouse" size={150} style={{ borderRadius: 28 }} />}
            title={wantClan ? 'Members only' : 'No squad yet'}
            body={wantClan ? 'Join it in Discover' : 'Pool a chest · call trades · war'}>
            <Btn title="Discover squads" h={52} onPress={() => router.push('/squads/discover' as Href)} />
          </ArtCard>
        ) : (
          <>
            {/* chest hero */}
            <TourTarget id="clan-chest">
            <Animated.View entering={FadeInDown.springify()} style={{ borderRadius: 28, backgroundColor: CARD, overflow: 'hidden' }}>
              <LinearGradient colors={['rgba(171,159,242,0.24)', 'rgba(21,21,27,0)']} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 200 }} />
              <View style={{ padding: 16 }}>
                <Row style={{ alignItems: 'flex-start', gap: 10 }}>
                  <View style={{ flex: 1, minWidth: 0, paddingTop: 4 }}>
                    <Txt v="small" color="#B9B9C3" style={{ ...FONT.bold, fontSize: 11, letterSpacing: 1.1 }}>Squad chest</Txt>
                    <View style={{ marginTop: 10 }}><PnlPill label="Trades" usd={usd(mine.score)} /></View>
                    {warLocked ? <View style={{ marginTop: 6, alignSelf: 'flex-start', backgroundColor: 'rgba(240,70,140,0.18)', borderRadius: 10, paddingHorizontal: 9, height: 26, justifyContent: 'center' }}><Txt v="small" color={C.opp} style={{ ...FONT.bold, fontSize: 11 }}>At war</Txt></View> : null}
                  </View>
                  <ClayLoop name="stash" size={92} style={{ borderRadius: 22 }} />
                </Row>
                <View style={{ marginTop: 2 }}><Money value={usd(mine.chest)} size={50} /></View>
                <Row style={{ gap: 8, marginTop: 12 }}>
                  <Stat k="Your share" v={`${sharePct.toFixed(sharePct > 0 && sharePct < 1 ? 1 : 0)}%`} color={C.brandSoft} />
                  <Stat k="Worth now" v={fmtUsd(usd(myWorth))} />
                  <Stat k="You put in" v={fmtUsd(usd(myDeposit))} />
                </Row>
                <Row style={{ gap: 10, marginTop: 14 }}>
                  <Btn title="Add to chest" kind="white" h={52} style={{ flex: 1, borderRadius: 26 }} disabled={!!busy} onPress={() => { setErr(undefined); void gate.ensure().then((ok) => ok && setAmt('add')); }} />
                  <Btn title="Take out" kind="ghost" h={52} style={{ flex: 1, borderRadius: 26 }} disabled={!!busy || mine.openVotes > 0 || myShares === 0} onPress={() => { setErr(undefined); setAmt('out'); }} />
                </Row>
                {myShares === 0 || mine.openVotes > 0 ? (
                  <Txt v="small" style={{ marginTop: 10 }}>
                    {myShares === 0 ? 'Add to the chest to vote' : 'Take-outs open after the vote'}
                  </Txt>
                ) : null}
                {errHere('chest')}
              </View>
            </Animated.View>
            </TourTarget>

            {/* trades */}
            <SectionHead title="Squad calls" sub={openProps.length ? `${openProps.length} live` : undefined}
              right={<TourTarget id="clan-propose"><HeadAction label="Call" disabled={!!busy} onPress={() => { setErr(undefined); setProposing(true); }} /></TourTarget>} />
            <CallSteps secs={VOTE_SECS} war={warLive} />
            {errHere('trades')}
            {openProps.length === 0 ? (
              <ArtCard art={<Image source={ART.coinsPile} style={{ width: 84, height: 84 }} contentFit="contain" />} title="No calls yet" body={mine.chest === 0 ? 'Fill the chest first' : 'SOL, BTC or ETH · up or down'}>
                <Btn title="Make a call" h={48} disabled={!!busy || mine.chest === 0} onPress={() => { setErr(undefined); setProposing(true); }} />
              </ArtCard>
            ) : openProps.map((p) => {
              const left = Math.max(0, Math.ceil(p.deadline - now));
              // a war trade: weighted by tickets, and "passed" only when execute_proposal would take it now (ticket majority,
              // two different yes voters once two or more are enlisted, before its deadline and the war's last call, within
              // the side's book limits: src/chain/war-rules.ts); otherwise the card says what is missing
              const war = p.status === WAR_OPEN;
              const weight = war ? myWar?.pool?.enlisted[warSide] ?? 0 : mine.shares;
              const canFire = war ? !!myWar?.myTicket : captain;
              const st = war && myWar ? warTradeState({
                now, deadline: p.deadline, endTs: myWar.endTs, duration: myWar.duration, yes: p.yes, sideEnlisted: weight,
                sideHolders: myWar.pool?.tickets[warSide] ?? 0, yesVoters: p.yesVoters, coin: p.coin, dir: p.side, lev: p.lev, sizeBps: p.sizeBps,
                capital: warSide === 0 ? myWar.chestA : myWar.chestB, open: positions.filter((x) => x.open).map((x) => ({ coin: x.coin, side: x.side, lev: x.lev, notional: x.notional })),
              }) : null;
              const passed = war ? st?.kind === 'ready' : p.yes > p.no && (left === 0 || p.yes * 2 > mine.shares);
              const failed = (left === 0 && p.yes <= p.no) || now > p.deadline + 3600 || (war && left === 0);
              const warNote = st && !failed ? warTradeLine(st) : null;
              const votable = left > 0 && (!st || (st.kind !== 'last-call' && st.kind !== 'expired'));
              const sym = COIN_SYMBOLS[p.coin] ?? '…';
              return (
                <TradeCard key={p.key.toBase58()} sym={sym} side={p.side} lev={p.lev} sizePct={p.sizeBps / 100} notional={usd((mine.chest * p.sizeBps) / 10_000)}
                  proposer={names.get(p.proposer.toBase58())} proposerKey={p.proposer.toBase58()} proposerName={nameOf(p.proposer)}
                  yes={weight ? p.yes / weight : 0} no={weight ? p.no / weight : 0} left={left}>
                  {!p.myVote && votable ? (
                    <Row style={{ gap: 8 }}>
                      <Btn title={busy === `vote-${p.id}` ? 'Voting…' : '▲ Back it'} kind="long" h={46} style={{ flex: 1, borderRadius: 23 }} disabled={!!busy || (war ? !myWar?.myTicket : myShares === 0)} onPress={() => at('trades', () => vote(p, true))} />
                      <Btn title="✕ Fade" kind="short" h={46} style={{ flex: 1, borderRadius: 23 }} disabled={!!busy || (war ? !myWar?.myTicket : myShares === 0)} onPress={() => at('trades', () => vote(p, false))} />
                    </Row>
                  ) : null}
                  {warNote ? <Txt v="small" color={st?.kind === 'voting' ? C.muted : GOLD} style={{ ...FONT.semi, textAlign: 'center' }}>{warNote}</Txt> : null}
                  {war && !myWar?.myTicket && !p.myVote && votable ? <Txt v="small" style={{ textAlign: 'center' }}>War trades are voted by enlisted members</Txt> : null}
                  {!war && myShares === 0 && !p.myVote && left > 0 ? <Txt v="small" style={{ textAlign: 'center' }}>Add to the chest to vote</Txt> : null}
                  {p.myVote ? <Txt v="small" color={C.brandSoft} style={{ ...FONT.semi }}>✓ You voted</Txt> : null}
                  {passed && canFire && !failed ? <Btn title={busy === `exec-${p.id}` ? 'Placing…' : 'Passed · fire it'} h={46} style={{ borderRadius: 23 }} disabled={!!busy} onPress={() => at('trades', () => execute(p))} /> : null}
                  {passed && !canFire && !failed ? <Txt v="small" color={C.up} style={{ ...FONT.semi }}>{war ? 'Passed · an enlisted member fires it' : 'Passed · captain fires it'}</Txt> : null}
                  {passed && !failed && !war && memberKeys ? <LiteCopyButton squad={mine.key.toBase58()} members={memberKeys.map((k) => k.toBase58())} side={p.side === 1 ? 'long' : 'short'} sym={sym} signer={chain.wallet.signer} calls={lite.calls} onDone={() => void lite.refresh()} /> : null}
                  {failed ? <Btn title={p.yes > p.no ? 'Expired · clear' : 'Faded · clear'} kind="ghost" h={44} style={{ borderRadius: 22 }} disabled={!!busy} onPress={() => at('trades', () => reject(p))} /> : null}
                </TradeCard>
              );
            })}

            <LiteSquadCalls calls={lite.calls} err={lite.err} signer={chain.wallet.signer} onChange={() => void lite.refresh()} />

            {positions.length ? (
              <>
                <SectionHead title="In play" sub="Live P&L" />
                {positions.slice(0, 8).map((p) => {
                  const px = prices[p.coin] ?? null;
                  // a war trade's entry is 0 until the crank prices it from the next push (round 5, R5-1)
                  const live = p.open && px && p.entry > 0 ? (p.notional * pnlBps(p.entry, px, p.side, p.lev)) / 10_000 : p.open ? 0 : p.pnl;
                  return (
                    <PositionCard key={p.key.toBase58()} sym={COIN_SYMBOLS[p.coin] ?? '…'} side={p.side} lev={p.lev} notional={usd(p.notional)} entry={p.entry} now={p.open ? px : p.exit} open={p.open} pnl={usd(Math.round(live))}
                      action={p.open && captain && (!warLocked || myWar?.status === 0) ? <Btn title={busy === `close-${p.id}` ? 'Closing…' : 'Close now'} kind="white" h={44} style={{ borderRadius: 22 }} disabled={!!busy} onPress={() => at('trades', () => closePos(p))} /> : undefined} />
                  );
                })}
              </>
            ) : null}
            {pastProps.length ? (
              <Row style={{ gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                <Txt v="small" style={{ fontSize: 11.5 }}>Past calls</Txt>
                {pastProps.map((p) => (
                  <View key={p.key.toBase58()} style={{ borderRadius: 9, paddingHorizontal: 8, height: 24, justifyContent: 'center', backgroundColor: p.status === 1 ? C.upBg : C.s2 }}>
                    <Txt v="small" color={p.status === 1 ? C.up : C.muted} style={{ fontSize: 11, ...FONT.semi }}>{p.side === 1 ? '▲' : '▼'} {COIN_SYMBOLS[p.coin] ?? '…'} {p.status === 1 ? 'fired' : 'faded'}</Txt>
                  </View>
                ))}
              </Row>
            ) : null}

            {/* squad war */}
            <SectionHead title="Squad war" sub={activeWars.length ? undefined : `Up to ${fmtUsd(WAR_STAKE_USDC)} a side · best return wins`}
              right={captain && activeWars.length === 0 ? <HeadAction label="Challenge" color={C.opp} disabled={!!busy} onPress={() => { setErr(undefined); setChallenging(true); }} /> : undefined} />
            {errHere('war')}
            {activeWars.map((w, wi) => {
              const weA = w.a.equals(mine.key);
              const A = byKey(w.a); const B = byKey(w.b);
              const us = weA ? A : B; const them = weA ? B : A;
              const left = Math.max(0, Math.ceil(w.endTs - now));
              const rUs = us ? (weA ? retBps(us.score, w.baseA, w.chestA) : retBps(us.score, w.baseB, w.chestB)) : 0;
              const rThem = them ? (weA ? retBps(them.score, w.baseB, w.chestB) : retBps(them.score, w.baseA, w.chestA)) : 0;
              // our open trades are not booked yet; show what they would add if closed now
              const openPnl = positions.filter((p) => p.open && p.entry > 0).reduce((sum, p) => { const px = prices[p.coin]; return sum + (px ? (p.notional * pnlBps(p.entry, px, p.side, p.lev)) / 10_000 : 0); }, 0);
              const chestStart = weA ? w.chestA : w.chestB;
              const rUsLive = rUs + (chestStart ? (openPnl * 10_000) / chestStart : 0);
              const themName = them?.name ?? short((weA ? w.b : w.a).toBase58());
              const live = w.status === 1;
              return (
                <TourTarget key={w.key.toBase58()} id={wi === 0 ? 'clan-war' : `clan-war-${wi}`} style={{ marginBottom: 10 }}>
                <Animated.View entering={FadeInDown.springify()} style={{ borderRadius: 28, backgroundColor: '#0E0E13', borderWidth: 1, borderColor: live ? 'rgba(240,70,140,0.45)' : HAIR, padding: 16, overflow: 'hidden' }}>
                  <LinearGradient colors={['rgba(240,70,140,0.18)', 'rgba(14,14,19,0)']} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 160 }} />
                  <View style={{ alignItems: 'center', marginBottom: 14 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: live ? 'rgba(240,70,140,0.18)' : '#1A1A20', borderRadius: 14, paddingHorizontal: 12, height: 28 }}>
                      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: live && left ? C.opp : GOLD }} />
                      <Txt v="small" color={C.ink} style={{ ...FONT.semi, fontSize: 12 }}>{!live ? (weA ? `Waiting for ${themName}` : 'Challenge received') : left ? 'War is live' : 'Final bell'}</Txt>
                    </View>
                    {live ? <Text style={{ ...FONT.bold, fontSize: 38, letterSpacing: -1.2, color: C.ink, marginTop: 6, fontVariant: ['tabular-nums'] }}>{left ? fmtLeft(left) : '0:00'}</Text> : null}
                    <Txt v="small">{live ? `Pot ${fmtUsd(usd(w.stake * 2))} · enlisted members only` : `Up to ${fmtUsd(usd(w.stake))} a side · enlisted ${fmtUsd(usd(w.pool?.enlisted[weA ? 0 : 1] ?? 0))} us, ${fmtUsd(usd(w.pool?.enlisted[weA ? 1 : 0] ?? 0))} them`}</Txt>
                    {w.myTicket ? <Txt v="small" color={C.brandSoft} style={{ marginTop: 4 }}>You enlisted {fmtUsd(usd(w.myTicket.amount))}</Txt> : null}
                  </View>
                  <SquadVersus us={us?.crest ?? null} them={them?.crest ?? null} usName={us?.name ?? 'Us'} themName={themName}
                    usScore={live ? pctTxt(rUs) : undefined} themScore={live ? pctTxt(rThem) : undefined}
                    usSub={live ? 'booked return' : undefined} themSub={live ? 'booked return' : undefined} />
                  {live && Math.abs(rUsLive - rUs) >= 0.5 ? <Txt v="small" color={rUsLive >= 0 ? C.up : C.down} style={{ textAlign: 'center', marginTop: 10 }}>{pctTxt(rUsLive)} for you if your open trades closed now</Txt> : null}
                  {/* round 5 (R5-2): who holds each side's tickets, read-only (a war trade needs two of a side's members) */}
                  {w.holders.length ? (
                    <Row style={{ marginTop: 14, gap: 10, alignItems: 'flex-start' }}>
                      {[weA ? 0 : 1, weA ? 1 : 0].map((side, k) => {
                        const total = w.pool?.enlisted[side] ?? 0;
                        const rows = w.holders.filter((h) => h.side === side);
                        return (
                          <View key={side} style={{ flex: 1, minWidth: 0, gap: 4 }}>
                            <Txt v="small" style={{ fontSize: 11, ...FONT.semi }}>{k === 0 ? 'Our tickets' : 'Their tickets'}</Txt>
                            {rows.length ? rows.slice(0, 6).map((h) => (
                              <Row key={h.wallet.toBase58()} style={{ gap: 6, justifyContent: 'space-between' }}>
                                <Txt v="small" lines={1} color={C.ink} style={{ flex: 1, minWidth: 0, fontSize: 12 }}>{nameOf(h.wallet)}</Txt>
                                <Txt v="small" style={{ fontSize: 12, fontVariant: ['tabular-nums'] }}>{total ? `${Math.round((h.amount * 100) / total)}%` : '—'}</Txt>
                              </Row>
                            )) : <Txt v="small" style={{ fontSize: 12 }}>None yet</Txt>}
                            {rows.length > 6 ? <Txt v="small" style={{ fontSize: 11 }}>+{rows.length - 6} more</Txt> : null}
                          </View>
                        );
                      })}
                    </Row>
                  ) : null}
                  <View style={{ marginTop: 14 }}>
                    {!live ? (
                      <>
                        <Txt v="small" style={{ textAlign: 'center' }}>Only members who enlist put money in. {weA ? `Starts when ${themName} accepts` : 'Your captain accepts once both sides enlisted'}</Txt>
                        {w.pool && w.pool.state === 0 ? (w.myTicket
                          ? <Btn title={busy === `claim-${w.nonce}` ? 'Taking back…' : 'Take my ticket back'} kind="ghost" h={46} style={{ marginTop: 10, borderRadius: 23 }} disabled={!!busy} onPress={() => at('war', () => claimWar(w))} />
                          : <Btn title={busy === `enlist-${w.nonce}` ? 'Enlisting…' : 'Enlist my shares'} kind="white" h={46} style={{ marginTop: 10, borderRadius: 23 }} disabled={!!busy || myShares === 0} onPress={() => at('war', () => enlistWar(w))} />) : null}
                        {captain ? (weA
                          ? <Btn title={busy === `cancelwar-${w.nonce}` ? 'Withdrawing…' : 'Withdraw the challenge'} kind="ghost" h={46} style={{ marginTop: 12, borderRadius: 23 }} disabled={!!busy} onPress={() => at('war', () => cancelWar(w))} />
                          : <View style={{ marginTop: 12 }}><BigGo title={busy === `accept-${w.nonce}` ? 'Accepting…' : `Accept · stake ${fmtUsd(usd(w.stake))}`} disabled={!!busy || warLocked || !w.pool || w.pool.enlisted[0] < USDC || w.pool.enlisted[1] < USDC} onPress={() => at('war', () => acceptWar(w))} /></View>)
                          : <Txt v="small" style={{ textAlign: 'center', marginTop: 6 }}>Your captain decides.</Txt>}
                        {captain && !weA && w.pool && (w.pool.enlisted[0] < USDC || w.pool.enlisted[1] < USDC) ? <Txt v="small" style={{ textAlign: 'center', marginTop: 6 }}>Needs {fmtUsd(1)} enlisted on each side</Txt> : null}
                      </>
                    ) : left === 0 ? (A && B && (A.positionsOpen > 0 || B.positionsOpen > 0)
                      ? <Txt v="small" color={C.opp} style={{ textAlign: 'center' }}>Time's up · open trades are marked at the bell price, then it settles</Txt>
                      : <BigGo title={busy === `settlewar-${w.nonce}` ? 'Settling…' : 'Settle the war'} color={C.ink} fg="#000" disabled={!!busy} onPress={() => at('war', () => settleWar(w))} />)
                      : <Txt v="small" style={{ textAlign: 'center' }}>Best return at zero wins</Txt>}
                  </View>
                </Animated.View>
                </TourTarget>
              );
            })}
            {activeWars.length === 0 ? (
              <TourTarget id="clan-nowar">
              <ArtCard art={<WarScene width={240} height={144} />} title={captain ? 'Pick a fight' : 'No war right now'}
                body={captain ? `Enlisted members stake up to ${fmtUsd(WAR_STAKE_USDC)} a side · best return takes the pot` : 'Your captain starts wars · enlisted members stake'}>
                {captain ? <Btn title="Challenge a squad" kind="short" h={50} style={{ borderRadius: 25 }} disabled={!!busy} onPress={() => { setErr(undefined); setChallenging(true); }} /> : null}
              </ArtCard>
              </TourTarget>
            ) : null}
            {toClaim.map((w) => (
              <Btn key={`claim-${w.key.toBase58()}`} title={busy === `claim-${w.nonce}` ? 'Claiming…' : `Claim my war payout · vs ${byKey(w.a.equals(mine.key) ? w.b : w.a)?.name ?? 'rival'}`} kind="white" h={46}
                style={{ marginBottom: 10, borderRadius: 23 }} disabled={!!busy} onPress={() => at('war', () => claimWar(w))} />
            ))}
            {pastWars.length ? (
              <View style={{ marginTop: 8 }}>
                {pastWars.map((w) => {
                  const weA = w.a.equals(mine.key);
                  const won = (w.winner === 1 && weA) || (w.winner === 2 && !weA);
                  const them = byKey(weA ? w.b : w.a);
                  return <PastWar key={w.key.toBase58()} result={w.winner === 3 ? 'tied' : won ? 'won' : 'lost'} rival={them?.name ?? 'rival'} us={pctTxt(w.returnBps[weA ? 0 : 1])} them={pctTxt(w.returnBps[weA ? 1 : 0])} />;
                })}
              </View>
            ) : null}

            {/* members */}
            <SectionHead title="Members" sub={`${mine.members} · wars ${mine.wins}W ${mine.losses}L`} />
            {memberKeys ? (
              <TourTarget id="clan-members">
              <MemberRow members={[...memberKeys].sort((a, b) => Number(mine.captain.equals(b)) - Number(mine.captain.equals(a))).map((k) => ({
                key: k.toBase58(), p: names.get(k.toBase58()), name: names.get(k.toBase58())?.name ?? short(k.toBase58()), captain: mine.captain.equals(k), me: !!wallet && k.equals(wallet),
              }))} />
              </TourTarget>
            ) : server.status === 'error' ? <ErrorLine msg={server.error} onRetry={server.reload} /> : (
              <Row style={{ gap: 12 }}>{[0, 1, 2, 3].map((i) => <Bone key={i} w={54} h={54} r={27} />)}</Row>
            )}

            {/* quiet destructive row */}
            {!captain ? (
              <View style={{ marginTop: 30, borderTopWidth: 1, borderTopColor: HAIR, paddingTop: 6 }}>
                <Pressable onPress={() => at('leave', leave)} disabled={!!busy || myShares > 0} style={({ pressed }) => ({ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4, opacity: myShares > 0 ? 0.5 : pressed ? 0.7 : 1 })}>
                  <Txt v="label" color={C.down}>{busy === 'leave' ? 'Leaving…' : `Leave ${mine.name}`}</Txt>
                  <Txt v="small" style={{ fontSize: 11.5 }}>{myShares > 0 ? 'Take out your share first' : ''}</Txt>
                </Pressable>
                {errHere('leave')}
              </View>
            ) : null}
          </>
        )}
        </TourScroll>
      </ScrollView>

      {/* wallet and on-chain proof */}
      <Sheet open={proof} onClose={() => setProof(false)} title="Wallet and proof">
        <WalletCard chain={chain} note="chests hold USDC · trades scored at the oracle price" need={5} />
        {mine ? <Txt v="small" style={{ marginTop: 10 }}>Squad {short(mine.key.toBase58())} · {NET.label}</Txt> : null}
        <TxStrip txs={txs} />
      </Sheet>

      {/* chest number pads */}
      <AmountSheet open={amt === 'add'} onClose={() => setAmt(null)} title="Add to the chest" sub={`From your wallet · ${(bal ?? 0).toFixed(2)} USDC`} max={bal ?? 0} presets={[5, 10, 25]}
        art={<ClayLoop name="stash" size={84} style={{ borderRadius: 20 }} />}
        confirm={(n) => `Add $${n.toFixed(2)}`} success="Added to the chest" successSub="Your vote just got bigger"
        onConfirm={addToChest} />
      <AmountSheet open={amt === 'out'} onClose={() => setAmt(null)} title="Take out" sub={`To your wallet · your share is worth ${fmtUsd(usd(myWorth))}`} max={usd(myWorth)} presets={[5, 10]}
        confirm={(n) => `Take out $${n.toFixed(2)}`} success="Back in your wallet" successSub="Paid by your share"
        onConfirm={takeOut} />

      {/* propose a trade */}
      <Sheet open={proposing} onClose={() => setProposing(false)} title="Make a call">
        <Txt v="small" style={{ textAlign: 'center', marginBottom: 12 }}>{warLive
          ? `War trade · enlisted members vote ${VOTE_SECS}s by ticket, two must back it · any of them fires it at the next price`
          : `Squad votes ${VOTE_SECS}s by share · captain fires it at the live price`}</Txt>
        <Row style={{ gap: 8 }}>
          {(['0', '1', '2'] as const).map((k) => <CoinTile key={k} sym={COIN_SYMBOLS[+k]} price={prices[+k] ?? null} on={coin === k} onPress={() => setCoin(k)} />)}
        </Row>
        <View style={{ marginTop: 12 }}><DirPick dir={dir} onChange={setDir} /></View>
        <Txt v="small" style={{ marginTop: 14, marginBottom: 6 }}>Size</Txt>
        {mine ? <Pills items={SIZES.map((s) => ({ key: s.key, label: s.label, sub: fmtUsd(usd((mine.chest * +s.key) / 10_000)) }))} value={size} onChange={setSize} /> : null}
        <Txt v="small" style={{ marginTop: 14, marginBottom: 6 }}>Leverage</Txt>
        <Pills items={LEVS.map((l) => ({ key: l.key, label: l.label }))} value={lev} onChange={setLev} />
        {err && spot === 'trades' ? <ErrorLine msg={err} /> : null}
        <View style={{ marginTop: 16 }}>
          <BigGo title={busy === 'propose' ? 'Calling…' : `Call ${dir === 1 ? '▲' : '▼'} ${COIN_SYMBOLS[+coin]} ${lev}×`} color={dir === 1 ? C.up : C.down} fg={dir === 1 ? '#03140A' : '#fff'}
            disabled={!!busy || !mine || mine.chest === 0} onPress={() => at('trades', propose)} />
        </View>
        {mine && mine.chest === 0 ? <Txt v="small" style={{ textAlign: 'center', marginTop: 8 }}>Fill the chest first</Txt> : null}
      </Sheet>

      {/* challenge a rival squad */}
      <Sheet open={challenging} onClose={() => setChallenging(false)} title="Challenge a squad">
        <Txt v="small" style={{ textAlign: 'center', marginBottom: 12 }}>Up to {fmtUsd(WAR_STAKE_USDC)} a side, from members who enlist · best return wins</Txt>
        <SearchBar value={rivalQ} onChange={setRivalQ} placeholder="Find a rival squad" />
        <View style={{ marginTop: 10 }}>
          {rivals.length ? rivals.map((c) => (
            <RivalRow key={c.key.toBase58()} crest={c.crest} name={c.name} on={rival === c.name} onPress={() => setRival(c.name)}
              line={`${c.members} member${c.members === 1 ? '' : 's'} · chest ${fmtUsd(usd(c.chest))} · trades ${usd(c.score) >= 0 ? '+' : '−'}${fmtUsd(Math.abs(usd(c.score)))}`} />
          )) : <Txt v="small" style={{ textAlign: 'center', paddingVertical: 14 }}>{rivalQ ? 'No free squad by that name' : 'No rivals free yet'}</Txt>}
        </View>
        <Txt v="small" style={{ marginTop: 8, marginBottom: 6 }}>How long</Txt>
        <Pills items={WAR_LENGTHS.map((l) => ({ key: l.key, label: l.label }))} value={warLen} onChange={setWarLen} />
        {err && spot === 'war' ? <ErrorLine msg={err} /> : null}
        <View style={{ marginTop: 16 }}>
          <BigGo title={busy === 'declare' ? 'Sending…' : rival ? `Challenge ${rival}` : 'Pick a rival'} disabled={!!busy || !rival || !mine} onPress={() => at('war', declare)} />
        </View>
      </Sheet>
    </View>
  );
}
