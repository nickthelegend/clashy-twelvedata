import './style.css';
import { createChart, CandlestickSeries, HistogramSeries, LineSeries, AreaSeries, CrosshairMode, PriceScaleMode, createSeriesMarkers } from 'lightweight-charts';

const INTERVALS = ['1min', '5min', '15min', '30min', '1h', '4h', '1day'];
const LABEL = { '1min': '1m', '5min': '5m', '15min': '15m', '30min': '30m', '1h': '1H', '4h': '4H', '1day': '1D' };
const SEC = { '1min': 60, '5min': 300, '15min': 900, '30min': 1800, '1h': 3600, '4h': 14400, '1day': 86400 };
const C = {
  up: '#30d158', down: '#ff453a', upSoft: 'rgba(48,209,88,0.28)', downSoft: 'rgba(255,69,58,0.28)',
  gold: '#ffc94a', you: '#5b6cff', grid: 'rgba(255,255,255,0.045)', text: '#9a9aa6',
};

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const state = {
  instruments: [],
  symbol: params.get('s') || null,
  interval: INTERVALS.includes(params.get('i')) ? params.get('i') : '1min',
  bars: new Map(),       // t -> bar (public shape)
  order: [],             // sorted t
  hasMoreBefore: true,
  loadingOlder: false,
  es: null,
  esState: 'idle',       // idle | open | reconnecting | dropped
  lastStatus: null,
  clockSkew: 0,          // server - client ms
  dropUntil: 0,
  gen: 0,                // bumps on symbol/interval change to ignore stale responses
  precision: 2,
  corrections: [],
  lastPrice: null,
  dayRef: null,
};

// ---------- chart ----------
const chartEl = $('chart');
const chart = createChart(chartEl, {
  autoSize: true,
  layout: {
    background: { color: 'transparent' }, textColor: C.text,
    fontFamily: 'Inter, system-ui, sans-serif', fontSize: 12, attributionLogo: true,
  },
  grid: { vertLines: { color: C.grid }, horzLines: { color: C.grid } },
  crosshair: {
    mode: CrosshairMode.Normal,
    vertLine: { color: 'rgba(201,194,255,0.35)', labelBackgroundColor: '#2a2a3a' },
    horzLine: { color: 'rgba(201,194,255,0.35)', labelBackgroundColor: '#2a2a3a' },
  },
  rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.08, bottom: 0.08 } },
  timeScale: { borderVisible: false, timeVisible: true, secondsVisible: false, rightOffset: 6, barSpacing: 8, minBarSpacing: 0.6 },
  kineticScroll: { mouse: true, touch: true },
  handleScale: { axisPressedMouseMove: true, mouseWheel: true, pinch: true },
});
const candles = chart.addSeries(CandlestickSeries, {
  upColor: C.up, downColor: C.down, borderUpColor: C.up, borderDownColor: C.down,
  wickUpColor: C.up, wickDownColor: C.down, priceLineColor: C.gold, priceLineWidth: 1,
});
const volume = chart.addSeries(HistogramSeries, {
  priceScaleId: 'vol', priceFormat: { type: 'volume' }, lastValueVisible: false, priceLineVisible: false,
});
chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.82, bottom: 0 }, visible: false });
const markers = createSeriesMarkers(candles, []);
const line = chart.addSeries(LineSeries, { color: '#8592ff', lineWidth: 2, visible: false, priceLineColor: C.gold });
const area = chart.addSeries(AreaSeries, { lineColor: '#8592ff', topColor: 'rgba(91,108,255,0.35)', bottomColor: 'rgba(91,108,255,0.02)', lineWidth: 2, visible: false, priceLineColor: C.gold });
const ema20 = chart.addSeries(LineSeries, { color: '#ffc94a', lineWidth: 1.5, visible: false, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false });
const ema50 = chart.addSeries(LineSeries, { color: '#f0468c', lineWidth: 1.5, visible: false, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false });
const view = { type: 'candles', ema20: false, ema50: false, vol: true, log: false };

function emaData(arr, n) {
  const k = 2 / (n + 1); const out = []; let e = null;
  for (let i = 0; i < arr.length; i++) {
    const c = arr[i].close;
    e = e == null ? c : c * k + e * (1 - k);
    if (i >= n - 1) out.push({ time: arr[i].t, value: e });
  }
  return out;
}
function refreshDerived() {
  const arr = state.order.map((t) => state.bars.get(t));
  const lc = arr.map((b) => ({ time: b.t, value: b.close }));
  line.setData(lc); area.setData(lc);
  ema20.setData(view.ema20 ? emaData(arr, 20) : []);
  ema50.setData(view.ema50 ? emaData(arr, 50) : []);
}
let derivedT = null;
function derivedSoon() { if (!derivedT) derivedT = setTimeout(() => { derivedT = null; refreshDerived(); }, 250); }

