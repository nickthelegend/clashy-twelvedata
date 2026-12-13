# Twelve Data Full-stack Hackathon: submission (Sunday, Dec 13, 2026)

> Fill the exact fields from the brief posted in Slack #hackathon-sunday at 12:12 Dubai. Draft answers below.

| Field | Answer |
|---|---|
| Project | Clashy on Twelve Data |
| Team | Xorr (solo: Nivesh Gajengi) |
| One line | Clashy, a PvP trading game, running every clash and game on Twelve Data's live prices, with a smooth pro chart for people and the same candles for AI agents (read-only API + MCP). |
| Live app | https://clashy-live.201-18-198-162.sslip.io |
| Demo film (4:59) | https://github.com/nickthelegend/clashy-twelvedata/releases/download/demo-2026-12-13/clashy-twelvedata-demo.mp4 |
| Repo | https://github.com/nickthelegend/clashy-twelvedata (game in app/, server, chart, API, MCP) |
| API | `GET /api/v1/candles`, `/quote`, `/instruments`, `/integrity`, `/health`, `/stream` (SSE); OpenAPI at `/openapi.json`; `llms.txt` |
| MCP | `https://clashy-live.201-18-198-162.sslip.io/mcp` (streamable HTTP; tools: list_instruments, get_candles, get_quote, get_feed_status) |
| Twelve Data endpoints used | REST `time_series` (history + reconciliation), `quote`, `price` (fallback polling); WebSocket `quotes/price` (live ticks) |

## What makes it different
0. **It's a game, not a dashboard.** Practice clashes against Clashy Bot and 118 trading games run on Twelve Data ticks; replays use only its closed candles; closed markets are never shown as live.
1. **Candles you can trust.** Ticks only move the forming bar (gold outline). After each close the server replaces it with Twelve Data's own candle and logs every correction (`was → now`) in the UI and at `/api/v1/integrity`.
2. **Freshness you can see.** The pill counts the tick age every 100 ms and turns amber at 5 s and red at 15 s. It also shows "Reconnecting", "REST polling" or "Market closed".
3. **Reconnects without gaps.** The upstream socket has backoff, heartbeat and a watchdog, then backfills from REST. The browser stream reconnects and refetches from the last final bar. There's a one-click drop demo.
4. **One store, two audiences.** The chart uses only the public read-only API, so humans and agents see identical data. "Verify it matches the chart" proves it on screen.
5. **A real agent.** Ask Bo (Claude Haiku 5.5) answers questions using the same four MCP tools, and every call is visible.

## Tech
Node 24 (no framework), TradingView Lightweight Charts 5, Vite, Anthropic SDK, Docker behind Traefik. MIT.
