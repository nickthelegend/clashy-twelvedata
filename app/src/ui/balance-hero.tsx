// Home's hero: the balance first, the way the best wallets lead (XORR, Phantom), dressed in Clashy's clay.
// A deep indigo card with the clay coin pile bobbing in the corner, the total gliding between values with the cents
// dimmed, a hide-balance eye, what the money is made of as one animated bar, and four clay actions under it.
// Every figure is read from chain by the Home screen; signed out, the card says so instead of showing a number.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { IS_MAINNET } from '@/chain/client';
import { Bob } from './fx';
import { Eye } from './icons';
import { ART, Press, Txt } from './kit';
import { GlideMoney } from './motion';
import { C, FONT, fmtUsd } from './tokens';
import { MONEY } from './money-copy';

const HIDE_KEY = 'clashy:hide-balance';
const ACT = {
  deposit: require('../../assets/art/tab/tab-wallet.webp'),
  play: require('../../assets/art/tab/tab-play.webp'),
  stash: require('../../assets/art/stash-jar.webp'),
  stocks: require('../../assets/art/roundup-coin.webp'),
};
const SEG = { wallet: C.brand, stash: '#5BE38A', stocks: '#FF7AB6' };

type Props = {
  signedIn: boolean;
  loading: boolean;
  worth: number;
  wallet: number;
  stash: number;
  stocks: number;
  /** unrealized profit or loss on stocks held, in USDC, and its % of cost; null when there is nothing priced */
  pnl: { usd: number; pct: number } | null;
  onBalance: () => void;
  onDeposit: () => void;
  onPlay: () => void;
  onStash: () => void;
  onStocks: () => void;
};

export function BalanceHero(p: Props) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => { AsyncStorage.getItem(HIDE_KEY).then((v) => setHidden(v === '1')).catch(() => {}); }, []);
  const toggle = () => { const n = !hidden; setHidden(n); AsyncStorage.setItem(HIDE_KEY, n ? '1' : '0').catch(() => {}); };

  return (
    <View style={{ borderRadius: 28, overflow: 'hidden', backgroundColor: '#17123A', borderWidth: 1, borderColor: 'rgba(190,178,255,0.14)' }}>
      <LinearGradient colors={['#2B2170', '#1A1445', '#0E0B22']} start={{ x: 0, y: 0 }} end={{ x: 0.9, y: 1 }} style={{ position: 'absolute', inset: 0 }} />
      <Shine />
      {/* the clay coin pile, half off the corner */}
      <Bob amp={5} ms={2200} style={{ position: 'absolute', right: -18, top: -14 }}>
        <Image source={ART.coinsPile} style={{ width: 132, height: 132, opacity: 0.95 }} contentFit="contain" accessibilityIgnoresInvertColors />
      </Bob>

      <View style={{ padding: 20, paddingBottom: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ ...FONT.medium, fontSize: 14, color: 'rgba(235,231,255,0.72)' }}>Total balance</Text>
          {p.signedIn ? (
            <Pressable onPress={toggle} hitSlop={10} accessibilityRole="button" accessibilityLabel={hidden ? 'Show balance' : 'Hide balance'}>
              <Eye size={16} color="rgba(235,231,255,0.6)" off={hidden} />
            </Pressable>
          ) : null}
        </View>

        <Pressable onPress={p.onBalance} accessibilityRole="button" accessibilityLabel={p.signedIn ? 'Open portfolio' : 'Sign in'} style={{ alignSelf: 'flex-start', marginTop: 4, maxWidth: '78%' }}>
          {!p.signedIn ? (
            <Text style={{ ...FONT.semi, fontSize: 50, letterSpacing: -1.8, color: 'rgba(235,231,255,0.35)' }}>$0<Text style={{ color: 'rgba(235,231,255,0.2)' }}>.00</Text></Text>
          ) : hidden ? (
            <Text style={{ ...FONT.semi, fontSize: 50, letterSpacing: 2, color: '#F4F1FF' }}>••••••</Text>
          ) : p.loading ? (
            <Text style={{ ...FONT.semi, fontSize: 50, color: 'rgba(235,231,255,0.35)' }}>$…</Text>
          ) : (
            <GlideMoney value={p.worth} size={50} color="#F4F1FF" centsColor="rgba(235,231,255,0.42)" style={FONT.semi} />
          )}
        </Pressable>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
          {p.signedIn && p.pnl && !hidden ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4, backgroundColor: p.pnl.usd >= 0 ? 'rgba(48,209,88,0.16)' : 'rgba(255,69,58,0.16)' }}>
              <Text style={{ ...FONT.semi, fontSize: 13, color: p.pnl.usd >= 0 ? C.up : C.down, fontVariant: ['tabular-nums'] }}>
                {p.pnl.usd >= 0 ? '▲' : '▼'} {fmtUsd(Math.abs(p.pnl.usd))} ({Math.abs(p.pnl.pct).toFixed(2)}%)
              </Text>
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4, backgroundColor: 'rgba(255,255,255,0.08)' }}>
            <Image source={ART.logoUSDC} style={{ width: 14, height: 14, borderRadius: 7 }} contentFit="cover" />
            <Text style={{ ...FONT.medium, fontSize: 12, color: 'rgba(235,231,255,0.8)' }}>{IS_MAINNET ? 'USDC on Solana' : 'Devnet USDC'}</Text>
          </View>
        </View>

        {p.signedIn ? (
          <Mix wallet={p.wallet} stash={p.stash} stocks={p.stocks} hidden={hidden} />
        ) : (
          <Text style={{ ...FONT.regular, fontSize: 14, lineHeight: 20, color: 'rgba(235,231,255,0.72)', marginTop: 14 }}>
            {MONEY.depositHint}
          </Text>
        )}

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 18, width: '100%', maxWidth: 380 }}>
          <Action label={p.signedIn ? 'Deposit' : 'Sign in'} src={ACT.deposit} primary onPress={p.onDeposit} />
          <Action label="Play" src={ACT.play} onPress={p.onPlay} />
          <Action label="Stash" src={ACT.stash} art={50} onPress={p.onStash} />
          <Action label="Stocks" src={ACT.stocks} art={58} onPress={p.onStocks} />
        </View>
      </View>
    </View>
  );
}