function toCandle(b) {
  const up = b.close >= b.open;
  if (b.final) return { time: b.t, open: b.open, high: b.high, low: b.low, close: b.close };
  // Forming bar: soft body, gold outline, so nobody mistakes it for a closed candle.
  return {
    time: b.t, open: b.open, high: b.high, low: b.low, close: b.close,
    color: up ? C.upSoft : C.downSoft, borderColor: C.gold, wickColor: C.gold,
  };
}
function toVol(b) {
  if (b.volume == null) return { time: b.t };
  return { time: b.t, value: b.volume, color: b.close >= b.open ? 'rgba(48,209,88,0.25)' : 'rgba(255,69,58,0.25)' };
}

function setAll(keepView = null) {
  const arr = state.order.map((t) => state.bars.get(t));
  candles.setData(arr.map(toCandle));
  const anyVol = arr.some((b) => b.volume != null);
  volume.setData(anyVol && view.vol ? arr.map(toVol) : []);
  refreshDerived();
  if (keepView) chart.timeScale().setVisibleLogicalRange(keepView);
}

function putBar(b) {
  const exists = state.bars.has(b.t);
  state.bars.set(b.t, b);
  const last = state.order[state.order.length - 1];
  if (!exists) {
    if (last == null || b.t > last) state.order.push(b.t);
    else { state.order.push(b.t); state.order.sort((x, y) => x - y); }
  }
  try {
    if (last == null || b.t >= last) {
      candles.update(toCandle(b));
      if (b.volume != null && view.vol) volume.update(toVol(b));
      line.update({ time: b.t, value: b.close }); area.update({ time: b.t, value: b.close });
      if (view.ema20 || view.ema50) derivedSoon();
    } else {
      derivedSoon();
      candles.update(toCandle(b), true); // historical update: finalize an older bar in place
      if (b.volume != null && view.vol) volume.update(toVol(b), true);
    }
  } catch {
    setAll(chart.timeScale().getVisibleLogicalRange());
  }
}

function viewBars() { return innerWidth < 720 ? 48 : 120; }

function precisionOf(bars) {
  let p = 2;
  for (const b of bars.slice(-50)) {
    const s = String(b.close);
    const d = s.includes('.') ? s.split('.')[1].length : 0;
    p = Math.max(p, Math.min(6, d));
  }
  return p;
}

// ---------- data ----------
async function getJSON(url) {
  const r = await fetch(url);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(body.error || `HTTP ${r.status}`), { status: r.status });
  return body;
}

function candlesUrl({ start, end, limit } = {}) {
  const q = new URLSearchParams({ symbol: state.symbol, interval: state.interval });
  if (start != null) q.set('start', String(start));
  if (end != null) q.set('end', String(end));
  if (limit != null) q.set('limit', String(limit));
  return `/api/v1/candles?${q}`;
}

function showState(kind, html) {
  const el = $('chartState');
  if (!kind) { el.hidden = true; return; }
  el.hidden = false;
  el.className = `chart-state ${kind}`;
  el.innerHTML = html;
}

async function load() {
  const gen = ++state.gen;
  state.bars.clear(); state.order = []; state.hasMoreBefore = true; state.corrections = [];
  markers.setMarkers([]);
  renderCorrections();
  candles.setData([]); volume.setData([]); line.setData([]); area.setData([]); ema20.setData([]); ema50.setData([]);
  showState('loading', '<i class="bo bo-think" aria-hidden="true"></i><p>Loading candles from Twelve Data…</p>');
  closeStream();
  try {
    const r = await getJSON(candlesUrl({ limit: 1500 }));
    if (gen !== state.gen) return;
    for (const b of r.candles) { state.bars.set(b.t, b); state.order.push(b.t); }
    state.hasMoreBefore = r.has_more_before;
    state.precision = precisionOf(r.candles);
    const pf = { priceFormat: { type: 'price', precision: state.precision, minMove: 1 / 10 ** state.precision } };
    candles.applyOptions(pf); line.applyOptions(pf); area.applyOptions(pf); ema20.applyOptions(pf); ema50.applyOptions(pf);
    setAll();
    const n = state.order.length;
    chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, n - viewBars()), to: n + 4 });
    if (!n) showState('empty', `<i class="bo bo-wave" aria-hidden="true"></i><p><b>No candles yet</b> for ${esc(state.symbol)} at ${LABEL[state.interval]}.</p><p class="muted">The market may be closed, or the provider has no data for this interval.</p>`);
    else showState(null);
    updateLegend(null);
    updateHeadPrice();
    openStream();
    loadDay();
  } catch (e) {
    if (gen !== state.gen) return;
    if (e.status === 503 || /Setup required/.test(e.message)) {
      showState('error', `<i class="bo bo-oops" aria-hidden="true"></i><p><b>Setup required</b></p><p class="muted">${esc(e.message)}</p>`);
    } else {
      showState('error', `<i class="bo bo-oops" aria-hidden="true"></i><p><b>Couldn't load candles</b></p><p class="muted">${esc(e.message)}</p><button class="primary small" id="retryBtn">Try again</button>`);
      $('retryBtn')?.addEventListener('click', load);
    }
  }
}

