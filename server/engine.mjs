// Engine: wires the REST client, the live feed and the candle store together.
// - history: REST time_series, cached in the store, paged backwards on demand
// - live: ticks update only the forming bar (final:false)
// - reconcile: shortly after each bar closes, REST is asked again and its candles replace ours
// - resync: after an upstream outage, the gap is backfilled from REST
import { Store, INTERVALS, publicBar } from './store.mjs';
import { fmtUtc } from './td.mjs';

const RECONCILE_DELAY_MS = Number(process.env.TD_RECONCILE_DELAY_MS || 2_500); // provider needs a moment to close the bar
const RECONCILE_RETRY_MS = 12_000;  // and once more, in case the first answer was still forming
const MAX_OUTPUT = 5000;

/** Regular trading hours by asset type (UTC), used until a /quote says otherwise. Holidays are not modelled. */
export function scheduleOpen(type, now = new Date()) {
  if (type === 'crypto') return true;
  const d = now.getUTCDay(), m = now.getUTCHours() * 60 + now.getUTCMinutes();
  if (type === 'forex' || type === 'commodity') return !(d === 6 || (d === 5 && m >= 22 * 60) || (d === 0 && m < 22 * 60));
  if (type === 'stock' || type === 'etf') return d >= 1 && d <= 5 && m >= 14 * 60 + 30 && m < 21 * 60;
  return null;
}

export class Engine {
  constructor({ td, feedFactory, instruments, log = console }) {
    this.td = td;
    this.log = log;
    this.instruments = instruments; // [{ symbol, name, type, logo }]
    this.store = new Store();
    this.loading = new Map(); // series key -> Promise
    this.subs = new Map();    // series key -> Set<fn(event)>
    this.events = [];         // recent integrity events, newest first
    this.feed = feedFactory({
      symbols: instruments.map((i) => i.symbol),
      onTick: (sym, price, ts, recv, via) => this.#onTick(sym, price, ts, recv, via),
      onResync: (info) => this.#onResync(info),
      // Twelve Data's own open/closed flag when a quote is cached, else regular hours: closed markets poll rarely
      isOpen: (sym) => this.quotes.get(sym)?.body?.is_market_open ?? scheduleOpen(this.instrument(sym)?.type),
    });
    this.reconcileTimer = null;
    this.quotes = new Map(); // symbol -> { at, body }
  }

