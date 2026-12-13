// Candle store: the single source of truth for both the chart and the agent API.
//
// Bars are keyed by series (symbol + interval) and sorted by open time `t` (unix seconds, UTC).
// A bar is either
//   final: true   -> copied verbatim from Twelve Data's REST time_series (the provider's candle)
//   final: false  -> the forming bar, built from live ticks and/or the provider's partial bar
// Ticks never produce a final bar. A bar only becomes final when REST returns it after its
// interval has closed (see reconcile()).

export const INTERVALS = {
  '1min': 60, '5min': 300, '15min': 900, '30min': 1800,
  '1h': 3600, '4h': 14400, '1day': 86400,
};

const EPS = 1e-9;

export class Series {
  constructor(symbol, interval) {
    this.symbol = symbol;
    this.interval = interval;
    this.sec = INTERVALS[interval];
    this.bars = [];            // sorted ascending by t
    this.oldestLoaded = null;  // t of oldest bar we hold
    this.reachedStart = false; // provider returned fewer bars than asked -> no older history
    this.lastReconcileAt = 0;  // ms
    this.lastReconcileOk = null;
    this.corrections = [];     // newest first, capped
    this.ticksApplied = 0;
    this.finalizedByRest = 0;
    this.gapsFilled = 0;
    this.listeners = new Set();
  }

  key() { return `${this.symbol}|${this.interval}`; }

  indexOf(t) {
    let lo = 0, hi = this.bars.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const v = this.bars[mid].t;
      if (v === t) return mid;
      if (v < t) lo = mid + 1; else hi = mid - 1;
    }
    return -(lo + 1);
  }

  last() { return this.bars[this.bars.length - 1] || null; }

  upsert(bar) {
    const i = this.indexOf(bar.t);
    if (i >= 0) { this.bars[i] = bar; return; }
    this.bars.splice(-(i + 1), 0, bar);
  }

  // Merge REST history (ascending). Bars whose interval has closed become final.
  // Returns { finalized: Bar[], corrections: Correction[], forming: Bar|null, inserted: number }
  mergeRest(restBars, nowSec) {
    const finalized = [];
    const corrections = [];
    let forming = null;
    let inserted = 0;
    for (const r of restBars) {
      const closed = r.t + this.sec <= nowSec;
      const i = this.indexOf(r.t);
      const ex = i >= 0 ? this.bars[i] : null;
      if (closed) {
        const bar = { ...r, final: true, source: 'rest' };
        if (ex && !ex.final) {
          const diff = diffBar(ex, bar);
          if (diff) corrections.push({ t: r.t, at: Date.now(), was: pick(ex), now: pick(bar), fields: diff });
          this.finalizedByRest++;
          finalized.push(bar);
        } else if (!ex) {
          inserted++;
          finalized.push(bar);
        } else if (ex.final && diffBar(ex, bar)) {
          // Provider revised an already-final bar: take the provider's value and record it.
          corrections.push({ t: r.t, at: Date.now(), was: pick(ex), now: pick(bar), fields: diffBar(ex, bar), revision: true });
          finalized.push(bar);
        }
        this.upsert(bar);
      } else {
        // The provider's still-forming bar: its open/high/low so far are authoritative;
        // ticks we saw after the provider's snapshot may extend high/low and move close.
        let bar;
        if (ex && !ex.final && ex.lastTickMs && ex.lastTickMs > (r.asOfMs || 0)) {
          bar = {
            t: r.t, open: r.open,
            high: Math.max(r.high, ex.high), low: Math.min(r.low, ex.low),
            close: ex.close, volume: r.volume ?? null,
            final: false, source: 'rest+ticks', lastTickMs: ex.lastTickMs,
          };
        } else {
          bar = { ...r, final: false, source: 'rest' };
        }
        this.upsert(bar);
        forming = bar;
      }
    }
    if (corrections.length) {
      this.corrections = [...corrections.reverse(), ...this.corrections].slice(0, 50);
    }
    if (this.bars.length) this.oldestLoaded = this.bars[0].t;
    return { finalized, corrections, forming, inserted };
  }

  // Apply one live trade/price tick. Returns the (provisional) bar it touched, or null when the
  // tick belongs to an already-final bar (late tick) or we have no anchor yet.
  applyTick(price, tsSec, receivedMs) {
    const lastBar = this.last();
    if (!lastBar) return null; // need REST history first, to anchor bucket boundaries
    if (tsSec < lastBar.t) return null;
    // Buckets are anchored on the provider's own bar starts, so we never invent an alignment.
    const n = Math.floor((tsSec - lastBar.t) / this.sec);
    const t = lastBar.t + n * this.sec;
    this.ticksApplied++;
    if (n === 0) {
      if (lastBar.final) return null;
      const bar = {
        ...lastBar,
        high: Math.max(lastBar.high, price),
        low: Math.min(lastBar.low, price),
        close: price,
        source: lastBar.source === 'rest' ? 'rest+ticks' : lastBar.source,
        lastTickMs: receivedMs,
      };
      this.bars[this.bars.length - 1] = bar;
      return bar;
    }
    // A new bucket opened. The previous bar stays provisional until REST confirms it.
    const bar = {
      t, open: price, high: price, low: price, close: price, volume: null,
      final: false, source: 'ticks', lastTickMs: receivedMs,
    };
    this.bars.push(bar);
    // n > 1 means whole buckets passed without a tick or REST bar: ask REST to fill them now.
    if (n > 1) this.gapPending = true;
    return bar;
  }

  // Bars in [from, to] (inclusive, unix seconds), newest `limit` of them.
  slice({ from = null, to = null, limit = 500 } = {}) {
    let lo = 0, hi = this.bars.length;
    if (from != null) { const i = this.indexOf(from); lo = i >= 0 ? i : -(i + 1); }
    if (to != null) { const i = this.indexOf(to); hi = i >= 0 ? i + 1 : -(i + 1); }
    const out = this.bars.slice(lo, hi);
    return out.length > limit ? out.slice(out.length - limit) : out;
  }

  provisionalCount() { let n = 0; for (const b of this.bars) if (!b.final) n++; return n; }
}

export function publicBar(b) {
  return {
    t: b.t,
    time: new Date(b.t * 1000).toISOString(),
    open: b.open, high: b.high, low: b.low, close: b.close,
    volume: b.volume ?? null,
    final: b.final,
    source: b.source,
  };
}

function pick(b) { return { open: b.open, high: b.high, low: b.low, close: b.close }; }

function diffBar(a, b) {
  const out = [];
  for (const k of ['open', 'high', 'low', 'close']) {
    if (Math.abs(a[k] - b[k]) > EPS * Math.max(1, Math.abs(b[k]))) out.push(k);
  }
  return out.length ? out : null;
}

export class Store {
  constructor() { this.series = new Map(); }
  get(symbol, interval) {
    const k = `${symbol}|${interval}`;
    let s = this.series.get(k);
    if (!s) { s = new Series(symbol, interval); this.series.set(k, s); }
    return s;
  }
  peek(symbol, interval) { return this.series.get(`${symbol}|${interval}`) || null; }
  forSymbol(symbol) { return [...this.series.values()].filter((s) => s.symbol === symbol); }
}
