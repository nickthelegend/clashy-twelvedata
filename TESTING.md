# Testing

All tests run against real code paths. No mocked Twelve Data responses, no stubbed sockets.

| Suite | Command | What it covers | Result (Dec 13, 2026) |
|---|---|---|---|
| Candle store | `pnpm test` | REST bars final after close, ticks never final, provider candle replaces a tick-built bar and logs the correction, late ticks ignored, provider forming bar keeps newer tick extremes, outage gap fill, range slicing | 7/7 pass |
| Live API + MCP | `pnpm test:live` (server running, real Twelve Data key) | candles sorted/UTC/final flags, exact range queries, loud 400/404 on bad input, MCP `initialize` / `tools/list` / `tools/call get_candles`, POST rejected (read-only) | 5/5 pass |
| UI | headless Chrome at 1440 and 375 px | no horizontal overflow at 375, no console errors, Verify drawer: API response identical to drawn candles (121/121) | pass |
| Agent | `POST /api/agent/ask` | Claude Haiku 5.5 calls `get_feed_status`, `get_candles`, `get_quote` on the live store and answers with UTC times | pass |

Not automated: the WebSocket path on a paid key (the public `demo` key has no WebSocket, so the app falls back to REST `/price` polling, which the UI labels "REST").
