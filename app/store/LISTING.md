# Clashy: Solana dApp Store listing

Paste-ready fields for publish.solanamobile.com. Limits are from the store's listing guidelines
(https://docs.solanamobile.com/dapp-store/listing-page-guidelines). Nothing is submitted yet: the publisher account,
the submission and the "18+ / real money" decisions are Nick's.

| Field | Value |
|---|---|
| App name (25 max) | `Clashy` |
| Package name (fixed forever once saved) | `fun.clashy.app` |
| Short description (50 max) | `Clash 1v1 on live prices. Squad up. 165 games.` (46) |
| Category | Games |
| Website | https://clashy.fun (the app in a browser: https://play.clashy.fun) |
| Privacy policy | https://play.clashy.fun/legal/privacy |
| Terms of service | https://play.clashy.fun/legal/terms |
| Support | https://github.com/KristenAB/clashy/issues (plus the support email Nick enters) |
| Icon | `store/icon-512.png` (512 × 512, opaque, from `assets/images/icon.png`) |
| Banner | `store/banner-1200x600.png` (1200 × 600, composed from the landing page's clay art and the wordmark) |
| Screenshots | `store/screens/`: 9 screens at 1080 × 2400 from the current web build at phone size (Dec 10), numbered 01-09. See "Screenshots" below |
| APK | Release-signed, `fun.clashy.app` <!-- n:apk-version -->2.3.0<!-- /n --> (versionCode <!-- n:apk-version-code -->4<!-- /n -->), arm64-v8a, sha256 `<!-- n:apk-sha256 -->fa06e052<!-- /n -->…` (GitHub release `<!-- n:apk-tag -->android-v2.3.0<!-- /n -->`). Signer SHA-256 `daff0f2ca86827da6c1c2177f55d42e581226f8c9b4a5bc12d33bfef9cb60226`. Build: `bash scripts/build-android.sh devnet` |
| Network | **Solana devnet beta, test USDC (no value).** Mainnet is not deployed |

## Long description

Clashy is a PvP trading game on Solana. Call the market against a friend, a rival or a whole squad, and the better call
wins.

- **1v1 clashes.** Two players stake, one coin is rolled for both by MagicBlock's verifiable randomness, and each of you
  calls up or down in secret. Sixty seconds on the live price, scored every second on chain. The better call takes the
  test-USDC pot, with no fee. Equal results are a tie: both stakes come back.
- **Perps clashes (practice).** You and a friend or Clashy Bot each open your own perps order on Phoenix's live order
  book for 60 seconds; the best return on size wins, so leverage can't buy it. Simulated fills, no order sent. With
  mainnet, each order goes to Phoenix from your own wallet.
- **USDC duels (devnet showcase).** Long or short with leverage up to 50× for 60 seconds, test USDC against test USDC.
  Liquidated means out.
- **Free practice.** Every game also runs with practice money against a friend or Clashy Bot, no sign-in needed.
- **Season 0.** A free-to-enter squad-war league with sponsor-funded prizes, opening January 2027.
- **Royale.** Up to 16 players, a call every round, a wrong call costs a heart. The last ones standing split the pot.
- **Squads.** Pool one shared chest, vote on every trade weighted by your share, and go to war with a rival squad:
  members who enlist stake up to $5 a side, vote by ticket, and need two of them to back a trade. Best return takes
  the pot.
- **165 games on live prices.** Tap Grid, Draw the Line, Rocket, Knockout, brackets, drafts and more, on real Phoenix,
  Pacifica and Jupiter prices, with practice money.
- **Chat and calls.** Squad channels with stickers, DMs, and a public feed of calls.

Your phone's wallet signs everything through Mobile Wallet Adapter: Seed Vault on Seeker, Phantom or Solflare. Clashy
never holds your keys. You hold USDC only: Clashy's relay pays every network fee, so you never need SOL.

**This version is a devnet beta.** Stakes are test USDC with no value, and nothing you win or lose is real money. Open
source (MIT): https://github.com/KristenAB/clashy

## What's new (<!-- n:apk-version -->2.3.0<!-- /n -->)

Squad wars the way the devnet program now runs them (round 5, Dec 10, 2026): members who enlist vote by ticket, two of
them back each war trade, the entry is priced after the trade fires and the crank marks the bell; the war card shows
each side's ticket holders, and anyone can watch a real war on the public war page. Perps clash challenges show both
minutes side by side, and the app loads faster. Sign in with your phone's wallet (Mobile Wallet Adapter: Seed Vault,
Phantom, Solflare); practice needs no sign-in. (2.2.0's squad-war votes and trades are refused by the round-5 program;
this version fixes that.)

## Testing notes for reviewers

- Install a Solana wallet app that supports Mobile Wallet Adapter (Phantom, Solflare, or Seed Vault on a Seeker) and
  switch it to **devnet**. Clashy asks the wallet for `solana:devnet`.
- Without a wallet app, "Sign in" shows: "No Solana wallet app found on this phone. Install Phantom or Solflare, or use
  Seed Vault on a Seeker." "Play free first" opens the practice games, which need no wallet.
- Sign in: one wallet sheet approves the connection and signs a Sign In With Solana message (no transaction, no cost).
- The wallet needs no SOL: the relay pays fees. Test USDC comes from the in-app faucet (100 test USDC per wallet a
  day).
- Open a clash on the Clash tab; a second device (or play.clashy.fun in a browser) can take the other side. When the
  clash settles, the result screen links the settle transaction on Solana Explorer (devnet).
- Phone wallets: since Dec 10 the hosted relay accepts a phone wallet's Sign In With Solana proof (its `/info` names
  the SIWS domain `play.clashy.fun`) as well as Privy sign-ins. No session from a real phone wallet against it is
  recorded yet, so test one on a device before submitting.

