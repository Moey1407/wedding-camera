# Backlog

One list, in order. The morning comes first: the developed roll, then the newspaper, then exports, then live photos.
Anything Mo asked for or agreed to stays on this list until he says to drop it.

Rules from Mo (21 Dec):
- Flowers and decoration are welcome again (Mo, 27 Dec), made from real things: pressed flowers, scans. No drawn flowers, no CSS-faked film or drawn objects: real scans and textures, or clean.
- The welcome page is done unless Mo says otherwise.
- Every reply ends with this backlog: done / doing next / waiting on Mo.

## 0. Testing (Mo: "I want to be able to test everything")
- [x] Test panel on the test site only (yellow "Test" button, bottom left): fill my roll to 1 or 4 frames left, play the frame-27 ending, develop now, undevelop, reset my roll
- [x] Camera errors and canister errors are reported to the server log, so a phone that falls back can be diagnosed
- [x] Camera check in the Test panel: says on the phone's own screen why the camera was refused
- [x] The test site fills itself with sample guests, photos, circles and notes, so every screen has something real in it (sample photos never ship)
- [ ] Mo to set Camera to Ask on his iPhone and run the Camera check (log, 21 Dec: Safari refused with NotAllowedError)

## 0b. Asked 27 Dec (Mo: PDF newspaper, opening time, safe photos, better portal, what Scene does better)
- [x] Opening and closing times by the server's clock: countdown on the welcome, every phone opens together, calendar reminder, Test panel button
- [x] Photos stay on the phone until the server confirms every byte; works with no signal, survives closing the page, a lost sign-in or a refused photo (save it to the phone)
- [x] Newspaper shown as real A4 pages, tap to read closer, saved as a PDF with real text; half-hour chart; couple's own headline and message
- [x] Couple's page rebuilt: Home that changes with the day, Photos with filters and select, Keepsakes with a live front page, Set up; works with the back button
- [ ] Big-screen slideshow link for a TV or projector (Scene has it)
- [ ] Voice messages from guests (Scene has it)
- [ ] Clips with sound (Scene has it; ours are 3 s and silent)
- [ ] Full camera resolution (Scene has it; ours stop at 2048 px)
- [ ] Guests add photos from their camera roll afterwards (Scene: 30 days)
- [ ] Save the whole album to the camera roll in one go (Scene has it)
- [ ] Permanent hosting before the wedding: the test host wipes photos when it restarts

## 1. The morning: the developed roll ("Your roll")
- [x] **"Your roll" redesigned (Mo picked A + B + C):** whole roll on a white lightbox sheet; frames sized to the roll so a short roll still fills the screen; no button sitting there
- [x] B's loupe: press and hold a frame, a magnifier follows your finger
- [x] C's ending: each circled frame lifts off as a print and settles at the top; your three become a shareable "my three" picture (WhatsApp Status size)
- [x] Circle your best three with a grease pencil (max 3); circles save as you draw
- [x] Staggered develop: first time you open it, frames turn from amber negative to print one after another, circled ones last (Mo's idea 3)
- [x] Countdown before the develop time on the waiting screen (Mo's idea 2)
- [x] Can't draw a circle? Tap a frame and press Circle it (replaces the tap-to-circle switch); buzz on Android when a circle closes (Mo's idea 10)
- [x] Drawn flowers removed from the sheet
- [x] "Your frame N made the front page" banner on the guest's roll, photo credits throughout the paper (Mo's idea 1)
- [x] The couple's private hour: full-screen swipe through every photo, right keeps, left hides, undo; hidden photos leave the album but stay with their taker (Mo's idea 4)
- [x] A note on the back of your roll, written when the roll ends; shows in the couple's Guest book and on the newspaper's letters page
- [x] Album sorted by circles, search by guest name
- [x] During the night, tap the little frame by the shutter: your roll as a swipeable strip, negatives until it develops, tap to hold a frame
- [x] Frame 27: the film roll is lowered into the open tin, its tail of negatives winds up, the lid presses on, and the tin turns to the names. Real 3D (three.js) printed metal tin from Mo's airport references: rolled rims, grooved lid, gold-foil names on the couple's colour, a wax seal with their monogram; your last frames wind in on the leader as negatives

- [x] The tin waits on the sealed screen (drag it to spin it) and opens in the morning, before the frames develop
- [x] Guests can circle each other's photos in the album. Before this every photo could only have one circle, so "most circled first" meant nothing
- [x] Photo viewer rebuilt: grows out of the grid, swipe for the next, pull down to close, save to your phone
- [x] Up and down scrolls the roll again (drawing used to block it on a phone)

## 2. The newspaper
- [x] Newspaper, print edition: tabloid layout (11×17 in), front page from the most-circled frames, credits, letters page on its own page; print or save as PDF
- [x] Newspaper web edition: live photos move on the page (through the film look); Paper tab for guests when the album is open; couple open it from their page (Mo's idea 5)
- [x] Headlines are guests' own words from the backs of their rolls; the front four come from four different people; prints on exactly two pages
- [ ] A real printed copy: short run from a newspaper printer as the couple's keepsake; the thing other couples would pay for (Mo's idea 6)

