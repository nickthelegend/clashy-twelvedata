#!/usr/bin/env bash
# One web build per network: NETWORK=devnet|mainnet bash scripts/build-web.sh  ->  dist-<network>/
# Reads env/<network>.env (public values only) plus EXPO_PUBLIC_PRIVY_APP_ID from .env.local. A mainnet build made
# before the mainnet deploy is honest: it shows "Setup required" until the program exists on mainnet, and it never
# turns on real money unless EXPO_PUBLIC_CLASHY_REAL_MONEY=1 is set by hand (Nick's call, see docs/MAINNET.md).
set -euo pipefail
cd "$(dirname "$0")/.."
NETWORK="${NETWORK:-${1:-}}"
case "$NETWORK" in devnet|mainnet) ;; *) echo "usage: NETWORK=devnet|mainnet bash scripts/build-web.sh" >&2; exit 1 ;; esac
set -a; . "env/$NETWORK.env"; set +a
if [ -z "${EXPO_PUBLIC_PRIVY_APP_ID:-}" ] && [ -f .env.local ]; then
  EXPO_PUBLIC_PRIVY_APP_ID=$(grep '^EXPO_PUBLIC_PRIVY_APP_ID=' .env.local | cut -d= -f2-); export EXPO_PUBLIC_PRIVY_APP_ID
fi
for v in EXPO_PUBLIC_CLASHY_BASE EXPO_PUBLIC_CLASHY_ER EXPO_PUBLIC_CLASHY_ER_VALIDATOR EXPO_PUBLIC_CLASHY_SPONSOR EXPO_PUBLIC_CLASHY_SOCIAL EXPO_PUBLIC_PRIVY_APP_ID; do
  [ -n "${!v:-}" ] || { echo "Setup required: $v for the $NETWORK build (env/$NETWORK.env)" >&2; exit 1; }
done
unset EXPO_PUBLIC_CLASHY_DEV_WALLET
[ "$NETWORK" = mainnet ] && [ "${EXPO_PUBLIC_CLASHY_REAL_MONEY:-}" = 1 ] && echo "note: real-money build (EXPO_PUBLIC_CLASHY_REAL_MONEY=1)"
rm -rf "dist-$NETWORK"
npx expo export -p web --output-dir "dist-$NETWORK"
echo "built dist-$NETWORK for $NETWORK ($EXPO_PUBLIC_CLASHY_BASE)"
