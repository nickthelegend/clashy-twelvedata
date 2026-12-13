// Twelve Data REST client with a credit governor.
// The API key stays on the server and goes in the Authorization header (never in a URL we log).

const BASE = 'https://api.twelvedata.com';

/** Credits held back for reconciles once the day is nearly spent. */
const DAY_RESERVE = 40;

export class TwelveDataError extends Error {
  constructor(message, { code = 0, path = '' } = {}) {
    super(message);
    this.code = code;
    this.path = path;
  }
}

export class TwelveData {
  constructor({ apiKey, creditsPerMin = 8, creditsPerDay = Infinity, log = console }) {
    this.apiKey = apiKey;
    this.creditsPerMin = creditsPerMin;
    // Daily plan cap (Basic: 800 a UTC day). Near the end only reconciles run; at the cap every call fails loudly.
    this.creditsPerDay = creditsPerDay;
    this.day = { date: new Date().toISOString().slice(0, 10), used: 0 };
    this.log = log;
    this.window = []; // ms timestamps of calls in the last 60 s
    this.queue = [];  // { prio, run }
    this.pumping = false;
    this.stats = { calls: 0, errors: 0, lastError: null, creditsUsed: null, creditsLeft: null, lastCallAt: 0 };
  }

  configured() { return !!this.apiKey; }

  // Higher prio runs first. 3 = reconcile, 2 = gap backfill, 1 = history, 0 = quotes.
  call(path, params, prio = 1) {
    if (!this.apiKey) return Promise.reject(new TwelveDataError('Setup required: TWELVE_DATA_API_KEY is not set', { code: 0, path }));
    const d = this.dayLeft();
    if (d <= 0 || (prio < 3 && d <= DAY_RESERVE)) {
      return Promise.reject(new TwelveDataError(`Twelve Data daily credit budget is spent (${this.day.used}/${this.creditsPerDay} today, resets 00:00 UTC)`, { code: 429, path }));
    }
    return new Promise((resolve, reject) => {
      this.queue.push({ prio, run: () => this.#fetch(path, params).then(resolve, reject) });
      this.queue.sort((a, b) => b.prio - a.prio);
      this.#pump();
    });
  }

  /** Credits left today (UTC), counting this server's calls since the day started. */
  dayLeft() {
    const today = new Date().toISOString().slice(0, 10);
    if (today !== this.day.date) this.day = { date: today, used: 0 };
    return this.creditsPerDay - this.day.used;
  }

  /** Seeds today's count from Twelve Data's own /api_usage (free to call), so a restart doesn't forget earlier use. */
  async seedDailyUsage() {
    if (!this.apiKey || !Number.isFinite(this.creditsPerDay)) return;
    try {
      const r = await fetch(BASE + '/api_usage', { headers: { Authorization: `apikey ${this.apiKey}` }, signal: AbortSignal.timeout(10_000) });
      const j = await r.json();
      if (Number.isFinite(j.daily_usage)) this.day.used = Math.max(this.day.used, j.daily_usage);
      if (Number.isFinite(j.plan_daily_limit) && j.plan_daily_limit > 0) this.creditsPerDay = Math.min(this.creditsPerDay, j.plan_daily_limit);
    } catch (e) { this.log.warn?.(`[td] api_usage: ${e.message}`); }
  }

  budgetLeft() {
    const now = Date.now();
    this.window = this.window.filter((t) => now - t < 60_000);
    return Math.max(0, this.creditsPerMin - this.window.length);
  }

  async #pump() {
    if (this.pumping) return;
    this.pumping = true;
    try {
      while (this.queue.length) {
        if (this.budgetLeft() <= 0) {
          const wait = 60_000 - (Date.now() - this.window[0]) + 50;
          await new Promise((r) => setTimeout(r, Math.max(50, wait)));
          continue;
        }
        const job = this.queue.shift();
        this.window.push(Date.now());
        this.dayLeft(); this.day.used++;
        job.run(); // don't await: allow parallel calls within budget
      }
    } finally {
      this.pumping = false;
    }
  }

  async #fetch(path, params) {
    const url = new URL(BASE + path);
    for (const [k, v] of Object.entries(params || {})) if (v != null) url.searchParams.set(k, String(v));
    this.stats.calls++;
    this.stats.lastCallAt = Date.now();
    let res;
    try {
      res = await fetch(url, {
        headers: { Authorization: `apikey ${this.apiKey}` },
        signal: AbortSignal.timeout(15_000),
      });
    } catch (e) {
      this.stats.errors++;
      this.stats.lastError = { at: Date.now(), path, message: `network: ${e.message}` };
      throw new TwelveDataError(`Twelve Data unreachable: ${e.message}`, { path });
    }
    const used = res.headers.get('api-credits-used');
    const left = res.headers.get('api-credits-left');
    if (used != null) this.stats.creditsUsed = Number(used);
    if (left != null) this.stats.creditsLeft = Number(left);
    let body;
    try { body = await res.json(); } catch { body = null; }
    if (!res.ok || !body || body.status === 'error' || (body.code && body.code >= 400)) {
      const code = body?.code || res.status;
      const message = body?.message || `HTTP ${res.status}`;
      this.stats.errors++;
      this.stats.lastError = { at: Date.now(), path, code, message: redact(message) };
      throw new TwelveDataError(redact(message), { code, path });
    }
    return body;
  }

  // Returns ascending bars with t = unix seconds (UTC).
  async timeSeries({ symbol, interval, outputsize = 500, endDate = null, prio = 1 }) {
    const asOfMs = Date.now();
    const body = await this.call('/time_series', {
      symbol, interval, outputsize, timezone: 'UTC', order: 'asc',
      end_date: endDate ? fmtUtc(endDate) : null,
    }, prio);
    const values = Array.isArray(body.values) ? body.values : [];
    const bars = values.map((v) => ({
      t: parseUtc(v.datetime),
      open: Number(v.open), high: Number(v.high), low: Number(v.low), close: Number(v.close),
      volume: v.volume != null ? Number(v.volume) : null,
      asOfMs,
    })).filter((b) => Number.isFinite(b.t) && Number.isFinite(b.close));
    bars.sort((a, b) => a.t - b.t);
    return { meta: body.meta || {}, bars };
  }

  quote(symbol, prio = 0) { return this.call('/quote', { symbol }, prio); }
  price(symbol, prio = 0) { return this.call('/price', { symbol }, prio); }
  usage() { return this.call('/api_usage', {}, 0); }
}

export function parseUtc(s) {
  // "2026-12-13 07:42:00" or "2026-12-13"
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(s || '');
  if (!m) return NaN;
  return Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) / 1000);
}

export function fmtUtc(tSec) {
  return new Date(tSec * 1000).toISOString().slice(0, 19).replace('T', ' ');
}

function redact(msg) {
  return String(msg).replace(/apikey=[^&\s]+/gi, 'apikey=***');
}
