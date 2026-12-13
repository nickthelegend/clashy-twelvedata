// MIT · Copyright (c) 2026 Nivesh Gajengi
// Growth item G6, the app's half: the one list (src/data/geo.ts), the geo function's answer (api/geo.ts, as Vercel
// calls it, from the x-vercel-ip-country headers) and what the app does with it (src/data/money-gate.ts): real money
// fails closed, the devnet test-USDC showcase fails open with a notice, and a stake needs the 18+ confirmation.
// Run: node --test --experimental-strip-types tests/money-gate.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GROUPS, decide, normCountry, normRegion } from '../src/data/geo.ts';
import { AGE_ATTEST, ageConfirmed, gateStatus, geoVerdict, readGeoAnswer, tokenFresh, type GeoAnswer } from '../src/data/money-gate.ts';
import { geoAnswer } from '../api/geo.ts';
import { verifyGeo } from '../api/geo-token.ts';

const SECRET = 'k'.repeat(40);
const T0 = Date.UTC(2026, 11, 10, 12);
const DEVNET = { mainnet: false, realMoney: false };
const MAINNET = { mainnet: true, realMoney: false };
const REAL = { mainnet: true, realMoney: true };
const ans = (x: Partial<GeoAnswer>): GeoAnswer => ({ country: 'BR', region: null, net: 'mainnet', money: 'allowed', reason: 'ok', token: 'g1.x.y', exp: T0 + 600_000, ...x });

test('the list: every code is a real-looking ISO code, no country is listed twice, and it is marked pending review', async () => {
  const { GEO_POLICY } = await import('../src/data/geo.ts');
  assert.equal(GEO_POLICY.status, 'pending lawyer review');
  const seen = new Set<string>();
  for (const g of GROUPS) {
    assert.ok(g.why.length > 20, 'each group says why it is listed');
    for (const c of g.countries) { assert.match(c, /^[A-Z]{2}$/); assert.ok(!seen.has(c), `${c} twice`); seen.add(c); }
    for (const r of g.regions ?? []) assert.match(r, /^[A-Z]{2}-[A-Z0-9]{1,3}$/);
  }
});

test('the list: real money is off in the places GROWTH-PLAN §2 names; the test showcase only in the screening group', () => {
  for (const c of ['IN', 'US', 'DE', 'FR', 'AE', 'NO']) assert.equal(decide(c, null, 'real').money, 'blocked', c);
  for (const c of ['IN', 'US', 'DE', 'AE']) assert.equal(decide(c, null, 'test').money, 'allowed', c);
  for (const c of ['KP', 'IR']) assert.equal(decide(c, null, 'test').money, 'blocked', c);
  assert.equal(decide('UA', 'UA-43', 'test').money, 'blocked');
  assert.equal(decide('UA', 'UA-30', 'real').money, 'allowed');
  assert.equal(decide('BR', 'BR-SP', 'real').money, 'allowed');
  // unknown place: real money off, the showcase on
  assert.equal(decide(null, null, 'real').money, 'blocked');
  assert.equal(decide(null, null, 'test').money, 'allowed');
});

test('headers: two-letter countries only; regions become ISO 3166-2', () => {
  assert.equal(normCountry(' in '), 'IN');
  for (const bad of [undefined, null, '', 'XX', 'IND', '1N']) assert.equal(normCountry(bad), null);
  assert.equal(normRegion('UA', '43'), 'UA-43');
  assert.equal(normRegion('US', 'ca'), 'US-CA');
  assert.equal(normRegion(null, '43'), null);
  assert.equal(normRegion('US', 'not a region'), null);
});