  start() {
    this.feed.start();
    // Check every second whether any loaded series has a bar that just closed.
    this.reconcileTimer = setInterval(() => this.#reconcileDue(), 1000);
  }

  stop() { clearInterval(this.reconcileTimer); this.feed.stop(); }

  instrument(symbol) { return this.instruments.find((i) => i.symbol === symbol) || null; }

  // Make sure a series has at least its most recent page loaded.
  async ensure(symbol, interval) {
    if (!INTERVALS[interval]) throw httpError(400, `Unknown interval "${interval}". Use one of ${Object.keys(INTERVALS).join(', ')}`);
    if (!this.instrument(symbol)) throw httpError(404, `Unknown symbol "${symbol}". See /api/v1/instruments`);
    const s = this.store.get(symbol, interval);
    if (s.bars.length) return s;
    const k = s.key();
    if (!this.loading.has(k)) {
      const p = this.td.timeSeries({ symbol, interval, outputsize: 1000, prio: 2 })
        .then(({ bars }) => {
          s.mergeRest(bars, nowSec());
          s.reachedStart = bars.length < 1000;
          s.lastReconcileAt = Date.now();
          s.lastReconcileOk = true;
          s.nextReconcileT = this.#nextClose(s);
          return s;
        })
        .finally(() => this.loading.delete(k));
      this.loading.set(k, p);
    }
    return this.loading.get(k);
  }

  // Page older history (for pan-left). Returns number of bars added.
  async loadOlder(symbol, interval, count = 1000) {
    const s = await this.ensure(symbol, interval);
    if (s.reachedStart || !s.bars.length) return 0;
    const end = s.bars[0].t - 1;
    const n = Math.min(MAX_OUTPUT, count);
    const { bars } = await this.td.timeSeries({ symbol, interval, outputsize: n, endDate: end, prio: 1 });
    const older = bars.filter((b) => b.t < s.bars[0].t);
    if (older.length < n) s.reachedStart = true;
    s.mergeRest(older, nowSec());
    return older.length;
  }

  async candles({ symbol, interval, from = null, to = null, limit = 500 }) {
    const s = await this.ensure(symbol, interval);
    limit = Math.max(1, Math.min(5000, Number(limit) || 500));
    // If the caller asks for a range older than we hold, page back (bounded) to serve it.
    let guard = 0;
    while (from != null && s.bars.length && from < s.bars[0].t && !s.reachedStart && guard++ < 5) {
      const added = await this.loadOlder(symbol, interval, MAX_OUTPUT);
      if (!added) break;
    }
    if (from == null && to == null) {
      while (s.bars.length < limit && !s.reachedStart && guard++ < 5) {
        const added = await this.loadOlder(symbol, interval, Math.min(MAX_OUTPUT, limit - s.bars.length + 10));
        if (!added) break;
      }
    }
    const bars = s.slice({ from, to, limit });
    return {
      symbol, interval,
      timezone: 'UTC',
      as_of: new Date().toISOString(),
      has_more_before: !s.reachedStart || (bars.length && s.bars.length && bars[0].t > s.bars[0].t),
      reconciled_at: s.lastReconcileAt ? new Date(s.lastReconcileAt).toISOString() : null,
      provisional_bars: bars.filter((b) => !b.final).length,
      candles: bars.map(publicBar),
    };
  }

  async quote(symbol) {
    if (!this.instrument(symbol)) throw httpError(404, `Unknown symbol "${symbol}"`);
    const cached = this.quotes.get(symbol);
    let q = cached?.body;
    // Quotes cost credits; refresh at most once a minute. Live price comes from the feed.
    if (!cached || Date.now() - cached.at > 60_000) {
      try {
        q = await this.td.quote(symbol, 0);
        this.quotes.set(symbol, { at: Date.now(), body: q });
      } catch (e) {
        if (!q) throw e;
      }
    }
    const lt = this.feed.lastTick.get(symbol);
    return {
      symbol,
      name: q?.name ?? null,
      exchange: q?.exchange ?? null,
      is_market_open: q?.is_market_open ?? null,
      price: lt?.price ?? (q ? Number(q.close) : null),
      price_at: lt ? new Date(lt.receivedMs).toISOString() : (q?.last_quote_at ? new Date(q.last_quote_at * 1000).toISOString() : null),
      price_source: lt ? (lt.via === 'ws' ? 'websocket tick' : 'rest /price poll') : 'rest /quote',
      day: q ? {
        open: Number(q.open), high: Number(q.high), low: Number(q.low), close: Number(q.close),
        previous_close: Number(q.previous_close), change: Number(q.change), percent_change: Number(q.percent_change),
      } : null,
      quote_fetched_at: this.quotes.get(symbol) ? new Date(this.quotes.get(symbol).at).toISOString() : null,
    };
  }

  /** Every instrument's live price in one read, for the game. Costs no credits: last tick + the cached day quote. */
  prices() {
    return this.instruments.map(({ symbol }) => {
      const lt = this.feed.lastTick.get(symbol);
      const q = this.quotes.get(symbol)?.body;
      return {
        symbol,
        price: lt?.price ?? null,
        at: lt ? lt.receivedMs : null,
        provider_at: lt ? lt.tsSec * 1000 : null,
        via: lt?.via ?? null,
        change_pct: q ? Number(q.percent_change) : null,
        market_open: q?.is_market_open ?? scheduleOpen(this.instrument(symbol)?.type),
      };
    });
  }

  subscribe(symbol, interval, fn) {
    const k = `${symbol}|${interval}`;
    if (!this.subs.has(k)) this.subs.set(k, new Set());
    this.subs.get(k).add(fn);
    return () => this.subs.get(k)?.delete(fn);
  }

  #emit(s, ev) {
    const set = this.subs.get(s.key());
    if (set) for (const fn of set) { try { fn(ev); } catch {} }
  }

