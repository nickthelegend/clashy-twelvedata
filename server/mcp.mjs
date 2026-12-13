// Minimal read-only MCP server over streamable HTTP (JSON responses, stateless).
// Spec: https://modelcontextprotocol.io  — methods: initialize, ping, tools/list, tools/call.
import { INTERVALS } from './store.mjs';

const PROTOCOL = '2025-06-18';

function tools(config) {
  const sym = { type: 'string', description: 'Instrument symbol, e.g. BTC/USD', default: config.defaultSymbol };
  const ro = { readOnlyHint: true, openWorldHint: false };
  return [
    { name: 'list_instruments', description: 'List the instruments and intervals Clashy Live serves.', inputSchema: { type: 'object', properties: {} }, annotations: ro },
    {
      name: 'get_candles',
      description: 'OHLC candles exactly as the Clashy Live chart draws them. final:false marks the still-forming bar built from live ticks; closed bars are the provider\'s (Twelve Data) candles.',
      inputSchema: { type: 'object', properties: {
        symbol: sym,
        interval: { type: 'string', enum: Object.keys(INTERVALS), default: '1min' },
        limit: { type: 'integer', default: 100, maximum: 1000 },
        start: { type: 'string', description: 'unix seconds or ISO 8601 (UTC)' },
        end: { type: 'string', description: 'unix seconds or ISO 8601 (UTC)' },
      } },
      annotations: ro,
    },
    { name: 'get_quote', description: 'Latest live price for a symbol, with its age and the day\'s stats.', inputSchema: { type: 'object', properties: { symbol: sym } }, annotations: ro },
    { name: 'get_feed_status', description: 'Live feed state: connected or reconnecting, tick age per symbol, reconnect count, last reconciliation.', inputSchema: { type: 'object', properties: {} }, annotations: ro },
  ];
}

function toSec(v) {
  if (v == null || v === '') return null;
  if (/^\d+$/.test(String(v))) return Number(v);
  const ms = Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(v) ? v : v + 'Z');
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
}

async function callTool(name, args, { engine, config }) {
  switch (name) {
    case 'list_instruments':
      return { instruments: engine.instruments, intervals: Object.keys(INTERVALS) };
    case 'get_candles': {
      const r = await engine.candles({
        symbol: args.symbol || config.defaultSymbol, interval: args.interval || '1min',
        from: toSec(args.start), to: toSec(args.end), limit: Math.min(1000, args.limit || 100),
      });
      return r;
    }
    case 'get_quote':
      return engine.quote(args.symbol || config.defaultSymbol);
    case 'get_feed_status': {
      const st = engine.feed.status();
      return { ...st, series: [...engine.store.series.values()].map((s) => engine.integrity(s.symbol, s.interval)) };
    }
    default: {
      const e = new Error(`Unknown tool ${name}`); e.rpc = -32602; throw e;
    }
  }
}

async function readBody(req, max = 1 << 20) {
  let size = 0; const chunks = [];
  for await (const c of req) { size += c.length; if (size > max) throw new Error('body too large'); chunks.push(c); }
  return Buffer.concat(chunks).toString('utf8');
}

export async function handleMcp(req, res, ctx) {
  const headers = { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store' };
  if (req.method === 'GET') {
    // No server-initiated stream in this stateless server.
    res.writeHead(405, headers);
    return res.end(JSON.stringify({ error: 'Use POST with JSON-RPC. This MCP server is stateless and read-only.' }));
  }
  if (req.method !== 'POST') { res.writeHead(405, headers); return res.end('{}'); }
  let msg;
  try { msg = JSON.parse(await readBody(req)); } catch {
    res.writeHead(400, headers);
    return res.end(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }));
  }
  const handleOne = async (m) => {
    if (m.id === undefined) return null; // notification
    try {
      let result;
      switch (m.method) {
        case 'initialize':
          result = {
            protocolVersion: PROTOCOL,
            capabilities: { tools: { listChanged: false } },
            serverInfo: { name: 'clashy-live', title: 'Clashy Live market data (read-only)', version: '1.0.0' },
            instructions: 'Read-only market data from Twelve Data, identical to the Clashy Live chart. Candles with final:false are still forming.',
          };
          break;
        case 'ping': result = {}; break;
        case 'tools/list': result = { tools: tools(ctx.config) }; break;
        case 'tools/call': {
          const { name, arguments: args = {} } = m.params || {};
          try {
            const data = await callTool(name, args, ctx);
            result = { content: [{ type: 'text', text: JSON.stringify(data) }], structuredContent: data, isError: false };
          } catch (e) {
            if (e.rpc) throw e;
            result = { content: [{ type: 'text', text: `Error: ${e.message}` }], isError: true };
          }
          break;
        }
        default: {
          const e = new Error(`Method not found: ${m.method}`); e.rpc = -32601; throw e;
        }
      }
      return { jsonrpc: '2.0', id: m.id, result };
    } catch (e) {
      return { jsonrpc: '2.0', id: m.id, error: { code: e.rpc || -32603, message: e.message } };
    }
  };
  const out = Array.isArray(msg)
    ? (await Promise.all(msg.map(handleOne))).filter(Boolean)
    : await handleOne(msg);
  if (out == null || (Array.isArray(out) && !out.length)) { res.writeHead(202, headers); return res.end(); }
  res.writeHead(200, headers);
  res.end(JSON.stringify(out));
}
