// Edit profile: your picture (an NFT this wallet holds, or your default Clashy pfp), your bio and link, and a private account
// switch (people then ask to follow you). Your name is set once on chain and stays yours. The picture, bio, link and
// privacy live on Clashy's social server, which checks on chain that you hold the NFT before saving it.
import { router, type Href } from 'expo-router';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { useEffect, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, Switch, TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWalletNfts } from '@/chain/nfts';
import { saveMyPfp, usePfp } from '@/chain/pfp';
import { readProfile, usePoll } from '@/chain/social';
import { SocialError, social, useSocialProfile } from '@/chain/social-api';
import { errText, useChain } from '@/chain/useChain';
import { TourScroll, TourTarget, useScreenTour, useTourScroll } from '@/tour';
import { ART, BackBtn, Bone, ErrorLine, Pending, PfpImage, Row, Txt } from '@/ui/kit';
import { NftGrid, NftNote } from '@/ui/nft-picker';
import { useDeskColumn } from '@/ui/layout';
import { C, F, FONT, S } from '@/ui/tokens';

const back = () => (router.canGoBack() ? router.back() : router.replace('/profile' as Href));

export default function EditProfile() {
  const insets = useSafeAreaInsets();
  const col = useDeskColumn(640);
  const chain = useChain();
  const me = chain.me;
  const prof = usePoll(() => (me ? readProfile(me) : Promise.resolve(null)), 30_000, [me?.toBase58()]);
  const p = prof.status === 'ready' ? prof.data : null;
  const soc = useSocialProfile(me?.toBase58() ?? null, 0);
  const nfts = useWalletNfts(me);
  const pfp = usePfp(me?.toBase58());
  /** The picture being picked: a mint, null to clear, undefined while it's unchanged. */
  const [pick, setPick] = useState<{ mint: string; image: string | null } | null | undefined>(undefined);
  const [bio, setBio] = useState('');
  const [link, setLink] = useState('');
  const [priv, setPriv] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState<string>();
  const [err, setErr] = useState<string>();
  const [saved, setSaved] = useState(false);
  useEffect(() => { if (soc.data && !loaded) { setBio(soc.data.bio); setLink(soc.data.link); setPriv(soc.data.private); setLoaded(true); } }, [soc.data, loaded]);

  const pfpChanged = pick !== undefined && pfp !== undefined && (pick?.mint ?? null) !== (pfp?.mint ?? null);
  const shown = pick !== undefined ? pick : pfp;
  const socialChanged = loaded && !!soc.data && (bio.trim() !== soc.data.bio || link.trim() !== soc.data.link || priv !== soc.data.private);
  const dirty = pfpChanged || socialChanged;

  const save = async () => {
    if (!me || !p) return;
    setErr(undefined); setSaved(false);
    try {
      if (pfpChanged) {
        if (!chain.wallet.signer) throw new Error('Sign in first');
        setSaving(pick ? 'Checking NFT…' : 'Removing…');
        await saveMyPfp(chain.wallet.signer, pick?.mint ?? null);
        setPick(undefined);
      }
      if (socialChanged) {
        setSaving('Saving…');
        await social(chain.wallet.signer, '/v1/me/profile', { method: 'PUT', body: { bio: bio.trim(), link: link.trim(), private: priv } });
        soc.reload();
        setLoaded(false);
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSaved(true);
    } catch (e) { setErr(e instanceof SocialError && !e.status ? 'Profile is offline right now.' : errText(e)); } finally { setSaving(undefined); }
  };

  const ts = useTourScroll<ComponentRef<typeof ScrollView>>();
  // waits for the NFT list (chain) and the bio, link and privacy (social server), or that server's error
  useScreenTour('editprofile', !!me && (nfts.status === 'ready' || nfts.status === 'error') && (loaded || !!soc.error));

  if (!me) return <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top + 60, paddingHorizontal: S.gutter }}><Pending art={ART.emptyProfile} title="Sign in to edit" body="" action="Sign in" primary onAction={() => chain.wallet.login?.()} /></View>;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView ref={ts.ref} onScroll={ts.onScroll} scrollEventThrottle={16} style={{ flex: 1 }} contentContainerStyle={{ ...col, paddingTop: insets.top + 8, paddingHorizontal: S.gutter, paddingBottom: insets.bottom + 110 }} keyboardShouldPersistTaps="handled">
        <TourScroll value={ts.scroller}>
        <Row style={{ gap: 12, marginBottom: 18 }}>
          <BackBtn onPress={back} />
          <Txt v="h2" style={{ flex: 1 }}>Edit profile</Txt>
        </Row>

        {/* the picture */}
        <View style={{ alignItems: 'center' }}>
          {pfp === undefined && pick === undefined && !soc.error ? <Bone w={116} h={116} r={58} /> : (
            <Animated.View key={shown?.mint ?? 'disc'} entering={FadeIn.duration(200)} style={{ padding: 4, borderRadius: 70, borderWidth: 3, borderColor: C.brand }}>
              <PfpImage uri={shown?.image} seed={me.toBase58()} label={p?.name} size={116} />
            </Animated.View>
          )}
          <Txt v="title" style={{ marginTop: 10, fontSize: 24 }}>{p ? `@${p.name}` : ' '}</Txt>
        </View>

        <Row style={{ marginTop: 22, marginBottom: 10, justifyContent: 'space-between' }}>
          <Txt v="label">Profile picture</Txt>
          {shown ? (
            <Pressable onPress={() => { Haptics.selectionAsync(); setPick(null); setSaved(false); }} accessibilityRole="button" accessibilityLabel="Remove NFT picture" hitSlop={8}>
              <Txt v="small" color={C.brandSoft}>Remove</Txt>
            </Pressable>
          ) : null}
        </Row>
        <TourTarget id="ep-avatars">
        <View style={{ backgroundColor: '#111116', borderRadius: 24, padding: 12 }}>
          <NftGrid list={nfts} picked={shown?.mint ?? null} onPick={(n) => { setPick(n ? { mint: n.mint, image: n.image } : null); setSaved(false); }} />
        </View>
        </TourTarget>
        <NftNote list={nfts} />

        <Txt v="label" style={{ marginTop: 22, marginBottom: 8 }}>Bio</Txt>
        {soc.error && !soc.data ? <ErrorLine msg="Profile is offline right now." onRetry={soc.reload} /> : !loaded ? <Bone w={'100%'} h={92} r={18} /> : (
          <>
            <TourTarget id="ep-bio">
              <Field value={bio} onChange={(t) => { setBio(t); setSaved(false); }} placeholder="Perps degen, SOL maxi, squad captain…" max={160} multiline />
            </TourTarget>
            <Txt v="small" style={{ textAlign: 'right', marginTop: 4, fontSize: 12 }}>{[...bio].length}/160</Txt>
            <Txt v="label" style={{ marginTop: 14, marginBottom: 8 }}>Link</Txt>
            <Field value={link} onChange={(t) => { setLink(t); setSaved(false); }} placeholder="https://x.com/you" max={124} />
            <TourTarget id="ep-private" style={{ marginTop: 18 }}>
            <Row style={{ backgroundColor: '#111116', borderRadius: 20, padding: 14, gap: 12 }}>
              <Image source={ART.limits} style={{ width: 40, height: 40 }} contentFit="contain" />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Txt v="label">Private account</Txt>
                <Txt v="small" style={{ marginTop: 2, lineHeight: 17 }}>Approve who follows you</Txt>
              </View>
              <Switch value={priv} onValueChange={(v) => { Haptics.selectionAsync(); setPriv(v); setSaved(false); }} trackColor={{ true: C.brand, false: '#2A2A31' }} thumbColor="#fff" accessibilityLabel="Private account" />
            </Row>
            </TourTarget>
          </>
        )}
        {err ? <ErrorLine msg={err} /> : null}
        </TourScroll>
      </ScrollView>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.94)', borderTopWidth: 1, borderTopColor: '#1F1F27', paddingTop: 12, paddingBottom: insets.bottom + 10, paddingHorizontal: S.gutter }}>
        <View style={col}>
          <TourTarget id="ep-save">
          <Pressable onPress={saved && !dirty ? back : save} disabled={!!saving || (!dirty && !saved)} accessibilityRole="button" accessibilityLabel="Save profile"
            style={({ pressed }) => ({ height: 54, borderRadius: 27, backgroundColor: dirty || saved ? C.brand : '#2A2A31', alignItems: 'center', justifyContent: 'center', opacity: saving ? 0.7 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
            <Txt v="label" color={dirty || saved ? C.onBrand : C.muted} style={{ fontSize: 16 }}>{saving ?? (saved && !dirty ? 'Saved · Done' : dirty ? 'Save changes' : 'No changes')}</Txt>
          </Pressable>
          </TourTarget>
        </View>
      </View>
    </View>
  );
}

function Field({ value, onChange, placeholder, max, multiline }: { value: string; onChange: (s: string) => void; placeholder: string; max: number; multiline?: boolean }) {
  return (
    <View style={{ backgroundColor: '#111116', borderRadius: 18, paddingHorizontal: 14, paddingVertical: multiline ? 10 : 0, minHeight: multiline ? 92 : 52, justifyContent: 'center' }}>
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={C.dim} maxLength={max} multiline={multiline} autoCapitalize="none"
        style={{ color: C.ink, fontFamily: F.regular, fontSize: 15.5, lineHeight: 21, ...(multiline ? { minHeight: 70, textAlignVertical: 'top' } : {}), outlineStyle: 'none' } as object} />
    </View>
  );
}
