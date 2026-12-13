#!/usr/bin/env bash
# Superseded (Dec 10, 2026): play.clashy.fun is deployed with scripts/deploy-web.sh (docs/DEPLOY-RUNBOOK.md section 5).
# That script also bundles the /api/geo function, checks assetlinks.json, sends the security headers, refuses
# uncommitted app/ changes and stamps the commit into /version.json; this older path did none of those, so it refuses.
echo "app/scripts/deploy-play.sh is retired: run  bash scripts/deploy-web.sh devnet  from the repo root" >&2
exit 1
