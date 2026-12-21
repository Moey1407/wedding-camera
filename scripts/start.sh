#!/bin/sh
# Starts the app on a plain server (used by the Hugging Face test host).
# Creates the wedding on first start. The couple's key comes from ADMIN_KEY if set, otherwise a new one is printed to the log.
set -e
export WRANGLER_SEND_METRICS=false
npx wrangler d1 migrations apply wedcam --local >/dev/null
EXISTS=$(npx wrangler d1 execute wedcam --local --json --command "SELECT COUNT(*) AS n FROM events WHERE id='${EVENT_SLUG}'" 2>/dev/null | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{console.log(JSON.parse(s)[0].results[0].n)}catch{console.log(0)}})")
if [ "$EXISTS" = "0" ]; then
  node scripts/new-event.mjs "$EVENT_SLUG" "$NAME_A" "$NAME_B" "$MONOGRAM" "$DEVELOP_AT"
fi
exec npx wrangler pages dev public --port "${PORT:-7860}" --ip 0.0.0.0 --binding TEST_MODE="${TEST_MODE:-0}"
