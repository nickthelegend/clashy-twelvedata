// The trade card in a chat thread (squad channels and DMs): who called it, the market's logo and "▲ LONG SOL 5×" big,
// the price at the call against the live price with the P&L since the call, its age, and Copy / Fade, which open the
// Practice terminal prefilled (src/chain/trade-card.ts copyHref). Prices are the same live sources as Practice
// (Jupiter, or the order-book venue's mark); a card without a live price shows "…", never a made-up number.
// Every card in a thread shares one price poll through TradePxProvider.
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { fmtPrice, isFresh, signedPct, usePrices, type Market, type Px } from '@/chain/practice';
import { ago } from '@/chain/social';
import { cardTitle, copyHref, movePct, symbolOfId, type TradeCard } from '@/chain/trade-card';
import { LiveDot } from './kit';
import { useMarket } from './market-call';
import { MarketLogo } from './practice-kit';
import { C, FONT } from './tokens';

/* ---------- one price poll for every card in a thread ---------- */
type PxCtx = { prices: Record<string, Px>; want: (mint: string) => () => void };
const Ctx = createContext<PxCtx | null>(null);
export function TradePxProvider({ children }: { children: ReactNode }) {
  const refs = useRef(new Map<string, number>());
  const [mints, setMints] = useState<string[]>([]);
  const want = useCallback((mint: string) => {
    const n = refs.current.get(mint) ?? 0;
    refs.current.set(mint, n + 1);
    if (!n) setMints([...refs.current.keys()]);
    return () => {
      const k = (refs.current.get(mint) ?? 1) - 1;
      if (k > 0) { refs.current.set(mint, k); return; }
      refs.current.delete(mint);
      setMints([...refs.current.keys()]);
    };
  }, []);
  const { prices } = usePrices(mints, 8000);
  const v = useMemo(() => ({ prices, want }), [prices, want]);
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}
/** A market's live price: the thread's shared poll when there is one, else its own. */
function useLivePx(mint?: string): Px | undefined {
  const ctx = useContext(Ctx);
  useEffect(() => (ctx && mint ? ctx.want(mint) : undefined), [ctx, mint]); // eslint-disable-line react-hooks/exhaustive-deps
  const own = usePrices(!ctx && mint ? [mint] : [], 8000);
  return mint ? (ctx ? ctx.prices : own.prices)[mint] : undefined;
}

/** The ticker a person reads: SOL for SOL-PERP and phoenix-SOL, NVDA for NVDAx. */
export const shownSym = (m: Pick<Market, 'kind' | 'symbol' | 'venueSym' | 'ticker'>) =>
  m.kind === 'perp' ? (m.venueSym ?? m.symbol.replace(/-PERP$/, '')) : m.symbol;
/** A real handle (not a shortened wallet or a stand-in like "You") gets an @. */
const isHandle = (name: string) => !name.includes('…') && name !== 'You' && name !== 'Someone';
const handle = (name: string) => (isHandle(name) ? `@${name}` : name);

export type Caller = { name: string; wallet: string; avatar?: ReactNode; onPress?: () => void };

