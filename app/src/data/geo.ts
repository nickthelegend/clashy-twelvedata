// MIT · Copyright (c) 2026 Nivesh Gajengi
// WHERE MONEY PLAY IS OFF: the one list. PENDING LAWYER REVIEW.
//
// Read by three places, so they can't disagree:
//   - the geo function on play.clashy.fun (app/api/geo.ts, GET /api/geo), which reads the country Vercel sees;
//   - the app (src/ui/money-gate.tsx), which switches money features off and keeps practice open;
//   - the mainnet relay (chain/scripts/geo-gate.ts), which refuses to sponsor money-opening instructions without a
//     fresh signed answer for a place this list allows.
//
// This is a business decision, not a legal opinion. Nothing here says what any country's law is. Each group says only
// why it is on the list today. Places that are not listed are not reviewed either: before a REAL_MONEY build ships, a
// lawyer goes through this whole file (docs/MAINNET.md, "Before real money"). Changing it changes all three places at
// the next deploy (Vercel for the function and the app, the VPS image for the relay).
//
// "real" = mainnet USDC stakes (escrow duels, Royales, squad wars, chests, game trades).
// "test" = the devnet showcase with test USDC, which has no value. Only the screening group applies there.

export const GEO_POLICY = { status: 'pending lawyer review', updated: '2026-12-10' } as const;

export type MoneyMode = 'real' | 'test';
type Group = { why: string; countries: string[]; regions?: string[]; modes: MoneyMode[] };

const EU = ['AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE'];

export const GROUPS: Group[] = [
  {
    why: 'Where the founders live. GROWTH-PLAN §2: no money mode and no money-mode marketing aimed here until counsel says otherwise.',
    countries: ['IN'], modes: ['real'],
  },
  {
    why: 'GROWTH-PLAN §2 flags PvP USDC stakes here as a regulatory question for counsel (US states and territories).',
    countries: ['US', 'PR', 'GU', 'VI', 'AS', 'MP', 'UM'], modes: ['real'],
  },
  {
    why: 'GROWTH-PLAN §2 flags the EU for counsel; the EEA follows the EU here until reviewed.',
    countries: [...EU, 'IS', 'LI', 'NO'], modes: ['real'],
  },
  {
    why: 'GROWTH-PLAN §2 flags the UAE for counsel.',
    countries: ['AE'], modes: ['real'],
  },
  {
    why: 'Screening: places and regions that US and EU service providers commonly restrict. Not reviewed; off for the devnet showcase too.',
    countries: ['CU', 'IR', 'KP', 'SY', 'RU', 'BY'],
    // ISO 3166-2: Crimea, Sevastopol, Donetsk, Luhansk
    regions: ['UA-43', 'UA-40', 'UA-14', 'UA-09'],
    modes: ['real', 'test'],
  },
];

/** A two-letter country code from a header, or null ("XX", empty, junk). */
export function normCountry(h: string | null | undefined): string | null {
  const c = (h ?? '').trim().toUpperCase();
  return /^[A-Z]{2}$/.test(c) && c !== 'XX' ? c : null;
}
/** A full ISO 3166-2 region ("UA-43") from the country and Vercel's region header ("43"), or null. */
export function normRegion(country: string | null, h: string | null | undefined): string | null {
  const r = (h ?? '').trim().toUpperCase();
  if (!country || !/^[A-Z0-9]{1,3}$/.test(r)) return null;
  return `${country}-${r}`;
}

export type Decision = { money: 'allowed' | 'blocked'; reason: string };

/** Whether money play of this kind is on for this place. Unknown place: real money off, the test showcase on. */
export function decide(country: string | null, region: string | null, mode: MoneyMode): Decision {
  if (!country) {
    return mode === 'real'
      ? { money: 'blocked', reason: "We couldn't tell which country you're connecting from, so money play stays off." }
      : { money: 'allowed', reason: "Location unknown · the devnet showcase uses test USDC only." };
  }
  const hit = GROUPS.find((g) => g.modes.includes(mode) && (g.countries.includes(country) || (!!region && !!g.regions?.includes(region))));
  if (hit) return { money: 'blocked', reason: `Clashy doesn't offer ${mode === 'real' ? 'money play' : 'on-chain play'} in your location (${region && hit.regions?.includes(region) ? region : country}) yet.` };
  return { money: 'allowed', reason: mode === 'real' ? 'Money play is on where you are.' : 'The devnet showcase is on where you are (test USDC, no value).' };
}