async function loadOlder() {
  if (state.loadingOlder || !state.hasMoreBefore || !state.order.length) return;
  state.loadingOlder = true;
  $('loadingOlder').hidden = false;
  const gen = state.gen;
  try {
    const oldest = state.order[0];
    const r = await getJSON(candlesUrl({ end: oldest - 1, limit: 1500 }));
    if (gen !== state.gen) return;
    const add = r.candles.filter((b) => !state.bars.has(b.t));
    if (!add.length) { state.hasMoreBefore = false; return; }
    const range = chart.timeScale().getVisibleLogicalRange();
    for (const b of add) state.bars.set(b.t, b);
    state.order = [...add.map((b) => b.t), ...state.order].sort((x, y) => x - y);
    setAll(range ? { from: range.from + add.length, to: range.to + add.length } : null);
    if (add.length < 50) state.hasMoreBefore = false;
  } catch (e) {
    toast(`Older history unavailable: ${e.message}`);
  } finally {
    state.loadingOlder = false;
    $('loadingOlder').hidden = true;
  }
}

async function loadDay() {
  const gen = state.gen;
  try {
    const q = await getJSON(`/api/v1/quote?symbol=${encodeURIComponent(state.symbol)}`);
    if (gen !== state.gen) return;
    state.dayRef = q.day?.previous_close ?? null;
    state.marketOpen = q.is_market_open;
    updateHeadPrice();
  } catch { /* quote is optional; chart still works */ }
}

// ---------- live stream ----------
function openStream() {
  closeStream();
  const gen = state.gen;
  const es = new EventSource(`/api/v1/stream?symbol=${encodeURIComponent(state.symbol)}&interval=${state.interval}`);
  state.es = es;
  let first = true;
  es.addEventListener('hello', (ev) => {
    const d = JSON.parse(ev.data);
    state.clockSkew = Date.parse(d.server_time) - Date.now();
    const wasDown = !first || state.esState === 'reconnecting';
    state.esState = 'open';
    if (wasDown) backfill('stream reconnected');
    first = false;
    renderFresh();
  });
  es.addEventListener('bar', (ev) => {
    if (gen !== state.gen) return;
    const b = JSON.parse(ev.data);
    putBar(b);
    state.lastPrice = b.close;
    updateHeadPrice();
    if (!hovering) updateLegend(null);
  });
  es.addEventListener('reconcile', (ev) => {
    if (gen !== state.gen) return;
    const d = JSON.parse(ev.data);
    for (const b of d.finalized) putBar(b);
    if (d.forming) putBar(d.forming);
    if (d.corrections?.length) {
      state.corrections = [...d.corrections, ...state.corrections].slice(0, 30);
      renderCorrections(true);
      markers.setMarkers(state.corrections.filter((c) => state.bars.has(c.t)).map((c) => ({
        time: c.t, position: 'aboveBar', color: C.gold, shape: 'circle', size: 0.6,
      })));
    }
    flash('truth');
  });
  es.addEventListener('status', (ev) => {
    const d = JSON.parse(ev.data);
    state.clockSkew = Date.parse(d.server_time) - Date.now();
    state.lastStatus = d;
    renderStatus();
  });
  es.onerror = () => {
    if (state.es !== es) return;
    state.esState = Date.now() < state.dropUntil ? 'dropped' : 'reconnecting';
    renderFresh();
  };
}
function closeStream() { if (state.es) { state.es.close(); state.es = null; } }

// After any interruption: refetch everything from the last final bar onward and merge.
async function backfill(reason) {
  const gen = state.gen;
  const lastFinal = [...state.order].reverse().find((t) => state.bars.get(t)?.final);
  const start = lastFinal ?? state.order[0];
  try {
    const r = await getJSON(candlesUrl({ start, limit: 5000 }));
    if (gen !== state.gen) return;
    let added = 0;
    for (const b of r.candles) { if (!state.bars.has(b.t)) added++; putBar(b); }
    toast(`Back live (${reason}). ${added ? `${added} missed bar${added > 1 ? 's' : ''} filled` : 'No bars missed'}, ${r.candles.length} re-checked against the API.`);
  } catch (e) {
    toast(`Backfill failed: ${e.message}`);
  }
}

