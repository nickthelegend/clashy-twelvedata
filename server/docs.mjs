import { INTERVALS } from './store.mjs';

export function openapi(config) {
  const symbolParam = { name: 'symbol', in: 'query', schema: { type: 'string', default: config.defaultSymbol }, description: 'Instrument symbol, e.g. BTC/USD. See /api/v1/instruments.' };
  const intervalParam = { name: 'interval', in: 'query', schema: { type: 'string', enum: Object.keys(INTERVALS), default: '1min' } };
  const candle = {
    type: 'object',
    required: ['t', 'time', 'open', 'high', 'low', 'close', 'final', 'source'],
    properties: {
      t: { type: 'integer', description: 'Bar open time, unix seconds (UTC)' },
      time: { type: 'string', format: 'date-time' },
      open: { type: 'number' }, high: { type: 'number' }, low: { type: 'number' }, close: { type: 'number' },
      volume: { type: ['number', 'null'], description: 'null when the provider gives no volume for this instrument or the bar is tick-built' },
      final: { type: 'boolean', description: 'true = the provider\'s closed candle from REST time_series. false = still forming (built from live ticks, replaced by the provider candle after close).' },
      source: { type: 'string', enum: ['rest', 'rest+ticks', 'ticks'] },
    },
  };
  return {
    openapi: '3.1.0',
    info: {
      title: 'Clashy Live market data API (read-only)',
      version: '1.0.0',
      description: 'The same candles the Clashy Live chart draws, for AI agents. Data: Twelve Data (REST time_series + WebSocket price stream). Ticks only ever update the forming bar; closed bars are always the provider\'s own candles.',
    },
    servers: [{ url: config.publicUrl || '/' }],
    paths: {
      '/api/v1/candles': {
        get: {
          operationId: 'getCandles',
          summary: 'OHLC candles, exactly as drawn on the chart',
          parameters: [symbolParam, intervalParam,
            { name: 'start', in: 'query', schema: { type: 'string' }, description: 'Unix seconds or ISO 8601 (UTC if no offset). Inclusive.' },
            { name: 'end', in: 'query', schema: { type: 'string' }, description: 'Unix seconds or ISO 8601. Inclusive.' },
            { name: 'limit', in: 'query', schema: { type: 'integer', default: 500, maximum: 5000 }, description: 'Newest N bars in the range.' }],
          responses: { 200: { description: 'Candles', content: { 'application/json': { schema: {
            type: 'object', properties: {
              symbol: { type: 'string' }, interval: { type: 'string' }, timezone: { const: 'UTC' },
              as_of: { type: 'string', format: 'date-time' }, reconciled_at: { type: ['string', 'null'] },
              provisional_bars: { type: 'integer' }, has_more_before: { type: 'boolean' },
              feed: { type: ['object', 'null'], description: 'Freshness of the live feed for this symbol' },
              candles: { type: 'array', items: candle },
            } } } } } },
        },
      },
      '/api/v1/quote': { get: { operationId: 'getQuote', summary: 'Latest price (live tick) plus the day\'s stats', parameters: [symbolParam], responses: { 200: { description: 'Quote' } } } },
      '/api/v1/instruments': { get: { operationId: 'listInstruments', summary: 'Instruments and intervals served', responses: { 200: { description: 'List' } } } },
      '/api/v1/integrity': { get: { operationId: 'getIntegrity', summary: 'Reconciliation log for a series: provisional bars, corrections, last reconcile', parameters: [symbolParam, intervalParam], responses: { 200: { description: 'Integrity' } } } },
      '/api/v1/health': { get: { operationId: 'getHealth', summary: 'Feed state, freshness, reconnects, REST credit budget', responses: { 200: { description: 'Health' } } } },
      '/api/v1/stream': { get: { operationId: 'stream', summary: 'Server-sent events: bar (forming bar updates), reconcile (bars finalized from REST), status (1 Hz freshness)', parameters: [symbolParam, intervalParam], responses: { 200: { description: 'text/event-stream' } } } },
    },
  };
}

export function llmsTxt(config) {
  const base = config.publicUrl || '';
  return `# Clashy Live: real-time market data for agents (read-only)

Same data the Clashy Live chart shows. Source: Twelve Data. All times UTC.

## Endpoints (GET, no auth, JSON)
- ${base}/api/v1/candles?symbol=BTC/USD&interval=1min&limit=200
  Candles. Each has final:true (provider's closed candle) or final:false (forming, tick-built).
  Optional start/end (unix seconds or ISO 8601). Intervals: ${Object.keys(INTERVALS).join(', ')}.
- ${base}/api/v1/quote?symbol=BTC/USD  latest live price + day stats
- ${base}/api/v1/instruments          what is served
- ${base}/api/v1/integrity?symbol=BTC/USD&interval=1min  reconciliation log
- ${base}/api/v1/health               feed state and freshness
- ${base}/api/v1/stream?symbol=BTC/USD&interval=1min  SSE live updates

## MCP (streamable HTTP, read-only tools)
- ${base}/mcp  tools: list_instruments, get_candles, get_quote, get_feed_status

## Rules for agents
- Treat final:false bars as provisional. They will be replaced by the provider's candle after the bar closes.
- Check feed.last_tick_age_ms before acting on a price; the chart turns amber after 5 s and red after 15 s.
- OpenAPI: ${base}/openapi.json
`;
}
