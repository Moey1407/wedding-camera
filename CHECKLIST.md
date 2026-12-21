# Checklist

## Done
- [x] D1 schema, R2 storage, local dev
- [x] Join with optional first name; HttpOnly guest cookie
- [x] Film-gate camera (live view, wind-on, rolling counter, selfie with screen flash)
- [x] Upload with retry-safe client ids; offline queue in IndexedDB
- [x] 27-frame limit enforced on the server
- [x] Fallback to the phone's camera app in in-app browsers or when the camera is blocked
- [x] Develop time; own roll during/after; album only us / guests / link
- [x] Contact sheet with grease-pencil circles (max 3, saved on the server)
- [x] Album sorted by circles, search by name
- [x] Couple page: switches, every photo, delete
- [x] Unit tests (19) and end-to-end tests with a fake camera

## Still to do
- [ ] Couple can change the develop date and time on their page (API accepts it; no control yet)
- [ ] Printable table cards with QR code
- [ ] Exports: originals (zip), bordered prints, newspaper (print + live web edition), short film, my roll
- [ ] Live photos (hold for 1.5 s, max 5 per roll)
- [ ] Wax seal moment (parked by Mo)
- [ ] Rate limiting on join and upload (Cloudflare rate-limiting rules at deploy)
- [ ] Privacy notice page (POPIA) and a way for a guest to delete their own photos
- [ ] Real-phone tests: iPhone Safari, Android Chrome, in-app browsers, dark room
- [ ] Deploy: domain + Cloudflare account (Mo)

## Round 2 (after first phone test)
- [x] Sage welcome: names set letter by letter, film roll turning, page winds away into the camera
- [x] Camera body in deep sage; browser bars tinted per screen
- [x] No "camera is blocked" screen: lens cap until first press, iris opens; refused camera falls back to the phone's camera on the same button
- [x] Home-screen icon and app manifest
- [x] QR table cards: Names / Square / Round / Petal dots, Square / Circle / Arch shapes, initials, two inks; print, PNG, SVG
- [x] Every QR style scan-tested with ZXing and jsQR at four sizes
- [x] Fixed: counter could count a photo twice while the queue was uploading after a reload
- [ ] Test Names QR with real phones (iPhone camera, Android Google Lens, WhatsApp scanner)

## Round 3
- [x] Tap the little frame by the shutter: your roll slides up as a film strip you swipe; negatives until it develops; tap a frame to hold it
- [x] Guests can always open their own frames (server rule + test)
- [x] Couple portal: tonight row (guests, frames shot, rolls finished, frames left), develop date and time, Develop now
- [x] Card design saved with the wedding (migration 0002), flowers None / Corners / All round, glass edge when flowers are on
- [x] Pressed-flower illustrations (rose, lavender, forget-me-not, daisy, baby's breath, leaf sprig) on welcome, card and contact sheet
- [ ] Replace illustrations with museum scans (needs commons.wikimedia.org allowed) and later Mo's own pressings
- [ ] Note on the back of your roll, newspaper export, colour presets, shot list, keep/hide swipe, canister at frame 27
