// Wallet: the player's Privy wallet. It holds USDC only; Clashy's sponsor pays every network fee, so there is never
// SOL to buy. One big balance, Add / Send / Receive as round actions that open bottom drawers, the wallet's real USDC
// history from the chain, and the account rows (explorer, export key, sign out).
import { router, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import React, { useEffect, useState, type ComponentRef } from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IS_LOCAL_NET, IS_MAINNET, NET, PROGRAM_ID, USDC, base, faucetUsdc, usdcAta } from '@/chain/client';
import { SendUsdc, WalletCard, useChain } from '@/chain/useChain';
import { GlideMoney, Stagger } from '@/ui/motion';
import { useDeskColumn } from '@/ui/layout';
import { TourScroll, TourTarget, useScreenTour, useTourScroll } from '@/tour';
import { ART, BackBtn, Btn, ErrorLine, Row, SkeletonRows, Txt } from '@/ui/kit';
import { prepareCaptureWallet } from '@/games/kit/venue-round';
import { ArrowDown, ArrowUp, Plus } from '@/ui/icons';
import { Sheet } from '@/ui/sheet';
import { DepositSheet } from '@/ui/deposit';
import { C, F, FONT, S } from '@/ui/tokens';

type Move = { sig: string; at: number; delta: number; game: boolean; what: string | null };
const explorerTx = (sig: string) => `https://explorer.solana.com/tx/${sig}${IS_LOCAL_NET ? `?cluster=custom&customUrl=${encodeURIComponent(NET.base)}` : ''}`;

/** The last USDC moves of this wallet's USDC account, from the chain (token balance before/after each transaction). */
async function history(owner: import('@solana/web3.js').PublicKey): Promise<Move[]> {
  const ata = usdcAta(owner);
  const sigs = await base.getSignaturesForAddress(ata, { limit: 12 });
  const txs = await Promise.all(sigs.map((s) => base.getParsedTransaction(s.signature, { maxSupportedTransactionVersion: 0, commitment: 'confirmed' }).catch(() => null)));
  return txs.flatMap((tx, i) => {
    if (!tx?.meta) return [];
    const keys = tx.transaction.message.accountKeys.map((k) => k.pubkey.toBase58());
    const idx = keys.indexOf(ata.toBase58());
    const amt = (list: typeof tx.meta.preTokenBalances) => Number(list?.find((b) => b.accountIndex === idx)?.uiTokenAmount.amount ?? 0);
    const delta = (amt(tx.meta.postTokenBalances) - amt(tx.meta.preTokenBalances)) / USDC;
    if (!delta) return [];
    const logs = (tx.meta.logMessages ?? []).join('\n');
    const what = /Instruction: StashInvest/.test(logs) ? 'Invested from the Stash' : /Instruction: StashSave/.test(logs) ? (/Instruction: TransferChecked/.test(logs) ? 'Paid · round-up saved' : 'Saved to the Stash')
      : /Instruction: StashWithdraw/.test(logs) ? 'Taken out of the Stash' : /Instruction: (DepositChest|WithdrawChest)/.test(logs) ? (delta < 0 ? 'Into the squad chest' : 'Out of the squad chest') : null;
    return [{ sig: sigs[i].signature, at: (sigs[i].blockTime ?? 0) * 1000, delta, game: keys.includes(PROGRAM_ID.toBase58()), what }];
  });
}

function Action({ label, icon, onPress, disabled, tint = C.s2 }: { label: string; icon: React.ReactNode; onPress: () => void; disabled?: boolean; tint?: string }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 8, opacity: disabled ? 0.4 : 1, transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: tint, alignItems: 'center', justifyContent: 'center' }}>{icon}</View>
      <Txt v="small" color={C.ink} style={{ ...FONT.semi }}>{label}</Txt>
    </Pressable>
  );
}

function SettingRow({ label, onPress, danger }: { label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, height: 54, borderBottomWidth: 1, borderBottomColor: '#1A1A1F', backgroundColor: pressed ? C.s2 : 'transparent' })}>
      <Txt v="label" color={danger ? C.down : C.ink} style={{ flex: 1 }}>{label}</Txt>
      <Txt v="label" color={C.dim}>›</Txt>
    </Pressable>
  );
}

const what = (m: Move) => m.what ?? (m.game ? (m.delta < 0 ? 'Played a game' : 'Back from a game') : m.delta < 0 ? 'Sent' : 'Received');

