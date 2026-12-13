// On-chain knockout duel: the real `clashy` program on Solana + a MagicBlock Ephemeral Rollup.
// Two devices (or two browser tabs) are two real players. Every step is a signed transaction; the strip at
// the bottom shows each signature, which layer it ran on, how long it took, and an explorer link.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BN, COIN_SYMBOLS, DUEL_STATUS, MB, NET, P, USDC, USDC_MINT, base, ensureSession, er, feeVault, feedOf, hasKeeper, REAL_MONEY, openDuels, permissionOf, priceOf, random32, readDuel, sha256, usdcAta, type DuelView, PublicKey,
} from '@/chain/client';
import { ComputeBudgetProgram } from '@solana/web3.js';
import { reader } from '@/chain/reads';
import { TxStrip, WalletCard, errText, short, useChain } from '@/chain/useChain';
import { ClayLoop } from '@/ui/clay';
import { FX, Fill, Hit } from '@/ui/fx';
import { WinExtras, shareKo } from '@/ui/result';
import { DuelVenues } from '@/games/kit/useGameTrade';
import { Sheet } from '@/ui/sheet';
import { ProfileAvatar } from '@/ui/feed';
import { isTestAccount, useProfiles, useRakeBps, winnerTakes } from '@/chain/social';
import { shareChallenge } from '@/ui/challenge';
import { BotPic } from '@/ui/practice-kit';
import { Taunts } from '@/ui/taunts';
import { CallButtons, CoinRoll, CoinToken, FaceOff, LiveBoard, ModeRow, OpenClash, PERPS_LEVERAGE, Searching, clashLev, coinName, perpsNonce, symbolsIn } from '@/ui/clash';
import { Lottie } from '@/ui/lottie';
import { CrankBeat, MagicBlockTrack, SealedPick, type MbStep } from '@/ui/magicblock';
import { ART, BackBtn, Btn, ErrorLine, LiveChart, LiveDot, Row, Txt } from '@/ui/kit';
import { PriceChart } from '@/ui/price-chart';
import { useDeskColumn } from '@/ui/layout';
import { C, F, FONT, S } from '@/ui/tokens';
import { TourChip, TourScroll, TourTarget, useScreenTour, useTourScroll } from '@/tour';
import { Sprite } from '@/ui/sprite';
import { MONEY, stakeAmt, stakeChip, usdcAmt } from '@/ui/money-copy';
import { MoneyGateBanner, useMoneyGate } from '@/ui/money-gate';

/** USDC base units with the build's unit ("5.00 test USDC" on devnet). */
const fmtUsdc = (units: number, dp = 2) => usdcAmt(units / USDC, dp);

type Secrets = { seed: number[]; salt?: number[]; side?: number; lev?: number; locked?: boolean };
/** The program's DUEL_SETUP_SECS: after this a matched duel that never reached the rollup can be aborted. */
const DUEL_SETUP_SECS = 600;
/** Each player's stake, in USDC. */
const STAKE_USDC = 5;
/** Three kinds of clash: a 60 s call on crypto, a slow one-hour call on a real stock (both without leverage), or perps:
 *  60 s on crypto with leverage, where a side that loses its whole stake is liquidated and loses on the spot. */
const MODES = {
  crypto: { mask: 0b0000_0111, secs: 60, label: 'Crypto · 60 s', note: 'SOL, BTC or ETH' },
  stocks: { mask: 0b1111_1000, secs: 3600, label: 'Stocks · 1 hour', note: 'NVIDIA, Tesla, Apple, S&P 500 or Alphabet' },
  perps: { mask: 0b0000_0111, secs: 60, label: 'Perps · 60 s', note: 'SOL, BTC or ETH with leverage' },
} as const;
type Mode = keyof typeof MODES;
const isMode = (m: unknown): m is Mode => typeof m === 'string' && m in MODES;
const secretKey = (duel: PublicKey) => `clashy:chain:secret:${duel.toBase58()}`;

