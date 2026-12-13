// The bell freeze (Dec 10). Once a round is settled, everything a game draws must show the prices it was settled on,
// not the live feed that keeps moving after it. The game screen takes a snapshot of every mark the moment an engine
// calls end() (or abandon()), and from then on hands the engine this frozen view of the feed: the same marks, the
// same price history cut at that moment. Tiles, ranks, charts and "ahead/behind" lines all read g.feed, so the board
// can no longer re-rank under a verdict that was already given. No dependencies, so the tests can run it.
import type { Feed, Mark, Tick } from '../feed';

export type Frozen = { at: number; marks: ReadonlyMap<string, Mark> };

/** A snapshot of every mark the feed holds right now (the settle moment). */
export function freezeNow(feed: Pick<Feed, 'snapshot'>, at = Date.now()): Frozen {
  return { at, marks: feed.snapshot() };
}

/** The feed as it stood at `fz.at`: marks and prices from the snapshot, history cut at that moment. A market the
 *  snapshot didn't hold falls back to its last tick at or before the moment, never to a later live price. */
export function frozenFeed(live: Feed, fz: Frozen): Feed {
  const lastBefore = (sym: string): Mark | undefined => {
    const h = live.since(sym, 0).filter((x: Tick) => x.t <= fz.at);
    const t = h[h.length - 1];
    return t ? { p: t.p, t: t.t } : undefined;
  };
  const mark = (sym: string) => fz.marks.get(sym) ?? lastBefore(sym);
  return {
    ...live,
    mark,
    price: (sym: string) => mark(sym)?.p,
    since: (sym: string, from = 0) => live.since(sym, from).filter((x: Tick) => x.t <= fz.at),
    snapshot: () => new Map(fz.marks),
  };
}
