// MIT · Copyright (c) 2026 Nivesh Gajengi
// The squad screen's "Copy on mainnet (Mainnet Lite)": when a squad call passes, any member can propose the same call
// on Solana mainnet. Members confirm with a free wallet signature; once more than half of the squad says yes, each
// member gets their own unsigned Phoenix order from the Mainnet Lite server, signs it with their own wallet and can
// save a memo receipt. No pooled chest on mainnet: each member's own position. Added beside the squad screen's own
// cards in their look (CARD, radius 24, the screen's buttons and pills); nothing on that screen changes.
import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import type { WalletSigner } from '@/chain/client';
import { record, signAndSend, signVote } from '@/chain/lite-sign';
import {
  LITE_SQUAD_MARKETS, LITE_URL, SQUAD_HOW, SQUAD_NO_CHEST, SQUAD_SIZES, liteApi, squadCallStep, type LiteSquadCall,
} from '@/chain/mainnet-lite';
import { CoinToken } from '@/ui/clash';
import { Pills, SectionHead } from '@/ui/chest';
import { Btn, ErrorLine, Row, Txt } from '@/ui/kit';
import { CARD } from '@/ui/squads/parts';
import { C, FONT } from '@/ui/tokens';

const VOTE_SECS = 15 * 60;
const short = (k: string) => `${k.slice(0, 4)}…${k.slice(-4)}`;
type Built = { tx: string; genesis?: string };

/** The squad's Mainnet Lite calls, polled while the screen is open (nothing when the build has no Lite server). */
export function useLiteSquadCalls(squad: string | undefined) {
  const [calls, setCalls] = useState<LiteSquadCall[]>([]);
  const [err, setErr] = useState<string>();
  const refresh = useCallback(async () => {
    if (!LITE_URL || !squad) return;
    try { setCalls(await liteApi<LiteSquadCall[]>('GET', `/lite/squad-calls?squad=${squad}`)); setErr(undefined); }
    catch (e) { setErr((e as Error).message); }
  }, [squad]);
  useEffect(() => {
    const first = setTimeout(() => void refresh(), 0);
    const h = setInterval(() => void refresh(), 4000);
    return () => { clearTimeout(first); clearInterval(h); };
  }, [refresh]);
  return { calls, err, refresh };
}

