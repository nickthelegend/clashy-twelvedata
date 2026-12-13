// Trade calls into chats (src/chain/trade-card.ts):
//   - ShareTradeSheet: from the Practice terminal or a trade's page, post a setup to one of your squads' channels as a
//     trade card (or, for your own trades, to the feed as before). The card's entry is the live price at send time.
//   - TradeCallSheet: the "Trade" shortcut in a chat's 📎 sheet. Pick a market (SOL, BTC, ETH and the popular perps,
//     or search), Long or Short, leverage and an optional size, and post the card into that chat.
// Both read the same live prices as Practice and refuse to send without a fresh one.
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { P, PublicKey } from '@/chain/client';
import { PERPS, fmtPrice, isFresh, levSteps, useCatalog, usePrices, type Market } from '@/chain/practice';
import { usePoll } from '@/chain/social';
import { CHANNELS, channelName, metaOf, readChannelMetas, readMySquads } from '@/chain/squads';
import { CHANNEL_BYTES, bytesOf, cardTitle, tradeCardBody, type TradeCard } from '@/chain/trade-card';
import { errText, useChain } from '@/chain/useChain';
import { Share as ShareIcon } from './icons';
import { ErrorLine, SearchBar, SkeletonRows, Txt } from './kit';
import { BarBtn, MarketLogo } from './practice-kit';
import { Sheet } from './sheet';
import { crestSrc } from './squads/parts';
import { shownSym } from './trade-card';
import { C, FONT } from './tokens';

/** A failure as one short line: the program's own words when they're short and plain, else a generic retry. */
export const shortErr = (e: unknown) => {
  const m = errText(e);
  return !m || m.length > 90 || /https?:|0x[0-9a-f]|Error Code|Program |Transaction|base58|undefined/i.test(m) ? "Couldn't send. Try again." : m;
};

