# Clashy on Twelve Data

**Demo film (4:59, recorded live on the deployed site):** https://github.com/nickthelegend/clashy-twelvedata/releases/download/demo-2026-12-13/clashy-twelvedata-demo.mp4

**Clashy is a PvP trading game: 60-second clashes against a rival, 118 trading games, squads. This edition runs every
game on Twelve Data's live prices, next to a pro chart for people and the same candles for AI agents.**
Built in one day for the Twelve Data Full-stack Hackathon (Dubai, Dec 13, 2026).

**Live:** https://clashy-live.201-18-198-162.sslip.io (the game) ·
[/chart/](https://clashy-live.201-18-198-162.sslip.io/chart/) (pro chart + Ask Bo) · `/api/v1/*` and `/mcp` (agents)

| Path | What |
|---|---|
| `/` | The Clashy game ([`app/`](app), an Expo app; web build served by this server): the practice clash vs Clashy Bot, the Games screen with a live Twelve Data tape, and every game whose markets Twelve Data prices. Ticks drive the rounds; the replay games use only Twelve Data's closed (`final`) candles. A closed market never counts as live. |
| `/chart/` | The pro chart: smooth pan and zoom, freshness pill, gap backfill, candle-truth log, Ask Bo (Claude Haiku 5.5 with the same MCP tools) |
| `/api/v1/*`, `/mcp` | Read-only API and MCP server over the one candle store the game and chart read |

### How the game uses Twelve Data
- `GET /api/v1/prices` (one call a second, no credit cost: it reads the server's live store) feeds every game screen: price, tick time, day change and `market_open`.
- The practice clash rolls only coins Twelve Data is pricing right now, and refuses to start on a stale price.
- Replay games (the rewind games and Who's That Alt) read `GET /api/v1/candles` and keep only `final: true` bars.
- Games that need data Twelve Data doesn't have (meme market caps, holder counts) are left out of this edition, never faked.

### Build the game
```bash
cd app && npm install && bash scripts/export-td.sh   # writes app/dist-td
GAME_DIR=app/dist-td node server/index.mjs           # game at /, chart at /chart/
```
On the VPS the build is copied to `./game` and mounted read-only (see `deploy/docker-compose.yml`). The Twelve Data
pieces are `app/src/data/twelvedata.ts`, `app/src/games/feed.ts`, `app/src/games/kit/candles.ts`,
`app/src/chain/paper-clash.ts` and `app/src/ui/td-tape.tsx`.

## The chart and agent API

| For people | For agents |
|---|---|
| TradingView Lightweight Charts with kinetic pan, wheel and pinch zoom, and lazy-loaded history when you scroll left | `GET /api/v1/candles`: the same store the chart reads, with `final` flags |
| Freshness pill that counts up between ticks (LIVE / stale / reconnecting / market closed) | MCP server at `/mcp` (streamable HTTP, read-only tools) |
| Forming bar drawn with a gold outline, so it can't be mistaken for a closed candle | OpenAPI 3.1 at `/openapi.json`, `llms.txt`, SSE stream |
| "Candle truth" panel: every tick-built bar that Twelve Data's closed candle corrected | `/api/v1/integrity`: the same correction log, as JSON |
| Simulate a network drop: the stream reconnects and backfills the gap | "Verify it matches the chart": diffs the API response against the drawn bars |

## How the data stays correct

```
Twelve Data WebSocket ──ticks──▶ forming bar only (final:false, source "ticks")
                                        │ bar closes
Twelve Data REST time_series ──────────▶ provider candle replaces it (final:true, source "rest")
                                        │ any difference is logged as a correction
                       one candle store ─┬─▶ chart (SSE)
                                         └─▶ /api/v1/candles, /mcp  (agents)
```

- **Ticks are never final candles.** Each tick only moves the forming bar. Bucket boundaries are anchored on the provider's own bar start times, so no alignment is invented.
- **Reconciliation.** 2.5 s after each bar closes, the server asks REST for the last bars and overwrites ours. If the provider hasn't published the closed bar yet, it retries 12 s later. Every tick-built bar that differed from the provider's candle is recorded (`was → now`).
- **Reconnects.** The upstream socket reconnects with exponential backoff and jitter (1 s up to 30 s), sends a heartbeat every 10 s, and has a watchdog that treats 30 s of silence as a dead socket. After any outage the server backfills the gap from REST. The browser stream reconnects on its own and refetches from the last final bar.
- **Credit governor.** All REST calls go through a per-minute budget (`TD_CREDITS_PER_MIN`) with priorities: reconcile > backfill > history > quotes. If the plan refuses the WebSocket, the app falls back to REST `/price` polling, labelled "REST" in the UI, and never overspends.
- **The key stays on the server.** It is sent in the `Authorization: apikey …` header and never reaches the browser or a log line.

## API (read-only, no auth, CORS open)

| Endpoint | What |
|---|---|
| `GET /api/v1/candles?symbol=BTC/USD&interval=1min&start&end&limit` | Candles (UTC, ascending), `final` + `source` on each, plus `feed` freshness |
| `GET /api/v1/quote?symbol=` | Live price (tick), its age and source, plus day stats |
| `GET /api/v1/instruments` | Symbols and intervals (`1min 5min 15min 30min 1h 4h 1day`) |
| `GET /api/v1/integrity?symbol=&interval=` | Provisional bars, finalized count, corrections, next reconcile |
| `GET /api/v1/health` | Feed state, reconnects, REST budget |
| `GET /api/v1/stream?symbol=&interval=` | SSE: `bar`, `reconcile`, `status` (1 Hz) |
| `POST /mcp` | MCP tools: `list_instruments`, `get_candles`, `get_quote`, `get_feed_status` |

```bash
curl -s "https://clashy-live.201-18-198-162.sslip.io/api/v1/candles?symbol=BTC/USD&interval=1min&limit=5"
```

Claude Code / Claude Desktop MCP config:
```json
{ "mcpServers": { "clashy-live": { "type": "http", "url": "https://clashy-live.201-18-198-162.sslip.io/mcp" } } }
```

## Run it

```bash
cp .env.example .env        # put your TWELVE_DATA_API_KEY in .env (gitignored)
pnpm install
pnpm build                  # web -> web/dist
pnpm start                  # http://localhost:8787
pnpm test                   # store unit tests
pnpm test:live              # live API + MCP tests against the running server (real Twelve Data, no mocks)
```

Without a key the server starts, but says **Setup required** and serves no data.

## Stack
- Node 24, zero runtime dependencies: `node:http`, the built-in WebSocket client and `fetch`.
- Vite with TradingView Lightweight Charts™ 5 (Apache-2.0, attribution shown on the chart).
- Docker, deployed behind Traefik on a VPS.

## Credits
- Market data: [Twelve Data](https://twelvedata.com).
- Charts: [TradingView Lightweight Charts™](https://www.tradingview.com/lightweight-charts/).
- Brand and mascot (Bo): Clashy.
- Built with Claude Code.

MIT © 2026 Nivesh Gajengi
