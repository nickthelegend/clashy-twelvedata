// The "+" in the tab bar: a bottom drawer with the four things you can start (a call, a clash, a save, a squad),
// and the call composer as its own drawer. The root layout provides them, so any screen can open them through
// useCreate(): Reply on a post, the "+ Call" pill on Home, and Share on a Practice trade (a call with the trade on it).
import { router, type Href } from 'expo-router';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { PublicKey } from '@solana/web3.js';
import { BN, USDC, usdcAta } from '@/chain/client';
import { errText, useChain } from '@/chain/useChain';
import { readHoldings, readProfile, readStash, usePoll, type Post } from '@/chain/social';
import type { TradeTag } from '@/chain/calls';
import { STOCKS } from '@/chain/stocks';
import { useLiveCounts } from '@/chain/reads';
import { Composer } from './feed';
import { ART, Btn, ErrorLine, Row, Txt } from './kit';
import { Lottie } from './lottie';
import { Sheet, SheetLabel, SheetTile } from './sheet';
import { AmountSheet } from './amount';
import { BotPic } from './practice-kit';
import { SearchSheet, type SearchTab } from './search-sheet';
import { C, F, FONT, fmtUsd } from './tokens';
import { MONEY, stakeAmt } from './money-copy';

/** A call to start on a market, optionally with the author's Practice trade on it. */
export type CallShare = { marketId: string; trade?: TradeTag };
type Ctx = { openMenu: () => void; openCall: (replyTo?: Post | null, share?: CallShare) => void; openSave: () => void; openArena: () => void; openSearch: (tab?: SearchTab) => void; arenaOpen: boolean };
const CreateCtx = createContext<Ctx>({ openMenu: () => {}, openCall: () => {}, openSave: () => {}, openArena: () => {}, openSearch: () => {}, arenaOpen: false });
export const useCreate = () => useContext(CreateCtx);

function CallDrawer({ open, onClose, replyTo, share }: { open: boolean; onClose: () => void; replyTo: Post | null; share: CallShare | null }) {
  const chain = useChain();
  const me = chain.me;
  const prof = usePoll(() => (me ? readProfile(me) : Promise.resolve(null)), 10000, [me?.toBase58(), open]);
  const stash = usePoll(() => (me ? readStash(me) : Promise.resolve(null)), 8000, [me?.toBase58(), open]);
  const hold = usePoll(() => (me ? readHoldings(STOCKS.map((s) => ({ owner: me, mint: new PublicKey(s.mint) }))) : Promise.resolve(new Map())), 8000, [me?.toBase58(), open]);
  const p = prof.status === 'ready' ? prof.data : null;
  return (
    <Sheet open={open} onClose={onClose} title={replyTo ? 'Reply' : "What's your call?"}>
      {!me ? (
        <View style={{ alignItems: 'center', paddingVertical: 20 }}>
          <Txt v="body" style={{ textAlign: 'center' }}>Sign in to post calls.</Txt>
          <Btn title="Sign in" kind="white" style={{ marginTop: 12, alignSelf: 'stretch' }} onPress={() => chain.wallet.login?.()} />
        </View>
      ) : !p ? <Txt v="small">Loading…</Txt> : (
        <Composer key={share ? `${share.marketId}:${share.trade?.entry ?? ''}` : 'call'} chain={chain} me={p} replyTo={replyTo} start={share} onCancelReply={onClose} onPosted={onClose}
          stashBalance={stash.status === 'ready' ? stash.data?.balance ?? 0 : null} myHoldings={hold.status === 'ready' ? hold.data : new Map()} />
      )}
    </Sheet>
  );
}

function SaveDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const chain = useChain();
  const { me, progs, bal, onBase } = chain;
  return (
    <AmountSheet open={open} onClose={onClose} title="Add to your Stash" sub={`From your wallet · ${(bal ?? 0).toFixed(2)} USDC available`}
      art={<Image source={ART.stash} style={{ width: 84, height: 84 }} contentFit="contain" />} max={bal ?? 0} presets={[5, 10, 25]}
      confirm={(n) => `Save $${n.toFixed(2)}`} success="Saved to your Stash" successSub="Out any time · can't be staked"
      onConfirm={async (n) => {
        if (!me || !progs) throw new Error('Sign in first');
        await onBase(`Save ${n} USDC`, () => progs.base.methods.stashSave(new BN(Math.round(n * USDC)), 0).accountsPartial({ owner: me, ownerUsdc: usdcAta(me) }).rpc());
      }} />
  );
}