// ---------- UI ----------
let hovering = false;
chart.subscribeCrosshairMove((p) => {
  hovering = !!(p && p.time);
  updateLegend(hovering ? state.bars.get(p.time) : null);
});

function fmt(n) {
  if (n == null || !Number.isFinite(n)) return '—';
  return n.toLocaleString('en-US', { minimumFractionDigits: state.precision, maximumFractionDigits: state.precision });
}
function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

function updateLegend(bar) {
  const b = bar || state.bars.get(state.order[state.order.length - 1]);
  const inst = state.instruments.find((i) => i.symbol === state.symbol);
  if (!b) { $('legend').innerHTML = `<span class="lg-sym">${esc(state.symbol || '')}</span>`; return; }
  const chg = b.close - b.open;
  const cls = chg >= 0 ? 'up' : 'down';
  const when = new Date(b.t * 1000);
  const ts = state.interval === '1day' ? when.toISOString().slice(0, 10) : when.toISOString().slice(0, 16).replace('T', ' ');
  $('legend').innerHTML = `
    <span class="lg-sym">${esc(state.symbol)} · ${LABEL[state.interval]}${inst ? ` · <span class="muted">${esc(inst.name)}</span>` : ''}</span>
    <span class="lg-ohlc">
      <span>O <b class="${cls}">${fmt(b.open)}</b></span>
      <span>H <b class="${cls}">${fmt(b.high)}</b></span>
      <span>L <b class="${cls}">${fmt(b.low)}</b></span>
      <span>C <b class="${cls}">${fmt(b.close)}</b></span>
      ${b.volume != null ? `<span>V <b>${Math.round(b.volume).toLocaleString('en-US')}</b></span>` : ''}
      <span class="${cls}">${chg >= 0 ? '+' : ''}${fmt(chg)} (${((chg / b.open) * 100).toFixed(2)}%)</span>
    </span>
    <span class="lg-tag ${b.final ? 'final' : 'forming'}">${b.final ? 'FINAL · provider candle' : 'FORMING · live ticks'}</span>
    <span class="lg-time">${ts} UTC</span>`;
}

function updateHeadPrice() {
  const last = state.bars.get(state.order[state.order.length - 1]);
  const px = state.lastPrice ?? last?.close;
  $('px').textContent = fmt(px);
  const ref = state.dayRef;
  if (ref && px != null) {
    const d = px - ref, pc = (d / ref) * 100;
    $('chg').textContent = `${d >= 0 ? '+' : ''}${pc.toFixed(2)}% 24h`;
    $('chg').className = `chg ${d >= 0 ? 'up' : 'down'}`;
  } else { $('chg').textContent = ''; }
  document.title = px != null ? `${fmt(px)} ${state.symbol} · Clashy Live` : 'Clashy Live';
}

