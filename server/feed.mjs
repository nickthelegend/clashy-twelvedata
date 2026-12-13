// Live price feed: Twelve Data WebSocket (wss://ws.twelvedata.com/v1/quotes/price).
// Reconnects with exponential backoff + jitter, sends heartbeats, runs a silence watchdog, and
// falls back to REST /price polling (clearly labelled) for symbols the WebSocket refuses.

const WS_URL = 'wss://ws.twelvedata.com/v1/quotes/price';
/** A closed market's price can't move: poll it once every 5 minutes, so open markets get the credit budget. */
const CLOSED_POLL_MS = 5 * 60_000;

export class Feed {
  constructor({ apiKey, td, symbols, onTick, onResync, isOpen = () => true, log = console }) {
    this.isOpen = isOpen;
    this.lastPoll = new Map(); // symbol -> ms of its last REST /price call
    this.apiKey = apiKey;
    this.td = td;
    this.symbols = new Set(symbols);
    this.onTick = onTick;
    this.onResync = onResync;
    this.log = log;
    this.ws = null;
    this.state = apiKey ? 'idle' : 'setup_required';
    this.attempt = 0;
    this.reconnects = 0;
    this.connectedAt = 0;
    this.lastMsgAt = 0;
    this.lastDownAt = 0;
    this.lastError = null;
    this.mode = new Map();     // symbol -> 'ws' | 'poll' | 'pending'
    this.lastTick = new Map(); // symbol -> { price, tsSec, receivedMs, latencyMs }
    this.tickCount = 0;
    this.timers = {};
    this.stopped = false;
    this.wsRefusals = 0;
  }

  start() {
    if (!this.apiKey) return;
    this.#connect();
  }

  stop() {
    this.stopped = true;
    for (const t of Object.values(this.timers)) clearInterval(t), clearTimeout(t);
    try { this.ws?.close(); } catch {}
  }

  // Simulate a network drop from the operator console (used in the live demo).
  kill() {
    this.log.info?.('[feed] operator dropped the upstream socket');
    try { this.ws?.close(4000, 'operator drop'); } catch {}
  }

  #connect() {
    if (this.stopped) return;
    if (this.state !== 'polling') this.state = this.attempt === 0 && !this.reconnects ? 'connecting' : 'reconnecting';
    let ws;
    try {
      ws = new WebSocket(`${WS_URL}?apikey=${encodeURIComponent(this.apiKey)}`);
    } catch (e) {
      this.#scheduleReconnect(`socket: ${e.message}`);
      return;
    }
    this.ws = ws;
    let opened = false;
    ws.onopen = () => {
      opened = true;
      const wasDown = this.reconnects > 0 || this.lastDownAt > 0;
      this.state = 'live';
      this.attempt = 0;
      this.connectedAt = Date.now();
      this.lastMsgAt = Date.now();
      for (const s of this.symbols) if (this.mode.get(s) !== 'poll') this.mode.set(s, 'pending');
      ws.send(JSON.stringify({ action: 'subscribe', params: { symbols: [...this.symbols].join(',') } }));
      clearInterval(this.timers.hb);
      this.timers.hb = setInterval(() => {
        try { ws.send(JSON.stringify({ action: 'heartbeat' })); } catch {}
      }, 10_000);
      clearInterval(this.timers.watch);
      this.timers.watch = setInterval(() => {
        if (Date.now() - this.lastMsgAt > 30_000) {
          this.log.warn?.('[feed] no message for 30 s, reconnecting');
          try { ws.close(4001, 'silence'); } catch {}
        }
      }, 5_000);
      if (wasDown) this.onResync?.({ downSinceMs: this.lastDownAt });
    };
    ws.onmessage = (ev) => {
      this.lastMsgAt = Date.now();
      let m;
      try { m = JSON.parse(typeof ev.data === 'string' ? ev.data : ev.data.toString()); } catch { return; }
      if (m.event === 'price') return this.#tick(m.symbol, Number(m.price), Number(m.timestamp), 'ws');
      if (m.event === 'subscribe-status') {
        for (const s of m.success || []) { this.mode.set(s.symbol, 'ws'); this.#stopPoll(s.symbol); }
        for (const f of m.fails || []) {
          const sym = f.symbol || f;
          this.log.warn?.(`[feed] WebSocket refused ${sym}; using REST polling`);
          this.#startPoll(sym);
        }
        if (m.status === 'error' && m.messages) this.lastError = { at: Date.now(), message: String(m.messages) };
      }
    };
    ws.onerror = () => { this.lastError = { at: Date.now(), message: 'WebSocket error' }; };
    ws.onclose = (ev) => {
      clearInterval(this.timers.hb);
      clearInterval(this.timers.watch);
      if (this.ws === ws) this.ws = null;
      this.lastDownAt = Date.now();
      if (!opened) {
        this.wsRefusals++;
        // The plan may not include WebSocket access: keep the chart alive with REST polling.
        if (this.wsRefusals >= 2) {
          for (const s of this.symbols) if (this.mode.get(s) !== 'poll') this.#startPoll(s);
          // Not an outage: this key has no WebSocket access. Poll REST and re-check the socket once a minute.
          this.state = 'polling';
          this.lastError = { at: Date.now(), message: 'WebSocket not available on this API key; using REST /price polling' };
          clearTimeout(this.timers.re);
          this.nextRetryAt = Date.now() + 60_000;
          this.timers.re = setTimeout(() => this.#connect(), 60_000);
          return;
        }
      } else {
        this.wsRefusals = 0;
      }
      this.#scheduleReconnect(ev.reason || `closed (${ev.code})`);
    };
  }

  #scheduleReconnect(reason) {
    if (this.stopped) return;
    this.state = 'reconnecting';
    this.lastError = { at: Date.now(), message: reason };
    const base = Math.min(30_000, 1000 * 2 ** this.attempt);
    const delay = Math.round(base * (0.7 + Math.random() * 0.6));
    this.attempt++;
    this.reconnects++;
    this.nextRetryAt = Date.now() + delay;
    clearTimeout(this.timers.re);
    this.timers.re = setTimeout(() => this.#connect(), delay);
  }

  #tick(symbol, price, tsSec, via) {
    if (!Number.isFinite(price)) return;
    const receivedMs = Date.now();
    const ts = Number.isFinite(tsSec) && tsSec > 0 ? tsSec : Math.floor(receivedMs / 1000);
    const latencyMs = Number.isFinite(tsSec) && tsSec > 0 ? Math.max(0, receivedMs - tsSec * 1000) : null;
    this.tickCount++;
    this.lastTick.set(symbol, { price, tsSec: ts, receivedMs, latencyMs, via });
    this.onTick?.(symbol, price, ts, receivedMs, via);
  }

