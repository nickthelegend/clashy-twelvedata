// Every squad war on this network, for anyone (/war): live first, then the newest. Each opens its read-only page,
// /war/<address> (src/app/war/[id].tsx). Wars played by the e2e test squads are listed too, marked as test wars: today
// they are the only wars on devnet, and the page is how a visitor sees a real one.
import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NET } from '@/chain/client';
import { errText } from '@/chain/useChain';
import { WAR_STATUS, readWars, type WarListRow } from '@/chain/war-view';
import { ART, BackBtn, ErrorLine, Row, SkeletonRows, Txt } from '@/ui/kit';
import { useDeskColumn } from '@/ui/layout';
import { CARD, GOLD } from '@/ui/squads/parts';
import { C, FONT, S } from '@/ui/tokens';

export default function Wars() {
  const insets = useSafeAreaInsets();
  const col = useDeskColumn(720);
  const [rows, setRows] = useState<WarListRow[] | null>(null);
  const [err, setErr] = useState<string>();
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    readWars().then((r) => alive && (setRows(r), setErr(undefined))).catch((e) => alive && setErr(`Cannot read wars from ${NET.label}: ${errText(e)}`));
    return () => { alive = false; };
  }, [n]);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ ...col, paddingTop: insets.top + 6, paddingHorizontal: S.gutter, paddingBottom: insets.bottom + 40 }}>
        <Row style={{ gap: 10, marginBottom: 14, minHeight: 44 }}>
          <BackBtn onPress={() => (router.canGoBack() ? router.back() : router.replace('/clans' as Href))} />
          <View style={{ flex: 1 }}>
            <Txt v="h2">Squad wars</Txt>
            <Txt v="small" style={{ fontSize: 11.5 }}>Every war on {NET.label}, read from the chain · TEST = Clashy's e2e squads</Txt>
          </View>
        </Row>
        {err ? <ErrorLine msg={err} onRetry={() => setN((x) => x + 1)} /> : null}
        {!rows && !err ? <SkeletonRows n={4} square /> : null}
        {rows && !rows.length ? <Txt v="small">No wars on {NET.label} yet.</Txt> : null}
        {rows?.map((w) => {
          const res = w.status === 2 ? (w.winner === 3 ? 'Tie' : `${w.winner === 1 ? w.a : w.b} won`) : WAR_STATUS[w.status] ?? '';
          return (
            <Pressable key={w.key.toBase58()} onPress={() => router.push(`/war/${w.key.toBase58()}` as Href)} accessibilityRole="button"
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: pressed ? '#1B1B22' : CARD, borderRadius: 20, padding: 12, marginBottom: 8 })}>
              <Image source={ART.tileWar} style={{ width: 44, height: 44 }} contentFit="contain" />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Txt v="label" lines={1}>{w.a} vs {w.b}</Txt>
                <Txt v="small" lines={1}>{res}{w.startTs ? ` · ${new Date(w.startTs * 1000).toISOString().slice(0, 10)}` : ''}</Txt>
              </View>
              {w.test ? <View style={{ borderRadius: 8, paddingHorizontal: 7, height: 22, justifyContent: 'center', backgroundColor: 'rgba(255,201,74,0.12)' }}><Txt v="small" color={GOLD} style={{ ...FONT.bold, fontSize: 10.5 }}>TEST</Txt></View> : null}
              <Txt v="label" color={w.status === 1 ? C.opp : C.muted} style={{ ...FONT.semi }}>›</Txt>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
