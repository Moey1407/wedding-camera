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
