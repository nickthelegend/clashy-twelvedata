// What a war trade card may promise, mirrored from the round-5 program (chain/programs/clashy/src/lib.rs:
// execute_proposal, war_quorum, two_yes_voters, war_trades_close, war_book_ok). The squad screen shows "Passed · fire
// it" only when execute_proposal would accept the trade right now; otherwise it names the one thing still missing.
// No dependencies, so the tests can run it against the program's rules.

/** Mirrors constants.rs (round 5). */
export const WAR_LAST_CALL_SECS = 60;
export const WAR_EXECUTE_SECS = 120;
export const WAR_MAX_POSITIONS = 10;
/** MAX_CLAN_LEV: a side's open war exposure (size × leverage) may reach one full-size trade at 20×. */
export const WAR_MAX_EXPOSURE_X = 20;
const BPS = 10_000;

/** When a war stops taking trades: 60 s before the bell, or a quarter of the war when it is shorter than 4 minutes. */
export const warTradesClose = (endTs: number, duration: number) => endTs - Math.min(WAR_LAST_CALL_SECS, Math.floor(duration / 4));

/** A ticket majority: yes over half of all the USDC enlisted on the side (silence never passes a war trade). */
export const warQuorum = (yes: number, sideEnlisted: number) => yes * 2 > sideEnlisted;

export type WarTradeInput = {
  /** Unix seconds. */
  now: number;
  /** The proposal's deadline (the program pulls it to at most WAR_EXECUTE_SECS after the vote that passed it). */
  deadline: number;
  /** The war's bell and length, unix seconds / seconds. */
  endTs: number; duration: number;
  /** Ticket-weighted yes, and the USDC enlisted on the squad's side (WarPool.enlisted[side]). */
  yes: number; sideEnlisted: number;
  /** How many members hold a ticket on the side (WarPool.tickets[side]) and how many different ones voted yes. */
  sideHolders: number; yesVoters: number;
  /** The trade, and the side's war capital (War.chest_a / chest_b) it is sized on. */
  coin: number; dir: number; lev: number; sizeBps: number; capital: number;
  /** The squad's open positions (every one opened in this war). */
  open: { coin: number; side: number; lev: number; notional: number }[];
};

export type WarTradeState =
  /** Still collecting votes: `yesShare` of the side's tickets said yes, over half is needed. */
  | { kind: 'voting'; yesShare: number }
  /** The ticket majority is there but only one member said yes, and the side has two or more. */
  | { kind: 'needs-second' }
  /** execute_proposal would accept it now. */
  | { kind: 'ready' }
  /** Its window is over (unvoted, or passed and not fired within 120 s). */
  | { kind: 'expired' }
  /** The war's last call: no war trade from here to the bell. `secs` is how long that window is. */
  | { kind: 'last-call'; secs: number }
  /** The squad already holds the other direction on this coin. */
  | { kind: 'opposite' }
  /** Ten positions are open already, or this trade would take the side past one full-size 20× trade. */
  | { kind: 'cap'; why: 'positions' | 'exposure' };

/** The state of one war trade, in the order execute_proposal checks it. */
export function warTradeState(x: WarTradeInput): WarTradeState {
  if (x.now > x.deadline || x.now >= x.endTs) return { kind: 'expired' };
  const close = warTradesClose(x.endTs, x.duration);
  if (x.now >= close) return { kind: 'last-call', secs: x.endTs - close };
  if (!warQuorum(x.yes, x.sideEnlisted)) return { kind: 'voting', yesShare: x.sideEnlisted ? x.yes / x.sideEnlisted : 0 };
  if (x.open.length >= WAR_MAX_POSITIONS) return { kind: 'cap', why: 'positions' };
  if (x.open.some((p) => p.coin === x.coin && p.side !== x.dir)) return { kind: 'opposite' };
  const notional = Math.floor((x.capital * x.sizeBps) / BPS);
  const exposure = x.open.reduce((s, p) => s + p.notional * p.lev, notional * x.lev);
  if (exposure > x.capital * WAR_MAX_EXPOSURE_X) return { kind: 'cap', why: 'exposure' };
  if (x.sideHolders >= 2 && x.yesVoters < 2) return { kind: 'needs-second' };
  return { kind: 'ready' };
}

/** The card's one line for a state that isn't ready (null when it is). */
export function warTradeLine(s: WarTradeState): string | null {
  switch (s.kind) {
    case 'ready': return null;
    case 'voting': return `Backed by ${Math.round(s.yesShare * 100)}% of tickets · needs over 50%`;
    case 'needs-second': return 'Needs one more member’s yes · two members must back a war trade';
    case 'expired': return 'Expired · not fired in time';
    case 'last-call': return s.secs >= 60 ? 'Closed for the final minute · no war trades now' : `Closed for the last ${s.secs} s · no war trades now`;
    case 'opposite': return 'Blocked · the squad holds the other side of this coin';
    case 'cap': return s.why === 'positions' ? `Blocked · ${WAR_MAX_POSITIONS} trades already open` : 'Blocked · past one full-size 20× trade in all';
  }
}

/** Distinct wallets that voted yes on a proposal, from its Vote records. */
export const yesVoterCount = (votes: { voter: string; yes: boolean }[]) => new Set(votes.filter((v) => v.yes).map((v) => v.voter)).size;