function ago(ms) {
  if (ms == null) return '—';
  if (ms < 1000) return `${(ms / 1000).toFixed(1)} s`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)} s`;
  if (ms < 3_600_000) return `${Math.floor(ms / 60_000)} min`;
  return `${(ms / 3_600_000).toFixed(1)} h`;
}

function tickAge() {
  const s = state.lastStatus?.symbol;
  if (!s?.last_tick_at) return null;
  return Date.now() + state.clockSkew - Date.parse(s.last_tick_at);
}

function renderFresh() {
  const el = $('fresh');
  const s = state.lastStatus;
  const age = tickAge();
  let cls = 'idle', text = 'Connecting…';
  const closed = state.marketOpen === false;
  if (state.esState === 'dropped') { cls = 'bad'; text = 'Stream cut (simulated)'; }
  else if (state.esState === 'reconnecting') { cls = 'warn'; text = 'Reconnecting…'; }
  else if (s && s.state === 'setup_required') { cls = 'bad'; text = 'Setup required'; }
  else if (s && s.state === 'reconnecting' && s.symbol?.mode !== 'poll') { cls = 'warn'; text = 'Feed reconnecting…'; }
  else if (closed && (age == null || age > 15_000)) { cls = 'closed'; text = 'Market closed'; }
  else if (age != null) {
    const mode = s?.symbol?.mode === 'poll' ? 'REST' : 'LIVE';
    if (age < 5_000) { cls = 'ok'; text = `${mode} · ${ago(age)}`; }
    else if (age < 15_000) { cls = 'warn'; text = `${mode} · ${ago(age)} ago`; }
    else { cls = 'bad'; text = `Stale · ${ago(age)} ago`; }
  }
  el.className = `fresh ${cls}`;
  $('freshText').textContent = text;
  $('fClient').textContent = state.esState === 'open' ? 'Connected (SSE)' : state.esState === 'dropped' ? 'Cut on purpose' : state.esState === 'reconnecting' ? 'Reconnecting…' : '—';
  $('fAge').textContent = age == null ? '—' : `${ago(age)} ago`;
}

function renderStatus() {
  const s = state.lastStatus;
  if (!s) return;
  const up = { live: 'Connected', polling: 'REST polling (no WebSocket on key)', reconnecting: 'Reconnecting…', connecting: 'Connecting…', setup_required: 'Setup required', idle: 'Idle' }[s.state] || s.state;
  const retry = s.state === 'reconnecting' && s.next_retry_at ? Math.max(0, Math.round((Date.parse(s.next_retry_at) - Date.now() - state.clockSkew) / 1000)) : null;
  $('fState').textContent = s.state === 'polling' ? up : up + (retry != null ? ` (retry in ${retry} s)` : '');
  const m = s.symbol?.mode;
  $('fMode').textContent = m === 'ws' ? 'WebSocket ticks'
    : m === 'poll' ? `REST /price every ${Math.round((s.symbol.poll_every_ms || 0) / 1000)} s`
    : m === 'pending' ? 'Subscribing…' : '—';
  $('fRe').textContent = String(s.reconnects ?? 0);
  const it = s.integrity;
  if (it) {
    $('tLast').textContent = it.last_reconcile_at ? `${ago(Date.now() + state.clockSkew - Date.parse(it.last_reconcile_at))} ago${it.last_reconcile_ok === false ? ' · failed' : ''}` : '—';
    $('tNext').textContent = it.next_reconcile_at ? `in ${Math.max(0, Math.round((Date.parse(it.next_reconcile_at) - Date.now() - state.clockSkew) / 1000))} s` : '—';
    $('tFinal').textContent = String(it.finalized_by_rest);
    $('tTicks').textContent = it.ticks_applied.toLocaleString('en-US');
    if (it.corrections?.length && !state.corrections.length) { state.corrections = it.corrections; renderCorrections(); }
  }
}

function renderCorrections(fresh = false) {
  const ol = $('corr');
  if (!state.corrections.length) { ol.innerHTML = '<li class="empty">No tick-built bar has needed fixing yet.</li>'; return; }
  ol.innerHTML = state.corrections.slice(0, 6).map((c, i) => {
    const t = new Date(c.t * 1000).toISOString().slice(11, 16);
    const f = c.fields.map((k) => `<span>${k[0].toUpperCase()} ${fmt(c.was[k])} → <b>${fmt(c.now[k])}</b></span>`).join('');
    return `<li class="${fresh && i === 0 ? 'new' : ''}"><time>${t} UTC</time>${f}</li>`;
  }).join('');
}

function flash(cls) {
  const el = document.querySelector(`.${cls}-card`);
  if (!el) return;
  el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
}

let toastT;
function toast(msg) {
  let el = document.querySelector('.toast');
  if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.append(el); }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.remove('show'), 4200);
}

// ---------- controls ----------
function renderIntervals() {
  $('intervals').innerHTML = INTERVALS.map((i) =>
    `<button role="tab" aria-selected="${i === state.interval}" data-i="${i}">${LABEL[i]}</button>`).join('');
}
$('intervals').addEventListener('click', (e) => {
  const i = e.target.closest('button')?.dataset.i;
  if (!i || i === state.interval) return;
  state.interval = i; syncUrl(); renderIntervals(); load();
});

function renderSymbol() {
  const inst = state.instruments.find((i) => i.symbol === state.symbol);
  $('symName').textContent = state.symbol;
  $('symType').textContent = inst ? inst.type : '';
  $('symLogo').innerHTML = inst?.logo ? `<img src="${inst.logo}" alt="" width="26" height="26">` : `<span class="mono">${esc((state.symbol || '?')[0])}</span>`;
  $('symMenu').innerHTML = state.instruments.map((i) => `
    <li role="option" aria-selected="${i.symbol === state.symbol}" data-s="${esc(i.symbol)}" tabindex="0">
      <span class="sym-logo">${i.logo ? `<img src="${i.logo}" alt="" width="24" height="24">` : `<span class="mono">${esc(i.symbol[0])}</span>`}</span>
      <span><b>${esc(i.symbol)}</b><small>${esc(i.name)}</small></span>
      <em class="t-${i.type}">${esc(i.type)}</em>
    </li>`).join('');
}
function toggleMenu(open) {
  const m = $('symMenu');
  m.hidden = !open;
  $('symBtn').setAttribute('aria-expanded', String(open));
}
$('symBtn').addEventListener('click', () => toggleMenu($('symMenu').hidden));
$('symMenu').addEventListener('click', (e) => {
  const s = e.target.closest('li')?.dataset.s;
  if (!s) return;
  toggleMenu(false);
  if (s === state.symbol) return;
  state.symbol = s; state.lastPrice = null; state.dayRef = null; state.marketOpen = null;
  syncUrl(); renderSymbol(); load();
});
$('symMenu').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.click(); });
document.addEventListener('click', (e) => { if (!$('symWrap').contains(e.target)) toggleMenu(false); });

function syncUrl() {
  const q = new URLSearchParams({ s: state.symbol, i: state.interval });
  history.replaceState(null, '', `?${q}`);
}

chart.timeScale().subscribeVisibleLogicalRangeChange((r) => {
  if (!r) return;
  if (r.from < 25) loadOlder();
  const n = state.order.length;
  $('liveBtn').hidden = !(n && r.to < n - 3);
  if (!$('drawer').hidden) renderCurl();
});
$('liveBtn').addEventListener('click', () => chart.timeScale().scrollToRealTime());
$('fitBtn').addEventListener('click', () => {
  const n = state.order.length;
  chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, n - viewBars()), to: n + 4 });
});
document.addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea') || e.metaKey || e.ctrlKey) return;
  const ts = chart.timeScale();
  const r = ts.getVisibleLogicalRange();
  if (!r) return;
  const w = r.to - r.from;
  if (e.key === 'ArrowLeft') ts.setVisibleLogicalRange({ from: r.from - w * 0.15, to: r.to - w * 0.15 });
  else if (e.key === 'ArrowRight') ts.setVisibleLogicalRange({ from: r.from + w * 0.15, to: r.to + w * 0.15 });
  else if (e.key === '+' || e.key === '=') ts.setVisibleLogicalRange({ from: r.from + w * 0.15, to: r.to - w * 0.0 });
  else if (e.key === '-' || e.key === '_') ts.setVisibleLogicalRange({ from: r.from - w * 0.25, to: r.to });
  else if (e.key.toLowerCase() === 'l') ts.scrollToRealTime();
  else if (e.key.toLowerCase() === 'r') $('fitBtn').click();
  else if (e.key === 'Escape') { toggleMenu(false); closeDrawer(); }
  else return;
  e.preventDefault();
});

// Simulated network drop: cut only this browser's stream, then recover + backfill.
$('dropBtn').addEventListener('click', () => {
  state.dropUntil = Date.now() + 8000;
  closeStream();
  state.esState = 'dropped';
  renderFresh();
  $('dropBtn').disabled = true;
  let left = 8;
  $('dropBtn').textContent = `Stream cut · reconnecting in ${left} s`;
  const t = setInterval(() => {
    left--;
    if (left > 0) { $('dropBtn').textContent = `Stream cut · reconnecting in ${left} s`; return; }
    clearInterval(t);
    $('dropBtn').disabled = false;
    $('dropBtn').textContent = 'Simulate a network drop';
    state.esState = 'reconnecting';
    openStream(); // hello -> backfill()
  }, 1000);
});

// ---------- agent drawer ----------
function visibleRange() {
  const r = chart.timeScale().getVisibleLogicalRange();
  if (!r || !state.order.length) return null;
  const n = state.order.length;
  const a = Math.max(0, Math.ceil(r.from)), b = Math.min(n - 1, Math.floor(r.to));
  if (b < a) return null;
  return { start: state.order[a], end: state.order[b], count: b - a + 1 };
}
function renderCurl() {
  const v = visibleRange();
  const url = `${location.origin}${candlesUrl(v ? { start: v.start, end: v.end, limit: 5000 } : { limit: 200 })}`;
  $('curl').textContent = `curl -s "${url}"`;
  $('mcp').textContent = `{
  "mcpServers": {
    "clashy-live": { "type": "http", "url": "${location.origin}/mcp" }
  }
}`;
  $('integrityLink').href = `/api/v1/integrity?symbol=${encodeURIComponent(state.symbol)}&interval=${state.interval}`;
}
function openDrawer() {
  renderCurl();
  $('drawer').hidden = false; $('drawerBack').hidden = false;
  $('verifyOut').hidden = true;
}
function closeDrawer() { $('drawer').hidden = true; $('drawerBack').hidden = true; }
$('apiBtn').addEventListener('click', openDrawer);
$('drawerX').addEventListener('click', closeDrawer);
$('drawerBack').addEventListener('click', closeDrawer);
function copy(text, btn) {
  navigator.clipboard?.writeText(text).then(() => { btn.textContent = 'Copied'; setTimeout(() => (btn.textContent = 'Copy'), 1400); });
}
$('copyCurl').addEventListener('click', (e) => copy($('curl').textContent, e.target));
$('copyMcp').addEventListener('click', (e) => copy($('mcp').textContent, e.target));

$('verifyBtn').addEventListener('click', async () => {
  const v = visibleRange();
  const out = $('verifyOut');
  out.hidden = false; out.className = 'verify'; out.textContent = 'Fetching the API…';
  if (!v) { out.textContent = 'Nothing visible on the chart yet.'; return; }
  try {
    const r = await getJSON(candlesUrl({ start: v.start, end: v.end, limit: 5000 }));
    const onChart = state.order.filter((t) => t >= v.start && t <= v.end).map((t) => state.bars.get(t));
    const key = (b) => [b.t, b.open, b.high, b.low, b.close, b.final].join(',');
    let same = 0; const diff = [];
    const api = new Map(r.candles.map((b) => [b.t, b]));
    for (const b of onChart) {
      const a = api.get(b.t);
      if (a && key(a) === key(b)) same++;
      else diff.push({ t: b.t, chart: b, api: a });
    }
    const forming = r.candles.filter((b) => !b.final).length;
    if (!diff.length && onChart.length === r.candles.length) {
      out.className = 'verify ok';
      out.innerHTML = `<b>✓ ${same} of ${onChart.length} candles identical</b><span>API response = what the chart draws (open, high, low, close, final flag). ${forming ? `${forming} bar${forming > 1 ? 's' : ''} still provisional (<code>final:false</code>), waiting for the provider's closed candle.` : 'All bars final.'}</span>`;
    } else {
      // A tick can land between the chart's update and the API call: only the forming bar may differ.
      const onlyForming = diff.every((d) => d.chart && !d.chart.final && d.api && !d.api.final);
      out.className = onlyForming ? 'verify ok' : 'verify warn';
      out.innerHTML = onlyForming
        ? `<b>✓ ${same} of ${onChart.length} closed candles identical</b><span>Only the forming bar moved between the two reads (a new tick arrived). That's expected.</span>`
        : `<b>${diff.length} candle${diff.length > 1 ? 's' : ''} differ</b><span>Refresh the chart. First at ${new Date(diff[0].t * 1000).toISOString().slice(11, 16)} UTC.</span>`;
    }
  } catch (e) {
    out.className = 'verify warn'; out.textContent = `API error: ${e.message}`;
  }
});