export function TradeCardView({ c, at, by, onLong }: { c: TradeCard; at: number; by: Caller; onLong?: () => void }) {
  const m = useMarket(c.market);
  const px = useLivePx(m?.mint);
  const [, tick] = useState(0);
  useEffect(() => { const h = setInterval(() => tick((x) => x + 1), 30_000); return () => clearInterval(h); }, []);
  // a spot market can only be bought: whatever the card says, it reads and copies as a 1x buy
  const perp = !m || m.kind === 'perp';
  const side = perp ? c.side : 'long';
  const lev = perp ? c.lev : 1;
  const sym = m ? shownSym(m) : symbolOfId(c.market);
  const now = px?.usdPrice;
  const pct = movePct({ side, lev, entry: c.entry }, now);
  const sideCol = side === 'long' ? C.up : C.down;
  const pctCol = pct === undefined ? C.muted : pct >= 0 ? C.up : C.down;
  const named = isHandle(by.name);
  const call = { ...c, side, lev };
  const open = (fade: boolean) => router.push(copyHref(call, { name: named ? by.name : undefined, wallet: by.wallet }, fade) as Href);
  const title = cardTitle({ side, lev }, sym);

  return (
    <Pressable onLongPress={onLong} delayLongPress={300} accessibilityHint="Long-press for reactions and reply">
      <LinearGradient colors={[side === 'long' ? 'rgba(48,209,88,0.15)' : 'rgba(255,69,58,0.15)', '#15141C']} start={{ x: 0, y: 0 }} end={{ x: 0.55, y: 1 }}
        style={{ borderRadius: 22, padding: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', overflow: 'hidden' }}>
        {/* who called it, and when */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Pressable onPress={by.onPress} disabled={!by.onPress} accessibilityRole="button" accessibilityLabel={`${by.name}'s profile`} hitSlop={6}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1, minWidth: 0 }}>
            {by.avatar ? <View style={{ width: 30, height: 30, borderRadius: 15, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>{by.avatar}</View> : null}
            <Text numberOfLines={1} style={{ ...FONT.semi, fontSize: 13.5, color: C.ink, flexShrink: 1 }}>{handle(by.name)}</Text>
          </Pressable>
          <View style={{ flex: 1 }} />
          <Text style={{ ...FONT.medium, fontSize: 12, color: C.muted, fontVariant: ['tabular-nums'] }}>{ago(at / 1000)}</Text>
        </View>

        {/* the call */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 }}>
          {m ? <MarketLogo m={m} size={40} /> : <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.s2 }} />}
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} accessibilityLabel={title}
            style={{ ...FONT.displayB, fontSize: 22, letterSpacing: -0.6, color: sideCol, flex: 1 }}>
            {side === 'long' ? '▲' : '▼'} {perp ? `${side === 'long' ? 'LONG' : 'SHORT'} ${sym} ${lev}×` : `BUY ${sym}`}
          </Text>
        </View>

        {/* entry → live, P&L since the call */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, backgroundColor: 'rgba(0,0,0,0.28)', borderRadius: 14, paddingHorizontal: 10, height: 40 }}>
          <LiveDot color={px && isFresh(px) ? C.up : C.dim} />
          <Text numberOfLines={1} style={{ ...FONT.medium, fontSize: 13, color: C.muted, flex: 1, fontVariant: ['tabular-nums'] }}>
            {fmtPrice(c.entry)} <Text style={{ color: C.dim }}>→</Text> <Text style={{ color: C.ink }}>{now !== undefined ? fmtPrice(now) : '…'}</Text>
          </Text>
          <Text style={{ ...FONT.bold, fontSize: 14, color: pctCol, fontVariant: ['tabular-nums'] }}>{pct === undefined ? '…' : signedPct(pct)}</Text>
        </View>
        {c.size !== undefined ? (
          <Text numberOfLines={1} style={{ ...FONT.medium, fontSize: 12, color: C.muted, marginTop: 6, marginLeft: 2 }}>
            ${c.size.toLocaleString('en-US', { maximumFractionDigits: 2 })} {perp ? 'margin' : 'in'}
          </Text>
        ) : null}

        {/* copy it, or fade it */}
        {m === null ? (
          <Text style={{ ...FONT.medium, fontSize: 12.5, color: C.muted, marginTop: 10, textAlign: 'center' }}>Market not listed</Text>
        ) : (
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
            <CardBtn title="Copy" bg={C.brand} fg={C.onBrand} onPress={() => open(false)} disabled={!m} label={`Copy ${title}`} />
            {perp ? <CardBtn title="Fade" bg="#26252F" fg={C.ink} onPress={() => open(true)} disabled={!m} label={`Fade: ${cardTitle({ side: side === 'long' ? 'short' : 'long', lev }, sym)}`} /> : null}
          </View>
        )}
      </LinearGradient>
    </Pressable>
  );
}

function CardBtn({ title, bg, fg, onPress, disabled, label }: { title: string; bg: string; fg: string; onPress: () => void; disabled?: boolean; label: string }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => ({ flex: 1, height: 44, borderRadius: 22, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.5 : 1, transform: [{ scale: pressed ? 0.96 : 1 }] })}>
      <Text style={{ ...FONT.bold, fontSize: 15, color: fg }}>{title}</Text>
    </Pressable>
  );
}
