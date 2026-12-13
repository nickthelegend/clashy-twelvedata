// MIT · Copyright (c) 2026 Nivesh Gajengi
// Mainnet Lite, the app's half (src/chain/mainnet-lite.ts): the device test key keeps refusing mainnet, the screen asks
// for the right next step in order, and it states the no-pot rule plainly.
// Run: node --test --experimental-strip-types tests/mainnet-lite.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CONNECT, DEVICE_REFUSED, MAINNET_TRADER_RENT_SOL, NO_POT, REGISTER, SQUAD_NO_CHEST, clashLine, clock, deviceKeyAllowed, liteApi, liteStep, squadCallStep, voteMessage, type LiteClash, type LiteSquadCall } from '../src/chain/mainnet-lite.ts';

test('the device test key refuses every mainnet build and works on the local stack and devnet', () => {
  for (const net of ['mainnet', 'Mainnet', 'mainnet-beta', ' mainnet ']) assert.equal(deviceKeyAllowed(net), false, net);
  for (const net of [undefined, '', 'local', 'devnet', 'Solana devnet', 'Local MagicBlock stack']) assert.equal(deviceKeyAllowed(net), true, String(net));
});

test('the screen asks for a server, then a wallet, then a Phoenix trader, then margin', () => {
  const server = 'https://lite.example';
  assert.equal(liteStep({ server: '', cluster: null, wallet: null, trader: null }).key, 'setup');
  const connect = liteStep({ server, cluster: 'mainnet', wallet: null, trader: null });
  assert.equal(connect.key, 'connect');
  assert.equal(connect.title, CONNECT);
  const reg = liteStep({ server, cluster: 'mainnet', wallet: { kind: 'privy' }, trader: { registered: false } });
  assert.equal(reg.key, 'register');
  // chain/evidence/phoenix-register-check-dec12.json: the no-referral API onboards a non-whitelisted wallet, deposit-ready
  assert.match(reg.body, /onboarder co-signs.*No invite code needed/);
  // mainnet's Rent sysvar on Dec 12, 2026: 2,575 lamports per byte for a 1,520-byte trader account (+128 bytes of header)
  assert.equal(reg.title, 'Register your Phoenix trader (≈0.0042 SOL rent, paid by you)');
  assert.equal(reg.title, REGISTER);
  assert.equal(MAINNET_TRADER_RENT_SOL, (1520 + 128) * 2575 / 1e9);
  // the server's live figure for its own cluster wins over the fallback
  assert.equal(liteStep({ server, cluster: 'fork', wallet: { kind: 'privy' }, trader: { registered: false, rentSol: 0.01147008 } }).title,
    'Register your Phoenix trader (≈0.0115 SOL rent, paid by you)');
  assert.equal(liteStep({ server, cluster: 'mainnet', wallet: { kind: 'mwa' }, trader: { registered: true, collateralUsd: 0 } }).key, 'deposit');
  assert.equal(liteStep({ server, cluster: 'mainnet', wallet: { kind: 'mwa' }, trader: { registered: true, collateralUsd: 12.5 } }).key, 'ready');
});

test('a device test key is refused when the server trades mainnet, and allowed only against a local fork', () => {
  const step = liteStep({ server: 'http://127.0.0.1:18994', cluster: 'mainnet', wallet: { kind: 'device' }, trader: { registered: true, collateralUsd: 50 } });
  assert.equal(step.key, 'device');
  assert.equal(step.body, DEVICE_REFUSED);
  assert.equal(liteStep({ server: 'http://127.0.0.1:18994', cluster: null, wallet: { kind: 'device' }, trader: null }).key, 'device');
  assert.equal(liteStep({ server: 'http://127.0.0.1:18994', cluster: null, wallet: { kind: 'privy' }, trader: null }).key, 'offline');
  assert.equal(liteStep({ server: 'http://127.0.0.1:18994', cluster: 'fork', wallet: { kind: 'device' }, trader: { registered: true, collateralUsd: 50 } }).key, 'ready');
});

test('the no-pot rule is stated plainly', () => {
  assert.equal(NO_POT, 'No pot on mainnet yet: you keep your own position; the win is Elo and trophies.');
});