// ---------- chart toolbar ----------
function applyView() {
  candles.applyOptions({ visible: view.type === 'candles' });
  line.applyOptions({ visible: view.type === 'line' });
  area.applyOptions({ visible: view.type === 'area' });
  ema20.applyOptions({ visible: view.ema20 });
  ema50.applyOptions({ visible: view.ema50 });
  chart.priceScale('right').applyOptions({ mode: view.log ? PriceScaleMode.Logarithmic : PriceScaleMode.Normal });
  for (const b of document.querySelectorAll('#typeSeg button')) b.setAttribute('aria-pressed', String(b.dataset.type === view.type));
  $('ema20').setAttribute('aria-pressed', String(view.ema20));
  $('ema50').setAttribute('aria-pressed', String(view.ema50));
  $('volTg').setAttribute('aria-pressed', String(view.vol));
  $('logTg').setAttribute('aria-pressed', String(view.log));
  setAll(chart.timeScale().getVisibleLogicalRange());
}
$('typeSeg').addEventListener('click', (e) => { const t = e.target.closest('button')?.dataset.type; if (t) { view.type = t; applyView(); } });
$('ema20').addEventListener('click', () => { view.ema20 = !view.ema20; applyView(); });
$('ema50').addEventListener('click', () => { view.ema50 = !view.ema50; applyView(); });
$('volTg').addEventListener('click', () => { view.vol = !view.vol; applyView(); });
$('logTg').addEventListener('click', () => { view.log = !view.log; applyView(); });
$('shotBtn').addEventListener('click', () => {
  const canvas = chart.takeScreenshot();
  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = `clashy-live-${state.symbol.replace('/', '')}-${state.interval}-${new Date().toISOString().slice(0, 19).replace(/:/g, '')}Z.png`;
  a.click();
});
$('fullBtn').addEventListener('click', toggleFull);
function toggleFull() {
  const el = document.querySelector('.chart-card');
  if (document.fullscreenElement) document.exitFullscreen(); else el.requestFullscreen?.();
}
document.addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'f' && !e.target.closest('input, textarea')) toggleFull(); });

