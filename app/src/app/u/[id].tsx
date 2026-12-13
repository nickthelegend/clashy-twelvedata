// Public profile of any player: /u/<their Solana address>, or /u/<handle> (resolved on chain, then the address URL). The same ProfileView as your own tab, read-only, with a
// Clash pill instead of Edit profile. Your own address opens your editable profile.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PublicKey } from '@solana/web3.js';
import { base, P } from '@/chain/client';
import { readProfile, usePoll } from '@/chain/social';
import { useSocialProfile } from '@/chain/social-api';
import { useWallet } from '@/chain/wallet';
import { useScreenTour } from '@/tour';
import { ART, BackBtn, Pending, Row } from '@/ui/kit';
import { ProfileView } from '@/ui/profile-view';
import { C, S } from '@/ui/tokens';

const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function PublicProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const wallet = useWallet();
  const owner = useMemo(() => { try { return id ? new PublicKey(id) : null; } catch { return null; } }, [id]);
  const isMe = !!owner && !!wallet.signer && wallet.signer.publicKey.equals(owner);
  // The player tour (another player's profile only) waits for the two reads that move the header: their on-chain
  // profile (name, avatar) and their social profile (bio, link, follows). One read each; ProfileView keeps polling.
  const them = owner && !isMe && wallet.status !== 'loading' ? owner.toBase58() : null;
  const prof = usePoll(() => (them ? readProfile(new PublicKey(them)).then(() => them) : Promise.resolve(null)), 600_000, [them]);
  const soc = useSocialProfile(them, 0);
  const profRead = prof.status === 'error' || (prof.status === 'ready' && prof.data === them);
  useScreenTour('player', !!them && profRead && !soc.loading && (!!soc.data || !!soc.error));
  // a handle (ben_c7 or @ben_c7): its Handle account holds the owner right after the 8-byte discriminator
  const handle = !owner && id && /^@?[a-z0-9_]{3,16}$/i.test(id) ? id.replace(/^@/, '').toLowerCase() : null;
  const [lookup, setLookup] = useState<'idle' | 'busy' | 'none' | 'offline'>('idle');
  useEffect(() => {
    if (!handle) return;
    let alive = true;
    setLookup('busy');
    base.getAccountInfo(P.handle(handle)).then((a) => {
      if (!alive) return;
      if (!a || a.data.length < 40) return setLookup('none');
      router.replace(`/u/${new PublicKey(a.data.subarray(8, 40)).toBase58()}`);
    }).catch(() => alive && setLookup('offline'));
    return () => { alive = false; };
  }, [handle]);
  if (!owner && handle && (lookup === 'idle' || lookup === 'busy'))
    return <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: S.gutter }}><Row><BackBtn onPress={back} /></Row></ScrollView>;
  if (!owner)
    return (
      <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: S.gutter }}>
        <Row style={{ marginBottom: 14 }}><BackBtn onPress={back} /></Row>
        <Pending art={ART.emptySearch} title={lookup === 'offline' ? "Can't reach Solana" : 'Player not found'} body={lookup === 'offline' ? 'Check your connection and try again.' : handle ? `Nobody is @${handle} yet.` : ''} action="Go home" onAction={() => router.replace('/')} />
      </ScrollView>
    );
  return <ProfileView key={owner.toBase58()} owner={owner} isMe={isMe} onBack={back} />;
}