test('the clash line follows the clash from waiting to the result', () => {
  const me = 'Me1111111111111111111111111111111111111111', rival = 'Rv1111111111111111111111111111111111111111';
  const c: LiteClash = { id: 'abc123', market: 'SOL', usd: 10, windowSecs: 120, graceSecs: 120, startsAt: null, endsAt: null, seats: [{ wallet: me, side: 'long' }], result: null, receipts: [] };
  assert.match(clashLine(c, me, 1000), /Waiting for a rival\. Share the code abc123/);
  Object.assign(c, { startsAt: 1000, endsAt: 1120, seats: [{ wallet: me, side: 'long' }, { wallet: rival, side: 'short' }] });
  assert.equal(clashLine(c, me, 1010), 'Open your long leg: 110 s left in the window');
  c.seats[0].open = { signature: 'x', baseLots: '7' };
  assert.equal(clashLine(c, me, 1100), 'Holding your long: 20 s to the bell');
  assert.equal(clashLine(c, me, 1130), 'The bell rang: close your leg within 110 s');
  c.seats[0].close = { signature: 'y' };
  assert.equal(clashLine(c, me, 1130), "Closed. Your rival has no leg yet: if they don't trade by 1:50 from now, you win");
  c.seats[1].open = { signature: 'z', baseLots: '7' };
  assert.equal(clashLine(c, me, 1130), "Closed. Waiting for your rival's close");
  c.result = { state: 'scored', winner: rival, tie: false, why: 'Better % return', returns: [] };
  assert.equal(clashLine(c, me, 1200), 'Your rival wins: Better % return');
});

test('without a server the client fails loudly instead of pretending', async () => {
  await assert.rejects(liteApi('GET', '/lite/health', undefined, ''), /Setup required: EXPO_PUBLIC_CLASHY_LITE/);
});

test("a squad vote is the exact text the member's wallet signs, and the copy says there is no pooled chest", () => {
  const call = { squad: 'Sq', market: 'SOL', side: 'long' as const, usd: 10, members: ['Bb', 'Aa'], expires: 1_800_000_000 };
  assert.equal(voteMessage(call, 'yes'), ['Clashy squad call (Mainnet Lite)', 'squad: Sq', 'market: SOL', 'side: long', 'usd per member: 10',
    'members: Aa,Bb', 'expires: 2027-01-15T08:00:00.000Z', 'vote: yes'].join('\n'));
  assert.match(SQUAD_NO_CHEST, /No pooled chest on mainnet/);
  assert.equal(clock(296), '4:56');
  assert.equal(clock(-3), '0:00');
});

test('a squad copy asks each member for the next step: vote, their own order, close, receipt', () => {
  const me = 'Me1', a = 'Aa1', b = 'Bb1';
  const c: LiteSquadCall = { id: 'q1', squad: 'Sq', market: 'SOL', side: 'short', usd: 10, members: [me, a, b], expires: 2000, status: 'voting', createdAt: 1000,
    openUntil: 0, copyOpen: false, tally: { yes: 1, no: 0, members: 3 }, voted: [{ wallet: a, vote: 'yes' }], legs: {}, receipts: [], returns: [] };
  assert.deepEqual(squadCallStep(c, me, 1100), { line: '1 of 2 yes votes to copy', action: 'vote' });
  assert.deepEqual(squadCallStep(c, 'stranger', 1100), { line: 'You are not a member of this call', action: null });
  Object.assign(c, { status: 'passed', openUntil: 1400, copyOpen: true, tally: { yes: 2, no: 0, members: 3 } });
  assert.deepEqual(squadCallStep(c, me, 1104), { line: 'Passed · sign your own order (4:56 left)', action: 'open' });
  c.legs[me] = { open: { signature: 's', baseLots: '17', quoteLots: '9900000' } };
  assert.equal(squadCallStep(c, me, 1200).action, 'close');
  c.legs[me].close = { signature: 't' };
  c.returns = [{ wallet: me, returnBps: -99 }];
  assert.deepEqual(squadCallStep(c, me, 1300), { line: 'Closed · -0.99%', action: 'receipt' });
  c.receipts = [{ wallet: me, signature: 'r' }];
  assert.deepEqual(squadCallStep(c, me, 1300), { line: 'Closed · -0.99% · receipt saved', action: null });
  assert.equal(squadCallStep({ ...c, status: 'failed', tally: { yes: 1, no: 2, members: 3 } }, me, 1300).line, 'Not copied: 2 of 3 said no');
});
