// Onboarding: three slides on what Clashy is (1v1 clashes, order books, squads), then "Play free": a practice clash
// against Clashy Bot with no sign-in. Signing in is there for anyone who wants it (an account, a real rival, a squad):
// sign in, then pick your name (and, if the wallet holds one, an NFT as your picture). Joining creates the player, the
// profile and the Stash on chain (sponsored). Home sends anyone signed in without a name back here (?step=name).
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWalletNfts } from '@/chain/nfts';
import { saveMyPfp, usePfp } from '@/chain/pfp';
import { errText, useChain } from '@/chain/useChain';
import { ClayLoop, type ClayName } from '@/ui/clay';
import { Btn, ErrorLine, PfpImage, Row, Txt, Wordmark } from '@/ui/kit';
import { NftGrid, NftNote } from '@/ui/nft-picker';
import { useDeskColumn, useLayout } from '@/ui/layout';
import { C, F, FONT, S } from '@/ui/tokens';
import { Sprite } from '@/ui/sprite';
import { REAL_MONEY } from '@/chain/client';

export const ONBOARDED_KEY = 'clashy:onboarded';

// What Clashy is, in the order that matters: the 1v1 clash first, the order books behind it, then squads. Only a
// real-money build says real money (see ui/money-copy.ts).
// fit: the three onboarding clips are 9:16 and fill the card; the square and wide clips sit whole on its black, never cropped.
const SLIDES: { loop: ClayName; fill?: boolean; title: string; body: string }[] = [
  { loop: 'hero', title: 'Clash 1v1.', body: 'Higher or lower on one coin. Settle it in 60 seconds.' },
  REAL_MONEY
    ? { loop: 'ko', title: 'Real perps. Real books.', body: 'Calls route to Phoenix, Jupiter and Pacifica.' }
    : { loop: 'ko', title: 'Free practice. Live prices.', body: 'Clash Clashy Bot now, no sign-in. Perps clashes on your own trades: practice now, real orders with mainnet.' },
  { loop: 'war', title: 'Squad up. Go to war.', body: 'Vote the calls together and beat rival squads. Sponsored seasons are next.' },
];

