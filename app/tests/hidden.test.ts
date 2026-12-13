// Test data kept off public lists (src/data/hidden.ts): the e2e drivers' squads and accounts are hidden, real-looking
// names are not. Nothing on chain is changed; the app just doesn't list them.
// Run: node --test --experimental-strip-types tests/hidden.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as ns from '../src/data/hidden.ts';

const H = ((ns as { default?: typeof ns }).default ?? ns) as typeof ns;

test('script squads are hidden, including the squad-war pairs and new e2e- runs', () => {
  for (const n of ['w3ah7afdg', 'w3bh7afdg', 'e2e-war-a-x1y2z3', 'moon-pack-c7', 'night-owls-4d5oe', 'flame-mwr8e6a1', 'sq1izal', 'chat870719', 'probe-46ghm']) {
    assert.ok(H.isTestSquadName(n), n);
  }
  assert.ok(H.isTestSquadName(`${H.E2E_SQUAD_PREFIX}war-b-abc123`));
  for (const n of ['moon', 'night owls', 'w3', 'degen-desk', 'solana-squad', 'flame-ops']) assert.ok(!H.isTestSquadName(n), n);
});

test('script accounts are hidden, human handles are not', () => {
  for (const n of ['m_2onpc1fwzu', 'ana_8p9wj', 'ben_8p9wj', 'dvbram4jn', 't_hwzacjig7r', 'clashqa1', 'e2e_ana']) assert.ok(H.isTestName(n), n);
  for (const n of ['nick', 'anastasia', 'ben_solana_fan', 'benny']) assert.ok(!H.isTestName(n), n);
  // the clip's cast (scripts/clips/record.mts) has human handles on camera and is still kept off public boards
  for (const [a, b] of H.CLIP_CAST) { assert.ok(H.isTestName(a), a); assert.ok(H.isTestName(b), b); }
});