/** Under a passed squad call: propose the same call on mainnet, where each member trades their own position. */
export function LiteCopyButton({ squad, members, side, sym, signer, calls, onDone }: {
  squad: string; members: string[]; side: 'long' | 'short'; sym: string; signer: WalletSigner | null; calls: LiteSquadCall[]; onDone: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [usd, setUsd] = useState<string>(String(SQUAD_SIZES[0]));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string>();
  if (calls.some((c) => c.status === 'voting' || c.copyOpen)) return null; // one live mainnet copy at a time
  if (!LITE_SQUAD_MARKETS.includes(sym)) return <Txt v="small" style={{ textAlign: 'center' }}>Mainnet Lite copies SOL calls only</Txt>;
  const propose = async () => {
    setBusy(true); setErr(undefined);
    try {
      if (!LITE_URL) throw new Error('Setup required: EXPO_PUBLIC_CLASHY_LITE (the Mainnet Lite server) is not set in this build');
      if (!signer) throw new Error('Connect a wallet');
      const call = { squad, market: sym, side, usd: Number(usd), members, expires: Math.floor(Date.now() / 1000) + VOTE_SECS };
      const v = await signVote(signer, call, 'yes');
      await liteApi('POST', '/lite/squad-call/propose', { ...call, ...v });
      setOpen(false); onDone();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  if (!open) return <Btn title="Copy on mainnet (Mainnet Lite)" kind="ghost" h={44} style={{ borderRadius: 22 }} onPress={() => { setErr(undefined); setOpen(true); }} />;
  return (
    <View style={{ gap: 8 }}>
      <Txt v="small" style={{ lineHeight: 18 }}>{SQUAD_NO_CHEST} {SQUAD_HOW}</Txt>
      <Pills items={SQUAD_SIZES.map((n) => ({ key: String(n), label: `$${n}`, sub: 'each member' }))} value={usd} onChange={setUsd} />
      {err ? <ErrorLine msg={err} /> : null}
      <Row style={{ gap: 8 }}>
        <Btn title="Cancel" kind="ghost" h={46} style={{ flex: 1, borderRadius: 23 }} disabled={busy} onPress={() => setOpen(false)} />
        <Btn title={busy ? 'Waiting for your wallet…' : 'Sign and propose'} kind={side} h={46} style={{ flex: 2, borderRadius: 23 }} disabled={busy} onPress={() => void propose()} />
      </Row>
    </View>
  );
}

/** The squad's mainnet copies: votes, then each member's own order, close and receipt. */
export function LiteSquadCalls({ calls, err, signer, onChange }: { calls: LiteSquadCall[]; err?: string; signer: WalletSigner | null; onChange: () => void }) {
  if (!calls.length && !err) return null;
  return (
    <>
      <SectionHead title="Copy on mainnet" sub="Mainnet Lite · each member's own position" />
      {err ? <ErrorLine msg={err} onRetry={onChange} /> : null}
      {calls.slice(0, 4).map((c) => <LiteCallCard key={c.id} c={c} signer={signer} onChange={onChange} />)}
    </>
  );
}

export function LiteCallCard({ c, signer, onChange }: { c: LiteSquadCall; signer: WalletSigner | null; onChange: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string>();
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => { const h = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000); return () => clearInterval(h); }, []);
  const me = signer?.publicKey.toBase58() ?? '';
  const step = squadCallStep(c, me, now);
  const up = c.side === 'long';
  const run = (label: string, fn: (s: WalletSigner) => Promise<unknown>) => async () => {
    setBusy(label); setErr(undefined);
    try { if (!signer) throw new Error('Connect a wallet'); await fn(signer); onChange(); } catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  };
  const vote = (v: 'yes' | 'no') => run(`vote-${v}`, async (s) => liteApi('POST', `/lite/squad-call/${c.id}/vote`, await signVote(s, c, v)));
  const leg = (action: 'open' | 'close') => run(action, async (s) => {
    const built = await liteApi<Built>('GET', `/lite/squad-call/${c.id}/leg-tx?wallet=${me}&action=${action}`);
    const signature = await signAndSend(s, built.tx);
    await record(`/lite/squad-call/${c.id}/leg`, { wallet: me, action, signature, genesis: built.genesis });
  });
  const receipt = run('receipt', async (s) => {
    const built = await liteApi<Built>('GET', `/lite/squad-call/${c.id}/receipt-tx?wallet=${me}`);
    const signature = await signAndSend(s, built.tx);
    await record(`/lite/squad-call/${c.id}/receipt`, { wallet: me, signature, genesis: built.genesis });
  });
  const copies = Object.values(c.legs).filter((l) => l.open).length;
  return (
    <Animated.View entering={FadeInDown.springify()} style={{ backgroundColor: CARD, borderRadius: 24, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: up ? 'rgba(48,209,88,0.22)' : 'rgba(255,69,58,0.22)' }}>
      <Row style={{ gap: 12 }}>
        <CoinToken sym={c.market} size={44} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ ...FONT.display, fontSize: 22, letterSpacing: -0.4, color: up ? C.up : C.down }} numberOfLines={1}>{up ? '▲' : '▼'} {c.market} · ${c.usd} each</Text>
          <Txt v="small" lines={1}>{c.tally.yes} yes · {c.tally.no} no of {c.tally.members} · {copies} {copies === 1 ? 'copy' : 'copies'} on chain</Txt>
        </View>
      </Row>
      <Txt v="body" style={{ marginTop: 10, lineHeight: 20 }}>{step.line}</Txt>
      {err ? <ErrorLine msg={err} /> : null}
      <View style={{ marginTop: 10, gap: 8 }}>
        {step.action === 'vote' ? (
          <Row style={{ gap: 8 }}>
            <Btn title={busy === 'vote-yes' ? 'Signing…' : '▲ Copy it'} kind="long" h={46} style={{ flex: 1, borderRadius: 23 }} disabled={!!busy} onPress={vote('yes')} />
            <Btn title="✕ Skip" kind="short" h={46} style={{ flex: 1, borderRadius: 23 }} disabled={!!busy} onPress={vote('no')} />
          </Row>
        ) : null}
        {step.action === 'open' ? <Btn title={busy === 'open' ? 'Waiting for your wallet…' : `Sign my ${c.side} order`} kind={c.side} h={46} style={{ borderRadius: 23 }} disabled={!!busy} onPress={leg('open')} /> : null}
        {step.action === 'close' ? <Btn title={busy === 'close' ? 'Waiting for your wallet…' : 'Close my copy'} kind="white" h={46} style={{ borderRadius: 23 }} disabled={!!busy} onPress={leg('close')} /> : null}
        {step.action === 'receipt' ? (
          <>
            <Btn title={busy === 'receipt' ? 'Waiting for your wallet…' : 'Save a receipt on chain'} kind="ghost" h={44} style={{ borderRadius: 22 }} disabled={!!busy} onPress={receipt} />
            <Txt v="small" style={{ textAlign: 'center' }}>Optional · a memo you sign and pay the network fee for</Txt>
          </>
        ) : null}
        {c.receipts.map((r) => <Txt key={r.signature} v="small" lines={1}>Receipt {short(r.signature)} by {r.wallet === me ? 'you' : short(r.wallet)}</Txt>)}
        <Txt v="small" style={{ lineHeight: 17 }}>{SQUAD_NO_CHEST}</Txt>
      </View>
    </Animated.View>
  );
}