## Screenshots

`store/screens/` holds 9 screens at 1080 × 2400, all shot on Dec 10 from the current web build at phone size (360 × 800
at 3×): 01 onboarding, 02 sign-in, 03 the Play tab, 04 a live practice clash with its cash-out offer, 05 the perps
clash (practice) on Phoenix's live book, 06 its result scored on return on size, 07 the Games tab, and 08-09 the
public squad-war page (`/war/<address>`, no sign-in) showing a real settled devnet war read from chain: both sides,
the stake and pot, both war trades and the on-chain trail. That war is one of Clashy's own e2e test wars on test USDC,
and the page labels it so. Screens 03, 05 and 06 were reshot from the build after the Dec 10 copy fixes.
Screen 02 shows the Android app's sign-in: the same screen with the phone-wallet line the APK shows ("Seed Vault, Phantom
or Solflare", from `src/chain/wallet.tsx`), rendered from the web build because no device capture exists yet. The
Dec 9 APK shots of onboarding and sign-in carried older copy and were replaced. [`docs/store/screenshots/`](../../docs/store/screenshots/)
keeps 7 more gameplay screens from Dec 9. Screens of a live on-chain clash after a phone-wallet sign-in still need
a device with a wallet app on devnet. The older shots in `docs/screens/` are from Nov 17-21 and no longer match the
shipping UI, so they are not used.

## Before submitting (Nick)

- The legal pages are drafts (`app/src/data/legal.ts` says a lawyer reviews them, and the contact is a placeholder).
  The privacy page should also mention the landing page's waitlist email.
- Done Dec 10: the release APK is the `<!-- n:apk-tag -->android-v2.3.0<!-- /n -->` GitHub release (versionCode <!-- n:apk-version-code -->4<!-- /n -->, sha256
  `<!-- n:apk-sha256 -->fa06e052<!-- /n -->…`, built from `cd39f20` for the round-5 program) and `clashy.fun/download` links it; it updates 2.2.0 and 2.1.0 in place (same key). Phones with the Nov 27
  debug-signed build must uninstall it first: Android refuses an update signed with a different key. The next build
  takes a higher versionCode, and `scripts/build-android.sh` stamps its commit into the manifest. Not yet run on a
  physical phone against devnet.
- Decide the age gate and geofence before any real-money build.