// ---------- Ask Bo (AI agent over the same read-only tools) ----------
const bo = { history: [], busy: false };
function md(text) {
  // Tiny safe renderer: escape first, then **bold**, `code`, and "- " bullets.
  const lines = esc(text).split('\n');
  let html = '', inList = false;
  for (const l of lines) {
    const li = /^\s*[-*] (.*)/.exec(l);
    if (li) { if (!inList) { html += '<ul>'; inList = true; } html += `<li>${inline(li[1])}</li>`; continue; }
    if (inList) { html += '</ul>'; inList = false; }
    if (l.trim()) html += `<p>${inline(l)}</p>`;
  }
  if (inList) html += '</ul>';
  return html;
  function inline(s) { return s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>'); }
}
function boAppend(cls, html) {
  const el = document.createElement('div');
  el.className = `bo-msg ${cls}`;
  el.innerHTML = html;
  $('boLog').append(el);
  $('boLog').scrollTop = $('boLog').scrollHeight;
  return el;
}
async function askBo(question) {
  if (bo.busy || !question.trim()) return;
  bo.busy = true;
  $('boSend').disabled = true;
  $('boChips').hidden = true;
  boAppend('me', esc(question));
  const thinking = boAppend('think', '<i class="bo bo-think bo-xs" aria-hidden="true"></i><span>Bo is reading the data…</span>');
  let answer = '';
  const calls = new Map();
  try {
    const r = await fetch('/api/agent/ask', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ question, symbol: state.symbol, interval: state.interval, history: bo.history }),
    });
    if (!r.ok) { const b = await r.json().catch(() => ({})); throw new Error(b.error || `HTTP ${r.status}`); }
    const reader = r.body.getReader(); const dec = new TextDecoder(); let buf = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
        const ev = /^event: (.*)$/m.exec(chunk)?.[1]; const data = JSON.parse(/^data: (.*)$/m.exec(chunk)?.[1] || '{}');
        if (ev === 'tool_call') {
          const args = Object.entries(data.input || {}).map(([k, v]) => `${k}=${typeof v === 'string' ? v : JSON.stringify(v)}`).join(' ');
          calls.set(data.id, boAppend('tool', `<span class="tool-name">${esc(data.name)}</span><span class="tool-args">${esc(args)}</span><span class="tool-res">calling…</span>`));
          thinking.before(calls.get(data.id));
        } else if (ev === 'tool_result') {
          const el = calls.get(data.id);
          if (el) { el.querySelector('.tool-res').textContent = data.error ? `error: ${data.error}` : `✓ ${data.summary} · ${data.ms} ms`; el.classList.add(data.error ? 'err' : 'ok'); }
        } else if (ev === 'text') {
          answer += (answer ? '\n\n' : '') + data.text;
        } else if (ev === 'error') {
          throw new Error(data.error);
        } else if (ev === 'done') {
          thinking.remove();
          boAppend('bot', md(answer || '(no answer)') + `<small>${esc(data.model)} · ${calls.size} tool call${calls.size === 1 ? '' : 's'} · same API as the chart</small>`);
        }
      }
    }
    bo.history.push({ role: 'user', content: question }, { role: 'assistant', content: answer });
  } catch (e) {
    thinking.remove();
    boAppend('err', `<i class="bo bo-oops bo-xs" aria-hidden="true"></i><span>${esc(e.message)}</span>`);
  } finally {
    bo.busy = false;
    $('boSend').disabled = false;
  }
}
$('boForm').addEventListener('submit', (e) => { e.preventDefault(); const q = $('boInput').value; $('boInput').value = ''; askBo(q); });
$('boChips').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) askBo(b.textContent); });

// ---------- boot ----------
if (new URLSearchParams(location.search).get('agents') === '1') setTimeout(() => document.getElementById('apiBtn')?.click(), 1200);
setInterval(renderFresh, 100); // the freshness clock ticks visibly between server updates

async function boot() {
  renderIntervals();
  try {
    const r = await getJSON('/api/v1/instruments');
    state.instruments = r.instruments;
    if (!state.symbol || !r.instruments.some((i) => i.symbol === state.symbol)) state.symbol = r.instruments[0]?.symbol;
  } catch (e) {
    showState('error', `<i class="bo bo-oops" aria-hidden="true"></i><p><b>Server unreachable</b></p><p class="muted">${esc(e.message)}</p>`);
    return;
  }
  syncUrl();
  renderSymbol();
  load();
}
boot();
