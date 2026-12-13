// Twelve Data edition: the live tape on the Games screen. Every market the games can roll, with Twelve Data's price, its
// day change and how old the last tick is, plus the pro chart and the read-only agent API served from the same candles.
import { Linking, Pressable, ScrollView, View } from 'react-native';
import { TD_BASE, chartUrl } from '@/data/twelvedata';
import { POOLS, useFeed, useInfo, nameOf } from '@/games/feed';
import { Btn, Card, LiveDot, Row, Txt } from './kit';
import { C } from './tokens';

const ORDER = [...new Set([...POOLS.majors, ...POOLS.alts, ...POOLS.stocks, ...POOLS.indexes, ...POOLS.commodities, ...POOLS.fx])];
const fmt = (p: number) => p >= 1000 ? p.toLocaleString('en-US', { maximumFractionDigits: 2 }) : p >= 1 ? p.toFixed(p >= 100 ? 2 : 4) : p.toFixed(5);

export function TdTape() {
  const f = useFeed();
  const { info } = useInfo();
  const live = ORDER.filter((s) => f.fresh(s));
  const newest = Math.max(0, ...live.map((s) => f.mark(s)?.t ?? 0));
  const age = newest ? Math.max(0, (Date.now() - newest) / 1000) : null;
  return (
    <Card style={{ marginTop: 14, gap: 10 }}>
      <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap', rowGap: 2, columnGap: 12 }}>
        <Row style={{ gap: 8 }}>
          <LiveDot color={live.length ? C.up : C.down} />
          <Txt v="label">{live.length ? `${live.length} ${live.length === 1 ? "market" : "markets"} live on Twelve Data` : 'Waiting for Twelve Data prices'}</Txt>
        </Row>
        <Txt v="small" color={C.muted}>{age != null ? `last tick ${age.toFixed(1)} s ago` : f.error() ?? ''}</Txt>
      </Row>
      {live.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {live.map((s) => {
            const m = f.mark(s)!;
            const ch = m.ch24;
            return (
              <Pressable key={s} accessibilityRole="link" accessibilityLabel={`${nameOf(info, s)} chart`} onPress={() => void Linking.openURL(chartUrl(s))}
                style={{ backgroundColor: C.s2, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, minWidth: 104 }}>
                <Txt v="small" color={C.muted}>{s}</Txt>
                <Txt v="label" style={{ fontVariant: ["tabular-nums"] }}>{fmt(m.p)}</Txt>
                {ch != null && <Txt v="small" color={ch >= 0 ? C.up : C.down}>{`${ch >= 0 ? '+' : ''}${ch.toFixed(2)}%`}</Txt>}
              </Pressable>
            );
          })}
        </ScrollView>
      ) : (
        <Txt v="small" color={C.muted}>{f.error() ?? 'No market is open and priced right now. Crypto trades all weekend.'}</Txt>
      )}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Btn title="Pro chart" kind="ghost" h={42} style={{ flex: 1 }} onPress={() => void Linking.openURL(chartUrl(live[0] ?? 'BTC'))} />
        <Btn title="For agents →" kind="ghost" h={42} style={{ flex: 1 }} onPress={() => void Linking.openURL(`${TD_BASE}/chart/?agents=1`)} />
      </View>
      <Pressable accessibilityRole="link" onPress={() => void Linking.openURL('https://twelvedata.com')} hitSlop={6}>
        <Txt v="small" color={C.brandSoft}>Prices: Twelve Data · live ticks, candles checked against Twelve Data's own</Txt>
      </Pressable>
    </Card>
  );
}
