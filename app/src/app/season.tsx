// Season 0: /season. What a Clashy season is (a squad-war league, free to enter, prizes funded by sponsors), where Season 0
// honestly stands (practice money, planned for January 2027, sponsor slot open), and its standings. There are no Season 0
// standings yet: no season has opened and no squad has entered, so the board says that instead of showing anything made up.
// Sponsors book a season on clashy.fun/sponsors (the landing's interest form, stored by the social server).
import { router, type Href } from 'expo-router';
import { Image } from 'expo-image';
import { Linking, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ClayLoop } from '@/ui/clay';
import { ART, BackBtn, Btn, Row, Txt } from '@/ui/kit';
import { useDeskColumn } from '@/ui/layout';
import { C, FONT } from '@/ui/tokens';

const SPONSORS = 'https://clashy.fun/sponsors';
const CARD = '#111116';

const STATUS: [string, string][] = [
  ['Not open yet', '#FFFFFF'],
  ['Practice money', C.up],
  ['Opens January 2027', '#FFC94A'],
  ['Sponsor slot open', C.brandSoft],
];

const HOW: [number, string, string][] = [
  [ART.tileWar, 'A squad-war league', 'Squads clash rival squads on live prices for two to four weeks. Members vote the calls; the better return wins each war.'],
  [ART.crestCreate, 'Free to enter, always', 'Nobody pays to join a season or a squad. Season 0 runs on practice money.'],
  [ART.winTrophy, 'Prizes come from sponsors', 'A token community or venue funds the prize pool for the top squads. Players never fund it.'],
  [ART.limits, '18+, void where prohibited', 'Prizes are void where local rules forbid them. Full rules are published before the season opens.'],
];

export default function Season() {
  const insets = useSafeAreaInsets();
  const col = useDeskColumn(720);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/arena' as Href));
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ ...col, paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: insets.bottom + 40 }}>
      <Row style={{ gap: 12 }}>
        <BackBtn onPress={back} />
        <Txt v="h2" style={{ flex: 1 }}>Seasons</Txt>
      </Row>

      {/* the hero, in the squad-war card's colours */}
      <View style={{ marginTop: 14, borderRadius: 28, overflow: 'hidden', backgroundColor: '#0F1020', borderWidth: 1.5, borderColor: '#2A2F55' }}>
        <ClayLoop name="war" width="100%" height={170} blend />
        <View style={{ padding: 18, paddingTop: 8 }}>
          <Txt v="small" color={C.brandSoft} style={{ ...FONT.bold, letterSpacing: 0.6 }}>SQUAD LEAGUE</Txt>
          <Text style={{ ...FONT.bold, fontSize: 36, letterSpacing: -1.2, color: '#fff', marginTop: 4, lineHeight: 44 }}>Season 0</Text>
          <Txt v="small" color="#C9C3D6" style={{ marginTop: 4, lineHeight: 19 }}>Your squad against theirs, one league, prizes paid by a sponsor. Settle it in 60 seconds, war after war.</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
            {STATUS.map(([t, c]) => (
              <View key={t} style={{ height: 30, paddingHorizontal: 12, borderRadius: 15, backgroundColor: '#1A1B33', justifyContent: 'center' }}>
                <Txt v="small" color={c} style={{ ...FONT.semi, fontSize: 12.5 }}>{t}</Txt>
              </View>
            ))}
          </View>
        </View>
      </View>

      <Txt v="h2" style={{ marginTop: 26, marginBottom: 10 }}>What a season is</Txt>
      <View style={{ backgroundColor: CARD, borderRadius: 22, paddingHorizontal: 14, paddingVertical: 4 }}>
        {HOW.map(([art, t, b], i) => (
          <Row key={t} style={{ gap: 12, paddingVertical: 12, alignItems: 'flex-start', borderTopWidth: i ? 1 : 0, borderTopColor: '#1F1F27' }}>
            <Image source={art} style={{ width: 44, height: 44 }} contentFit="contain" />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Txt v="label">{t}</Txt>
              <Txt v="small" style={{ marginTop: 3, lineHeight: 18 }}>{b}</Txt>
            </View>
          </Row>
        ))}
      </View>

      <Txt v="h2" style={{ marginTop: 26, marginBottom: 10 }}>Standings</Txt>
      <View style={{ backgroundColor: '#0E0E12', borderRadius: 22, padding: 16, alignItems: 'center' }}>
        <Image source={ART.radar} style={{ width: 56, height: 56 }} contentFit="contain" />
        <Txt v="label" style={{ marginTop: 8, textAlign: 'center' }}>No standings yet</Txt>
        <Txt v="small" style={{ marginTop: 4, textAlign: 'center', lineHeight: 18 }}>Season 0 hasn't opened, so no squad has a score. The board fills in from the first war of the season.</Txt>
        <Row style={{ gap: 8, marginTop: 14, alignSelf: 'stretch' }}>
          <Btn title="Find a squad" h={44} style={{ flex: 1 }} onPress={() => router.push('/squads/discover' as Href)} />
          <Btn title="Warm up free" kind="ghost" h={44} style={{ flex: 1 }} onPress={() => router.push('/practice/clash' as Href)} />
        </Row>
      </View>

      <View style={{ marginTop: 26, backgroundColor: '#1A1406', borderRadius: 24, borderWidth: 1, borderColor: '#3D3010', padding: 16 }}>
        <Row style={{ gap: 12 }}>
          <Image source={ART.cupBig} style={{ width: 52, height: 52 }} contentFit="contain" />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ ...FONT.semi, fontSize: 19, color: '#FFD66B' }}>Run a season with us</Text>
            <Txt v="small" color="#CDBB8A" style={{ marginTop: 2, lineHeight: 18 }}>For token communities and venues: your squads, your banner, a prize pool you fund.</Txt>
          </View>
        </Row>
        <Btn title="Book the sponsor slot" kind="white" h={46} style={{ marginTop: 14 }} onPress={() => Linking.openURL(SPONSORS)} />
      </View>
    </ScrollView>
  );
}