/** The Arena button in the tab bar opens this: every game in one drawer, on-chain modes first, then free practice. */
function ArenaDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const counts = useLiveCounts();
  const c = counts.status === 'ready' ? counts.data : null;
  const go = (to: string) => () => { onClose(); setTimeout(() => router.push(to as Href), 260); };
  const art = (src: number) => <Image source={src} style={{ width: 46, height: 46 }} contentFit="contain" />;
  return (
    <Sheet open={open} onClose={onClose} title="Pick a game">
      <SheetLabel index={0}>{MONEY.onchain}</SheetLabel>
      <SheetTile index={1} art={art(ART.tileDuel)} title="Clash" line={`From ${stakeAmt(5)} · 60 s or 1 h`} accent={C.opp} meta={c?.openDuels ? `${c.openDuels} waiting` : undefined} onPress={go('/clash?mode=crypto')} />
      <SheetTile index={2} art={<View style={{ flexDirection: 'row' }}><Image source={ART.logoSOL} style={{ width: 28, height: 28 }} /><Image source={ART.logoBTC} style={{ width: 28, height: 28, marginLeft: -9 }} /></View>} title="USDC duel" line="Up to 50× · 60 s · devnet showcase" accent="#9B6BFF" onPress={go('/clash?mode=perps')} />
      <SheetTile index={3} art={art(ART.tileRoyale)} title="Battle royale" line={`${stakeAmt(2)} in · up to 16`} accent="#FFC94A" meta={c?.openRoyales ? `${c.openRoyales} open` : undefined} onPress={go('/onchain-royale')} />
      <SheetTile index={4} art={art(ART.tileWar)} title="Squad war" line="Chest vs chest" accent={C.brand} onPress={go('/clans')} />
      <SheetLabel index={5}>Free practice</SheetLabel>
      <SheetTile index={6} art={<View style={{ flexDirection: 'row' }}><Image source={ART.logoSOL} style={{ width: 28, height: 28 }} /><Image source={ART.logoETH} style={{ width: 28, height: 28, marginLeft: -9 }} /></View>} title="Perps clash" line="Practice · your own order on Phoenix's live book" accent="#FF9ACB" onPress={go('/practice/own')} />
      <SheetTile index={7} art={<BotPic size={44} />} title="Practice clash" line="vs Clashy Bot · live prices" accent={C.brandSoft} onPress={go('/practice/clash')} />
      <SheetTile index={8} art={art(ART.tileLine)} title="Practice trading" line="$10,000 · perps, crypto, stocks" accent={C.up} onPress={go('/practice')} />
      <Pressable onPress={go('/arena')} style={{ alignItems: 'center', paddingVertical: 16 }}>
        <Txt v="label" color={C.brandSoft}>Go to Play ›</Txt>
      </Pressable>
    </Sheet>
  );
}

export function CreateProvider({ children }: { children: ReactNode }) {
  const [menu, setMenu] = useState(false);
  const [call, setCall] = useState(false);
  const [replyTo, setReplyTo] = useState<Post | null>(null);
  const [share, setShare] = useState<CallShare | null>(null);
  const [save, setSave] = useState(false);
  const [arena, setArena] = useState(false);
  const [search, setSearch] = useState(false);
  const [searchTab, setSearchTab] = useState<SearchTab | undefined>();
  const ctx: Ctx = {
    openMenu: () => setMenu(true),
    openCall: (r, s) => { setReplyTo(r ?? null); setShare(r ? null : s ?? null); setCall(true); },
    openSave: () => setSave(true),
    openArena: () => setArena(true),
    openSearch: (tab?: SearchTab) => { setSearchTab(tab); setSearch(true); },
    arenaOpen: arena,
  };
  // ⌘K / Ctrl+K opens search from anywhere (web)
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const down = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearch(true); } };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, []);
  const go = (fn: () => void) => () => { setMenu(false); setTimeout(fn, 260); };
  return (
    <CreateCtx.Provider value={ctx}>
      {children}
      <Sheet open={menu} onClose={() => setMenu(false)} title="Start something">
        <SheetTile art={<Image source={ART.megaphone} style={{ width: 50, height: 50 }} contentFit="contain" />} title="What's your call?" line="Say why, with your position" accent={C.opp} onPress={go(() => ctx.openCall(null))} />
        <SheetTile art={<Image source={ART.tileDuel} style={{ width: 52, height: 52 }} contentFit="contain" />} title="Clash someone" line={`From ${stakeAmt(5)} · 60 s or 1 h`} onPress={go(() => router.push('/clash' as Href))} />
        <SheetTile art={<Image source={ART.stash} style={{ width: 50, height: 50 }} contentFit="contain" />} title="Save to your Stash" line="Set money aside" accent={C.up} onPress={go(() => setSave(true))} />
        <SheetTile art={<Image source={ART.clubhouse} style={{ width: 50, height: 50 }} contentFit="contain" />} title="Start or join a squad" line="Chat, chest, wars" accent="#FFC94A" onPress={go(() => router.push('/squads/discover' as Href))} />
      </Sheet>
      <CallDrawer open={call} onClose={() => setCall(false)} replyTo={replyTo} share={share} />
      <SaveDrawer open={save} onClose={() => setSave(false)} />
      <ArenaDrawer open={arena} onClose={() => setArena(false)} />
      <SearchSheet open={search} onClose={() => setSearch(false)} tab={searchTab} />
    </CreateCtx.Provider>
  );
}
