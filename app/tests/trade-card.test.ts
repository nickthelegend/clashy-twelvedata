// The trade card a chat message carries (src/chain/trade-card.ts): round trips, the 120-byte squad channel limit with
// a reply link in front, the copy/fade links the card's buttons open, and malformed bodies that must stay plain text.
// Run: node --test --experimental-strip-types tests/trade-card.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CHANNEL_BYTES, TRADE_CARD_TAG, bytesOf, cardPreview, cardProblem, cardTitle, copyHref, movePct, symbolOfId, tradeCardBody, tradeCardOf, type TradeCard,
} from '../src/chain/trade-card.ts';

const PUMP_MINT = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';
const WALLET = '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU';
const cards: TradeCard[] = [
  { market: 'SOL-PERP', side: 'long', lev: 5, entry: 182.43, size: 10 },
  { market: 'BTC-PERP', side: 'short', lev: 100, entry: 64384.48 },
  { market: 'phoenix-SOL', side: 'short', lev: 20, entry: 181.9931, size: 1250.5 },
  { market: 'pacifica-kBONK', side: 'long', lev: 3, entry: 0.0216, size: 0.01 },
  { market: PUMP_MINT, side: 'long', lev: 1, entry: 0.000000216789, size: 999999.99 },
];

test('cards round-trip and fit a squad channel message with a reply link', () => {
  for (const c of cards) {
    const body = tradeCardBody(c);
    assert.ok(body.startsWith(TRADE_CARD_TAG));
    const back = tradeCardOf(body);
    assert.ok(back, body);
    assert.equal(back.market, c.market);
    assert.equal(back.side, c.side);
    assert.equal(back.lev, c.lev);
    assert.ok(Math.abs(back.entry / c.entry - 1) < 1e-5, `${back.entry} vs ${c.entry}`);
    assert.equal(back.size, c.size === undefined ? undefined : Math.round(c.size * 100) / 100);
    // the longest reply prefix a channel can produce: "⁣re:<id up to 10 digits>⁣"
    const withReply = `⁣re:4294967295⁣${body}`;
    assert.ok(bytesOf(withReply) <= CHANNEL_BYTES, `${bytesOf(withReply)} bytes: ${body}`);
  }
});

test('a size with more than cents is rounded to cents', () => {
  assert.equal(tradeCardOf(tradeCardBody({ market: 'SOL-PERP', side: 'long', lev: 2, entry: 1, size: 10.456 }))?.size, 10.46);
});

test('invalid cards are refused with a short reason before sending', () => {
  assert.equal(cardProblem({ market: '', side: 'long', lev: 5, entry: 1 }), 'Pick a market');
  assert.equal(cardProblem({ market: 'SOL PERP', side: 'long', lev: 5, entry: 1 }), 'Pick a market');
  assert.equal(cardProblem({ market: 'SOL|PERP', side: 'long', lev: 5, entry: 1 }), 'Pick a market');
  assert.equal(cardProblem({ market: 'SOL-PERP', side: 'long', lev: 0, entry: 1 }), 'Leverage is 1 to 250x');
  assert.equal(cardProblem({ market: 'SOL-PERP', side: 'long', lev: 2.5, entry: 1 }), 'Leverage is 1 to 250x');
  assert.equal(cardProblem({ market: 'SOL-PERP', side: 'long', lev: 5, entry: 0 }), 'Waiting for a live price');
  assert.equal(cardProblem({ market: 'SOL-PERP', side: 'long', lev: 5, entry: Number.NaN }), 'Waiting for a live price');
  assert.equal(cardProblem({ market: 'SOL-PERP', side: 'long', lev: 5, entry: 1, size: 0 }), 'Size is $0.01 to $1M');
  assert.throws(() => tradeCardBody({ market: 'SOL-PERP', side: 'long', lev: 5, entry: -1 }), /live price/);
});

test('malformed or foreign bodies decode to null and never throw', () => {
  const bad = [
    undefined, null, '', 'gm', 'tc:SOL-PERP|L5@1', '⁣stk:clashy/07', '⁣re:4⁣hi',
    '⁣tc:', '⁣tc:SOL-PERP', '⁣tc:SOL-PERP|', '⁣tc:SOL-PERP|X5@1', '⁣tc:SOL-PERP|L0@1', '⁣tc:SOL-PERP|L999@1',
    '⁣tc:SOL-PERP|L5@0', '⁣tc:SOL-PERP|L5@-1', '⁣tc:SOL-PERP|L5@1-2', '⁣tc:SOL-PERP|L5@abc', '⁣tc:SOL-PERP|L5@1$0',
    '⁣tc:SOL-PERP|L5@1$-3', '⁣tc:SOL-PERP|L5@1$1e9', '⁣tc:SOL-PERP|L5@1 trailing words', '⁣tc:SOL PERP|L5@1',
    `⁣tc:${'A'.repeat(49)}|L5@1`, `⁣tc:SOL-PERP|L5@1${'0'.repeat(300)}`, '⁣tc:SOL-PERP|L5@Infinity',
  ];
  for (const b of bad) assert.equal(tradeCardOf(b as string), null, String(b));
});

test('display helpers', () => {
  assert.equal(symbolOfId('SOL-PERP'), 'SOL');
  assert.equal(symbolOfId('phoenix-SOL'), 'SOL');
  assert.equal(symbolOfId('pacifica-kBONK'), 'kBONK');
  assert.equal(symbolOfId(PUMP_MINT), 'DezX…B263');
  assert.equal(cardTitle({ side: 'long', lev: 5 }, 'SOL'), 'Long SOL 5×');
  assert.equal(cardTitle({ side: 'short', lev: 20 }, 'BTC'), 'Short BTC 20×');
  assert.equal(cardTitle({ side: 'long', lev: 1 }, 'BONK'), 'Buy BONK');
  assert.equal(cardPreview(cards[0]), '📈 Long SOL 5×');
  assert.equal(cardPreview(cards[1]), '📉 Short BTC 100×');
});

test('P&L since the call: leverage and side, nothing without a price', () => {
  assert.equal(movePct({ side: 'long', lev: 5, entry: 100 }, 102), 10.000000000000009);
  assert.ok(Math.abs(movePct({ side: 'short', lev: 10, entry: 100 }, 99)! - 10) < 1e-9);
  assert.ok(Math.abs(movePct({ side: 'long', lev: 1, entry: 100 }, 90)! + 10) < 1e-9);
  assert.equal(movePct({ side: 'long', lev: 5, entry: 100 }, undefined), undefined);
  assert.equal(movePct({ side: 'long', lev: 5, entry: 100 }, 0), undefined);
});

test('copy and fade links prefill the terminal', () => {
  const c = cards[0];
  assert.equal(copyHref(c, { name: 'ben', wallet: WALLET }), `/practice/SOL-PERP?copy=long&lev=5&amt=10&who=ben&by=${WALLET}&at=182.43`);
  assert.equal(copyHref(c, { name: 'ben', wallet: WALLET }, true), `/practice/SOL-PERP?copy=short&lev=5&amt=10&who=ben&by=${WALLET}&at=182.43&fade=1`);
  // no size, odd names, a wallet that isn't one
  assert.equal(copyHref(cards[1], { name: 'a&b c', wallet: 'not-a-wallet' }), '/practice/BTC-PERP?copy=short&lev=100&who=a%26b%20c&at=64384.5');
});
