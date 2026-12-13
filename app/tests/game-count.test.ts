// One game count everywhere: the landing's GAME_COUNT (landing/src/facts.ts, used by the hero, rail, download, press
// pages) and its static meta tags must match the app's catalog, which the Play tab, Games and the Terms read directly.
// Run: node --test --experimental-strip-types tests/game-count.test.ts
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { GAMES } from '../src/games/catalog.ts';
import { GAME_COUNT } from '../../landing/src/facts.ts';

test('the landing states the same game count as the catalog', () => {
  assert.equal(GAME_COUNT, GAMES.length);
});

test("the landing's static meta tags use that count and no stale one", () => {
  const html = readFileSync(new URL('../../landing/index.html', import.meta.url), 'utf8');
  assert.ok(html.includes(`${GAMES.length} games`), `index.html should say ${GAMES.length} games`);
  assert.ok(!/\b1[45]\d\+? games/.test(html.replaceAll(`${GAMES.length} games`, '')), 'index.html carries another game count');
});
