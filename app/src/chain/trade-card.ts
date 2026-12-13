// A trade card in a chat: someone calls a trade (market, side, leverage, the live price when they called it and,
// optionally, a size) and everyone in the chat can Copy it or Fade it from the card. It travels as an ordinary message
// body, like stickers and replies (src/stickers), so it fits an on-chain squad channel (120 bytes) and the DM server:
//
//   "⁣tc:SOL-PERP|L5@182.43$10"     invisible separator, tc:, market id | L or S, leverage @ entry price $ size
//
// A pump.fun mint (44 characters) still leaves room for a reply link in front. The caller is the message's author and
// the call time is the message's time, so neither is repeated here. Old clients show the token as text; nothing breaks.
// Pure TypeScript with no imports, so node --test can load it directly (tests/trade-card.test.ts).

export type TradeCard = {
  /** The Practice market id: SOL-PERP, phoenix-SOL, pacifica-kBONK, or a token mint. */
  market: string;
  side: 'long' | 'short';
  /** 1 for spot (a buy). */
  lev: number;
  /** The live price when the call was made. */
  entry: number;
  /** Optional suggested margin in USD. */
  size?: number;
};

export const TRADE_CARD_TAG = '⁣tc:';
/** On-chain squad channel messages are 120 bytes. */
export const CHANNEL_BYTES = 120;
export const MAX_LEV = 250;
const MAX_SIZE = 1_000_000;
/** Printable ASCII except space and the "|" that ends the id. */
const ID = /^[\x21-\x7b\x7d\x7e]{1,48}$/;
const CARD = /^⁣tc:([\x21-\x7b\x7d\x7e]{1,48})\|([LS])(\d{1,3})@([0-9.e+-]{1,16})(?:\$([0-9.]{1,12}))?$/;
const n6 = (n: number) => String(Number(n.toPrecision(6)));
const cents = (n: number) => String(Math.round(n * 100) / 100);

export const bytesOf = (s: string) => new TextEncoder().encode(s).length;

/** Why a card can't be sent, or null when it can. */
export function cardProblem(c: TradeCard): string | null {
  if (!ID.test(c.market)) return 'Pick a market';
  if (c.side !== 'long' && c.side !== 'short') return 'Pick Long or Short';
  if (!Number.isInteger(c.lev) || c.lev < 1 || c.lev > MAX_LEV) return `Leverage is 1 to ${MAX_LEV}x`;
  if (!(c.entry > 0) || !Number.isFinite(c.entry)) return 'Waiting for a live price';
  if (c.size !== undefined && (!(c.size >= 0.01) || c.size > MAX_SIZE)) return 'Size is $0.01 to $1M';
  return null;
}

/** The message body for a card. Throws a short, readable error when the card isn't valid. */
export function tradeCardBody(c: TradeCard): string {
  const bad = cardProblem(c);
  if (bad) throw new Error(bad);
  return `${TRADE_CARD_TAG}${c.market}|${c.side === 'long' ? 'L' : 'S'}${c.lev}@${n6(c.entry)}${c.size !== undefined ? `$${cents(c.size)}` : ''}`;
}

/** The card a message body carries (after any reply link is taken off), or null for anything else. Never throws. */
export function tradeCardOf(body: string | undefined | null): TradeCard | null {
  if (typeof body !== 'string' || !body.startsWith(TRADE_CARD_TAG) || body.length > 200) return null;
  const m = CARD.exec(body.trim());
  if (!m) return null;
  const lev = Number(m[3]), entry = Number(m[4]), size = m[5] !== undefined ? Number(m[5]) : undefined;
  const c: TradeCard = { market: m[1], side: m[2] === 'L' ? 'long' : 'short', lev, entry };
  if (size !== undefined) c.size = size;
  return cardProblem(c) ? null : c;
}
export const isTradeCardBody = (body: string | undefined | null) => !!body && body.startsWith(TRADE_CARD_TAG);

/** A short ticker for a market id before the market itself has loaded: SOL-PERP → SOL, phoenix-kBONK → kBONK. */
export function symbolOfId(id: string): string {
  const v = /^(?:phoenix|pacifica)-(.+)$/.exec(id);
  if (v) return v[1];
  if (/-PERP$/i.test(id)) return id.replace(/-PERP$/i, '').toUpperCase();
  return id.length > 12 ? `${id.slice(0, 4)}…${id.slice(-4)}` : id;
}

/** "Long SOL 5×", "Short BTC 20×", or "Buy BONK" for spot. */
export function cardTitle(c: Pick<TradeCard, 'side' | 'lev'>, sym: string): string {
  if (c.lev === 1 && c.side === 'long') return `Buy ${sym}`;
  return `${c.side === 'long' ? 'Long' : 'Short'} ${sym} ${c.lev}×`;
}

/** One line for chat lists, notifications and reply quotes. */
export const cardPreview = (c: TradeCard) => `${c.side === 'long' ? '📈' : '📉'} ${cardTitle(c, symbolOfId(c.market))}`;

/** The move since the call on the margin (before fees), in percent, at the live price. */
export const movePct = (c: Pick<TradeCard, 'side' | 'lev' | 'entry'>, now?: number) =>
  now === undefined || !(now > 0) ? undefined : (now / c.entry - 1) * (c.side === 'long' ? 1 : -1) * c.lev * 100;

/** Who called it, for the Practice terminal's copy banner. */
export type Caller = { name?: string; wallet?: string };
/** The Practice terminal, opened to copy (same side) or fade (the other side) a card. Spot can't be faded. */
export function copyHref(c: TradeCard, by: Caller, fade = false): string {
  const side = fade ? (c.side === 'long' ? 'short' : 'long') : c.side;
  const q = [`copy=${side}`, `lev=${c.lev}`];
  if (c.size !== undefined) q.push(`amt=${cents(c.size)}`);
  if (by.name) q.push(`who=${encodeURIComponent(by.name.slice(0, 32))}`);
  if (by.wallet && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(by.wallet)) q.push(`by=${by.wallet}`);
  q.push(`at=${n6(c.entry)}`);
  if (fade) q.push('fade=1');
  return `/practice/${encodeURIComponent(c.market)}?${q.join('&')}`;
}
