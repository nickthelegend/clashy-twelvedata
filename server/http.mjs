// HTTP surface. The chart in the browser uses exactly these public endpoints, so an agent calling
// /api/v1/candles sees the same candles (and the same final/forming flags) as a human on the chart.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { INTERVALS } from './store.mjs';
import { openapi, llmsTxt } from './docs.mjs';
import { handleMcp } from './mcp.mjs';
import { askAgent, agentConfigured } from './agent.mjs';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2', '.mp4': 'video/mp4',
  '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff': 'font/woff', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.webm': 'video/webm', '.map': 'application/json',
};

export function createHttp({ engine, td, config, staticDir, gameDir = null, log = console }) {
  const started = Date.now();
  const hits = new Map(); // ip -> { n, reset }
  const agentHits = new Map(); // ip -> [ms]
  let agentDay = { day: '', n: 0 };
  const AGENT_PER_10MIN = Number(process.env.AGENT_PER_10MIN || 12);
  const AGENT_PER_DAY = Number(process.env.AGENT_PER_DAY || 500);

  function clientIp(req) { return (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim(); }

  async function agent(req, res) {
    const ip = clientIp(req);
    const now = Date.now();
    const list = (agentHits.get(ip) || []).filter((t) => now - t < 600_000);
    const today = new Date().toISOString().slice(0, 10);
    if (agentDay.day !== today) agentDay = { day: today, n: 0 };
    if (list.length >= AGENT_PER_10MIN) return send(res, 429, { error: `Bo answers ${AGENT_PER_10MIN} questions per 10 minutes per visitor. Try again shortly.` });
    if (agentDay.n >= AGENT_PER_DAY) return send(res, 429, { error: 'Daily question budget used up. Back tomorrow (UTC).' });
    if (!agentConfigured()) return send(res, 503, { error: 'Setup required: ANTHROPIC_API_KEY is not set on the server' });
    let body = '';
    for await (const c of req) { body += c; if (body.length > 20_000) return send(res, 413, { error: 'question too long' }); }
    let q;
    try { q = JSON.parse(body); } catch { return send(res, 400, { error: 'JSON body required' }); }
    const question = String(q.question || '').trim().slice(0, 500);
    if (!question) return send(res, 400, { error: 'question is required' });
    const symbol = engine.instrument(q.symbol) ? q.symbol : config.defaultSymbol;
    const interval = q.interval || '1min';
    list.push(now); agentHits.set(ip, list); agentDay.n++;
    res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
    const emit = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    try {
      await askAgent({ question, symbol, interval, history: Array.isArray(q.history) ? q.history : [], engine, emit });
    } catch (e) {
      emit('error', { error: e.message });
    }
    res.end();
  }

  function limited(req) {
    const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
    const now = Date.now();
    let h = hits.get(ip);
    if (!h || now > h.reset) { h = { n: 0, reset: now + 60_000 }; hits.set(ip, h); }
    h.n++;
    return h.n > config.rateLimitPerMin;
  }

  function send(res, status, body, headers = {}) {
    const json = typeof body === 'string' ? body : JSON.stringify(body, null, 2);
    res.writeHead(status, {
      'content-type': typeof body === 'string' ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8',
      'access-control-allow-origin': '*',
      'cache-control': 'no-store',
      ...headers,
    });
    res.end(json);
  }

  function fail(res, e) {
    const status = e.status || (String(e.message).startsWith('Setup required') ? 503 : 502);
    send(res, status, { error: e.message, status });
  }

  function health() {
    const feed = engine.feed.status();
    return {
      ok: td.configured() && (feed.state === 'live' || feed.state === 'polling'),
      service: 'clashy-live',
      setup_required: td.configured() ? null : 'TWELVE_DATA_API_KEY is not set on the server',
      agent: agentConfigured() ? 'ready' : 'Setup required: ANTHROPIC_API_KEY',
      uptime_s: Math.round((Date.now() - started) / 1000),
      server_time: new Date().toISOString(),
      feed,
      rest: {
        calls: td.stats.calls, errors: td.stats.errors,
        budget_per_min: td.creditsPerMin, budget_left_this_min: td.budgetLeft(),
        budget_per_day: Number.isFinite(td.creditsPerDay) ? td.creditsPerDay : null, used_today: td.day.used,
        credits_used: td.stats.creditsUsed, credits_left: td.stats.creditsLeft,
        last_error: td.stats.lastError ? { ...td.stats.lastError, at: new Date(td.stats.lastError.at).toISOString() } : null,
      },
      series_loaded: [...engine.store.series.keys()],
    };
  }

  function parseTime(v) {
    if (v == null || v === '') return null;
    if (/^\d+$/.test(v)) return Number(v);
    const ms = Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(v) ? v : v + 'Z');
    if (!Number.isFinite(ms)) { const e = new Error(`Bad time "${v}": use unix seconds or ISO 8601`); e.status = 400; throw e; }
    return Math.floor(ms / 1000);
  }

  async function api(req, res, url) {
    const p = url.pathname;
    const q = Object.fromEntries(url.searchParams);
    if (p === '/api/v1/health') return send(res, 200, health());
    if (p === '/api/v1/instruments') {
      return send(res, 200, {
        instruments: engine.instruments.map((i) => ({
          ...i, feed_mode: engine.feed.mode.get(i.symbol) || 'pending',
        })),
        intervals: Object.keys(INTERVALS),
      });
    }
    if (p === '/api/v1/candles') {
      const symbol = q.symbol || config.defaultSymbol;
      const interval = q.interval || '1min';
      const body = await engine.candles({
        symbol, interval,
        from: parseTime(q.start ?? q.from), to: parseTime(q.end ?? q.to),
        limit: q.limit ?? 500,
      });
      body.feed = engine.feed.status().symbols[symbol] || null;
      return send(res, 200, body);
    }
    if (p === '/api/v1/prices') {
      return send(res, 200, { timezone: 'UTC', as_of: new Date().toISOString(), prices: engine.prices() }, { 'cache-control': 'no-store' });
    }
    if (p === '/api/v1/quote') {
      return send(res, 200, await engine.quote(q.symbol || config.defaultSymbol));
    }
    if (p === '/api/v1/integrity') {
      const symbol = q.symbol || config.defaultSymbol, interval = q.interval || '1min';
      await engine.ensure(symbol, interval);
      return send(res, 200, { ...engine.integrity(symbol, interval), events: engine.events.slice(0, 30) });
    }
    if (p === '/api/v1/stream') return stream(req, res, q);
    if (p === '/api/v1/admin/drop-upstream' && req.method === 'POST') {
      if (!config.adminToken || req.headers.authorization !== `Bearer ${config.adminToken}`) return send(res, 401, { error: 'unauthorized' });
      engine.feed.kill();
      return send(res, 200, { ok: true, note: 'Upstream socket closed. Watch /api/v1/health: reconnecting -> live, then a REST backfill.' });
    }
    return send(res, 404, { error: `No route ${p}. See /openapi.json` });
  }

  async function stream(req, res, q) {
    const symbol = q.symbol || config.defaultSymbol;
    const interval = q.interval || '1min';
    await engine.ensure(symbol, interval);
    res.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-store',
      connection: 'keep-alive',
      'access-control-allow-origin': '*',
      'x-accel-buffering': 'no',
    });
    let id = 0;
    const write = (event, data) => res.write(`id: ${++id}\nevent: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    res.write('retry: 1000\n\n');
    write('hello', { symbol, interval, server_time: new Date().toISOString() });
    // Coalesce bar updates to at most one per animation-ish frame (~16 per second).
    let pendingBar = null, flushT = null;
    const unsub = engine.subscribe(symbol, interval, (ev) => {
      if (ev.type === 'bar') {
        pendingBar = ev.bar;
        if (!flushT) flushT = setTimeout(() => { flushT = null; if (pendingBar) write('bar', pendingBar); pendingBar = null; }, 60);
      } else {
        write(ev.type, ev);
      }
    });
    const statusT = setInterval(() => {
      const st = engine.feed.status();
      write('status', {
        server_time: new Date().toISOString(),
        state: st.state, reconnects: st.reconnects, next_retry_at: st.next_retry_at,
        symbol: st.symbols[symbol] || null,
        integrity: engine.integrity(symbol, interval),
      });
    }, 1000);
    const ping = setInterval(() => res.write(': ping\n\n'), 15_000);
    req.on('close', () => { unsub(); clearInterval(statusT); clearInterval(ping); clearTimeout(flushT); });
  }

  // Two web apps on one origin: the Clashy game (Expo web export, single-page) at /, the pro chart (Vite) at /chart/.
  async function serveStatic(req, res, url) {
    let rel = decodeURIComponent(url.pathname);
    let dir = gameDir;
    if (rel === '/chart' ) { res.writeHead(301, { location: '/chart/' + url.search }); return res.end(); }
    if (rel.startsWith('/chart/')) { dir = staticDir; rel = rel.slice('/chart'.length); }
    if (!dir) dir = staticDir;
    if (!dir) return send(res, 404, { error: 'no web build' });
    if (rel === '/' || !extname(rel)) rel = '/index.html';
    let file = normalize(join(dir, rel));
    if (!file.startsWith(dir)) return send(res, 403, { error: 'forbidden' });
    try {
      let st = await stat(file).catch(() => null);
      // the chart's own public files (logos, Bo sprites) when the game doesn't have them
      if ((!st || !st.isFile()) && dir === gameDir && staticDir) {
        const alt = normalize(join(staticDir, rel));
        const ast = alt.startsWith(staticDir) ? await stat(alt).catch(() => null) : null;
        if (ast?.isFile()) { file = alt; st = ast; }
      }
      // single-page game: unknown routes load the app shell
      if ((!st || !st.isFile()) && dir === gameDir && !rel.startsWith('/_expo/') && !rel.startsWith('/assets/')) { file = join(dir, 'index.html'); st = await stat(file); }
      if (!st || !st.isFile()) throw new Error('not file');
      const buf = await readFile(file);
      res.writeHead(200, {
        'content-type': MIME[extname(file)] || 'application/octet-stream',
        'cache-control': /\/(assets|_expo)\//.test(rel) ? 'public, max-age=31536000, immutable' : 'no-cache',
      });
      res.end(buf);
    } catch {
      send(res, 404, { error: 'not found' });
    }
  }

  async function forward(req, res, url, prefix, base) {
    if (!base) return send(res, 503, { error: `Setup required: ${prefix === '/relay' ? 'GAME_RELAY_URL' : 'GAME_SOCIAL_URL'} is not set` });
    const target = base.replace(/\/$/, '') + url.pathname.slice(prefix.length) + url.search;
    const headers = {};
    for (const h of ['content-type', 'authorization', 'accept']) if (req.headers[h]) headers[h] = req.headers[h];
    let body;
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      const chunks = []; let n = 0;
      for await (const c of req) { n += c.length; if (n > 1_000_000) return send(res, 413, { error: 'body too large' }); chunks.push(c); }
      body = Buffer.concat(chunks);
    }
    let r;
    try { r = await fetch(target, { method: req.method, headers, body, signal: AbortSignal.timeout(30_000) }); }
    catch (e) { return send(res, 502, { error: `${prefix.slice(1)} server unreachable: ${e.message}` }); }
    res.writeHead(r.status, { 'content-type': r.headers.get('content-type') || 'application/octet-stream', 'cache-control': 'no-store' });
    if (!r.body) return res.end();
    for await (const c of r.body) res.write(c);
    res.end();
  }

  return createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    try {
      if (req.method === 'OPTIONS') {
        res.writeHead(204, {
          'access-control-allow-origin': '*',
          'access-control-allow-methods': 'GET, POST, OPTIONS',
          'access-control-allow-headers': 'content-type, authorization, mcp-protocol-version, mcp-session-id',
          'access-control-max-age': '86400',
        });
        return res.end();
      }
      // The game's own Clashy services (sponsor relay, social server), forwarded from this origin so the browser
      // needs no CORS grant from them. Upstreams come from GAME_RELAY_URL / GAME_SOCIAL_URL; unset means Setup required.
      const up = url.pathname.startsWith('/relay/') ? ['/relay', process.env.GAME_RELAY_URL]
        : url.pathname.startsWith('/social/') ? ['/social', process.env.GAME_SOCIAL_URL] : null;
      if (up) return await forward(req, res, url, up[0], up[1]);
      if (url.pathname === '/openapi.json') return send(res, 200, openapi(config));
      if (url.pathname === '/llms.txt') return send(res, 200, llmsTxt(config));
      if (url.pathname === '/mcp') {
        if (limited(req)) return send(res, 429, { error: 'rate limited' });
        return handleMcp(req, res, { engine, config });
      }
      if (url.pathname === '/api/agent/ask' && req.method === 'POST') return await agent(req, res);
      if (url.pathname.startsWith('/api/')) {
        if (req.method !== 'GET' && !url.pathname.startsWith('/api/v1/admin/')) return send(res, 405, { error: 'read-only API: GET only' });
        if (url.pathname !== '/api/v1/stream' && limited(req)) return send(res, 429, { error: `rate limited: ${config.rateLimitPerMin} requests per minute per IP` });
        return await api(req, res, url);
      }
      return await serveStatic(req, res, url);
    } catch (e) {
      log.error?.('[http]', req.method, url.pathname, e.message);
      if (!res.headersSent) fail(res, e); else res.end();
    }
  });
}
