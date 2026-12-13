// Live tests against the real running server and the real Twelve Data API (no mocks).
// Needs the server on $BASE (default http://localhost:8787).
import { test } from 'node:test';
import assert from 'node:assert/strict';
const BASE = process.env.BASE || 'http://localhost:8787';
const j = async (p, init) => { const r = await fetch(BASE + p, init); return { status: r.status, body: await r.json() }; };

test('candles come back sorted, UTC, with final flags', async () => {
  const { status, body } = await j('/api/v1/candles?symbol=BTC/USD&interval=1min&limit=50');
  assert.equal(status, 200);
  assert.equal(body.timezone, 'UTC');
  assert.ok(body.candles.length > 10);
  for (let i = 1; i < body.candles.length; i++) assert.ok(body.candles[i].t > body.candles[i - 1].t);
  const closed = body.candles.filter((c) => c.t + 60 <= Date.now() / 1000 - 70);
  assert.ok(closed.every((c) => c.final), 'bars closed for over a minute are the provider candle');
});

test('range query returns exactly the bars in range', async () => {
  const all = (await j('/api/v1/candles?symbol=BTC/USD&interval=1min&limit=30')).body.candles;
  const a = all[5].t, b = all[15].t;
  const { body } = await j(`/api/v1/candles?symbol=BTC/USD&interval=1min&start=${a}&end=${b}`);
  assert.equal(body.candles.length, 11);
  assert.equal(body.candles[0].t, a);
});

test('bad input fails loudly', async () => {
  assert.equal((await j('/api/v1/candles?symbol=NOPE&interval=1min')).status, 404);
  assert.equal((await j('/api/v1/candles?symbol=BTC/USD&interval=7min')).status, 400);
});

test('MCP tools/list and get_candles', async () => {
  const init = await j('/mcp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } } }) });
  assert.equal(init.body.result.serverInfo.name, 'clashy-live');
  const list = await j('/mcp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }) });
  assert.deepEqual(list.body.result.tools.map((t) => t.name), ['list_instruments', 'get_candles', 'get_quote', 'get_feed_status']);
  const call = await j('/mcp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'get_candles', arguments: { symbol: 'BTC/USD', limit: 5 } } }) });
  assert.equal(call.body.result.isError, false);
  assert.equal(call.body.result.structuredContent.candles.length, 5);
});

test('API is read-only', async () => {
  const r = await fetch(BASE + '/api/v1/candles', { method: 'POST' });
  assert.equal(r.status, 405);
});