## 3. Exports
- [x] Every original (zip), hidden ones left out
- [x] Bordered prints (zip): film look, white border with names and photo credit, real date stamp
- [x] Short film (~30 s, MP4 where the browser can, otherwise WebM): title, most-circled frames with live photos playing, end card
- [x] Download my roll (zip) for each guest
- [x] Table cards: QR in Names / Square / Round / Petal dots; Square / Circle / Arch / Heart shapes; initials; two inks; print, PNG, SVG; every style scan-tested
- [x] Card design saved with the wedding, so both phones print the same card
- [x] Drawn flowers and glass edge removed from the table card (Mo: off until real pressings are scanned)
- [ ] Real pressed flowers back on the card and sheet once Mariam's or Mo's pressings are scanned
- [x] "My three" card carries a quiet "taken on <site>" credit (Mo's idea 7)
- ~~Table numbers in the QR code~~ (dropped by Mo, 21 Dec: not needed, close cousins only)

## 4. Quality
- [x] Real film colour: Fuji Superia 400 colour table (the stock in most disposables), applied on the graphics chip to stills and live clips; the CSS filter is gone (Mo's idea 9)
- [ ] Grain is generated (clumped, strongest in mid-tones), not yet a scanned grain plate: needs a real scan (Mo could photograph a blank, evenly lit frame of real film)
- [x] Real date-stamp font (DSEG7, the 7-segment LED digits disposables burn in), glowing in the chosen stamp colour

- [x] Every screen reviewed with real-looking photos at iPhone size (22 Dec)
- [x] Small copies of every photo for the grids (about 70 KB instead of 700 KB)
- [x] WebKit (Safari's engine): the whole guest journey passes, including writing by finger (tests/webkit.py). A real iPhone still has the last word

## 5. Live photos
- [x] Live photos: hold the shutter (records up to 3 s, kept if held over 1.2 s), 5 per roll enforced by the server, ~1.2 Mbit/s clips, LIVE mark on the sheet, plays in the viewer and the paper

## 6. The couple's portal
- [x] Split into Tonight, Photos, Keepsakes, Table cards, Look and Settings instead of one long scroll; tonight's numbers read as a sentence
- [x] Settings: develop later / instantly, film look, date stamp, who sees the album, guests see own roll during / after
- [x] Every photo with two-tap delete
- [x] Live dashboard (refreshes every 20 s): guests, frames shot, rolls finished, frames left, the newest frames coming in
- [x] Develop date and time, and Develop now (two taps)
- [x] Look builder: colours (Sage & white, Dusty rose, Navy & gold, Champagne, Black & white), type (Classic, Romantic, Modern), date-stamp colour; every screen follows it
- [x] Shot list: the couple writes prompts; guests see a different one under the camera each frame
- [x] "Check it scans" reads the exact card design with ZXing (the decoder phones use), close up and small

## 7. Guests, the camera, and the welcome
- [x] Welcome (done unless Mo says otherwise): sage, names in two voices (hers upright, his italic, same size), fits one screen on every iPhone
- [x] Film-gate camera: lens cap until first tap, iris opens, wind-on, rolling counter, selfie with screen flash
- [x] Camera opens from a real tap on iPhone; if refused or in WhatsApp/Instagram, the shutter opens the phone's own camera
- [x] Optional guest name; offline queue; 27 frames enforced on the server; no double counting while uploading
- [x] Home-screen icon and app manifest
- [x] iPhone: once the live camera has failed on a phone, it remembers and opens the phone's camera on the first tap every time (no double tap), and the shot shows in the window then winds on
- [x] The camera is asked for on Take your camera, so the window is live straight away; a phone that refuses gets its own camera on the first tap, always; steps to unblock it are one tap away
- [ ] Mo's own phone refuses the camera without asking: Settings ▸ Apps ▸ Safari ▸ Camera ▸ Allow, then close Safari completely (it ignores the change until then)
- [x] Drawn lavender sprig removed from the welcome
- [x] The film on the welcome, camera, roll and inside the tin is a scan of a real 35mm negative (credited), as clear black-and-white negative (Mo liked neither the red nor the brown). Mo's own negatives can replace it
- [x] Welcome and sealed screen: real pressed flowers as white sun-prints on sage, flat colour with real paper grain instead of the gradient, white button
- [x] Welcome contrast (Mo): dark film, deep-green fern, deeper sage, his name white with an ink outline
- [x] Tin label in true proportions (names were stretched 1.6 times sideways); wax seal modelled in relief
- [x] Each photo winds past on the film as a negative
- [x] Guests write the note on the back of their roll by finger; the guest book and the newspaper show their real handwriting. Typing is the default, with Write by hand beside it (Mo)
- [x] A real person's handwriting font on print captions, prompts and Good morning, until Mo's pages arrive
- [x] Newspaper photos arrive as printed ink dots and open into colour as you scroll (from Mo's saved references; off for reduced motion and in print)
- [x] Calendar reminder with a private link back to the roll

## 8. Before the wedding
- [x] Deleting a photo also deletes its live clip and small copy (the clip used to stay behind)
- [x] Load test: 25 guests, 675 photos at once, none lost
- [ ] Real-phone tests: iPhone Safari, Android Chrome, WhatsApp/Instagram browsers, dark room, Names QR with real scanners
- [x] Plain-words privacy page (POPIA), linked from the welcome; guests can delete every photo they took
- [x] Rate limits per network, set high enough for the whole wedding on one venue WiFi (400 new cameras, 8 000 uploads an hour); the 27-frame limit per guest is what really holds
- [ ] Real deploy on Cloudflare with a domain (Mo: domain + Cloudflare account)

## Parked
- [ ] Wax seal moment (parked by Mo; he can film a pour from a spoon instead of a wax kit)
- [ ] Handwriting font from Mo's pages (when he sends them; normal type until then, Mo OK'd)
- [ ] Sound (off for now)
