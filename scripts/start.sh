#!/bin/sh
# Starts the app on a plain server (used by the Hugging Face test host).
# Creates the wedding on first start. The couple's key comes from ADMIN_KEY if set, otherwise a new one is printed to the log.
set -e
export WRANGLER_SEND_METRICS=false
node_modules/.bin/wrangler d1 migrations apply wedcam --local >/dev/null
EXISTS=$(node_modules/.bin/wrangler d1 execute wedcam --local --json --command "SELECT COUNT(*) AS n FROM events WHERE id='${EVENT_SLUG}'" 2>/dev/null | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{console.log(JSON.parse(s)[0].results[0].n)}catch{console.log(0)}})")
if [ "$EXISTS" = "0" ]; then
  node scripts/new-event.mjs "$EVENT_SLUG" "$NAME_A" "$NAME_B" "$MONOGRAM" "$DEVELOP_AT"
fi
# wrangler pages dev needs ~600 MB and the free host has 512 MB, so run the pre-built bundle in the light server instead.
[ -f dist/index.js ] || npx wrangler pages functions build functions --outdir dist >/dev/null
# fewer memory pools: keeps a burst of uploads well inside 512 MB
export MALLOC_ARENA_MAX=2
exec node --max-old-space-size=128 scripts/serve.mjs
