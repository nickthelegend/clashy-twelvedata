#!/usr/bin/env bash
# Twelve Data edition web build: the game is served by the Clashy Live server (same origin, so prices, candles,
# chart and agent API need no URL). Real-money clashes point at MagicBlock devnet, as on play.clashy.fun.
set -euo pipefail
cd "$(dirname "$0")/.."
EXPO_PUBLIC_CLASHY_TD= \
EXPO_PUBLIC_CLASHY_NET=devnet EXPO_PUBLIC_CLASHY_BASE=https://rpc.magicblock.app/devnet \
EXPO_PUBLIC_CLASHY_ER=https://devnet-tee.magicblock.app EXPO_PUBLIC_CLASHY_ER_VALIDATOR=MTEWGuqxUpYZGFJQcp8tLN7x5v9BSeoFHYWQQ3n3xzo \
EXPO_PUBLIC_CLASHY_USDC_MINT=8Jb66CfujsctN5VuoqJWBjhQcz2G7MZAtszgAziJEXiN \
EXPO_PUBLIC_CLASHY_SPONSOR=/relay EXPO_PUBLIC_CLASHY_SOCIAL=/social \
  npx expo export -p web --output-dir dist-td
# With node_modules shared by symlink, Expo writes package assets under assets/__clashy/app/node_modules but
# index.html preloads them from assets/node_modules: alias the folder.
ln -sfn __clashy/app/node_modules dist-td/assets/node_modules
echo "built dist-td ($(du -sh dist-td | cut -f1))"