  #log(ev) {
    this.events.unshift({ at: new Date().toISOString(), ...ev });
    this.events.length = Math.min(this.events.length, 100);
  }

  #onTick(symbol, price, tsSec, receivedMs, via) {
    for (const s of this.store.forSymbol(symbol)) {
      const bar = s.applyTick(price, tsSec, receivedMs);
      if (bar) this.#emit(s, { type: 'bar', bar: publicBar(bar) });
      if (s.gapPending && !s.reconciling) { s.gapPending = false; this.reconcile(s, { reason: 'gap', count: 10 }); }
    }
    for (const fn of this.tickSubs || []) { try { fn(symbol, price, receivedMs, via); } catch {} }
  }

  onAnyTick(fn) { (this.tickSubs ||= new Set()).add(fn); return () => this.tickSubs.delete(fn); }

  #nextClose(s) {
    const last = s.last();
    if (!last) return null;
    // the bar after the newest one we know about closes at last.t + 2*sec (if last is forming)
    return last.final ? last.t + 2 * s.sec : last.t + s.sec;
  }

  #reconcileDue() {
    const now = Date.now();
    for (const s of this.store.series.values()) {
      if (!s.bars.length || s.reconciling) continue;
      const due = s.nextReconcileT != null && now >= s.nextReconcileT * 1000 + RECONCILE_DELAY_MS;
      const retry = s.provisionalClosed && now - s.lastReconcileAt > RECONCILE_RETRY_MS;
      if (due || retry) this.reconcile(s, { reason: due ? 'bar-close' : 'retry' });
    }
  }

  // Ask REST for the most recent bars and let them overwrite ours.
  async reconcile(s, { reason = 'bar-close', count = null } = {}) {
    s.reconciling = true;
    const last = s.last();
    const n = count ?? 5;
    try {
      const { bars } = await this.td.timeSeries({ symbol: s.symbol, interval: s.interval, outputsize: n, prio: 3 });
      const { finalized, corrections, forming, inserted } = s.mergeRest(bars, nowSec());
      s.lastReconcileAt = Date.now();
      s.lastReconcileOk = true;
      s.nextReconcileT = this.#nextClose(s);
      // Any closed bar still provisional means the provider hasn't published it yet: retry soon.
      const closedProvisional = s.bars.filter((b) => !b.final && b.t + s.sec <= nowSec());
      s.provisionalClosed = closedProvisional.length > 0;
      if (inserted) s.gapsFilled += inserted;
      if (finalized.length || forming) {
        this.#emit(s, {
          type: 'reconcile', reason,
          finalized: finalized.map(publicBar),
          forming: forming ? publicBar(forming) : null,
          corrections: corrections.map((c) => ({ ...c, time: new Date(c.t * 1000).toISOString(), at: new Date(c.at).toISOString() })),
          at: new Date(s.lastReconcileAt).toISOString(),
        });
      }
      if (corrections.length || inserted) {
        this.#log({
          type: corrections.length ? 'correction' : 'backfill', series: s.key(), reason,
          detail: corrections.length
            ? `${corrections.length} tick-built bar${corrections.length > 1 ? 's' : ''} replaced by the provider's candle`
            : `${inserted} missing bar${inserted > 1 ? 's' : ''} filled from REST`,
        });
      }
      return { finalized: finalized.length, corrections: corrections.length, inserted };
    } catch (e) {
      s.lastReconcileOk = false;
      s.lastReconcileError = e.message;
      s.nextReconcileT = (last?.t ?? nowSec()) + s.sec; // try again next close
      s.lastReconcileAt = Date.now();
      this.#log({ type: 'error', series: s.key(), detail: `reconcile failed: ${e.message}` });
      return { error: e.message };
    } finally {
      s.reconciling = false;
    }
  }

  // After an upstream outage: backfill every loaded series across the gap.
  async #onResync({ downSinceMs }) {
    const gapSec = Math.max(0, (Date.now() - downSinceMs) / 1000);
    this.#log({ type: 'resync', detail: `upstream back after ${gapSec.toFixed(1)} s, backfilling from REST` });
    for (const s of this.store.series.values()) {
      if (!s.bars.length) continue;
      const count = Math.min(MAX_OUTPUT, Math.ceil(gapSec / s.sec) + 3);
      this.reconcile(s, { reason: 'resync', count });
    }
  }

  integrity(symbol, interval) {
    const s = this.store.peek(symbol, interval);
    if (!s) return null;
    return {
      series: s.key(),
      bars_held: s.bars.length,
      oldest: s.bars[0] ? fmtUtc(s.bars[0].t) + 'Z' : null,
      provisional_bars: s.provisionalCount(),
      ticks_applied: s.ticksApplied,
      finalized_by_rest: s.finalizedByRest,
      gaps_filled: s.gapsFilled,
      last_reconcile_at: s.lastReconcileAt ? new Date(s.lastReconcileAt).toISOString() : null,
      last_reconcile_ok: s.lastReconcileOk,
      last_reconcile_error: s.lastReconcileOk === false ? s.lastReconcileError : null,
      next_reconcile_at: s.nextReconcileT ? new Date(s.nextReconcileT * 1000 + RECONCILE_DELAY_MS).toISOString() : null,
      corrections: s.corrections.slice(0, 10).map((c) => ({ ...c, time: new Date(c.t * 1000).toISOString(), at: new Date(c.at).toISOString() })),
    };
  }
}

export function nowSec() { return Math.floor(Date.now() / 1000); }

export function httpError(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}