test('the geo function: blocked places get no token; allowed places get one the relay accepts; no secret = Setup required', () => {
  const india = geoAnswer({ 'x-vercel-ip-country': 'IN', 'x-vercel-ip-country-region': 'TG' }, '/api/geo', SECRET, T0);
  assert.deepEqual([india.country, india.region, india.net, india.money, india.token], ['IN', 'IN-TG', 'mainnet', 'blocked', null]);
  // the devnet showcase is open there, but still no real-money token
  const indiaDev = geoAnswer({ 'x-vercel-ip-country': 'IN' }, '/api/geo?net=devnet', SECRET, T0);
  assert.deepEqual([indiaDev.net, indiaDev.money, indiaDev.token], ['devnet', 'allowed', null]);
  const brazil = geoAnswer({ 'x-vercel-ip-country': 'BR', 'x-vercel-ip-country-region': 'SP' }, '/api/geo', SECRET, T0);
  assert.equal(brazil.money, 'allowed');
  assert.equal(verifyGeo(brazil.token!, SECRET, T0 + 1000).c, 'BR');
  const unset = geoAnswer({ 'x-vercel-ip-country': 'BR' }, '/api/geo', undefined, T0);
  assert.equal(unset.token, null);
  assert.match(unset.setup!, /^Setup required: CLASHY_GEO_SECRET/);
  const nowhere = geoAnswer({}, '/api/geo', SECRET, T0);
  assert.deepEqual([nowhere.country, nowhere.money, nowhere.token], [null, 'blocked', null]);
});

test('real money fails closed: no answer, a blocked answer or an unsigned answer all switch money off', () => {
  for (const build of [MAINNET, REAL]) {
    assert.equal(geoVerdict(null, build, 'the location check timed out').money, 'blocked');
    assert.match(geoVerdict(null, build, 'the location check timed out').reason, /timed out/);
    assert.equal(geoVerdict(ans({ money: 'blocked', reason: 'not here' }), build).money, 'blocked');
    const unsigned = geoVerdict(ans({ token: null, setup: 'Setup required: CLASHY_GEO_SECRET is not set, so money play is off' }), build);
    assert.equal(unsigned.money, 'blocked');
    assert.match(unsigned.reason, /^Setup required/);
    assert.equal(geoVerdict(ans({}), build).money, 'allowed');
  }
});

test('the devnet showcase fails open with a notice, but still honours a blocked answer', () => {
  const v = geoVerdict(null, DEVNET, 'unreachable');
  assert.equal(v.money, 'allowed');
  assert.match(v.notice!, /test USDC/);
  assert.equal(geoVerdict(ans({ net: 'devnet', token: null }), DEVNET).money, 'allowed', 'devnet needs no token');
  assert.equal(geoVerdict(ans({ net: 'devnet', money: 'blocked', reason: 'not here' }), DEVNET).money, 'blocked');
});

test('a stake needs the current 18+ confirmation; practice never reaches the gate', () => {
  const ok = geoVerdict(ans({}), REAL);
  assert.equal(gateStatus(null, null), 'checking');
  assert.equal(gateStatus(ok, null), 'age');
  assert.equal(gateStatus(ok, { version: 'age18-money-v0', at: T0 }), 'age', 'an older wording asks again');
  assert.equal(gateStatus(ok, { version: AGE_ATTEST.version, at: T0 }), 'ok');
  assert.equal(gateStatus(geoVerdict(ans({ money: 'blocked', reason: 'x' }), REAL), { version: AGE_ATTEST.version, at: T0 }), 'blocked', 'blocked beats confirmed');
  assert.equal(ageConfirmed(undefined), false);
  assert.match(AGE_ATTEST.text, /18 or older and allowed to play for money where I live/);
});

test('answers: junk is "no answer"; a token needs a minute left to be sent', () => {
  for (const junk of [null, 'x', {}, { money: 'maybe', reason: 'x' }, { money: 'allowed' }]) assert.equal(readGeoAnswer(junk), null);
  const a = readGeoAnswer({ country: 'BR', region: null, net: 'devnet', money: 'allowed', reason: 'ok', token: 7, exp: 'soon' })!;
  assert.deepEqual([a.net, a.token, a.exp], ['devnet', null, null]);
  assert.equal(tokenFresh(ans({ exp: T0 + 120_000 }), T0), true);
  assert.equal(tokenFresh(ans({ exp: T0 + 30_000 }), T0), false);
  assert.equal(tokenFresh(ans({ token: null }), T0), false);
});
