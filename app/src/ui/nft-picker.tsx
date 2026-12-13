// The NFT grid for picking a profile picture: the NFTs the signed-in wallet holds on the app's network (chain/nfts.ts).
// Tap one to pick it, tap it again to clear. Loading, empty and error states say what happened, in plain words.
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { NFT_NETWORK, type WalletNft, type useWalletNfts } from '@/chain/nfts';
import { Bone, ErrorLine, PfpImage, Txt } from './kit';
import { C } from './tokens';

type Nfts = ReturnType<typeof useWalletNfts>;

const COLS = 5, GAP = 10;
export function NftGrid({ list, picked, busy, onPick }: { list: Nfts; picked: string | null; busy?: string | null; onPick: (nft: WalletNft | null) => void }) {
  const [w, setW] = useState(0);
  const cell = w ? Math.floor((w - GAP * (COLS - 1)) / COLS) : 0;
  const body = () => {
    if (list.status === 'error') return <ErrorLine msg={list.error ?? `Can't read this wallet's NFTs on ${NFT_NETWORK}`} onRetry={list.reload} />;
    if (list.status !== 'ready') return <View style={{ flexDirection: 'row', gap: GAP }}>{Array.from({ length: COLS }, (_, i) => <Bone key={i} w={cell} h={cell} r={cell / 2} />)}</View>;
    if (!list.nfts.length) {
      return (
        <View style={{ paddingVertical: 14, alignItems: 'center' }}>
          <Txt v="label">No NFTs in this wallet on {NFT_NETWORK}</Txt>
        </View>
      );
    }
    const inner = cell - 10;
    return (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP, rowGap: 12 }}>
        {list.nfts.map((n) => {
          const on = picked === n.mint;
          const usable = !!n.image;
          return (
            <Pressable key={n.mint} accessibilityRole="button" accessibilityState={{ selected: on, disabled: !usable || !!busy }} accessibilityLabel={usable ? n.name : `${n.name}: image unavailable`}
              disabled={!usable || !!busy} onPress={() => { Haptics.selectionAsync(); onPick(on ? null : n); }}
              style={({ pressed }) => ({ width: cell, alignItems: 'center', opacity: usable ? 1 : 0.45, transform: [{ scale: pressed ? 0.92 : 1 }] })}>
              <View style={{ width: cell, height: cell, borderRadius: cell / 2, borderWidth: 2.5, borderColor: on ? C.brand : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                <PfpImage uri={n.image} seed={n.mint} label={n.name} size={inner} />
                {busy === n.mint ? <View style={{ position: 'absolute', width: inner, height: inner, borderRadius: inner / 2, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={C.ink} /></View> : null}
              </View>
              <Txt v="small" lines={1} style={{ fontSize: 11, marginTop: 4, maxWidth: cell }}>{usable ? n.name : 'No image'}</Txt>
            </Pressable>
          );
        })}
      </View>
    );
  };
  return <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>{cell > 0 ? body() : <View style={{ height: 60 }} />}</View>;
}

/** One line under the grid: where the list comes from, and what it can't show. */
export function NftNote({ list }: { list: Nfts }) {
  return (
    <Txt v="small" style={{ marginTop: 8, lineHeight: 17 }}>
      {NFT_NETWORK} only{list.status === 'ready' && !list.compressedListed ? ' · no compressed NFTs' : ''} · ownership checked
    </Txt>
  );
}