/** What the balance is made of: one bar, each part growing in, with a legend under it. */
function Mix({ wallet, stash, stocks, hidden }: { wallet: number; stash: number; stocks: number; hidden: boolean }) {
  const total = wallet + stash + stocks;
  const parts = ([['Wallet', wallet, SEG.wallet], ['Stash', stash, SEG.stash], ['Stocks', stocks, SEG.stocks]] as const).filter(([, v]) => v > 0.004);
  if (total <= 0.004) {
    return <Text style={{ ...FONT.regular, fontSize: 14, lineHeight: 20, color: 'rgba(235,231,255,0.72)', marginTop: 14 }}>{MONEY.depositHint}</Text>;
  }
  return (
    <View style={{ marginTop: 16 }}>
      <View style={{ flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.08)', gap: 2 }}>
        {parts.map(([k, v, col], i) => <Seg key={k} frac={v / total} color={col} i={i} />)}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 9 }}>
        {parts.map(([k, v, col]) => (
          <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: col }} />
            <Text style={{ ...FONT.medium, fontSize: 12, color: 'rgba(235,231,255,0.72)' }}>{k}</Text>
            <Text style={{ ...FONT.semi, fontSize: 12, color: '#F4F1FF', fontVariant: ['tabular-nums'] }}>{hidden ? '••••' : fmtUsd(v)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function Seg({ frac, color, i }: { frac: number; color: string; i: number }) {
  const reduce = useReducedMotion();
  const g = useSharedValue(reduce ? frac : 0);
  useEffect(() => { g.value = reduce ? frac : withDelay(250 + i * 120, withTiming(frac, { duration: 700, easing: Easing.out(Easing.cubic) })); }, [frac, i, g, reduce]);
  const st = useAnimatedStyle(() => ({ flexGrow: g.value, flexBasis: 0 }));
  return <Animated.View style={[{ backgroundColor: color, borderRadius: 4 }, st]} />;
}

function Action({ label, src, primary, onPress, art = 40 }: { label: string; src: number; primary?: boolean; onPress: () => void; art?: number }) {
  return (
    <Press onPress={onPress} style={{ alignItems: 'center', width: 68 }}>
      <View style={{ width: 60, height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: primary ? C.brand : 'rgba(255,255,255,0.09)' }}>
        <Image source={src} style={{ width: art, height: art }} contentFit="contain" />
      </View>
      <Txt v="small" color={primary ? '#F4F1FF' : 'rgba(235,231,255,0.8)'} style={{ marginTop: 7, fontSize: 12.5 }}>{label}</Txt>
    </Press>
  );
}

/** One soft light sweep across the card a moment after it appears, then every few seconds; none under reduce motion. */
function Shine() {
  const reduce = useReducedMotion();
  const [w, setW] = useState(0);
  const x = useSharedValue(-1);
  useEffect(() => {
    if (reduce || !w) return;
    x.value = -1;
    x.value = withDelay(600, withRepeat(withSequence(withTiming(1.4, { duration: 1400, easing: Easing.inOut(Easing.quad) }), withDelay(5200, withTiming(-1, { duration: 0 }))), -1));
  }, [x, reduce, w]);
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * w }, { rotate: '18deg' }] }));
  if (reduce) return null;
  return (
    <View pointerEvents="none" onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
      <Animated.View style={[{ position: 'absolute', top: -60, bottom: -60, width: w * 0.45 }, st]}>
        <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.07)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ flex: 1 }} />
      </Animated.View>
    </View>
  );
}
