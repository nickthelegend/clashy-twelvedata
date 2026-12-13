// "Ask Bo": a real Claude agent that reads the market ONLY through the same read-only tools the
// MCP server exposes. Every tool call is streamed to the browser so people can see what it read.
import Anthropic from '@anthropic-ai/sdk';
import { INTERVALS } from './store.mjs';

const MODEL = process.env.AGENT_MODEL || 'claude-haiku-5-5';
const MAX_STEPS = 6;

const SYSTEM = `You are Bo, the market analyst inside Clashy Live, a real-time chart app.
You can only see market data through your tools. They return exactly the candles the chart shows, from Twelve Data.
Rules:
- Always call a tool before stating any price, move or time. Never guess numbers.
- Times are UTC. Say which bars were still forming (final:false) if they affect the answer.
- If a tool says the feed is stale, reconnecting or the market is closed, say so first.
- Keep answers short: 2-5 sentences or a tight list. Plain words, no hype.
- You describe data. You don't give personal financial advice or tell people to buy or sell.`;

function tools(defaultSymbol) {
  const sym = { type: 'string', description: `Instrument symbol, e.g. ${defaultSymbol}` };
  return [
    { name: 'list_instruments', description: 'List the instruments and intervals available.', input_schema: { type: 'object', properties: {} } },
    {
      name: 'get_candles',
      description: 'OHLC candles exactly as drawn on the chart (UTC, ascending). final:false = bar still forming from live ticks.',
      input_schema: {
        type: 'object',
        properties: {
          symbol: sym,
          interval: { type: 'string', enum: Object.keys(INTERVALS) },
          limit: { type: 'integer', description: 'How many of the newest bars (max 500)' },
          start: { type: 'string', description: 'Optional ISO 8601 or unix seconds, UTC' },
          end: { type: 'string', description: 'Optional ISO 8601 or unix seconds, UTC' },
        },
        required: ['symbol', 'interval'],
      },
    },
    { name: 'get_quote', description: 'Latest live price, its age and source, plus today\'s stats.', input_schema: { type: 'object', properties: { symbol: sym }, required: ['symbol'] } },
    { name: 'get_feed_status', description: 'Live feed health: connected/reconnecting, last tick age per symbol, reconnects, reconciliation stats.', input_schema: { type: 'object', properties: {} } },
  ];
}

function toSec(v) {
  if (v == null || v === '') return null;
  if (/^\d+$/.test(String(v))) return Number(v);
  const ms = Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(v) ? v : v + 'Z');
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
}

async function runTool(name, input, engine) {
  switch (name) {
    case 'list_instruments':
      return { instruments: engine.instruments.map(({ symbol, name, type }) => ({ symbol, name, type })), intervals: Object.keys(INTERVALS) };
    case 'get_candles': {
      const r = await engine.candles({
        symbol: input.symbol, interval: input.interval,
        from: toSec(input.start), to: toSec(input.end), limit: Math.min(500, input.limit || 60),
      });
      // Compact rows keep the context small: [time, o, h, l, c, v, final]
      return {
        symbol: r.symbol, interval: r.interval, timezone: 'UTC', as_of: r.as_of,
        columns: ['time', 'open', 'high', 'low', 'close', 'volume', 'final'],
        rows: r.candles.map((c) => [c.time.slice(0, 16), c.open, c.high, c.low, c.close, c.volume, c.final]),
        feed: engine.feed.status().symbols[r.symbol] || null,
      };
    }
    case 'get_quote':
      return engine.quote(input.symbol);
    case 'get_feed_status': {
      const st = engine.feed.status();
      return { ...st, reconciliation: [...engine.store.series.values()].map((s) => {
        const i = engine.integrity(s.symbol, s.interval);
        return { series: i.series, provisional_bars: i.provisional_bars, finalized_by_rest: i.finalized_by_rest, corrections: i.corrections.length, last_reconcile_at: i.last_reconcile_at };
      }) };
    }
    default:
      throw new Error(`unknown tool ${name}`);
  }
}

export function agentConfigured() { return !!process.env.ANTHROPIC_API_KEY; }

// Streams events to `emit(type, data)`: step, tool_call, tool_result, text, done, error.
export async function askAgent({ question, symbol, interval, history = [], engine, emit }) {
  if (!agentConfigured()) throw Object.assign(new Error('Setup required: ANTHROPIC_API_KEY is not set on the server'), { status: 503 });
  const client = new Anthropic();
  const messages = [
    ...history.slice(-6).map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content).slice(0, 2000) })),
    { role: 'user', content: `The user is looking at ${symbol} on the ${interval} chart. Current server time ${new Date().toISOString()}.\n\nQuestion: ${question}` },
  ];
  const toolDefs = tools(symbol);
  let usage = { input: 0, output: 0 };
  for (let step = 0; step < MAX_STEPS; step++) {
    let res;
    try {
      res = await client.messages.create({
        model: MODEL,
        max_tokens: 2000,
        system: SYSTEM,
        output_config: { effort: 'low' },
        tools: toolDefs,
        messages,
      });
    } catch (e) {
      if (e instanceof Anthropic.RateLimitError) throw Object.assign(new Error('The AI provider is rate limiting; try again in a minute.'), { status: 429 });
      if (e instanceof Anthropic.AuthenticationError) throw Object.assign(new Error('Setup required: the server\'s ANTHROPIC_API_KEY was rejected'), { status: 503 });
      if (e instanceof Anthropic.APIError) throw Object.assign(new Error(`AI provider error ${e.status}: ${e.message}`), { status: 502 });
      throw e;
    }
    usage.input += res.usage?.input_tokens || 0;
    usage.output += res.usage?.output_tokens || 0;
    if (res.stop_reason === 'refusal') { emit('text', { text: 'I can\'t help with that one.' }); break; }
    for (const b of res.content) if (b.type === 'text' && b.text.trim()) emit('text', { text: b.text });
    const calls = res.content.filter((b) => b.type === 'tool_use');
    if (res.stop_reason !== 'tool_use' || !calls.length) break;
    messages.push({ role: 'assistant', content: res.content });
    const results = await Promise.all(calls.map(async (c) => {
      emit('tool_call', { id: c.id, name: c.name, input: c.input });
      const t0 = Date.now();
      try {
        const out = await runTool(c.name, c.input || {}, engine);
        emit('tool_result', { id: c.id, name: c.name, ms: Date.now() - t0, summary: summarize(c.name, out) });
        return { type: 'tool_result', tool_use_id: c.id, content: JSON.stringify(out) };
      } catch (e) {
        emit('tool_result', { id: c.id, name: c.name, ms: Date.now() - t0, error: e.message });
        return { type: 'tool_result', tool_use_id: c.id, content: `Error: ${e.message}`, is_error: true };
      }
    }));
    messages.push({ role: 'user', content: results });
  }
  emit('done', { model: MODEL, usage });
}

function summarize(name, out) {
  if (name === 'get_candles') {
    const rows = out.rows || [];
    const forming = rows.filter((r) => r[6] === false).length;
    return rows.length
      ? `${rows.length} candles ${out.symbol} ${out.interval}, ${rows[0][0]} → ${rows[rows.length - 1][0]} UTC${forming ? `, ${forming} forming` : ''}`
      : 'no candles';
  }
  if (name === 'get_quote') return `${out.symbol} ${out.price} (${out.price_source})`;
  if (name === 'get_feed_status') return `feed ${out.state}, ${out.ticks} ticks, ${out.reconnects} reconnects`;
  if (name === 'list_instruments') return `${out.instruments.length} instruments`;
  return 'ok';
}