function NameStep({ onDone, onGuest }: { onDone: () => void; onGuest: () => void }) {
  const chain = useChain();
  const { wallet, me, hasProfile, busy, err, sponsor } = chain;
  const [name, setName] = useState('');
  // the picture: the default Clashy pfp, or an NFT this wallet holds (saved on the social server, checked on chain)
  const nfts = useWalletNfts(me);
  const pfp = usePfp(me?.toBase58());
  const [showNfts, setShowNfts] = useState(false);
  const [pfpBusy, setPfpBusy] = useState<string | null>(null);
  const [pfpErr, setPfpErr] = useState<string>();
  const pick = async (mint: string | null) => {
    if (!wallet.signer) return;
    setPfpErr(undefined); setPfpBusy(mint ?? pfp?.mint ?? '');
    try { await saveMyPfp(wallet.signer, mint); } catch (e) { setPfpErr(errText(e)); } finally { setPfpBusy(null); }
  };
  useEffect(() => { if (me && hasProfile) onDone(); }, [me?.toBase58(), hasProfile]); // eslint-disable-line react-hooks/exhaustive-deps
  // a build whose network isn't ready (the mainnet build before the mainnet deploy, or no Privy app id) says so plainly
  if (wallet.status === 'setup') {
    return (
      <View style={{ alignItems: 'center', paddingHorizontal: S.gutter }}>
        <Sprite name="bo-shrug" size={190} />
        <Txt v="title" style={{ marginTop: 14, fontSize: 30, textAlign: 'center' }}>Setup required</Txt>
        <Txt v="body" color="#B9B9C2" style={{ marginTop: 8, textAlign: 'center', maxWidth: 320 }}>Not connected to a network yet.</Txt>
      </View>
    );
  }
  if (wallet.status === 'out') {
    return (
      <View style={{ alignItems: 'center', paddingHorizontal: S.gutter }}>
        <Sprite name="bo-wave" size={190} />
        <Txt v="title" style={{ marginTop: 14, fontSize: 30, textAlign: 'center' }}>Sign in</Txt>
        <Txt v="body" color="#B9B9C2" style={{ marginTop: 8, textAlign: 'center', maxWidth: 320 }}>{wallet.signInHint ?? 'Email or Google'}. For real rivals, squads and your record.</Txt>
        {wallet.error ? <Txt v="small" color="#FF8A8A" style={{ marginTop: 8, textAlign: 'center', maxWidth: 320 }}>{wallet.error}</Txt> : null}
        <Btn title="Sign in" kind="white" style={{ marginTop: 22, alignSelf: 'stretch' }} onPress={() => wallet.login?.()} />
        <Btn title="Play free first" kind="ghost" style={{ marginTop: 10, alignSelf: 'stretch' }} onPress={onGuest} />
        <Txt v="small" style={{ marginTop: 12, textAlign: 'center', fontSize: 12, lineHeight: 17, maxWidth: 320 }}>
          By continuing you confirm you're 18 or older and agree to the{' '}
          <Text accessibilityRole="link" onPress={() => router.push('/legal/terms' as Href)} style={{ color: C.brandSoft }}>Terms</Text>
          {' '}and{' '}
          <Text accessibilityRole="link" onPress={() => router.push('/legal/privacy' as Href)} style={{ color: C.brandSoft }}>Privacy</Text>.
        </Txt>
      </View>
    );
  }
  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: S.gutter, paddingBottom: 20 }} keyboardShouldPersistTaps="handled">
      <View style={{ alignItems: 'center' }}>
        <View>
          <PfpImage uri={pfp?.image} seed={me?.toBase58()} label={name || undefined} size={120} />
          <Sprite name="bo-wave" size={84} style={{ position: 'absolute', left: -96, bottom: -4 }} />
        </View>
        <Txt v="title" style={{ marginTop: 16, fontSize: 30 }}>Pick your name</Txt>
      </View>
      <View style={{ marginTop: 18, flexDirection: 'row', alignItems: 'center', backgroundColor: C.s1, borderRadius: 14, paddingHorizontal: 14, height: 52 }}>
        <Txt v="label" color={C.muted} style={{ fontSize: 18 }}>@</Txt>
        <TextInput value={name} onChangeText={(t) => setName(t.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 16))} placeholder="your_name" placeholderTextColor={C.dim}
          autoCapitalize="none" autoCorrect={false} autoFocus style={{ flex: 1, color: C.ink, ...FONT.semi, fontSize: 18, marginLeft: 4 }} />
        <Txt v="small" style={{ fontSize: 12 }}>{name.length}/16</Txt>
      </View>
      {nfts.status === 'ready' && nfts.nfts.length ? (
        <>
          <Pressable onPress={() => { Haptics.selectionAsync(); setShowNfts((v) => !v); }} accessibilityRole="button" accessibilityState={{ expanded: showNfts }} hitSlop={8}
            style={{ alignSelf: 'center', marginTop: 14, paddingHorizontal: 14, height: 34, borderRadius: 17, backgroundColor: C.s2, justifyContent: 'center' }}>
            <Txt v="label" style={{ fontSize: 13.5 }}>{showNfts ? 'Hide NFTs' : pfp ? 'Change NFT' : 'Use an NFT'}</Txt>
          </Pressable>
          {showNfts ? (
            <View style={{ marginTop: 12 }}>
              <NftGrid list={nfts} picked={pfp?.mint ?? null} busy={pfpBusy} onPick={(n) => pick(n?.mint ?? null)} />
              <NftNote list={nfts} />
            </View>
          ) : null}
        </>
      ) : null}
      {pfpErr ? <ErrorLine msg={pfpErr} /> : null}
      {err ? <ErrorLine msg={err} /> : null}
      <Btn title={busy === 'join' ? 'Setting you up…' : !sponsor ? 'Connecting…' : name.length < 3 ? '3+ characters' : `Join as @${name}`} kind="white" style={{ marginTop: 20 }}
        disabled={!!busy || name.length < 3 || !sponsor || !me} onPress={chain.join(name, 0)} />
    </ScrollView>
  );
}

