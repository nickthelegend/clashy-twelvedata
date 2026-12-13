// Test data kept off public screens (Dec 10). Devnet is shared with the e2e drivers, the MagicBlock suite and the
// scripted demo runs, and what they leave behind stays on chain: squads, Royale lobbies, profiles, duels. Nothing here
// deletes or changes anything on chain (a squad-war run continues from its squads); the app just doesn't list them.
// One place for every rule: add a new driver's prefix here, and name new driver output so it matches one.
//
// A real player who picks one of these shapes is hidden too; none had on Dec 10. A player always still sees their
// own squad, duel or lobby.

/** Profile names made by scripts: t_, b_ and p_ on the local chain, the MagicBlock devnet suite's m_<10 chars of the
 *  wallet> (chain/tests/magicblock.test.ts), the Dec 9 scripted runs' v_<10>, the demo cast with a run suffix
 *  (ana_c7, ben_oardh, cy_4d5oe, bo_45e9b, nova_1kqr…), dvar…/dvbw… wallets, clashqa1, closer_…, and anything e2e_. */
export const TEST_NAMES: readonly RegExp[] = [
  /^(t|b|p)_/, /_tester$/, /^(m|v)_[a-z0-9_]{10}$/,
  /^(ana|ben|cy|dee|bo|nova|kit|kofi|mira)_[a-z0-9]{2,6}$/,
  /^dv[ab][rw][a-z0-9]{5}$/, /^clashqa\d*$/, /^closer_[a-z0-9]+$/, /^e2e_/,
];

/** Squad names made by scripts: moon-pack-c7, night-owls-4d5oe, flame-mwr8e6a1, sq1izal, chat870719, probe-46ghm,
 *  the squad-war driver's w3a…/w3b… pairs (chain/scripts/e2e-war.ts before Dec 10, e.g. w3ah7afdg), and every name
 *  starting e2e- (what that driver names new squads from Dec 10). */
export const TEST_SQUADS: readonly RegExp[] = [
  /^(moon-pack|night-owls)-[a-z0-9]+$/, /^(moon|flame|probe)-(?=[a-z]*\d)[a-z0-9]{4,}$/, /^sq\d[a-z0-9]+$/, /^chat\d{3,}$/,
  /^w3[ab][a-z0-9]{6}$/, /^e2e-/,
];

/** The marketing clip's two players (scripts/clips/record.mts): human handles on camera, a fresh pair per run (handles
 *  are unique on chain, so the recorder takes the first pair nobody holds). Hidden from public boards like the rest. */
export const CLIP_CAST: readonly (readonly [string, string])[] = [
  ['ana', 'ben'], ['anaya', 'bruno'], ['anika', 'bram'], ['ana_lee', 'ben_cole'], ['ana_m', 'ben_k'], ['ana_rose', 'ben_ito'],
];

/** The prefix the e2e drivers give the squads they create from Dec 10 (matches TEST_SQUADS). */
export const E2E_SQUAD_PREFIX = 'e2e-';

export const isTestName = (name?: string | null) => !!name && (TEST_NAMES.some((r) => r.test(name)) || CLIP_CAST.some((p) => p.includes(name)));
export const isTestSquadName = (name?: string | null) => !!name && TEST_SQUADS.some((r) => r.test(name));