export default function Wallet() {
  const insets = useSafeAreaInsets();
  const col = useDeskColumn(720);
  const chain = useChain();
  const { wallet, me, bal, busy, guard, faucet, err, tick, refresh } = chain;
  const [moves, setMoves] = useState<Move[] | null>(null);
  const [forkReady, setForkReady] = useState(false);
  const [sending, setSending] = useState(false);
  const { deposit } = useLocalSearchParams<{ deposit?: string }>();
  const [receiving, setReceiving] = useState(deposit === '1');

  useEffect(() => {
    if (!me) return;
    let alive = true;
    history(me).then((m) => alive && setMoves(m)).catch(() => alive && setMoves([]));
    return () => { alive = false; };
  }, [me, tick, bal]);

  const ts = useTourScroll<ComponentRef<typeof ScrollView>>();
  useScreenTour('wallet', !!me && moves !== null);

  const getTest = guard('faucet', async () => { await faucetUsdc(me!, wallet.signer); refresh(); });
  const explorer = () => me && Linking.openURL(`https://explorer.solana.com/address/${me.toBase58()}${IS_LOCAL_NET ? `?cluster=custom&customUrl=${encodeURIComponent(NET.base)}` : ''}`);

  return (
    <ScrollView ref={ts.ref} onScroll={ts.onScroll} scrollEventThrottle={16} style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ ...col, paddingTop: insets.top + 8, paddingHorizontal: S.gutter, paddingBottom: insets.bottom + 30 }}>
      <TourScroll value={ts.scroller}>
      <Stagger>
      <Row style={{ gap: 10 }}><BackBtn onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} /></Row>

      {!me ? (
        <View style={{ marginTop: 8 }}>
          {/* signed out: what this screen is, then the sign-in card */}
          <View style={{ alignItems: 'center', marginBottom: 18 }}>
            <Image source={ART.coinsPile} style={{ width: 150, height: 150 }} contentFit="contain" accessibilityIgnoresInvertColors />
            <Txt v="title" style={{ marginTop: 4 }}>Wallet</Txt>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, backgroundColor: C.s1, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5 }}>
              <Image source={ART.logoUSDC} style={{ width: 18, height: 18, borderRadius: 9 }} contentFit="cover" />
              <Txt v="small" color={C.ink}>USDC{IS_MAINNET ? '' : ' · testnet'} · no gas</Txt>
            </View>
          </View>
          <WalletCard chain={chain} note="USDC only" need={0} />
        </View>
      ) : (
        <>
          <TourTarget id="wallet-balance" style={{ marginTop: 8 }}>
          <View style={{ alignItems: 'center' }}>
            <Txt v="small">{wallet.signer?.kind === 'privy' ? wallet.signer.label : 'Your wallet'}</Txt>
            <View style={{ marginTop: 4 }}>{bal == null ? <Txt v="title">…</Txt> : <GlideMoney value={bal} size={56} color={C.ink} centsColor={C.dim} style={FONT.semi} />}</View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, backgroundColor: C.s1, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5 }}>
              <Image source={ART.logoUSDC} style={{ width: 18, height: 18, borderRadius: 9 }} contentFit="cover" />
              <Txt v="small" color={C.ink}>USDC{IS_MAINNET ? '' : ' · testnet'} · no gas</Txt>
            </View>
          </View>
          </TourTarget>

          <TourTarget id="wallet-actions" style={{ marginTop: 26, marginBottom: 6 }}>
          <Row>
            {wallet.addFunds ? <Action label="Add" tint={C.up} icon={<Plus color="#04120A" />} onPress={wallet.addFunds} />
              : faucet ? <Action label={busy === 'faucet' ? 'Adding…' : 'Test USDC'} tint={C.up} icon={<Plus color="#04120A" />} disabled={!!busy} onPress={getTest} /> : null}
            <Action label="Send" icon={<ArrowUp />} disabled={!bal} onPress={() => setSending(true)} />
            <Action label="Deposit" icon={<ArrowDown />} onPress={() => setReceiving(true)} />
          </Row>
          </TourTarget>
          {IS_LOCAL_NET && process.env.EXPO_PUBLIC_CLASHY_CAPTURE === '1' && wallet.signer?.kind === 'device' ?
            <SettingRow label={forkReady ? 'Fork trader funded' : 'Prepare fork trader'} onPress={guard('fork', async () => {
              await prepareCaptureWallet(wallet.signer!);
              setForkReady(true);
            })} /> : null}
          {err ? <ErrorLine msg={err} /> : null}

          <TourTarget id="wallet-activity" style={{ marginTop: 26 }}>
          <Text style={{ ...FONT.semi, fontSize: 19, letterSpacing: -0.3, color: C.ink, marginBottom: 6 }}>Activity</Text>
          {moves === null ? <SkeletonRows n={3} /> : moves.length === 0 ? (
            <View style={{ alignItems: 'center', paddingVertical: 24 }}>
              <Image source={ART.coinsPile} style={{ width: 90, height: 90 }} contentFit="contain" />
              <Txt v="small" style={{ textAlign: 'center', marginTop: 6 }}>No activity yet</Txt>
            </View>
          ) : moves.map((m) => (
            <Pressable key={m.sig} onPress={() => Linking.openURL(explorerTx(m.sig))} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, opacity: pressed ? 0.6 : 1 })}>
              <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: m.delta >= 0 ? C.upBg : C.s2, alignItems: 'center', justifyContent: 'center' }}>
                {m.delta >= 0 ? <ArrowDown size={18} color={C.up} /> : <ArrowUp size={18} color={C.ink} />}
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Txt v="label" lines={1}>{what(m)}</Txt>
                <Txt v="small">{m.at ? new Date(m.at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''}</Txt>
              </View>
              <Txt v="label" color={m.delta >= 0 ? C.up : C.ink}>{m.delta >= 0 ? '+' : '−'}${Math.abs(m.delta).toFixed(2)}</Txt>
            </Pressable>
          ))}
          </TourTarget>

          <Text style={{ ...FONT.semi, fontSize: 19, letterSpacing: -0.3, color: C.ink, marginTop: 26, marginBottom: 8 }}>Account</Text>
          <View style={{ backgroundColor: C.s1, borderRadius: 20, overflow: 'hidden' }}>
            <SettingRow label="View on Explorer" onPress={explorer} />
            {wallet.exportKey ? <SettingRow label="Export key" onPress={wallet.exportKey} /> : null}
            {wallet.logout ? <SettingRow label="Sign out" danger onPress={wallet.logout} /> : null}
          </View>
        </>
      )}

      <Sheet open={sending} onClose={() => setSending(false)} title="Send USDC">
        <Txt v="small">Any Solana address{bal != null ? ` · $${bal.toFixed(2)} available` : ''}</Txt>
        <SendUsdc chain={chain} onDone={() => setSending(false)} />
      </Sheet>
      <DepositSheet open={receiving} onClose={() => setReceiving(false)} me={me} onTestUsdc={faucet && !wallet.addFunds ? getTest : undefined} testBusy={busy === 'faucet'} />
      </Stagger>
      </TourScroll>
    </ScrollView>
  );
}