export default function OnChainDuel() {
  const insets = useSafeAreaInsets();
  const col = useDeskColumn(820);
  const chain = useChain(['Check duel']);
  // the Arena drawer links here as /clash?mode=perps (or stocks / crypto)
  const params = useLocalSearchParams<{ mode?: string; join?: string; from?: string }>();
  const [mode, setMode] = useState<Mode>(isMode(params.mode) ? params.mode : 'crypto');
  useEffect(() => { if (isMode(params.mode)) setMode(params.mode); }, [params.mode]);
  const [lev, setLev] = useState<number>(10);
  /** Arriving from the game picker (a ?mode= link) means "start a new one": a remembered clash that already
   *  ended (settled or cancelled) gives way to the lobby once, instead of showing its old result. */
  const freshFromPicker = useRef(!!params.mode);
  const [stake, setStake] = useState(STAKE_USDC);
  const { me: wallet, sponsor, progs, bal, hasPlayer, txs, err, setErr, busy, guard, onBase, onEr } = chain;
  const gate = useMoneyGate();
  const [board, setBoard] = useState<DuelView[]>([]);
  const [boardErr, setBoardErr] = useState<string>();
  /** The board has been read at least once (a challenge link waits for it before saying the clash is gone). */
  const [boardReady, setBoardReady] = useState(false);
  /** What sharing the challenge link did, shown under the button for a moment. */
  const [shared, setShared] = useState<string | null>(null);
  const [active, setActive] = useState<PublicKey | null>(null);
  const [duel, setDuel] = useState<DuelView | null>(null);
  const [price, setPrice] = useState<number | null>(null);
  const inflight = useRef(new Set<string>());
  /** When this device first saw the duel matched (for the VRF fallback timer). */
  const matchedAt = useRef<number | null>(null);
  /** When this device first saw the finished duel back on Solana (the joiner's settle backup timer). */
  const homeAt = useRef<number | null>(null);
  /** When this device first saw the duel in its current step; the joiner steps in if the creator stalls there. */
  const stepSeen = useRef<{ key: string; at: number }>({ key: '', at: 0 });
  const [vrf, setVrf] = useState<{ queue: PublicKey; required: boolean } | null>(null);
  const [proof, setProof] = useState(false);
  /** Prices seen while the clash is live, for the chart. */
  const [hist, setHist] = useState<number[]>([]);
  const { width: winW } = useWindowDimensions();
  const profiles = useProfiles();
  const names = profiles.status === 'ready' ? profiles.data : new Map();
  /** The roll lands for a beat before the call buttons take over. */
  const [rolledSeen, setRolledSeen] = useState(false);
  /** MagicBlock mode of this deployment: cranked (a keeper exists, so MagicBlock cranks finish every clash) and private
   *  picks (the rollup is MagicBlock's TEE: each call is locked on the rollup, readable only by its player). */
  const [mbMode, setMbMode] = useState<{ cranked: boolean; private: boolean }>({ cranked: false, private: false });
  useEffect(() => { hasKeeper().then((k) => setMbMode({ cranked: k, private: k && MB.private })).catch(() => {}); }, []);
  /** My call, locked on the rollup (private picks) or committed on Solana. */
  const [myLock, setMyLock] = useState<{ side: number; lev: number; sent: boolean } | null>(null);
  // a new clash on this screen ("Clash again") starts with no call: the last clash's lock belongs to that clash only
  const lockFor = useRef<string | null>(null);
  /** MagicBlock crank ticks seen while this clash is live (read from the keeper on the rollup). */
  const [ticks, setTicks] = useState<{ start: number; now: number } | null>(null);

  // the challenge board
  // the board is public: shown whether or not this device has signed in
  useEffect(() => {
    const rp = progs?.base ?? reader;
    let alive = true;
    const tick = async () => {
      try { const b = await openDuels(rp); if (alive) { setBoard(b); setBoardErr(undefined); setBoardReady(true); } }
      catch (e) { if (alive) setBoardErr(`Can't load open clashes: ${errText(e)}`); }
    };
    tick();
    const h = setInterval(tick, 3000);
    return () => { alive = false; clearInterval(h); };
  }, [progs]);
  useEffect(() => { AsyncStorage.getItem('clashy:chain:active').then((v) => v && setActive(new PublicKey(v))).catch(() => {}); }, []);

  const mbModeRef = useRef(mbMode);
  mbModeRef.current = mbMode;
  // MagicBlock crank ticks while live: the keeper on the rollup counts every tick the crank runs
  useEffect(() => {
    if (!duel || duel.status !== 3 || !mbMode.cranked) { if (!duel || duel.status < 3) setTicks(null); return; }
    let alive = true;
    const read = async () => {
      const info = await er.getAccountInfo(P.keeper).catch(() => null);
      if (!alive || !info) return;
      const n = Number(new DataView(info.data.buffer, info.data.byteOffset, info.data.byteLength).getBigUint64(9, true));
      setTicks((t) => ({ start: t?.start ?? n, now: n }));
    };
    read();
    const h = setInterval(read, 1000);
    return () => { alive = false; clearInterval(h); };
  }, [duel?.status, mbMode.cranked]); // eslint-disable-line react-hooks/exhaustive-deps

  // the active duel's state machine, polled every second
  useEffect(() => {
    if (!active || !progs || !wallet || !sponsor) return;
    let alive = true;
    const step = async () => {
      const d = await readDuel(progs.base, active).catch(() => null);
      if (!alive || !d) return;
      setDuel(d);
      if (d.coin < 8) setPrice(await priceOf(progs.base, d.coin).catch(() => null));
      const me = d.creator.equals(wallet) ? 0 : d.joiner.equals(wallet) ? 1 : -1;
      // a duel remembered on this device from another wallet (signed in as someone else): not ours to show
      if (me < 0) { setActiveDuel(null); return; }
      const raw = await AsyncStorage.getItem(secretKey(active));
      const sec: Secrets | null = raw ? JSON.parse(raw) : null;
      if (sec?.side && mbModeRef.current.private) setMyLock((m) => (m && m.sent === !!sec.locked ? m : { side: sec.side!, lev: sec.lev ?? 1, sent: !!sec.locked }));
      const stepKey = `${d.status}:${d.picksRevealed}:${d.onEr}:${d.vrfPending}`;
      if (stepSeen.current.key !== stepKey) stepSeen.current = { key: stepKey, at: Date.now() };
      // the creator's device drives each step; if it stalls 8 s (closed tab, lost connection), the joiner's device does it
      const driver = me === 0 || Date.now() - stepSeen.current.at > 8_000;
      const once = async (tag: string, fn: () => Promise<unknown>) => {
        if (inflight.current.has(tag)) return;
        inflight.current.add(tag);
        try { await fn(); } catch (e) {
          inflight.current.delete(tag);
          // the other device often wins a race (both may settle); only a failure that left the duel where it was is real
          const now = await readDuel(progs.base, active).catch(() => null);
          if (now && (now.status !== d.status || now.onEr !== d.onEr || now.seedsRevealed !== d.seedsRevealed || now.picksRevealed !== d.picksRevealed)) return;
          setErr(errText(e));
        }
      };
      // MATCHED: the creator asks MagicBlock VRF to roll the coin; its oracle answers the callback.
      // Only if VRF is not required and no answer came within 15 s do both players reveal their seeds.
      if (d.status === 1) {
        matchedAt.current ??= Date.now();
        let cfg = vrf;
        if (!cfg) {
          const c = await progs.base.account.config.fetch(P.config);
          cfg = { queue: c.vrfQueue, required: c.vrfRequired };
          setVrf(cfg);
        }
        if (driver && !d.vrfPending) {
          await once('vrf', () => onBase('Request VRF roll', () => progs.base.methods.requestCoinRoll([...random32()]).accountsPartial({ player: wallet, payer: sponsor, duel: active, oracleQueue: cfg.queue }).rpc()));
        }
        if (!cfg.required && sec && !(d.seedsRevealed & (1 << me)) && Date.now() - matchedAt.current > 15_000) {
          await once(`seed-${me}`, () => onBase('Reveal roll seed (VRF fallback)', () => progs.base.methods.revealSeed(sec.seed).accountsPartial({ signer: wallet, duel: active }).rpc()));
        }
      } else {
        matchedAt.current = null;
      }
      const mode = mbModeRef.current;
      // PRIVATE PICKS (MagicBlock TEE rollup): the sponsor opens the two Pick accounts, a player hands the duel and both
      // picks to the rollup, each player locks their call there (only they can read it), then the cranked start.
      if (mode.private && (d.status === 1 || d.status === 2) && !d.onEr && d.picksCommitted === 0) {
        const opened = !!(await base.getAccountInfo(P.pick(active, d.creator)).catch(() => null));
        if (!opened && driver) {
          await once('picks', () => onBase('Open private picks (MagicBlock TEE)', () => progs.base.methods.openPrivatePicks().accountsPartial({ payer: sponsor, duel: active, pickA: P.pick(active, d.creator), pickB: P.pick(active, d.joiner) }).rpc()));
        }
        if (opened && d.status === 2 && driver) {
          await once('delegate-private', () => onBase('Hand the duel and both picks to the TEE rollup', () => progs.base.methods.delegatePrivateDuel(d.creator, new BN(d.nonce))
            .accountsPartial({ player: wallet, payer: sponsor, duel: active, pickA: P.pick(active, d.creator), pickB: P.pick(active, d.joiner) })
            .remainingAccounts([{ pubkey: NET.erValidator, isSigner: false, isWritable: false }])
            // delegating the duel and both pick accounts runs past the default 200k compute units
            .preInstructions([ComputeBudgetProgram.setComputeUnitLimit({ units: 400_000 })]).rpc()));
        }
      }
      if (mode.private && d.status === 2 && d.onEr) {
        if (sec?.side && !sec.locked) {
          const pick = P.pick(active, wallet);
          await once(`lock-${me}`, async () => {
            // the call is signed by this device's MagicBlock session key (one wallet signature per few hours, none per move)
            let created: string | undefined;
            const sess = await ensureSession(chain.signer!, (sig) => { created = sig; });
            if (created) await onBase('Create a MagicBlock session key (one signature)', async () => created!);
            await onEr('Lock my call in the TEE · signed by session key', progs.er.methods.lockPickSession(sec.side!, sec.lev ?? 1)
              .accountsPartial({ signer: sess.kp.publicKey, player: wallet, sessionToken: sess.token, duel: active, pick, permission: permissionOf(pick) }), [sess.kp]);
            await AsyncStorage.setItem(secretKey(active), JSON.stringify({ ...sec, locked: true } satisfies Secrets));
            setMyLock({ side: sec.side!, lev: sec.lev ?? 1, sent: true });
          });
        }
        // both locked → start (a not-yet-locked rival just makes this fail with CommitsPending; it is tried again)
        if (sec?.locked && (me === 0 || Date.now() - stepSeen.current.at > 8_000) && Date.now() % 3000 < 1000 && !inflight.current.has('start-private')) {
          inflight.current.add('start-private');
          const price = await feedOf(progs.base, d.coin);
          await onEr('Start the clash · MagicBlock crank scheduled', progs.er.methods.startPrivateDuel().accountsPartial({
            signer: wallet, duel: active, pickA: P.pick(active, d.creator), pickB: P.pick(active, d.joiner),
            permissionA: permissionOf(P.pick(active, d.creator)), permissionB: permissionOf(P.pick(active, d.joiner)), price, magicFeeVault: feeVault(),
          })).catch(async (e) => {
            // a rival not locked yet (CommitsPending) is tried again; the other device starting it first is not an error
            // (the TEE reports it by name, as hex 0x1782 or as {"Custom":6018})
            if (/CommitsPending|0x1782|"Custom":\s*6018\b/.test(String(e))) return;
            const now = await readDuel(progs.base, active).catch(() => null);
            if (now && now.status !== 2) return;
            setErr(errText(e));
          }).finally(() => inflight.current.delete('start-private'));
        }
      }
      // SEALED ON SOLANA (commit-reveal): once both picks are committed, reveal mine
      if (!mode.private && d.status === 2 && sec?.salt && d.picksCommitted === 0b11 && !(d.picksRevealed & (1 << me))) {
        await once(`reveal-${me}`, () => onBase('Reveal sealed pick', () => progs.base.methods.revealPick(sec.side!, sec.lev!, sec.salt!).accountsPartial({ signer: wallet, duel: active }).rpc()));
      }
      // both revealed: the creator hands the duel to the rollup, then starts it there
      if (d.status === 2 && d.picksRevealed === 0b11 && driver && !d.onEr) {
        await once('delegate', () => onBase('Delegate duel to the rollup', () => progs.base.methods.delegateDuel(d.creator, new BN(d.nonce)).accountsPartial({ player: wallet, payer: sponsor, duel: active }).remainingAccounts([{ pubkey: NET.erValidator, isSigner: false, isWritable: false }]).rpc()));
      }
      if (d.status === 2 && d.picksRevealed === 0b11 && driver && d.onEr) {
        const price = await feedOf(progs.base, d.coin);
        await once('start', () => mode.cranked
          ? onEr('Start the clash · MagicBlock crank scheduled', progs.er.methods.startDuelCranked().accountsPartial({ signer: wallet, game: active, price, magicFeeVault: feeVault() }))
          : onEr('Start duel on the rollup', progs.er.methods.startDuel().accountsPartial({ signer: wallet, duel: active, price })));
      }
      // LIVE: with MagicBlock cranks the rollup checks the clash every second by itself and the keeper sends it home with
      // the payout attached; this device only steps in as a backup 10 s after the bell. Without cranks both devices check.
      const bell = d.startTs + d.lenSecs;
      const backup = me === 1 && Date.now() / 1000 >= bell;
      // nobody could finish it two minutes after the bell (prices stopped, the keeper is down): void it, both stakes come back
      if (d.status === 3 && d.onEr && Date.now() / 1000 > bell + 120) {
        await once('void', () => onEr('Refund a stuck duel', progs.er.methods.voidDuel().accountsPartial({ payer: sponsor, duel: active })));
      }
      // (round 3: only the price crank may check a duel, so players never time the entry or the bell; nothing to do here)
      void backup;
      // FINISHED and home on Solana: either player settles
      // FINISHED and home: the creator settles; the joiner settles only if it is still unsettled 6 s later
      if (d.status === 4 && !d.onEr) homeAt.current ??= Date.now(); else homeAt.current = null;
      // (the settle Magic Action normally pays out as the duel lands, so by hand only if it is still unsettled after 8 s)
      if (d.status === 4 && !d.onEr && Date.now() - (homeAt.current ?? Date.now()) > (me === 0 ? 8000 : 14000)) {
        await once('settle', () => onBase('Settle on Solana', async () => {
          const cfg = await progs.base.account.config.fetch(P.config);
          return progs.base.methods.settleDuel().accountsPartial({ duel: active, vault: P.vault(active), creatorUsdc: usdcAta(d.creator), joinerUsdc: usdcAta(d.joiner), creatorPlayer: P.player(d.creator), joinerPlayer: P.player(d.joiner), treasury: cfg.treasury, rentPayer: sponsor }).rpc();
        }));
      }
    };
    step();
    const h = setInterval(step, 1000);
    return () => { alive = false; clearInterval(h); };
  }, [active, wallet, sponsor, progs]); // eslint-disable-line react-hooks/exhaustive-deps

  // the live prices seen while you make your call (the pick screen's chart)
  const [pickSeen, setPickSeen] = useState<{ t: number; p: number }[]>([]);
  useEffect(() => {
    if (!duel || duel.status !== 2 || price === null) { if (!duel || duel.status < 2) setPickSeen([]); return; }
    setPickSeen((h) => (h[h.length - 1]?.p === price ? h : [...h, { t: Date.now(), p: price }].slice(-240)));
  }, [price, duel?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!duel || duel.status !== 3 || price === null) { if (!duel || duel.status < 3) setHist([]); return; }
    setHist((h) => (h[h.length - 1] === price ? h : [...h, price].slice(-240)));
  }, [price, duel?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!duel || duel.status !== 2) { if (!duel || duel.status < 2) setRolledSeen(false); return; }
    if (rolledSeen) return;
    const h = setTimeout(() => setRolledSeen(true), 1800);
    return () => clearTimeout(h);
  }, [duel?.status, duel?.key.toBase58()]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const k = duel?.key.toBase58() ?? null;
    if (k !== lockFor.current) { lockFor.current = k; setMyLock(null); setPickSeen([]); }
  }, [duel?.key.toBase58()]); // eslint-disable-line react-hooks/exhaustive-deps

  const setActiveDuel = async (key: PublicKey | null) => {
    setActive(key); setDuel(null); inflight.current.clear();
    if (key) await AsyncStorage.setItem('clashy:chain:active', key.toBase58()); else await AsyncStorage.removeItem('clashy:chain:active');
  };
  useEffect(() => {
    if (!freshFromPicker.current || !duel) return;
    freshFromPicker.current = false;
    if (duel.status >= 5) setActiveDuel(null);
  }, [duel?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const open = guard('open', async () => {
    if (!progs || !wallet || !sponsor) return;
    if (!(await gate.ensure())) return; // 18+ once, and not where money play is off (src/ui/money-gate.tsx)
    // a perps clash carries its leverage in the nonce, so the board and the joiner see it before anyone picks
    const nonce = mode === 'perps' ? perpsNonce(lev) : Date.now();
    const key = P.duel(wallet, nonce);
    const seed = random32();
    await AsyncStorage.setItem(secretKey(key), JSON.stringify({ seed: [...seed] } satisfies Secrets));
    const seedHash = [...(await sha256(seed))];
    await onBase('Open duel · escrow USDC stake', () => progs.base.methods.openDuel(new BN(nonce), new BN(stake * USDC), MODES[mode].mask, MODES[mode].secs, new BN(900), seedHash)
      .accountsPartial({ creator: wallet, payer: sponsor, duel: key, vault: P.vault(key), creatorUsdc: usdcAta(wallet), usdcMint: USDC_MINT }).rpc());
    await setActiveDuel(key);
  });
  const join = (d: DuelView) => guard('join', async () => {
    if (!progs || !wallet) return;
    if (!(await gate.ensure())) return;
    const seed = random32();
    await AsyncStorage.setItem(secretKey(d.key), JSON.stringify({ seed: [...seed] } satisfies Secrets));
    await onBase('Join duel · escrow USDC stake', async () => progs.base.methods.joinDuel([...(await sha256(seed))]).accountsPartial({ joiner: wallet, duel: d.key, vault: P.vault(d.key), joinerUsdc: usdcAta(wallet) }).rpc());
    await setActiveDuel(d.key);
  })();
  const pick = (side: 1 | 2, lev: number) => guard('pick', async () => {
    if (!progs || !wallet || !active) return;
    const raw = await AsyncStorage.getItem(secretKey(active));
    const sec: Secrets = raw ? JSON.parse(raw) : { seed: [] };
    setMyLock({ side, lev, sent: false });
    if (mbModeRef.current.private) {
      // locked on MagicBlock's TEE rollup as soon as the duel is there (see the step machine): private, free, instant
      await AsyncStorage.setItem(secretKey(active), JSON.stringify({ ...sec, side, lev } satisfies Secrets));
      return;
    }
    const salt = random32();
    // the program binds the hash to this duel and this player, so a rival cannot copy it
    const hash = await sha256(active.toBytes(), wallet.toBytes(), new Uint8Array([side]), new Uint8Array(new Uint16Array([lev]).buffer), salt);
    await AsyncStorage.setItem(secretKey(active), JSON.stringify({ ...sec, salt: [...salt], side, lev } satisfies Secrets));
    await onBase('Commit sealed pick', () => progs.base.methods.commitPick([...hash]).accountsPartial({ signer: wallet, duel: active }).rpc());
  })();
  const cancel = guard('cancel', async () => {
    if (!progs || !wallet || !active || !sponsor) return;
    await onBase('Cancel · refund USDC stake', () => progs.base.methods.cancelDuel().accountsPartial({ signer: wallet, duel: active, vault: P.vault(active), creatorUsdc: usdcAta(wallet), rentPayer: sponsor }).rpc());
    await setActiveDuel(null);
  });
  // a matched duel that never reaches the rollup can be aborted by anyone after the program's 10 min setup window:
  // both stakes refunded (or, if only one player revealed after both locked, that player takes the pot)
  const abort = guard('abort', async () => {
    if (!progs || !duel || !sponsor) return;
    const cfg = await progs.base.account.config.fetch(P.config);
    await onBase('Abort the stuck duel · refund', () => progs.base.methods.abortDuel().accountsPartial({
      duel: duel.key, vault: P.vault(duel.key), creatorUsdc: usdcAta(duel.creator), joinerUsdc: usdcAta(duel.joiner), treasury: cfg.treasury, rentPayer: sponsor,
    }).rpc());
  });
  // +3 s: the program needs its own clock strictly past the window, and the chain's clock can trail this device's by a second or two
  const setupLeft = duel && (duel.status === 1 || duel.status === 2) && !duel.onEr ? duel.matchedAt + DUEL_SETUP_SECS + 3 - Date.now() / 1000 : null;
  const me = duel && wallet ? (duel.creator.equals(wallet) ? 0 : duel.joiner.equals(wallet) ? 1 : -1) : -1;
  const sym = duel && duel.coin < COIN_SYMBOLS.length ? COIN_SYMBOLS[duel.coin] : '…';
  const ready = hasPlayer && (bal ?? 0) >= stake;
  const myPnl = duel && me >= 0 ? duel.pnlBps[me] / 100 : 0;
  const theirPnl = duel && me >= 0 ? duel.pnlBps[1 - me] / 100 : 0;

  const sym2 = duel ? (COIN_SYMBOLS[duel.coin] ?? '…') : '…';
  const meProf = wallet ? names.get(wallet.toBase58()) : undefined;
  const rivalKey = duel && me >= 0 ? (me === 0 ? duel.joiner : duel.creator) : null;
  const rivalProf = rivalKey && !rivalKey.equals(PublicKey.default) ? names.get(rivalKey.toBase58()) : undefined;
  const left = duel && duel.status === 3 && duel.startTs ? Math.max(0, duel.startTs + duel.lenSecs - Date.now() / 1000) : duel && duel.status === 4 ? 0 : null;
  const won = duel && duel.status === 5 && duel.winner === me + 1;
  const tie = duel && duel.status === 5 && duel.winner === 3;
  // open clashes from the automated test wallets stay off the public board, like everywhere else
  const others = board.filter((d) => (!wallet || !d.creator.equals(wallet)) && !isTestAccount(names.get(d.creator.toBase58())));
  const signedOut = chain.wallet.status === 'out';
  /** Join an open clash, or say what's missing first: sign in, or a wallet with the stake in it. */
  const take = (d: DuelView) => (signedOut ? chain.wallet.login?.() : void gate.ensure().then((ok) => ok && (!ready ? setProof(true) : join(d))));
  // a challenge link (/c/<duel> or /c/<handle>) puts that clash on top
  const joinKey = typeof params.join === 'string' ? params.join : null;
  const fromName = typeof params.from === 'string' ? params.from.toLowerCase() : null;
  const challenged = joinKey ? board.find((d) => d.key.toBase58() === joinKey) ?? null : null;
  const fromProf = fromName ? [...names.values()].find((p) => p.name === fromName) : undefined;
  const fromClashes = fromProf ? board.filter((d) => d.creator.equals(fromProf.owner)) : [];
  const share = async (d: DuelView) => {
    const l = clashLev(d.nonce);
    const how = await shareChallenge(d.key, `${fmtUsdc(d.stake)} says I call ${l > 1 ? `${l}× perps` : d.lenSecs >= 3600 ? 'stocks' : 'crypto'} better than you. Clash me on Clashy ⚔️`, wallet ? (names.get(wallet.toBase58())?.name ?? wallet.toBase58().slice(0, 8)) : null);
    setShared(how === 'copied' ? 'Link copied' : how === 'shared' ? 'Shared' : how === 'opened' ? 'Opened a post on X' : null);
  };
  /** Challenge a friend: open a clash, and the waiting screen hands over its link. */
  // the money gate comes before funding: nobody tops up a wallet for a stake they can't make here
  const challengeFriend = () => (signedOut ? chain.wallet.login?.() : void gate.ensure().then((ok) => ok && (!ready ? setProof(true) : open())));
  /** The leverage this clash was opened at (1 = a plain clash); both players pick at it. */
  const duelLev = duel ? clashLev(duel.nonce) : 1;
  const perps = duelLev > 1;
  const koMe = !!duel && me >= 0 && !!(duel.ko & (1 << me));
  const koThem = !!duel && me >= 0 && !!(duel.ko & (1 << (1 - me)));
  // the winner's share comes from the program's live fee (config.rakeBps), never a hard-coded rate
  const rake = useRakeBps();
  const bps = rake.status === 'ready' ? rake.data : null;
  const pot = bps === null ? null : winnerTakes(stake, bps);
  /** What MagicBlock is doing for this clash right now (from the duel account and the keeper; nothing simulated). */
  const mbSteps: MbStep[] = duel && duel.status >= 1 && duel.status <= 5 ? [
    { key: 'vrf', label: 'Coin rolled by MagicBlock VRF', detail: duel.status >= 2 ? coinName(sym2) : 'Rolling…', state: duel.status >= 2 ? 'done' : 'active' },
    { key: 'seal', label: mbMode.private ? 'Calls sealed in the TEE' : 'Calls sealed', detail: duel.status >= 3 ? 'Opened at the start' : mbMode.private ? (myLock?.sent ? 'Yours is locked' : myLock ? 'Locking…' : 'Tap your call') : 'Sealed until both lock', state: duel.status >= 3 ? 'done' : duel.status === 2 && rolledSeen ? 'active' : 'todo' },
    { key: 'live', label: 'Live on the rollup', detail: duel.status >= 4 ? (duel.ko ? 'Knockout' : 'Bell') : mbMode.cranked ? 'Crank checks every 1 s' : 'Checked every 2 s', state: duel.status >= 4 ? 'done' : duel.status === 3 ? 'active' : 'todo' },
    { key: 'pay', label: 'Paid on Solana by a Magic Action', detail: duel.status === 5 ? 'Paid in the commit step' : 'Settling…', state: duel.status === 5 ? 'done' : duel.status === 4 ? 'active' : 'todo' },
  ] : [];
  // first visit: a short tour of the setup (modes, stake, find a rival, open clashes, the proof strip)
  const ts = useTourScroll<React.ComponentRef<typeof ScrollView>>();
  useScreenTour('clash', !duel || duel.status === 6 || !active);

  return (
    <View style={{ flex: 1, backgroundColor: '#07070A' }}>
      <ScrollView ref={ts.ref} onScroll={ts.onScroll} scrollEventThrottle={16} contentContainerStyle={{ ...col, paddingTop: insets.top + 6, paddingHorizontal: S.gutter, paddingBottom: insets.bottom + 40 }}>
        <TourScroll value={ts.scroller}>
        <Row style={{ gap: 10, marginBottom: 6 }}>
          <BackBtn onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
          <View style={{ flex: 1 }} />
          {!active || !duel || duel.status >= 5 ? <TourChip id="clash" /> : null}
          <TourTarget id="clash-wallet">
          {/* a guest has no wallet yet: a grey dot and "Sign in", never a green "connected" look (as on the Play tab) */}
          <Pressable onPress={() => (chain.wallet.status === 'out' ? chain.wallet.login?.() : setProof(true))} accessibilityRole="button" accessibilityLabel={chain.wallet.status === 'out' ? 'Sign in' : 'Wallet and transactions'}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#15151B', borderRadius: 14, paddingHorizontal: 12, height: 34 }}>
            {chain.wallet.status === 'out' ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.dim }} /> : <LiveDot color={C.up} />}
            <Txt v="small" color={C.ink} style={{ ...FONT.semi }}>{chain.wallet.status === 'out' ? 'Sign in' : bal === null ? '…' : usdcAmt(bal)}</Txt>
          </Pressable>
          </TourTarget>
        </Row>
        {err ? <ErrorLine msg={err} /> : null}
        {!active || !duel || duel.status >= 5 ? <MoneyGateBanner /> : null}

        {!active || !duel || duel.status >= 5 ? (
          <>
            {duel && duel.status === 5 ? (
              <Animated.View entering={FadeInDown.springify()} style={{ alignItems: 'center', paddingTop: 6 }}>
                <View>
                  <ClayLoop name={won ? 'win' : tie ? 'duel' : 'ko'} size={170} loop={!!won} style={{ borderRadius: 36 }} />
                  <Lottie name={won ? 'win' : koMe && !koThem ? 'knockout' : tie ? 'deadHeat' : 'lose'} size={300} style={{ position: 'absolute', left: -65, top: -70 }} />
                  {/* the clay fighters act out the result: you (the mascot) on the left, the rival (LASER) on the right */}
                  <Sprite name={won ? 'bo-win' : koMe && !koThem ? 'bo-ko' : tie ? 'bo-idle' : 'bo-lose'} size={96} style={{ position: 'absolute', left: -104, bottom: -6 }} />
                  <Sprite name={won ? (koThem ? 'laser-ko' : 'laser-lose') : tie ? 'laser-idle' : 'laser-win'} size={96} style={{ position: 'absolute', right: -104, bottom: -6 }} />
                </View>
                <Text style={{ ...FONT.bold, fontSize: 38, letterSpacing: -1.2, color: won ? C.up : tie ? C.ink : C.down, marginTop: 8 }}>{won ? 'You won' : koMe && !koThem ? 'Liquidated' : tie ? 'Dead heat' : 'You lost'}</Text>
                {duel.ko ? <Txt v="label" color={koMe && !koThem ? C.down : koThem && !koMe ? C.up : C.ink} style={{ textAlign: 'center' }}>{koMe && koThem ? 'Both sides liquidated' : koMe ? `Liquidated at ${duel.lev[me]}×` : `${rivalProf?.name ?? 'Rival'} liquidated at ${duel.lev[1 - me]}×`}</Txt> : null}
                <Text style={{ ...FONT.display, fontSize: 30, color: C.ink }}>{won ? `+${bps === null ? '…' : usdcAmt(winnerTakes(duel.stake / USDC, bps))}` : tie ? `${fmtUsdc(duel.stake)} back` : `−${fmtUsdc(duel.stake)}`}</Text>
                <Txt v="small" style={{ marginTop: 6, textAlign: 'center' }}>{coinName(sym2)} {duel.entryPrice.toFixed(2)} → {duel.exitPrice.toFixed(2)} · you {koMe ? 'liquidated' : `${myPnl >= 0 ? '+' : ''}${myPnl.toFixed(2)}%`}{duel.lev[me] > 1 ? ` at ${duel.lev[me]}×` : ''} · {rivalProf?.name ?? 'rival'} {koThem ? 'liquidated' : `${theirPnl >= 0 ? '+' : ''}${theirPnl.toFixed(2)}%`}{duel.lev[1 - me] > 1 ? ` at ${duel.lev[1 - me]}×` : ''}</Txt>
                {won && active && bps !== null ? <WinExtras chain={chain} duel={active} winnings={winnerTakes(duel.stake / USDC, bps)} /> : null}
                <Btn title="Clash again" kind="white" h={56} style={{ marginTop: 14, alignSelf: 'stretch', borderRadius: 20 }} onPress={() => setActiveDuel(null)} />
                {active ? <Btn title={won ? 'Share KO card' : 'Share result'} kind="ghost" h={48} style={{ marginTop: 8, alignSelf: 'stretch', borderRadius: 20 }}
                  onPress={() => shareKo(active, won ? (koThem ? `I just knocked out ${rivalProf?.name ?? 'my rival'} on ${coinName(sym2)} in Clashy ⚔️` : `I beat ${rivalProf?.name ?? 'my rival'} on ${coinName(sym2)} in Clashy ⚔️`) : `Clash on ${coinName(sym2)} in Clashy ⚔️ Rematch me`)} /> : null}
                {mbSteps.length ? <View style={{ alignSelf: 'stretch', marginTop: 16 }}><MagicBlockTrack steps={mbSteps} title="How this clash ran" /></View> : null}
              </Animated.View>
            ) : duel && duel.status === 6 ? (
              <Animated.View entering={FadeInDown.springify()} style={{ alignItems: 'center', backgroundColor: '#15151B', borderRadius: 26, padding: 18, marginBottom: 6 }}>
                <Image source={ART.stash} style={{ width: 90, height: 90 }} contentFit="contain" />
                <Text style={{ ...FONT.display, fontSize: 26, color: C.ink, marginTop: 6 }}>{fmtUsdc(duel.stake)} IS BACK</Text>
                <Txt v="small" style={{ textAlign: 'center', marginTop: 4 }}>{duel.joiner.equals(PublicKey.default) ? 'No rival joined in time' : 'Never started · both refunded'}</Txt>
                <Btn title="Find a rival" kind="white" style={{ marginTop: 12, alignSelf: 'stretch' }} onPress={() => setActiveDuel(null)} />
              </Animated.View>
            ) : null}

            {!duel || duel.status === 6 || !active ? (
              <>
                {joinKey || fromName ? (
                  <View style={{ backgroundColor: '#14101C', borderRadius: 26, borderWidth: 1.5, borderColor: '#3A2340', padding: 14, marginBottom: 18 }}>
                    <Txt v="small" color={C.opp} style={{ ...FONT.bold, letterSpacing: 0.6 }}>CHALLENGE LINK</Txt>
                    {!boardReady ? <Txt v="small" style={{ marginTop: 8 }}>Reading the challenge…</Txt>
                      : challenged && wallet && challenged.creator.equals(wallet) ? (
                        <>
                          <Txt v="label" style={{ marginTop: 6 }}>This is your own challenge</Txt>
                          <Txt v="small" style={{ marginTop: 2 }}>Send the link to a friend so they can take it.</Txt>
                          <Btn title="Send the link" kind="white" h={46} style={{ marginTop: 12 }} onPress={() => share(challenged)} />
                        </>
                      ) : challenged ? (
                        <View style={{ marginTop: 10 }}>
                          <OpenClash who={names.get(challenged.creator.toBase58())} stake={challenged.stake / USDC} secs={challenged.lenSecs} mask={challenged.poolMask ?? 0b111} lev={clashLev(challenged.nonce)} disabled={!!busy} onJoin={() => take(challenged)} />
                          <Txt v="small" style={{ lineHeight: 18 }}>{signedOut ? 'Sign in to accept. ' : ''}You each put in {fmtUsdc(challenged.stake)}; the coin is rolled for both of you and the best call takes the pot.</Txt>
                        </View>
                      ) : fromName && fromClashes.length ? (
                        <View style={{ marginTop: 10 }}>
                          {fromClashes.map((d) => <OpenClash key={d.key.toBase58()} who={fromProf} stake={d.stake / USDC} secs={d.lenSecs} mask={d.poolMask ?? 0b111} lev={clashLev(d.nonce)} disabled={!!busy} onJoin={() => take(d)} />)}
                        </View>
                      ) : (
                        <>
                          <Txt v="label" style={{ marginTop: 6 }}>{fromName ? `@${fromName} has no open clash right now` : 'This challenge was taken or closed'}</Txt>
                          <Txt v="small" style={{ marginTop: 2 }}>Open your own below and send the link back, or warm up against Clashy Bot.</Txt>
                          <Btn title="Clash Clashy Bot now" kind="ghost" h={44} style={{ marginTop: 12 }} onPress={() => router.push('/practice/clash' as Href)} />
                        </>
                      )}
                  </View>
                ) : null}
                <Animated.View entering={FadeInDown.duration(320)} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 2 }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ ...FONT.bold, fontSize: 34, letterSpacing: -1, color: C.ink }}>Clash</Text>
                    <Txt v="small" style={{ marginTop: 2, lineHeight: 19 }}>Sealed calls. Best call wins.</Txt>
                  </View>
                  <ClayLoop name="duel" size={92} style={{ borderRadius: 26 }} />
                </Animated.View>

                <Txt v="small" style={{ ...FONT.semi, color: C.dim, marginTop: 22, marginBottom: 8 }}>Pick a game</Txt>
                <TourTarget id="clash-modes" style={{ gap: 8 }}>
                  <ModeRow index={0} title="Crypto" sub="60 s · SOL, BTC, ETH" on={mode === 'crypto'} onPress={() => setMode('crypto')}
                    art={<Row style={{ gap: -14 }}><CoinToken sym="SOL" size={30} /><CoinToken sym="BTC" size={30} /></Row>} />
                  <ModeRow index={1} title="USDC duel" tag="Up to 50×" sub="60 s · devnet showcase" on={mode === 'perps'} onPress={() => setMode('perps')}
                    art={<Row style={{ gap: -14 }}><CoinToken sym="ETH" size={30} /><CoinToken sym="SOL" size={30} /></Row>} />
                  <ModeRow index={2} title="Stocks" sub="1 hour · stocks move slower" on={mode === 'stocks'} onPress={() => setMode('stocks')}
                    art={<ClayLoop name="stocks" size={60} />} />
                </TourTarget>

                {mode === 'perps' ? (
                  <Animated.View entering={FadeInDown.duration(260)}>
                    <Row style={{ justifyContent: 'space-between', marginTop: 20, marginBottom: 8, gap: 10 }}>
                      <Txt v="small" style={{ ...FONT.semi, color: C.dim }}>Leverage</Txt>
                      <Txt v="small" lines={1} style={{ flexShrink: 1 }}>Liquidated at −{(100 / lev).toFixed(lev >= 25 ? 1 : 0)}%</Txt>
                    </Row>
                    <View style={{ flexDirection: 'row', backgroundColor: '#0F0F13', borderRadius: 18, padding: 4, gap: 4 }}>
                      {PERPS_LEVERAGE.map((n) => (
                        <Pressable key={n} onPress={() => setLev(n)} accessibilityRole="button" accessibilityState={{ selected: lev === n }}
                          style={({ pressed }) => ({ flex: 1, height: 42, borderRadius: 14, backgroundColor: lev === n ? C.ink : 'transparent', alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.95 : 1 }] })}>
                          <Text style={{ ...FONT.semi, fontSize: 15.5, color: lev === n ? '#000' : C.ink }}>{`${n}×`}</Text>
                        </Pressable>
                      ))}
                    </View>
                  </Animated.View>
                ) : null}

                <TourTarget id="clash-stake">
                <Row style={{ justifyContent: 'space-between', marginTop: 20, marginBottom: 8, gap: 10 }}>
                  <Txt v="small" style={{ ...FONT.semi, color: C.dim }}>Stake · {MONEY.usdc}</Txt>
                  <Txt v="small" lines={1} style={{ flexShrink: 1 }}>{bal === null ? ' ' : `${usdcAmt(bal)} in wallet`}</Txt>
                </Row>
                <View style={{ flexDirection: 'row', backgroundColor: '#0F0F13', borderRadius: 18, padding: 4, gap: 4 }}>
                  {[5, 10, 25].map((n) => (
                    <Pressable key={n} onPress={() => setStake(n)} accessibilityRole="button" accessibilityState={{ selected: stake === n }}
                      style={({ pressed }) => ({ flex: 1, height: 46, borderRadius: 14, backgroundColor: stake === n ? C.ink : 'transparent', alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.95 : 1 }] })}>
                      <Text style={{ ...FONT.semi, fontSize: 18, color: stake === n ? '#000' : C.ink }}>{stakeChip(n)}</Text>
                    </Pressable>
                  ))}
                </View>

                <View style={{ marginTop: 12, backgroundColor: '#0F0F13', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 12, gap: 8 }}>
                  <Row style={{ justifyContent: 'space-between' }}><Txt v="small">You put in</Txt><Txt v="label" style={{ fontVariant: ['tabular-nums'] }}>{usdcAmt(stake)}</Txt></Row>
                  <Row style={{ justifyContent: 'space-between' }}><Txt v="small">Winner takes</Txt><Txt v="label" color={C.up} style={{ fontVariant: ['tabular-nums'] }}>{pot === null ? (rake.status === 'error' ? 'Fee unreadable' : '…') : usdcAmt(pot)}</Txt></Row>
                  <Row style={{ justifyContent: 'space-between' }}><Txt v="small">Tie or no rival</Txt><Txt v="small" color={C.ink}>Refunded</Txt></Row>
                </View>
                </TourTarget>

                <TourTarget id="clash-go">
                <Pressable onPress={ready ? open : signedOut ? () => chain.wallet.login?.() : () => setProof(true)} disabled={!!busy} accessibilityRole="button"
                  style={({ pressed }) => ({ marginTop: 14, height: 62, borderRadius: 31, backgroundColor: C.opp, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.97 : 1 }], shadowColor: C.opp, shadowOpacity: 0.45, shadowRadius: 18, shadowOffset: { width: 0, height: 6 } })}>
                  <Text style={{ ...FONT.bold, fontSize: 20, color: '#fff' }}>{busy === 'open' ? 'Opening…' : ready ? (mode === 'perps' ? `Find a rival · ${stakeAmt(stake)} at ${lev}×` : `Find a rival · ${stakeAmt(stake)}`) : signedOut ? 'Sign in to find a rival' : 'Set up wallet'}</Text>
                </Pressable>
                </TourTarget>

                <TourTarget id="clash-open">
                <Row style={{ justifyContent: 'space-between', marginTop: 28, marginBottom: 10 }}>
                  <Text style={{ ...FONT.bold, fontSize: 20, color: C.ink }}>Open clashes</Text>
                  <Txt v="small">{others.length} waiting</Txt>
                </Row>
                {boardErr ? <ErrorLine msg={boardErr} /> : null}
                {others.length === 0 ? (
                  <View style={{ backgroundColor: '#15151B', borderRadius: 22, padding: 16 }}>
                    <Row style={{ gap: 12 }}>
                      <BotPic size={48} />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Txt v="label">Nobody is waiting right now</Txt>
                        <Txt v="small" style={{ marginTop: 2, lineHeight: 18 }}>Warm up against Clashy Bot, or send a friend a challenge link.</Txt>
                      </View>
                    </Row>
                    <View style={{ gap: 8, marginTop: 14 }}>
                      <Btn title="Clash Clashy Bot now" kind="white" h={46} onPress={() => router.push('/practice/clash' as Href)} />
                      <Btn title={signedOut ? 'Challenge a friend' : `Challenge a friend · ${stakeAmt(stake)}`} kind="ghost" h={46} disabled={!!busy} onPress={challengeFriend} />
                    </View>
                  </View>
                ) : others.map((d) => (
                  <OpenClash key={d.key.toBase58()} who={names.get(d.creator.toBase58())} stake={d.stake / USDC} secs={d.lenSecs} mask={d.poolMask ?? 0b111} lev={clashLev(d.nonce)} disabled={!!busy} onJoin={() => take(d)} />
                ))}
                </TourTarget>
              </>
            ) : null}
          </>
        ) : (
          <Animated.View entering={FadeInDown.springify()} style={{ marginTop: 6 }}>
            {duel.status === 0 ? (
              <View style={{ alignItems: 'center' }}>
                <View>
                  <Searching><View style={{ borderRadius: 70, borderWidth: 4, borderColor: C.brand, padding: 3 }}><ProfileAvatar p={meProf} size={110} /></View></Searching>
                  <Sprite name="bo-idle" size={84} style={{ position: 'absolute', left: -96, bottom: -4 }} />
                  <Sprite name="laser-idle" size={84} style={{ position: 'absolute', right: -96, bottom: -4 }} />
                </View>
                <Text style={{ ...FONT.display, fontSize: 36, color: C.ink, marginTop: 34 }}>Finding a rival</Text>
                <Txt v="small" style={{ textAlign: 'center' }}>{fmtUsdc(duel.stake)} in escrow</Txt>
                {me === 0 ? (
                  <View style={{ alignSelf: 'stretch', marginTop: 20, gap: 8 }}>
                    <Btn title="Challenge a friend · send the link" kind="white" h={52} onPress={() => share(duel)} />
                    {shared ? <Txt v="small" color={C.up} style={{ textAlign: 'center' }}>{shared}</Txt> : null}
                    <Btn title="Warm up vs Clashy Bot while you wait" kind="ghost" h={46} onPress={() => router.push('/practice/clash' as Href)} />
                  </View>
                ) : null}
                {me === 0 ? <Pressable onPress={cancel} disabled={!!busy} style={{ marginTop: 18 }}><Txt v="label" color={C.muted}>{busy === 'cancel' ? 'Cancelling…' : 'Cancel · refund'}</Txt></Pressable> : null}
              </View>
            ) : duel.status === 1 || (duel.status === 2 && !rolledSeen) ? (
              <View style={{ alignItems: 'center' }}>
                <FaceOff me={meProf} rival={rivalProf ?? undefined} meLabel={meProf?.name ?? 'You'} rivalLabel={rivalProf?.name ?? 'Rival'} />
                <Row style={{ alignSelf: 'stretch', justifyContent: 'space-between', marginTop: 6 }}>
                  <Sprite name="bo-flip" size={84} />
                  <Sprite name="laser-faceoff" size={84} />
                </Row>
                <View style={{ height: 10 }} />
                <CoinRoll pool={symbolsIn(duel.poolMask ?? 0b111)} landed={duel.status === 2 ? sym2 : null} />
              </View>
            ) : duel.status === 2 ? (
              <View style={{ alignItems: 'center' }}>
                <Row style={{ alignSelf: 'stretch', gap: 14 }}>
                  <CoinToken sym={sym2} size={64} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ ...FONT.bold, fontSize: 30, letterSpacing: -1, color: C.ink }}>{coinName(sym2)}</Text>
                    <Text style={{ ...FONT.semi, fontSize: 17, color: C.muted, fontVariant: ['tabular-nums'] }}>{price !== null ? '$' + price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: price < 10 ? 4 : 2 }) : 'Loading…'}</Text>
                  </View>
                </Row>
                {/* read the chart first, then call it */}
                {me >= 0 && !(duel.picksCommitted & (1 << me)) && !(mbMode.private && myLock) ? (
                  <View style={{ alignSelf: 'stretch', marginTop: 12, backgroundColor: '#0E0E13', borderRadius: 24, paddingHorizontal: 12, paddingTop: 4, paddingBottom: 10 }}>
                    <PriceChart sym={sym2} samples={pickSeen} price={price ?? undefined} h={150} start="1h" source="On-chain feed" />
                  </View>
                ) : null}
                <Txt v="small" style={{ textAlign: 'center', marginTop: 12 }}>{perps ? `${duelLev}× · ${duel.lenSecs} s · liquidated at −${(100 / duelLev).toFixed(duelLev >= 25 ? 1 : 0)}%` : duel.lenSecs >= 3600 ? 'Where is it in 1 hour?' : `Where is it in ${duel.lenSecs} seconds?`}</Txt>
                {!perps ? <Txt v="small" color={C.dim} style={{ textAlign: 'center', marginTop: 2, fontSize: 12.5 }}>Same call = tie, full refund</Txt> : null}
                <View style={{ alignSelf: 'stretch', marginTop: 14 }}>
                  {me >= 0 && !(duel.picksCommitted & (1 << me)) && !(mbMode.private && myLock) ? <CallButtons onUp={() => pick(1, duelLev)} onDown={() => pick(2, duelLev)} disabled={!!busy} {...(perps ? { upLabel: 'Long', downLabel: 'Short' } : {})} /> : mbMode.private ? (
                    <View>
                      <SealedPick label={`${myLock?.side === 1 ? (perps ? 'Long' : 'Up') : (perps ? 'Short' : 'Down')} · ${myLock?.sent ? 'sealed' : 'sealing…'}`}
                        note={myLock?.sent ? 'Only you can read it' : 'Sending to the TEE…'} />
                      {myLock?.sent ? <Sprite name="laser-bored" size={76} style={{ position: 'absolute', right: 8, top: 6 }} /> : null}
                    </View>
                  ) : (
                    <View style={{ alignItems: 'center', backgroundColor: '#15151B', borderRadius: 24, padding: 18 }}>
                      <Text style={{ ...FONT.display, fontSize: 28, color: C.ink }}>🔒 Locked</Text>
                      <Txt v="small" style={{ marginTop: 4, textAlign: 'center' }}>{duel.picksCommitted === 0b11 ? (duel.picksRevealed === 0b11 ? 'Both calls in. Going live…' : 'Both calls in. Revealing…') : `Waiting for ${rivalProf?.name ?? 'your rival'}…`}</Txt>
                    </View>
                  )}
                </View>
                <View style={{ alignSelf: 'stretch', marginTop: 26, backgroundColor: '#0E0E13', borderRadius: 26, paddingVertical: 18 }}>
                  <FaceOff me={meProf} rival={rivalProf} meLabel={meProf?.name ?? 'You'} rivalLabel={rivalProf?.name ?? 'Rival'} size={60} />
                  <Txt v="small" style={{ textAlign: 'center', marginTop: 12 }}>Winner takes {bps === null ? '…' : usdcAmt(winnerTakes(duel.stake / USDC, bps))}</Txt>
                </View>
              </View>
            ) : (
              <>
                <LiveBoard me={meProf} rival={rivalProf} myPnl={myPnl} theirPnl={theirPnl} myCall={duel.side[me]} theirCall={duel.side[1 - me]} sym={sym2} price={price} entry={duel.entryPrice} left={left} onRollup={duel.status === 3}
                  perps={perps || duel.lev.some((l) => l > 1) ? { myLev: duel.lev[me] || duelLev, theirLev: duel.lev[1 - me] || duelLev, myKo: koMe, theirKo: koThem } : undefined} />
                {(duel.status === 3 || duel.status === 4) && active && me >= 0 ? <DuelVenues duel={active} me={me as 0 | 1} done={duel.status === 4} /> : null}
                {duel.status === 3 || duel.status === 4 ? <Taunts rival={rivalKey && !rivalKey.equals(PublicKey.default) ? rivalKey : null} since={duel.startTs || duel.matchedAt} rivalName={rivalProf?.name ?? 'your rival'} /> : null}
                {price !== null ? (
                  <View style={{ marginTop: 18, backgroundColor: '#0E0E13', borderRadius: 24, paddingVertical: 10, overflow: 'hidden' }}>
                    <LiveChart data={[duel.entryPrice, ...hist, price]} w={Math.min(winW, 820) - 2 * S.gutter} h={230} refLine={duel.entryPrice} refLabel="start" color={myPnl >= theirPnl ? C.brand : C.opp} />
                  </View>
                ) : null}
              </>
            )}
            {setupLeft !== null && setupLeft < DUEL_SETUP_SECS - 30 ? (
              setupLeft <= 0
                ? <Btn title={busy === 'abort' ? 'Refunding…' : `Refund ${usdcAmt(STAKE_USDC, 0)}`} kind="white" style={{ marginTop: 18 }} disabled={!!busy} onPress={abort} />
                : <Txt v="small" style={{ marginTop: 14, textAlign: 'center' }}>Refund unlocks in {Math.floor(setupLeft / 60)}:{String(Math.floor(setupLeft % 60)).padStart(2, '0')}</Txt>
            ) : null}
            {mbSteps.length ? (
              <View style={{ marginTop: 18 }}>
                <MagicBlockTrack steps={mbSteps} />
                {duel.status === 3 && ticks && ticks.now > ticks.start ? <View style={{ marginTop: 10, alignItems: 'center' }}><CrankBeat ticks={ticks.now - ticks.start} /></View> : null}
              </View>
            ) : null}
            <Hit k={duel.status === 4 && duel.ko ? 1 : 0} src={FX.ko} />
          </Animated.View>
        )}
        </TourScroll>
      </ScrollView>

      <Sheet open={proof} onClose={() => setProof(false)} title="On-chain proof">
        <WalletCard chain={chain} note={REAL_MONEY ? `${STAKE_USDC} USDC each · ${bps === null ? '…' : `${(bps / 100).toFixed(bps % 100 ? 1 : 0)}%`} fee` : `${usdcAmt(STAKE_USDC, 0)} each · devnet showcase`} need={STAKE_USDC} />
        <TxStrip txs={txs} />
        <Pressable onPress={() => { setProof(false); router.push('/magicblock' as Href); }} style={{ marginTop: 12, alignItems: 'center', paddingVertical: 10 }}>
          <Txt v="label" color={C.brandSoft}>Live on MagicBlock →</Txt>
        </Pressable>
      </Sheet>
    </View>
  );
}
