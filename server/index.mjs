// Clashy Live server: one process holds the Twelve Data key, the live feed and the candle store,
// and serves the chart (web/dist) plus the read-only agent API from the same store.
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { existsSync, readFileSync } from 'node:fs';
import { TwelveData } from './td.mjs';
import { Feed } from './feed.mjs';
import { Engine } from './engine.mjs';
import { createHttp } from './http.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

// Load .env without a dependency (and without echoing it).
const envFile = join(root, '.env');
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split('\n')) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (m && process.env[m[1]] == null) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}

const log = {
  info: (...a) => console.log(new Date().toISOString(), ...a),
  warn: (...a) => console.warn(new Date().toISOString(), ...a),
  error: (...a) => console.error(new Date().toISOString(), ...a),
};

const DEFAULT_INSTRUMENTS = [
  { symbol: 'BTC/USD', name: 'Bitcoin', type: 'crypto', logo: '/logos/btc.png' },
  { symbol: 'ETH/USD', name: 'Ethereum', type: 'crypto', logo: '/logos/eth.png' },
  { symbol: 'SOL/USD', name: 'Solana', type: 'crypto', logo: '/logos/sol.png' },
  { symbol: 'EUR/USD', name: 'Euro / US Dollar', type: 'forex', logo: null },
  { symbol: 'AAPL', name: 'Apple', type: 'stock', logo: '/logos/aapl.png' },
  { symbol: 'NVDA', name: 'NVIDIA', type: 'stock', logo: '/logos/nvda.png' },
  { symbol: 'TSLA', name: 'Tesla', type: 'stock', logo: '/logos/tsla.png' },
  { symbol: 'SPY', name: 'SPDR S&P 500 ETF', type: 'etf', logo: '/logos/spy.png' },
  { symbol: 'XAU/USD', name: 'Gold', type: 'commodity', logo: null },
  { symbol: 'DOGE/USD', name: 'Dogecoin', type: 'crypto', logo: null },
  { symbol: 'XRP/USD', name: 'XRP', type: 'crypto', logo: null },
  { symbol: 'ADA/USD', name: 'Cardano', type: 'crypto', logo: null },
  { symbol: 'AVAX/USD', name: 'Avalanche', type: 'crypto', logo: null },
  { symbol: 'LTC/USD', name: 'Litecoin', type: 'crypto', logo: null },
  { symbol: 'BNB/USD', name: 'BNB', type: 'crypto', logo: null },
  { symbol: 'LINK/USD', name: 'Chainlink', type: 'crypto', logo: null },
  { symbol: 'GBP/USD', name: 'British Pound / US Dollar', type: 'forex', logo: null },
  { symbol: 'USD/JPY', name: 'US Dollar / Japanese Yen', type: 'forex', logo: null },
  { symbol: 'MSFT', name: 'Microsoft', type: 'stock', logo: null },
  { symbol: 'AMZN', name: 'Amazon', type: 'stock', logo: null },
  { symbol: 'QQQ', name: 'Invesco QQQ', type: 'etf', logo: null },
];

const wanted = (process.env.SYMBOLS || '').split(',').map((s) => s.trim()).filter(Boolean);
const instruments = wanted.length
  ? wanted.map((s) => DEFAULT_INSTRUMENTS.find((i) => i.symbol === s) || { symbol: s, name: s, type: 'other', logo: null })
  : DEFAULT_INSTRUMENTS;

const config = {
  port: Number(process.env.PORT || 8787),
  defaultSymbol: instruments[0].symbol,
  rateLimitPerMin: Number(process.env.RATE_LIMIT_PER_MIN || 240),
  adminToken: process.env.ADMIN_TOKEN || '',
  publicUrl: process.env.PUBLIC_URL || '',
};

const apiKey = process.env.TWELVE_DATA_API_KEY || '';
if (!apiKey) log.warn('[setup] TWELVE_DATA_API_KEY is not set: the app will show "Setup required" and serve no data.');

const td = new TwelveData({ apiKey, creditsPerMin: Number(process.env.TD_CREDITS_PER_MIN || 8), creditsPerDay: Number(process.env.TD_CREDITS_PER_DAY || Infinity), log });
await td.seedDailyUsage();
const engine = new Engine({
  td, instruments, log,
  feedFactory: (opts) => new Feed({ apiKey, td, log, ...opts }),
});
engine.start();

const staticDir = join(root, 'web', 'dist');
// The Clashy game's web export (Twelve Data edition). GAME_DIR overrides; ./game is where the Docker image puts it.
const gameDir = [process.env.GAME_DIR, join(root, 'game')].find((d) => d && existsSync(join(d, 'index.html'))) || null;
const server = createHttp({ engine, td, config, staticDir: existsSync(staticDir) ? staticDir : null, gameDir, log });
server.listen(config.port, () => log.info(`[http] Clashy Live on :${config.port} (${instruments.length} instruments)`));

// Warm the default series so the first visitor sees a chart immediately.
engine.ensure(config.defaultSymbol, '1min').catch((e) => log.warn('[warm]', e.message));

for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { engine.stop(); server.close(); process.exit(0); });