export type ShareMarket = Pick<Market, 'id' | 'mint' | 'symbol' | 'kind'> & Partial<Pick<Market, 'icon' | 'stockSym' | 'art' | 'venueSym' | 'ticker' | 'maxLev'>>;
const sideOf = (m: ShareMarket, side: 'long' | 'short') => (m.kind === 'perp' ? side : 'long');
const levOf = (m: ShareMarket, lev: number) => (m.kind === 'perp' ? Math.max(1, Math.round(lev)) : 1);
const money = (n: number) => `$${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;

/** The trade being called, in big type: logo, "▲ Long SOL 5×", and the size and live price under it. */
function CallHead({ m, side, lev, size, now }: { m: ShareMarket; side: 'long' | 'short'; lev: number; size?: number; now?: number }) {
  const col = side === 'long' ? C.up : C.down;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <MarketLogo m={m} size={44} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt v="title" color={col} lines={1} style={{ fontSize: 23, lineHeight: 28 }}>{side === 'long' ? '▲' : '▼'} {cardTitle({ side, lev }, shownSym(m))}</Txt>
        <Txt v="small" lines={1} style={{ fontVariant: ['tabular-nums'] }}>{size ? `${money(size)} · ` : ''}{now !== undefined ? `${fmtPrice(now)} live` : 'Reading the live price'}</Txt>
      </View>
    </View>
  );
}

/* ---------- share a setup into a squad channel ---------- */
export function ShareTradeSheet({ open, onClose, m, side, lev, size, onFeed }: {
  open: boolean; onClose: () => void; m: ShareMarket; side: 'long' | 'short'; lev: number; size?: number;
  /** Also offer "Post to feed" (your own trades: the existing call drawer). */
  onFeed?: () => void;
}) {
  return <Sheet open={open} onClose={onClose}>{open ? <ShareBody m={m} side={sideOf(m, side)} lev={levOf(m, lev)} size={size && size >= 0.01 ? size : undefined} onFeed={onFeed} onClose={onClose} /> : null}</Sheet>;
}

function ShareBody({ m, side, lev, size, onFeed, onClose }: { m: ShareMarket; side: 'long' | 'short'; lev: number; size?: number; onFeed?: () => void; onClose: () => void }) {
  const chain = useChain();
  const { me, progs, onEr } = chain;
  const px = usePrices([m.mint], 5000).prices[m.mint];
  const squads = usePoll(() => (me ? readMySquads(me) : Promise.resolve([])), 30_000, [me?.toBase58()]);
  const list = squads.status === 'ready' ? squads.data : null;
  const keys = list?.map((s) => s.key.toBase58()).join(',') ?? '';
  const metas = usePoll(() => (list?.length ? readChannelMetas(list.map((s) => s.key)) : Promise.resolve(null)), 15_000, [keys]);
  const mt = metas.status === 'ready' ? metas.data : null;
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string>();
  const [sent, setSent] = useState<{ clan: string; ch: number; name: string } | null>(null);

  const send = async (clan: PublicKey, ch: number, name: string) => {
    if (busy) return;
    setErr(undefined);
    if (!me || !progs) { setErr('Sending is offline right now.'); return; }
    if (!px || !isFresh(px)) { setErr('Waiting for a live price'); return; }
    const meta = metaOf(mt, clan, ch);
    if (meta && meta.state !== 'live') { setErr(`#${channelName(ch)} isn't open yet`); return; }
    let body: string;
    try { body = tradeCardBody({ market: m.id, side, lev, entry: px.usdPrice, size }); } catch (e) { setErr((e as Error).message); return; }
    if (bytesOf(body) > CHANNEL_BYTES) { setErr('Too long for a squad message'); return; }
    setBusy(`${clan.toBase58()}:${ch}`);
    try {
      await onEr('Share a trade', progs.er.methods.postMessage(body, 0, PublicKey.default)
        .accountsPartial({ author: me, channel: P.channel(clan, ch), member: P.member(clan, me) }));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSent({ clan: clan.toBase58(), ch, name });
    } catch (e) { setErr(shortErr(e)); } finally { setBusy(null); }
  };

  if (sent) {
    return (
      <View style={{ alignItems: 'center', paddingVertical: 10 }}>
        <Animated.View entering={ZoomIn.springify().damping(10)} style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: C.brand, alignItems: 'center', justifyContent: 'center' }}>
          <Txt v="title" color={C.onBrand} style={{ fontSize: 36 }}>✓</Txt>
        </Animated.View>
        <Animated.View entering={FadeIn.delay(120)} style={{ alignItems: 'center', alignSelf: 'stretch' }}>
          <Txt v="h2" lines={1} style={{ marginTop: 14 }}>Sent to {sent.name}</Txt>
          <Txt v="small" style={{ marginTop: 2 }}>#{channelName(sent.ch)}</Txt>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 20, alignSelf: 'stretch' }}>
            <BarBtn title="Open chat" bg={C.brand} fg={C.onBrand} h={52} onPress={() => { onClose(); router.push(`/clan-chat?clan=${sent.clan}&ch=${sent.ch}` as Href); }} />
            <BarBtn title="Done" bg={C.s2} fg={C.ink} h={52} onPress={onClose} />
          </View>
        </Animated.View>
      </View>
    );
  }

  return (
    <View>
      <CallHead m={m} side={side} lev={lev} size={size} now={px?.usdPrice} />
      {onFeed ? (
        <Pressable onPress={() => { onClose(); onFeed(); }} accessibilityRole="button" accessibilityLabel="Post to your feed"
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, borderRadius: 18, paddingHorizontal: 14, marginTop: 14, backgroundColor: pressed ? '#24232D' : '#1B1B21' })}>
          <ShareIcon size={18} color={C.brandSoft} />
          <Txt v="label" style={{ flex: 1 }}>Post to feed</Txt>
          <Txt v="label" color={C.dim}>›</Txt>
        </Pressable>
      ) : null}

      <Txt v="small" style={{ marginTop: 16, marginBottom: 6, ...FONT.semi, fontSize: 12.5, letterSpacing: 0.4 }}>SEND TO A SQUAD</Txt>
      {!me ? (
        <Empty title="Sign in to share" action="Sign in" onAction={() => chain.wallet.login?.()} />
      ) : squads.status === 'error' ? (
        <ErrorLine msg="Squads are offline right now." onRetry={squads.reload} />
      ) : !list ? (
        <SkeletonRows n={2} square />
      ) : !list.length ? (
        <Empty title="Join a squad to share" action="Find a squad" onAction={() => { onClose(); router.push('/squads/discover' as Href); }} />
      ) : (
        <View style={{ backgroundColor: '#1B1B21', borderRadius: 20, overflow: 'hidden' }}>
          {list.map((s, i) => (
            <View key={s.key.toBase58()} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: '#26262E' }}>
              <Image source={crestSrc(s.crest)} style={{ width: 34, height: 34 }} contentFit="contain" />
              <Txt v="label" lines={1} style={{ flex: 1, minWidth: 0 }}>{s.name}</Txt>
              {CHANNELS.map((c) => {
                const k = `${s.key.toBase58()}:${c.id}`;
                const live = metaOf(mt, s.key, c.id)?.state === 'live';
                return (
                  <Pressable key={c.id} onPress={() => send(s.key, c.id, s.name)} disabled={!!busy} accessibilityRole="button"
                    accessibilityLabel={`Send to ${s.name} #${c.name}${live ? '' : ', not open'}`}
                    style={({ pressed }) => ({ height: 44, minWidth: 76, paddingHorizontal: 10, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: live ? (pressed ? '#3A3360' : '#2E2750') : '#22222A', opacity: busy && busy !== k ? 0.5 : 1 })}>
                    <Txt v="small" color={live ? C.ink : C.dim} style={{ ...FONT.semi, fontSize: 13 }}>{busy === k ? 'Sending…' : `#${c.name}`}</Txt>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      )}
      {err ? <ErrorLine msg={err} /> : null}
      <Txt v="small" style={{ textAlign: 'center', marginTop: 10, fontSize: 12 }}>Entry = live price when sent</Txt>
    </View>
  );
}

function Empty({ title, action, onAction }: { title: string; action: string; onAction: () => void }) {
  return (
    <View style={{ backgroundColor: '#1B1B21', borderRadius: 20, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Txt v="label" style={{ flex: 1 }}>{title}</Txt>
      <Pressable onPress={onAction} accessibilityRole="button" style={({ pressed }) => ({ height: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: C.brand, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.96 : 1 }] })}>
        <Txt v="label" color={C.onBrand}>{action}</Txt>
      </Pressable>
    </View>
  );
}

/* ---------- call a trade from a chat's 📎 sheet ---------- */
const MAJORS = ['SOL-PERP', 'BTC-PERP', 'ETH-PERP'];
const SIZES = [10, 50, 100, 500];

export function TradeCallSheet({ open, onClose, onPost }: { open: boolean; onClose: () => void; /** Sends the card body into the chat; throws a short error. */ onPost: (body: string) => Promise<void> }) {
  return <Sheet open={open} onClose={onClose}>{open ? <CallBody onPost={onPost} onClose={onClose} /> : null}</Sheet>;
}

function CallBody({ onPost, onClose }: { onPost: (body: string) => Promise<void>; onClose: () => void }) {
  const { cat, error: catErr, reload } = useCatalog();
  const perps = useMemo(() => cat?.perps ?? PERPS, [cat]);
  const [q, setQ] = useState('');
  const [id, setId] = useState('SOL-PERP');
  const m = perps.find((x) => x.id === id) ?? PERPS[0];
  const [side, setSide] = useState<'long' | 'short'>('long');
  const steps = useMemo(() => levSteps(m.maxLev), [m.maxLev]);
  const [lev, setLev] = useState(5);
  useEffect(() => { if (!steps.includes(lev)) setLev([...steps].reverse().find((x) => x <= 5) ?? steps[0]); }, [steps]); // eslint-disable-line react-hooks/exhaustive-deps
  const [size, setSize] = useState<number | undefined>(10);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string>();
  const px = usePrices([m.mint], 4000).prices[m.mint];

  // quick picks: the three majors, then the most traded order-book perps (one per ticker)
  const quick = useMemo(() => {
    const seen = new Set(['SOL', 'BTC', 'ETH']);
    const pop: Market[] = [];
    for (const x of perps) {
      if (MAJORS.includes(x.id) || !x.venueSym || seen.has(x.venueSym)) continue;
      seen.add(x.venueSym); pop.push(x);
      if (pop.length >= 5) break;
    }
    return [...MAJORS.map((k) => perps.find((x) => x.id === k)).filter((x): x is Market => !!x), ...pop];
  }, [perps]);
  const hits = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    return perps.filter((x) => x.symbol.toLowerCase().includes(t) || x.name.toLowerCase().includes(t) || (x.venueSym ?? '').toLowerCase().includes(t)).slice(0, 8);
  }, [q, perps]);
  const shown = q.trim() ? hits : quick;
  const pick = (x: Market) => { Haptics.selectionAsync(); setId(x.id); setErr(undefined); };

  const post = async () => {
    if (busy) return;
    if (!px || !isFresh(px)) { setErr('Waiting for a live price'); return; }
    const c: TradeCard = { market: m.id, side, lev, entry: px.usdPrice, size };
    let body: string;
    try { body = tradeCardBody(c); } catch (e) { setErr((e as Error).message); return; }
    setBusy(true); setErr(undefined);
    try { await onPost(body); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); onClose(); } catch (e) { setErr(shortErr(e)); } finally { setBusy(false); }
  };
  const col = side === 'long' ? C.up : C.down;

  return (
    <View>
      <CallHead m={m} side={side} lev={lev} size={size} now={px?.usdPrice} />
      <View style={{ marginTop: 14 }}><SearchBar value={q} onChange={setQ} placeholder="Search markets" /></View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
        {shown.map((x) => {
          const on = x.id === m.id;
          return (
            <Pressable key={x.id} onPress={() => pick(x)} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${shownSym(x)} perp`}
              style={({ pressed }) => ({ height: 44, flexDirection: 'row', alignItems: 'center', gap: 7, paddingLeft: 6, paddingRight: 12, borderRadius: 22, backgroundColor: on ? C.ink : '#1F1F26', transform: [{ scale: pressed ? 0.95 : 1 }] })}>
              <MarketLogo m={x} size={28} />
              <Txt v="label" color={on ? '#000' : C.ink} style={{ fontSize: 14 }}>{shownSym(x)}</Txt>
            </Pressable>
          );
        })}
        {q.trim() && !hits.length ? <Txt v="small" style={{ paddingVertical: 12 }}>{cat ? 'No perp by that name' : 'Loading markets…'}</Txt> : null}
      </View>
      {catErr && !cat ? <ErrorLine msg="Only SOL, BTC and ETH right now." onRetry={reload} /> : null}

      <View style={{ flexDirection: 'row', backgroundColor: '#1B1B21', borderRadius: 16, padding: 3, gap: 3, marginTop: 14 }}>
        {(['long', 'short'] as const).map((sd) => {
          const on = side === sd;
          return (
            <Pressable key={sd} onPress={() => { Haptics.selectionAsync(); setSide(sd); }} accessibilityRole="button" accessibilityState={{ selected: on }}
              style={{ flex: 1, height: 44, borderRadius: 13, backgroundColor: on ? (sd === 'long' ? C.up : C.down) : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
              <Txt v="label" color={on ? (sd === 'long' ? '#04120A' : '#fff') : C.muted}>{sd === 'long' ? 'Long' : 'Short'}</Txt>
            </Pressable>
          );
        })}
      </View>
      <Chips label="Leverage" items={steps.map((x) => ({ k: x, t: `${x}×` }))} value={lev} onChange={(x) => setLev(x as number)} />
      <Chips label="Size (optional)" items={[{ k: 0, t: 'None' }, ...SIZES.map((x) => ({ k: x, t: `$${x}` }))]} value={size ?? 0} onChange={(x) => setSize(x ? (x as number) : undefined)} />

      {err ? <ErrorLine msg={err} /> : null}
      <View style={{ flexDirection: 'row', marginTop: 14 }}>
        <BarBtn title={busy ? 'Posting…' : `Post · ${cardTitle({ side, lev }, shownSym(m))}`} bg={px ? col : '#2A2A31'} fg={px ? (side === 'long' ? '#04120A' : '#fff') : C.muted} h={54} onPress={post} disabled={busy || !px} />
      </View>
    </View>
  );
}

function Chips({ label, items, value, onChange }: { label: string; items: { k: number; t: string }[]; value: number; onChange: (k: number) => void }) {
  return (
    <>
      <Txt v="small" style={{ marginTop: 12, fontSize: 12.5 }}>{label}</Txt>
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
        {items.map((x) => {
          const on = value === x.k;
          return (
            <Pressable key={x.k} onPress={() => { Haptics.selectionAsync(); onChange(x.k); }} accessibilityRole="button" accessibilityState={{ selected: on }}
              style={({ pressed }) => ({ flex: 1, minWidth: 0, height: 44, borderRadius: 12, backgroundColor: on ? C.ink : '#1F1F26', alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.95 : 1 }] })}>
              <Txt v="label" color={on ? '#000' : C.ink} lines={1} style={{ fontSize: 13.5 }}>{x.t}</Txt>
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

/** A round Share button for an order form: sends the form's current setup (side, leverage, amount) to a squad. */
export function ShareSetupBtn({ m, side, lev, size }: { m: ShareMarket; side: 'long' | 'short'; lev: number; size?: number }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable onPress={() => { Haptics.selectionAsync(); setOpen(true); }} accessibilityRole="button" accessibilityLabel="Share this setup to a squad"
        style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, backgroundColor: pressed ? '#2A2A33' : '#1F1F26', alignItems: 'center', justifyContent: 'center' })}>
        <ShareIcon size={17} color={C.ink} />
      </Pressable>
      <ShareTradeSheet open={open} onClose={() => setOpen(false)} m={m} side={side} lev={lev} size={size} />
    </>
  );
}

/** Holds a sheet that is rendered inside a tappable row: on web, taps inside a modal bubble up the React tree to the
 *  row (portals keep React parents), so this stops them here. Takes no space in the row. */
export function NoBubble({ children }: { children: ReactNode }) {
  const stop = { onClick: (e: { stopPropagation: () => void }) => e.stopPropagation() } as object;
  return <View pointerEvents="box-none" style={{ position: 'absolute', width: 0, height: 0 }} {...stop}>{children}</View>;
}