  polledSymbols() { return [...this.mode.entries()].filter(([, m]) => m === 'poll').map(([s]) => s); }
  /** Polled symbols due now: open markets every round, closed ones once every CLOSED_POLL_MS (their price can't move). */
  #due() {
    const now = Date.now();
    const open = (s) => { try { return this.isOpen(s) !== false; } catch { return true; } };
    return this.polledSymbols().filter((s) => open(s) || now - (this.lastPoll.get(s) ?? 0) >= CLOSED_POLL_MS);
  }


  pollEveryMs() {
    // Spend at most half the per-minute credit budget on polling, shared by polled symbols.
    const polled = Math.max(1, this.#due().length);
    const perMin = Math.max(1, Math.floor(this.td.creditsPerMin / 2));
    return Math.max(2_000, Math.ceil((60_000 * polled) / perMin));
  }

  #startPoll(symbol) {
    this.mode.set(symbol, 'poll');
    if (this.timers.poll) return;
    // One round-robin loop for every polled symbol, so the credit budget is shared fairly.
    let i = 0;
    const loop = async () => {
      if (!this.polledSymbols().length || this.stopped) { this.timers.poll = null; return; }
      const list = this.#due();
      if (!list.length) { this.timers.poll = setTimeout(loop, 5_000); return; }
      const sym = list[i++ % list.length];
      this.lastPoll.set(sym, Date.now());
      try {
        const r = await this.td.price(sym, 0);
        this.#tick(sym, Number(r.price), NaN, 'poll');
      } catch (e) {
        this.lastError = { at: Date.now(), message: `poll ${sym}: ${e.message}` };
      }
      this.timers.poll = setTimeout(loop, Math.ceil(this.pollEveryMs() / list.length));
    };
    this.timers.poll = setTimeout(loop, 0);
  }

  #stopPoll(symbol) {
    if (this.mode.get(symbol) === 'poll') this.mode.set(symbol, 'ws');
  }

  status() {
    const symbols = {};
    for (const s of this.symbols) {
      const lt = this.lastTick.get(s);
      symbols[s] = {
        mode: this.mode.get(s) || (this.apiKey ? 'pending' : 'none'),
        last_price: lt?.price ?? null,
        last_tick_at: lt ? new Date(lt.receivedMs).toISOString() : null,
        last_tick_age_ms: lt ? Date.now() - lt.receivedMs : null,
        provider_latency_ms: lt?.latencyMs ?? null,
        poll_every_ms: this.mode.get(s) === 'poll' ? this.pollEveryMs() : null,
      };
    }
    return {
      state: this.state,
      upstream: this.state === 'polling' ? 'Twelve Data REST /price (no WebSocket on this key)' : 'Twelve Data WebSocket',
      connected_since: this.state === 'live' && this.connectedAt ? new Date(this.connectedAt).toISOString() : null,
      reconnects: this.reconnects,
      next_retry_at: (this.state === 'reconnecting' || this.state === 'polling') && this.nextRetryAt ? new Date(this.nextRetryAt).toISOString() : null,
      ticks: this.tickCount,
      last_message_age_ms: this.lastMsgAt ? Date.now() - this.lastMsgAt : null,
      last_error: this.lastError ? { at: new Date(this.lastError.at).toISOString(), message: this.lastError.message } : null,
      symbols,
    };
  }
}