export default function Welcome() {
  const insets = useSafeAreaInsets();
  const col = useDeskColumn(880);
  const { desk } = useLayout();
  const { width, height } = useWindowDimensions();
  const w = Math.min(width, 880);
  const spread = w >= 760;
  // The 9:16 clip fits the window height (header, dots, button and sign-in link take about 280 px), a little larger on desktop.
  const artW = Math.round(Math.max(160, Math.min(w - 80, desk ? 380 : 270, (height - insets.top - insets.bottom - 280) * 9 / 16)));
  const params = useLocalSearchParams<{ step?: string }>();
  const [i, setI] = useState(0);
  const [naming, setNaming] = useState(params.step === 'name');
  const list = useRef<FlatList>(null);
  const finish = async (to: string = '/') => {
    try { await AsyncStorage.setItem(ONBOARDED_KEY, '1'); } catch { /* storage unavailable: show again next time */ }
    router.replace(to as Href);
  };
  /** Play free: straight into a practice clash against Clashy Bot, no sign-in. */
  const guest = () => finish('/practice/clash');
  const next = () => {
    Haptics.selectionAsync();
    if (i < SLIDES.length - 1) { list.current?.scrollToIndex({ index: i + 1 }); setI(i + 1); } else void guest();
  };
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, ...col, paddingTop: insets.top + 10, paddingBottom: insets.bottom + 14 }}>
      <Row style={{ justifyContent: 'space-between', paddingHorizontal: S.gutter, marginBottom: 10 }}>
        <Wordmark height={22} />
        {naming ? null : <Pressable onPress={() => void finish()} hitSlop={10}><Txt v="small" color={C.ink}>Skip</Txt></Pressable>}
      </Row>
      {naming ? <View style={{ flex: 1, justifyContent: 'center', width: '100%', maxWidth: 460, alignSelf: 'center' }}><NameStep onDone={() => void finish()} onGuest={() => void guest()} /></View> : (
        <>
          <FlatList
            ref={list}
            data={SLIDES}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => setI(Math.round(e.nativeEvent.contentOffset.x / w))}
            keyExtractor={(s) => s.title}
            getItemLayout={(_, k) => ({ length: w, offset: w * k, index: k })}
            renderItem={({ item }) => (
              <View style={{ width: w, flexDirection: spread ? 'row' : 'column', gap: spread ? 50 : 0, paddingHorizontal: S.gutter, justifyContent: 'center', alignItems: 'center' }}>
                <ClayLoop name={item.loop} width={artW} height={artW * (16 / 9)} cover={!!item.fill} style={{ borderRadius: 32 }} />
                <View style={{ maxWidth: spread ? 380 : undefined, alignItems: 'center' }}><Txt v="title" style={{ marginTop: 24, fontSize: 30, textAlign: 'center' }}>{item.title}</Txt>
                <Txt v="body" color="#B9B9C2" style={{ marginTop: 10, textAlign: 'center', lineHeight: 21, maxWidth: 330 }}>{item.body}</Txt></View>
              </View>
            )}
          />
          <Row style={{ gap: 6, justifyContent: 'center', marginBottom: 18 }}>
            {SLIDES.map((s, k) => <View key={s.title} style={{ width: k === i ? 22 : 6, height: 6, borderRadius: 3, backgroundColor: k === i ? C.ink : '#333' }} />)}
          </Row>
          <View style={{ paddingHorizontal: S.gutter, width: '100%', maxWidth: 460, alignSelf: 'center' }}>
            <Btn title={i < SLIDES.length - 1 ? 'Next' : 'Play free'} kind="white" onPress={next} />
            <Pressable onPress={() => setNaming(true)} accessibilityRole="button" hitSlop={6} style={{ alignSelf: 'center', minHeight: 44, justifyContent: 'center', marginTop: 4 }}>
              <Txt v="small" color={C.ink}>I have an account · Sign in</Txt>
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}
