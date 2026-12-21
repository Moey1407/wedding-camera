# Wedding camera

A disposable camera in the browser. Guests scan a card, shoot 27 frames through a film gate, and in the morning circle their best three on a contact sheet. The couple choose who sees what.

## Run it locally
    npm install
    npx wrangler d1 migrations apply wedcam --local
    node scripts/new-event.mjs naadira-muhammed "Naadira" "Muhammed" "N&M" 2027-03-14T09:00:00+02:00
    npx wrangler pages dev --port 8788
Open http://localhost:8788/e/naadira-muhammed. The script prints the couple's secret link (…/couple#key).

## Tests
    npx vitest run                 # access rules
    node tests/e2e.cjs             # whole journey (needs the dev server and KEY=<couple key>)
    node tests/e2e-edge.cjs        # wrong key, hostile name, offline shooting, full roll

## How it fits together (for the couple)
- `public/` is everything the phone downloads: pages, styles, fonts and the camera code.
- `functions/api/` is the small server: it checks who is asking and what they may see.
- `server/rules.js` holds every rule about who sees what and when, in one file.
- Photos are stored in Cloudflare R2; guests, photos and circles in a Cloudflare D1 database.
- Originals are never changed. The film look and date stamp are drawn on top when shown.

## Deploy (when there's a domain and a Cloudflare account)
    npx wrangler d1 create wedcam          # put the id in wrangler.toml
    npx wrangler r2 bucket create wedcam-photos
    npx wrangler d1 migrations apply wedcam --remote
    node scripts/new-event.mjs … --remote
    npx wrangler pages deploy

## Test host (Render)
`render.yaml` sets up a free Docker web service. In Render: New → Blueprint → pick this repo.
The couple link is `/e/naadira-muhammed/couple#<ADMIN_KEY>`, with ADMIN_KEY from the service's Environment tab.
Free services sleep when idle and lose photos on restart, so this is for testing only.
