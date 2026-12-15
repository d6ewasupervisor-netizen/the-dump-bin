## 2026-12-15 — Phone menu Back is one row

The phone menu Back button stays 44px tall. It no longer grows to fill the menu. Version 3.5.56 is the live pilot.

## 2026-12-15 — Phone menu Back

The phone side menu has a Back button at the top. It closes the menu. Version 3.5.55 is the live pilot.

## 2026-12-15 — Phone header uses words

On a phone, Scan and the current step in the top bar are words. The barcode icon and the step icon stay off that row. The menu button stays. Version 3.5.54 is the live pilot.

## 2026-12-15 — Field app phone layout

Phones at 560px and below get the desktop header and a side menu that starts closed. The menu, store, Scan, and current step are on the first row. The date, theme, PROD, SI, and version are on the second. The drawer uses the same icons and labels as the sidebar, including the role limits, and it closes on a choice, a tap outside, Back, or Escape. Categories, Top, and Send stay at the bottom above the phone's safe area. Store Support labels sit above the fields, paired fields can shrink, and they stack when the card is under 300px. The Daily PIC QR preview is smaller, the three actions stay on one row, and Show QR remains the large code. 561px through 767px still uses the bottom tabs. 768px and up still uses the sidebar. This is `feat/eod-phone-layout` at 3.5.53 and is not on `/eod-field-app/` yet.

## 2026-12-14 — Newsreel: Kompass and Central Pet are two tabs again

`/newsreel/` opens on a tab. Kompass and Central Pet sit across the top, half the width each on a phone, and only one reel's posts are on screen. Each tab is its own feed: only that program, newest activity first, expired dimmed and badged, paging on scroll. Switching tabs restores that reel's scroll. The reel is in the address (`?reel=kompass` / `?reel=cp`) so links and the back button work; a bare link opens the last reel this device used, and Kompass on a first visit. `?p=<slug>` opens the post and closing it returns to that post's reel. Search searches the current reel and shows one line above the results when the other reel also has matches ("6 more in Central Pet"), which switches reels with the search still applied; Clear returns to that reel's feed. The page no longer turns "kompass" or "central pet" into a program lookup. Cards no longer repeat the program name. A dot on the other tab marks a post or update newer than the last time this device viewed that reel; opening the tab clears it. Everything else from `130e93c` stays: the posted or updated stamp on every card, store chips that search, no stored filters, and the two redirects. `/newsreel-preview/` now carries `reel` through as well.

`scripts/reel-nofilters-check.mjs` covers the tabs: 174 checks green at 360x740, 768x1024, and 1440x900, with the report and screenshots in `docs/reel-v2/tabs/`. Nothing was sent.


## 2026-12-14 — Newsreel: one feed, no filters, live at /newsreel/

`/newsreel/` now serves the new page. Every filter is gone from the code, not hidden: the program chips, the store picker, the week picker, Show older, the bottom sheet, and My stores. `newsreel.js` clears `reelFilters` in localStorage on boot. One feed merges the API's active and older lists on newest activity, pages in as the reader scrolls, and keeps expired posts in date order, dimmed, with the Expired badge. Search is the only narrowing and stays pinned with a Clear button. A card or post store chip runs a store search. The program is a plain label, and "kompass" or "central pet" typed on its own is sent as the API's `program` lookup. Every card and post shows the later of posted and updated as a full Pacific date and time; an updated post shows its posted time under it. `?reel=kompass`, `?reel=cp`, and either with `&p=` open the full feed, and `?p=` opens that post.

The previous page is at `/newsreel-old/` (unlinked, `noindex`, own assets, its links stay on itself) for two weeks. `/newsreel-preview/` redirects to `/newsreel/` and keeps `p` and `q`. The hub cards still point at `/newsreel/?reel=kompass` and `?reel=cp`, and `/central-pet/updates/?p=` still forwards.

`scripts/reel-nofilters-check.mjs` runs fixtures at 360x740, 768x1024, and 1440x900: 91 checks green, screenshots and `report.json` in `docs/reel-v2/no-filters/`. The 768 split view had collapsed cards from a flex shrink; `.card` is now `flex: 0 0 auto`. Nothing was sent.


## 2026-12-08 — Opening a request no longer banners a dropped log call

Employee Board v2.46 still shows the request when the log call does not return. Cache key is `welcome-letter-board.js?v=2.46`.

## 2026-12-08 — Get new requests waits on the page

Employee Board v2.45 starts the Oracle pull and polls until it finishes. The button stays disabled while that runs. The count line is the same.

## 2026-12-08 — Employee Board shift time

Time off v2.44 shows the requested clock and a Shift time field in the same start–end layout. Create the paid shift sends that start. The end is the start plus the request's hours. Needs the matching eod-api deploy.

## 2026-12-04 — D10 briefing from the home card

The weekly briefing player asks the API which pack to open when the link has no pack query. District 10 opens P12W1-D10. The script cache key is v=4.

## 2026-12-04 — CAF 1.13 escalation

Detail page has 24-hour notice, then Termination email after 24 hours. Delete is only on a voided CAF.

## 2026-12-04 — CAF 1.12 delete

Each board row and the detail page can delete a CAF after a confirm.

## 2026-12-03 — CAF 1.11 sent-by wording

Version badge. The email wording is on eod-api.

## 2026-12-03 — CAF 1.10 employee id

The associate field and the dropdown show the PROD id, the same number on the PROD profile.

## 2026-12-03 — CAF 1.9

Version badge only. The PDF placement fix is on eod-api.

## 2026-12-03 — CAF 1.8 on behalf and rehearsal

The form records the selected supervisor. Rehearsal keeps the send off the associate and that supervisor. Version 1.8.

## 2026-12-03 — CAF 1.7 supervisor roster

Issue CAF has a supervisor list and that supervisor's associates, with email and phone filled from the roster. Refresh roster asks eod-api to walk the Employee Data Extractor through the Automator PC bridge. Needs the matching eod-api deploy.

## 2026-12-02 — Magic-link sign-in keeps the session

`auth-gate.js` runs in the page head, before `document.body` exists. The Continue card never mounted, the hub showed with no session, and the next click returned to the login page. The card now waits for the body. Home loads `auth-gate.js?v=20261202-signin-hold`.

## 2026-12-01 — Field app 3.5.51: planogram facings are drawn across the shelf

A shelf item is as wide as its facing count, and the product photo is repeated once per facing. The item detail names the count (1 facing, 4 facings). A bay that is already drawn in inches still places one photo per facing. Hold the version badge until it reads v3.5.51.

## 2026-11-30 — Field app 3.5.50: each store keeps its own lead and help desk line

The lead email follows the shift on this store. A help desk report from another store, or a Not in Store line whose sheet row is complete, stays off the EOD. Hold the version badge until it reads v3.5.50.

## 2026-11-30 — Field app specialty bath bay width

A 1-foot specialty bath bay is drawn at 12 inches by its merchandise height, with peg columns folded into 12 holes. Hold the version badge until it reads the new version.

## 2026-11-30 — Field app 3.5.48: phone header is one row

On a phone the header is one row: store number, scan icon, section icon, PROD light, SI light, version. The uploading banner and the "on device" count ignore photos the server already accepted and photos from another visit. Clear on the banner, or a tap on the count, removes the ones still waiting. Hold the version badge until it reads v3.5.48.

## 2026-11-30 — Field app 3.5.47: carry store no longer holds JPEGs

After photos on the phone were saved a second time as full JPEG text in localStorage. That bucket is about 5 MB, so a normal morning filled it and the set screen said the carry-over store was full. The carry record is now the bay, the pipeline job id, and the server URL. The bytes stay in IndexedDB. On load, each old store-week bucket is rewritten without the JPEG. A phone that already has the app open needs a long-press on the version badge until it reads v3.5.47.

## 2026-11-25 — Current and future weeks stay on top

The reel sorts by the week the notice is for. P12W1 stays above P11W4, and both stay above older weeks, even when an older week is posted later.

## 2026-11-25 — Strip manifest card opens the folder

A strip manifest card opens the week's Strip Manifests folder instead of the notice overlay.

## 2026-11-23 — Simpler reel

The week control is the gold arrow and a stack of week buttons. The selected week is the gold button. The ornate roller image is no longer on the page.

## 2026-11-23 — Roller art

The vertical reel uses the generated roller image. Week labels sit in the five slots. The arrows on the art move it, and the roller still drags.

## 2026-11-23 — News reel page

`/newsreel/` lists Kompass and Central Pet call-outs with a vertical week roller, search, and a detail overlay that opens the Dump Bin PDF viewer. `/central-pet/updates/?p=` redirects to the Central Pet reel message. Hub cards use `data-card="news-reel"`. Not published. Branch `feat/news-reel`.

## 2026-11-21 — PTO closeout buttons

Time off detail adds Open the shift, Open the day, and Mark finished. They show when the request is not finished and the API returns a visit or a Time & Expense id. Board script is `welcome-letter-board.js?v=2.43`.

## 2026-11-20 — Set Photo Reconcile reject/delete

Pending bay table: multi-select (checkbox, shift-click range, store-day Select), Enqueue / Reject / Delete. Assets `?v=2`. Needs matching eod-api reject/delete routes.

## 2026-11-20 — Set Photo Reconcile card + page

Office & Admin card `set-photo-reconcile` → `/set-photo-reconcile/`. Hub shell with `/auth-gate.js`. Lists pending `field_set_photo_buffer` via eod-api; owner-only. eod-api routes already live; Pages publish with this commit.

## 2026-11-20 — Field app tour sign-in shell

`/eod-field-app-tour/` collects a phone or email code and loads the tour from eod-api. It does not load `auth-gate.js`, it is not a hub card, and the tour file is not in this repo.

## 2026-11-19 11:38 AM PT — Field app 3.5.46 published (be50e7a), forced update

`eod-field-app/` is the exact tree of the tested preview (source 0677757; shipped files byte-identical to /eod-field-app-next/). `validate-publish --ship` passed (unit 398/398, smoke:mobile, contracts valid for 3.5.46). Pushed 19:38:15Z; Deploy Pages run 44600387879 success 19:39:05Z; `eod-version.json` reads 3.5.46, live sw cache `eod-field-3.5.46`. Rollback point: 3.5.45 at e5f57c1. Forced update keeps queued photos: jobs are written to IndexedDB `eodFieldPhotoOutbox` at capture (`persistJobRecord`, awaited before the shutter re-enables), `hardNavigateForUpdate` saves the draft and awaits `awaitDurablePhotoSave` (8 s) before reloading, the new worker only deletes `eod-field-*` caches (never IndexedDB), and `restore()` rehydrates the outbox on boot and resumes the pump. Texts: heads-up 11:35:45 AM, all-clear 11:39:23 AM (4 of 4). Since the 16:26Z publish only store 31 dbkey 9693669 (Tyson's 11:23 AM preview test on the real set) shows fewer bays than expected; those four photos are held on the server. The preview channel stays in place.

## 2026-11-19 ~12:20 PM PT — Preview channel for the field app (/eod-field-app-next/), live app untouched

`npm run publish:preview -- --ref <branch|commit> [--commit] [--push]` (`scripts/publish-field-app-preview.mjs`) exports the shipped file set of `eod-field-app/` at a git ref into `eod-field-app-next/`, with a PREVIEW banner (version and source commit), noindex, its own install name, and its own cache namespace: `sw.js` caches as `eod-preview-X` and sweeps only `eod-preview-*`, because the live worker deletes every `eod-field-*` cache that is not its own. Service-worker scope is the folder it is served from (boot.js registers the relative `sw.js`). `--commit` stages only the preview folder and refuses if any live path is staged or changed; run it from a clean worktree on origin/main's line. `scripts/verify-field-app-preview.mjs` loads live and preview side by side headless (one origin, both workers active) and checks scopes and caches; `--remote` checks the hosted preview and the live version. Default release path from now on: preview, test on a phone, then promote with the normal publish. Shared with live on one phone: origin storage, so sign-in (`dumpBinSession`, `kompassDayConfirm`), the session state (`kompassEOD`), the photo outbox IndexedDB and the set-media caches. Do not run both apps at once on one phone. First preview: 3.5.46 from fix/bay-count-v2 (0677757).

## 2026-11-19 ~8:25 AM PT — Field app 3.5.45 published (bay assign Phase 1)

`feat/bay-assign` merged to main (fast-forward) at `0bb97a2`; rollback point `217a4db`. Pushed after the eod-api deploy verified (a push to main publishes Pages). `validate-publish --ship` passed on the clean main worktree (unit 387/387, smoke:mobile, publish contracts). Deploy Pages run 44565854135 success 08:25:40 PT; `eod-version.json` reads 3.5.45, live sw cache `eod-field-3.5.45`. "Bay already has a photo" confirmations are in-screen (assign screen and bay-count editor); no window.confirm in the branch diff. Forced update keeps the outbox: `eodFieldPhotoOutbox` is separate from the SW caches, `hardNavigateForUpdate` awaits a durable save first, and `restore()` rehydrates on boot. Gateway requires a TACTAG prefix on texts, so both team texts went out with `TACTAG: ` in front of the approved wording.

## 2026-11-18 — Phase 1 VERIFY (feat/bay-assign)

Verify pass on branch only. Reverted smoke-mobile `channel:'chrome'`. Assign screen V6a (thumbnails, Photo N / Bay N, not-in-store, leave-for-camera, sticky Confirm). Screenshots via `EodBayAssignScreen.open` + shelf fixtures. Field app 3.5.44. No merge/deploy/publish.

## 2026-11-18 — Phase 1 bay assignment (feat/bay-assign)

Branch-only. Assign screen for device file picks (wait until every bay placed). Bay override migration 215 + API. Declared-missing blurry SI-only path. Field app 3.5.43. No merge/deploy/publish.

## 2026-11-17 ~6:36 PM PT — Field app 3.5.41

After-hold dialog sized for 360/390; phones under 3.5.40 get update copy. `validate-publish.mjs --ship` refuses dirty trees and branches off main's line. Published `feff52b`.
# Agent log

## 2026-12-09 — CP Coverage Board card

The Central Pet card is named CP Coverage Board. It no longer says Period 11 or Brian.

## 2026-11-17 — D6 Admin holiday availability card

The D6 Admin "Availability Survey" hub card now opens `/d6-availability/`, which redirects to the d6reviews holiday availability admin board (PC Automator SAS path). Card id stays `d6-survey-admin` so April/Tyson still get it from `d6BoardAllowed`. Employee Board PROD already runs through eod-api `SAS_EGRESS=pc`.

## 2026-11-16 — Field app 3.5.37: lead light removed

The header Lead light and the Okta sign-in it opened are off the field app. Visit no longer prompts for a PROD sign-in.

## 2026-11-16 — Field app 3.5.36: lead PROD sign-in removed

PROD photos use the office SAS session. The Visit, More, and nav sign-in controls are off the field app.

## 2026-11-16 — Field app 3.5.35: PROD sign-in stays on the screen

The office session was hiding the lead sign-in. Visit, More, and the Lead light open Wolf's own Okta form.

## 2026-11-15 — Field app 3.5.30: store addresses stay on the EOD

A Fred Meyer address sitting on the recipient chips is included in the send.

## 2026-11-15 — Field app 3.5.29: Complete, COM load, PROD and SI lights

Selected categories can be completed from after photos, or the blurry shelf when there are none. Request COM load goes to the store supervisor through TT-RELAY. The PROD and SI lights and the version badge are back on the header.

## 2026-11-15 — Field app 3.5.28: dismiss on photo banners

The unsent-session banner and the failed-upload banner each have Dismiss. Hiding one leaves the photos on the phone. A new leftover or a new failure shows that banner again.

## 2026-11-12 — Field app 3.5.24: iPhone bottom bar

The Visit / Categories / Signatures / Send bar was painting mid-screen on iOS 26. On a phone it is the last row of the visual-viewport frame, and the category list scrolls above it.

## 2026-11-11 — Folder back on `main`

This checkout sat on `feat/employee-board-chat` with uncommitted pilot files at 3.5.15 while live was 3.5.21. Those edits were version strings, two changes already on `main`, and line endings. The one unique piece, the Nov 6 Brian Campbell entry, is now in this log. A patch of everything discarded is `Downloads\dump-bin-feat-employee-board-chat-uncommitted-2026-11-11.patch`. Three untracked duplicates of local field-app files were deleted here and in `dump-bin-wt-publish`, and that worktree was removed so this folder could take `main`. `feat/employee-board-chat` keeps its three unmerged commits for review. Pilot publishes since 3.5.19 shipped from clean worktrees off `origin/main`.

## 2026-11-09 — Field app 3.5.17: planogram New and Moves filter

The planogram board's Changes button became a chip row: All, Changes, New, Moves, Facings, New UPC, and Pull (every bay's pull list). Only chips with a count show. The choice is kept per dbkey (`eod.pogFilter.<dbkey>`). Moves covers moved on the set and moved in from another set. Built for store 23's P11W1 digital sets (eod-api `4ab85b7`). Local pilot 3.5.16 (zero-hour distribute) is not in this publish.

## 2026-11-09 — D6 Admin Availability Survey

D6 Admin has an Availability Survey card. It opens Survey Admin with district 6 selected.

## 2026-11-09 — D6 Admin Employee Board

District 6 has its own Employee Board card for April Gauthier.

## 2026-11-08 — Employee Board v2.41

The Pathways reminder letter shows the training link under each course.

## 2026-11-08 — Employee Board v2.40

Paid offers Build and run, or Mark Yes with no shift.

## 2026-11-08 — Period 11 coverage card

Central Pet section has a Period 11 coverage card. It stays hidden until `/api/me` returns `cp-coverage`. The card opens `/central-pet/?to=coverage`, which hands the Dump Bin session to the scheduler.

## 2026-11-08 — Employee Board v2.39

Orientation complete, the route email, and the pay shift are separate. The route email opens for editing before it sends.

## 2026-11-07 — Employee Board v2.34 template week

The weekly template copies the store days already in the file for the chosen team. It does not write the later PROD weeks into that file.

## 2026-11-07 — Employee Board v2.33 team picker

Shift management chooses a team. The schedule letter uses that team's days and the lead on those shifts.

## 2026-11-06 — Employee Board v2.32 schedule from PROD

Write the letter asks the API for that person's days on the checked weeks.

## 2026-11-06 — Employee Board v2.31 schedule letter

Write the letter shows the branded first-week schedule. The formatted letter is what sends unless the letter text is changed.

## 2026-11-06 — Employee Board v2.30 lease message

A busy PROD slot is no longer described as a missing sign-in.

## 2026-11-06 — Close SI accepts a store alone

Close SI sends a store number with no dbkey. The page no longer stops that line.

## 2026-11-06 — Employee Board menus, letters, and the working mark

Employee Board v2.29. Time off opens each request under the person's name. Shift management picks an employee from the roster, then shows the change or applies it. The first-days letter and a Pathways reminder can be edited before they send. A course check writes into its own box. A name with a course still due is marked Still due. Any request shows the small Retail Odyssey buffering mark. Not published.

## 2026-11-06 — Pathways on the Employee Board

Employee Board v2.28 adds a Pathways tab next to PTO. Open required courses can be checked per person, or a course name selects that course for the group. Send reminders calls `POST /api/pathways/remind`. Payouts stay on `/pathways/`.

## 2026-11-05 — SI closeout menu

`/si-closeout/` asks for the store before anything else. The choices are Kompass carry forward, Sync PROD with SI, and Join the resistance. Close SI stays at the bottom and still sends `store, dbkey`. The wizard is on this page only. This commit is the Pages publish. The badge image is `si-closeout/systemic-incompetence-badge.jpg`.

## 2026-11-05 — FM 682 wet wall photo board

Public page at `/682-wet-wall/`. Fifteen produce wet-wall photos, no sign-in. Slideshow, filmstrip, pinch and wheel zoom, rotate, draw, arrow, note, crop, save, share, and send. Marks stay in the browser. Send shares the page link. The page is not a hub card. Opens and actions post to `/api/wet-wall`. `?stats=1` shows the tally. The count stays empty until the eod-api route is deployed.

## 2026-11-06 — Brian Campbell injury self-report

Both `brian.campbell@sasretailservices.com` and `bcampb9565@sbcglobal.net` are on `allowed_emails`. Neither session is revoked. The SAS address is also a corporate domain, so the self-report at `/claims/self/` already opens for him after sign-in. Texted that link to +19257834755 and the same body to Tyson. Both delivered.

## 2026-11-05 — Employee Board time off, one row per person

`welcome-letter-board` v2.27 lists one person per row for the current year: latest date, days, hours. A name that still needs Oracle approval or a build is highlighted. Approve in Oracle and Reject in Oracle run before Build and run. Pull Oracle reads the worklist. Alexandra's 2026-11-04 floating holiday shows closed once eod-api migration 197 is live.

## 2026-11-04 — Employee Board shift management tab

`welcome-letter-board` v2.25 adds Shift management: add or remove, shift type, lead, stores, dates, people as rep or lead, preview, and a period-template checkbox. Not published. The API and the local template route are not live yet.

## 2026-11-04 — Employee Board Chat tab

`welcome-letter-board` v2.24 adds a Chat tab, a count on Board (new hires and no time in seven days), a count on Chat (unread messages), and Mark LOA / Clear LOA on the person. The chat is the existing hire thread. Published 2026-11-04, Pages run `41870042133` success, commit `83ee148`. The API deploy `b36a6e67` already has migration 196.

## 2026-11-02 — Friday coverage page

`dc-scan/cover/index.html` is the Friday Display Compliance map. Take stores, check the guarantee, then Confirm. Confirm calls `/api/dc-scan-cover/confirm`. Not published.

## 2026-11-01 — Store recipient assignment page, not published

`admin/store-recipients.html` lists each shared Fred Meyer address with the evidence, the proposed home store, Assign to [store], and Remove everywhere. It calls `/api/eod-store-recipients` and can download the same CSV. Not published. The API is on eod-api `feat/eod-one-store-recipients`, also not deployed.

## 2026-10-30 — Published: hidden cards fix + restrict race; Set Photo Capture link is minted from the hub

**Published.** `fix/hub-hidden-cards` → `main` (Pages run after this push). `.card[hidden] { display: none; }` now hides all 23 gated cards, and the `hubRestrictTo` pass skips cards without a `data-card`, so the Notice Console card can no longer be hidden (or revealed) by the access-policy restrict list — it is answered only by `/api/field-alerts/console/me`. A section whose only candidate is the console card is left to that card's own gate. Gate matrix green at 360×640 and 390×844 for rep, lead, supervisor D6, admin, restricted-ops (seth.newman) and restricted-admin (tgauthier2011@gmail.com):

| Role | Visible gated cards | Console card |
|---|---|---|
| rep | `survey` | – |
| lead | `survey`, set-photos, eod-board, instawork-clock, meat-pusher-survey, si-closeout | – |
| supervisor D6 | 19 (office set + survey) | ✅ |
| admin | 24 (all) | ✅ |
| restricted-ops | `survey`, `survey-admin` | – |
| restricted-admin | `survey`, `survey-admin` | ✅ |

**Set Photo Capture.** `/api/set-photos/sheet` and `/upload` now require a session (lead+/office) or a signed per-sheet token — eod-api branch `fix/set-photos-dhe-auth`. The store page carries no session, so the hub card mints `/set-photos/?t=…` from `GET /api/set-photos/link` on click and the page sends it back. The field app's local mirror needs the same session Bearer: source fix on `fix/set-photos-mirror-auth`, **needs a field-app publish** before phones stop 401ing on mirror uploads (photos stay local and retry; the SAS path is unaffected).

## 2026-10-30 — Notice Console card published; hidden now means hidden (branch fix/hub-hidden-cards)

**Published.** `feat/notice-console-card` fast-forwarded into `main` (`17d431f` → `8d767e8`); Pages run `41223222397` success in 29 s and the live home + `styles.css` both carry the card. Live check with the console scope stubbed (no production session token on this machine, and a magic link is outbound): admin renders the card with no badge — `/console/summary` is not deployed yet, the call answers 401 and nothing errors — and the rep 403 renders nothing. `docs/notice-console/published/`.

**Audit (all 24 `data-card`s; 23 start hidden, `survey` never did).** One script unhides them: `/api/me` → `me.cards`, with `hubRestrictTo` winning and leaving only `survey` + `survey-admin` for seth.newman / amanda.mathews / josh.parker / tgauthier2011@gmail.com. The table lives in `AUDIT.md`. Two real findings: `.card { display: flex }` beat the UA `[hidden]` rule, so **every one of the 23 hidden cards rendered for every signed-in person**; and several APIs are weaker than their card implies (`/api/set-photos/*` has no auth at all, `/api/dhe/send` and `/api/eod-board/*` are sign-in only).

**Fix (not published).** One rule replaces the card-specific one: `.card[hidden] { display: none; }`. The gate (`validate:notice-console`, eod-api branch `feat/notice-console-card`) now drives the home as rep, lead, supervisor D6 and admin at 360×640 and 390×844 and asserts the exact visible card set — rep `[survey]`, lead `[survey + set-photos, eod-board, instawork-clock, meat-pusher-survey, si-closeout]`, supervisor 19 (the office set incl. survey) + the console card, admin all 24 + console card. No card disappears for a role that should keep it. Negative control (rule deleted) fails with e.g. `role-rep cards visible without access: eod-board, instawork-clock, meat-pusher-review, meat-pusher-survey, set-photos` and `role-supervisor-d6 … extension-admin, pathways, portable-vault, prod-shifts, survey-admin`. Screenshots + `gate.json` in `docs/notice-console/phase-hidden-cards/`.

**Open:** the hubRestrict branch hides every `.card`, including the Notice Console card (it has no `data-card`), so for those four addresses the card races its own scope check — fix is to let the restrict pass ignore cards without a `data-card`. Not changed; needs a decision.

## 2026-10-30 — Notice Console card on the hub (branch feat/notice-console-card)

The Office & Admin row of `index.html` now has a **Notice Console** card next to District Helper, in the same card style: 📣 title, one line ("Who's confirmed, who hasn't, and what to do about it."), a link to `/admin/field-alert-acks.html`, and a pill badge with the viewer's open notice count — `All clear` (green) at zero.

- **Gate:** the card ships `hidden` and only leaves it after `GET /api/field-alerts/console/me` answers. Admin → shown. Roster supervisor with districts (April = D6) → shown. 401, 403, network error → nothing renders, no message, and the card never flashes while the check is in flight. The console page keeps its own server-side scope; this card is convenience, not security.
- **Badge:** `GET /api/field-alerts/console/summary` (new, eod-api branch of the same name). A failed or missing summary leaves the card standing without a number.
- **CSS:** `#notice-console-card[hidden] { display: none; }` is required — `.card { display: flex }` outranks the UA `[hidden]` rule, so a bare `hidden` attribute does not hide a card on this page. The `data-card` gated cards have that bug today (they render for everyone); left alone, since fixing it is an access-policy decision.
- **Mobile gate:** `npm run validate:notice-console` in eod-api (branch `feat/notice-console-card`) now loads this page at 360×640 and 390×844 with five `/console/me` fixtures — admin, supervisor D6, rep 403, network error, all clear. Screenshots + `gate.json` in `docs/notice-console/phase-card/`: `home-admin-390x844.png` (card, badge 3), `home-rep-403-390x844.png` (no card), `home-card-*` (card close-ups at both widths).

**Not published.** Branch `feat/notice-console-card`, cut from `main` `17d431f`; `main` unchanged until Tyson says go. The badge needs the eod-api `/console/summary` route, which ships with the next batched eod-api deploy.

## 2026-10-30 — Notice console Phase B (ACT) (branch feat/notice-console-act)

The console can now act. Each unconfirmed recipient card has **Remind** and **Confirm for them**; the notice has **Fix text / Correct / Extend or expire / Cancel notice**. Every action opens a bottom sheet with the reason field (and the recipient count for cancel and correct), posts to `/api/field-alerts/console/notices/:id/...` with the session's CSRF token, refreshes the detail, and leaves a confirmation line at the top.

- **Remind** sends one SMS, limited to one per person per hour; the sheet reports the block reason when there is one (no phone, no consent, STOP, reminders switched off).
- **Confirm for them** needs a reason and renders everywhere as `confirmed by tyson.gauthier on behalf of Chris Metzger` plus the reason, with the separate own-confirm / on-behalf counts.
- **Cancel** revokes with a reason and shows how many recipients (and how many were still unconfirmed) before it runs.
- **Fix text** edits title and body only — no new version, nobody re-confirms.
- **Correct** shows the field-level diff first; the confirm button stays disabled until “Show changes” has rendered it.
- **Extend or expire** takes a date; a future date extends, a past date (or empty) expires now.
- The Console actions card lists every audit row with who, when, which recipient and the reason.

Sheet CSS fixed two real defects the mobile gate caught (19 px input, 13 px font). Screenshots + `gate.json` in `docs/notice-console/phase-b/`.

**Not deployed.** Branch `feat/notice-console-act` (stacks on `feat/notice-console-see`); `main` is unchanged until Tyson says go.
## 2026-10-30 — Notice console Phase A (SEE) (branch feat/notice-console-see)

`admin/field-alert-acks.html` is now the notice console — same file, same URL, logic in `admin/field-alert-acks.js`. Phone width first: filters are a 2-up grid, notices and recipients are cards (no horizontal table), every control is at least 44 px and 16 px.

- **Notices tab**: severity, status (live / expired / revoked / superseded), audience label, creator + Pacific timestamp, version chain (corrects / superseded by / review), and four count boxes — delivered x/y, opened, confirmed, unconfirmed — with `own confirm · on behalf · reminders · sms failed · escalated` on one line. Filters: district, route, severity, status.
- **Detail** (`#notice=<id>`, also the `/c/<id>` short link target): the honest per-recipient list, unconfirmed first — name, email, district · route, delivered, opened (channel), confirmed (channel, and "confirmed by X on behalf of Y" plus the reason when it was on behalf), reminders, SMS state, escalated; then a Console actions card from `/console/audit`.
- **Failures tab**: every recipient with a delivery or SMS problem, grouped by cause, each group showing the fix hint.
- **Export PDF** on each view sends the current filters to `/api/field-alerts/console/export.pdf`.

Scope is the server's call (`GET /api/field-alerts/console/me`); the page never widens it. Mobile gate: `npm run validate:notice-console` in eod-api loads this page at 360×640 and 390×844 with fixture API responses and fails on overflow, sub-44 px taps, sub-16 px controls or an empty view; screenshots + `gate.json` are in `docs/notice-console/phase-a/`.

**Not deployed.** Branch `feat/notice-console-see`; `main` is unchanged until Tyson says go.

## 2026-10-28 — Ack report shows the ack channel (branch fix/ack-report-channel)

`admin/field-alert-acks.html` now renders the channel next to Understood (`2026-10-28 10:37 (sms)`), so an SMS one-tap is distinguishable from an in-app ack. It reads the `ack_channel` field that eod-api's `GET /api/field-alerts/report` started returning in deploy `d0979266`. **Not published yet** — the change is on branch `fix/ack-report-channel` (main needs Tyson's go); the JSON already carries the field.

## 2026-10-28 — Dump Bin embed is a full-screen field-app overlay

Field app 3.5.06 opens Dump Bin over the phone screen. `dump-bin.css` 1.1.3 drops the inner file-list frame when `?embed=1` is set, and puts the file name on its own line.

## 2026-10-27 — Field alert ack report page

`admin/field-alert-acks.html` renders `GET /api/field-alerts/report` with district/severity/status filters ("Not yet acknowledged" default), per-alert correction chains, delivered/opened(channel)/understood, SMS sent/failed, escalations, and a PDF export button. Uses the same `dumpBinSession` Bearer as District Helper.

## 2026-10-27 — Briefing decks off the public site

P10W2 and P10W3 `deck.pdf` are served from eod-api `/hosted/weekly-briefing/{week}/deck.pdf`. The files are deleted from this repo. `P10W2/build.json` carries `deckUrl`. Future author commits skip the PDF. The planogram `D701_L00000_D03_C201_V415_I132_MX_9088145.pdf` was already gone from HEAD.

## 2026-10-27 — Clip strip reference sheet for the team email

`central-pet/updates/mail/image001-aa7ba5188f7a.jpg` is the P6 pet endcap slide. The team email points at it. The logo stays `central-pet/updates/ro-logo-email.png`.

## 2026-10-27 — PDF wheel scrolls the page, then turns

Viewer 1.1.6. On a desktop, the wheel moves through the current page while any of it is still below or above the window. The next scroll at the bottom opens the next page at the top. The next scroll at the top opens the previous page at the bottom. A page that already fits turns on the first scroll. Phone swipe is unchanged. Field app pin is 1.1.6 on 3.5.03.

## 2026-10-27 — Field app 3.5.02 loads the PDF viewer

The pilot Dump Bin loads `materials-pdf-viewer.js?v=1.1.5`. Desktop scroll turns pages. Phone swipe is unchanged.

## 2026-10-27 — PDF viewer desktop wheel

Dump Bin PDF viewer `shared/pdf-viewer/materials-pdf-viewer.js` is 1.1.5. On a desktop pointer, scrolling up or down over the page turns one page. A trackpad flick stays one page. Ctrl+scroll still zooms. While zoomed, the wheel moves the page until the top or bottom, then the next scroll turns the page. Phone left/right swipe is unchanged. Cache pins updated on the dump bin, `/pdf/`, and EOD.

## 2026-10-26 — Field app 3.4.99

The name line says Signed in only while that lead has a live PROD/SAS Okta session. A known name with no live session stays the name alone.

## 2026-10-26 — Field app 3.4.98

On-manifest sets stay on Categories under every shift filter. COM Load has Email me only, which sends the workbook only to the person who is signed in.

## 2026-10-26 — Field app 3.4.97

The top identity line now always reads `Name · Signed in` once the Dump Bin session identifies the user. Reporting authentication remains separate on the PROD + SI lock and Visit control.

## 2026-10-26 — Pathways pull can be a few names

Compliance has a checkbox beside each name and Select all above the list. Pull now with some names checked, but not every name, sends those user ids. None checked, or every name checked, still walks the full roster. `pathways.js?v=6`.

## 2026-10-26 — Field app 3.4.96

Visit shows PROD + SI sign-in whenever either retained reporting session is missing. The open lock and signed-in label now require both reporting systems instead of only a known lead name. The encrypted lead session remains server-side and is reused by every device for that lead.

## 2026-10-25 — EOD category opens its signoff review

Category names on the EOD summary board, including cleared exceptions and comment changes, open that set on the signoff review board. Cache is `eod-board.css` and `eod-board.js` `?v=8`. The matching eod-api copy is the same. Checked on a local mock at desktop and 390 px.

## 2026-10-25 — Field app 3.4.85

Sign in in More and on the side nav opens the SAS sheet.

## 2026-10-25 — Field app 3.4.84

More has Sign in. A SAS login also tries Store Intelligence. The header shows who is signed in next to the version.

## 2026-10-25 — Field app 3.4.83

The pilot at `/eod-field-app/` signs in with an Okta Verify push or one six-digit code. The hosted copy was 3.4.82.

## 2026-10-24 — District Helper error line stays short

A failed API call no longer prints the HTML error page into the status bar.

## 2026-10-24 — Overdue names are red

A person with an overdue course has a red name on the Compliance row. Required courses that are not yet overdue stay a normal name.

## 2026-10-24 — Compliance is one row per person

Each name is a closed row with owed and complete counts. Opening it lists owed courses, then completions. People who owe a course sort first. Download report is unchanged.

## 2026-10-24 — Lead shifts on District Helper

The lead’s PROD shifts for the date range show as checkboxes. Each borrowed person has their own per diem and mileage options before they are added.

## 2026-10-24 — District Helper send button

Send posts the preview to eod-api instead of opening a mailto draft.

## 2026-10-24 — Compliance shows the pull time and a download

A fresh pull stamps the compliance tab with the Pacific date and time. Each course shows time spent and the activity date Schoox sent. Download report saves that same table as a CSV.

## 2026-10-24 — Pathways pull log and training payout

Pull now writes each step as it happens. Checked people can go on one store 999 Training shift. The punch is the unpaid time. A new column is added for each payout. Terminated people are on their own tab.

## 2026-10-24 — Pathways opens on the Dump Bin

The hub card goes to `/pathways/`. The eod-api address redirects there. Sign-in keeps that return path instead of sending you home.

## 2026-10-23 — Pathways card on the hub

Office & Admin has a Pathways card. It shows for `PATHWAYS_ALLOWED_EMAILS` and opens `https://eod-api.the-dump-bin.com/pathways`.

## 2026-10-23 — District Helper CC list

Seth Newman and Andrew Mascott stay on the CC list. Michelle Lerat and Amanda Mathews are added as two more checkboxes.

## 2026-10-23 — District Helper page

`/admin/district-helper.html` reads the session JWT from `dumpBinSession` and the eod-api `/api/dhe` roster. The hub card is `district-helper` in Office & Admin, hidden until the office group is granted. No seed data on the page.

## 2026-10-23 — P10.8b: employee thread shows reply senders with a "(not on roster)" note

`welcome-letter-board/assets/welcome-letter-board.js` renders `item.from` as-is for reply rows and appends `item.fromNote` (computed by the eod-api thread API when the reply's fromEmail is not on the `employees` roster). One-line display change; commit `c1e0878`. Note: an autostash of pre-existing uncommitted edits (AGENT_LOG/AUDIT/instawork-clock) conflicted during the pull — resolved to HEAD; those edits remain in `git stash` entry "autostash" for manual recovery.

## 2026-10-22 — Contacts only on the selected employee

The current roster list is name and last punch. Personal email, work email, and phone stay on the person after the name is clicked. Past employees still lists those contacts. `welcome-letter-board.js?v=2.23`.

## 2026-10-22 — Sent notice opens and downloads

A notice in Communication opens the stored letter. Download saves that message as an `.eml`. `welcome-letter-board.js?v=2.22`.

## 2026-10-22 — Past employees tab and roster colors

Current employees show personal email, work email, phone, and last punch. Yellow is a punch older than 14 days. Orange is an open initial or job-abandonment notice. Red is a final notice for someone still on the roster. Past employees is its own tab. `welcome-letter-board.js?v=2.21`.

## 2026-10-22 — Time logged range on the employee list

The list column is Last logged. A name opens the last 15 days. From and To apply a range back to January 1. `welcome-letter-board.js?v=2.20`.

## 2026-10-22 — Notice preview is the letter that sends

The subject line, the letter paragraphs, the signature, and an addendum line can be edited in the preview. Send is refused until that preview is current. `welcome-letter-board.js?v=2.19`.

## 2026-10-22 — Notice preview names the CC list

The notice preview status reads CC from the API (`cc`, then `bcc` if an older API is still up). `welcome-letter-board.js?v=2.18`.

## 2026-10-21 — Built and Ran on Time off

The PTO table has a Built column and a Ran column. `welcome-letter-board.js?v=2.17`.

## 2026-10-21 — Employee Board PTO steps

Build and run on Time off lists each step: the window, a slide when the start is taken, the visit and shift, the punch, the completion, and the total. The shift note from the API includes the hours. `welcome-letter-board.js?v=2.16`.

## 2026-10-20 — EOD board version and size

Each category on the summary board shows the planogram version and the size under the name (`VN18 · 4 doors`). `eod-board.css` and `eod-board.js` at `?v=7`.

## 2026-10-20 — Clock board: test link and far flag

The InstaWork clock board shows the sign-in method, **Far from store** when a link or code clock-in is more than a mile out, and **Send test link** for a supervisor on today's District 8 row. `instawork-clock.js?v=3`. The reference lists the dry run, the test send, the STOP line, and the first live pre-shift link as not yet verified.

## 2026-10-20 — Instawork reference: JOIN once, extension v2.11.1

`eod-field-app/instawork-signin-and-sms-reference.md`: step 0 says a pro who already joined from the phone on their Instawork account does not join again. The extension line is v2.11.1. Step 6 now describes the shipped pre-shift link (`cda462d`, migration 166). The project copy needs the same lines.

## 2026-10-20 — EOD board columns

Categories on the summary board split the width: name 30%, DBKey 10%, Status 14%, Exception 20%, PROD comment 16%, Edit 10%. Edit and Remove stack. `eod-board.css` and `eod-board.js` at `?v=6`.

## 2026-10-20 — Field app 3.4.74: EOD Board in More

More and the desktop side nav open the EOD summary board in a new tab. Past summaries and signoff boards stay on that page.

## 2026-10-20 — EOD summary board: category number, Status, Exception

`eod-board/` now matches eod-api's `src/public/eod-board/` (copied, identical). Categories show the category number in a box in the Category cell, then DBKey, Status (Complete green, Incomplete red), Exception, and PROD comment, the same columns as the shift-summary email. Cleared-exception rows show the same box by DBKey. `eod-board.css` and `eod-board.js` at `?v=4`. Needs eod-api `catId` on `/api/eod-board/detail`; without it the box is simply absent.

## 2026-10-19 — Field app 3.4.71: text-miss card

Pilot 3.4.71 ships `js/features/timesheet-mgmt.js` and the version files only. The time sheet shows a card for a clock text from a number not on today's list (last 4 digits, keyword, time) with **Assign to** and **Dismiss**, and the QR **Assign to** sends store and date. The Instawork reference gains two texting-rule lines and points at eod-api `7fad2ab`, migrations through 164, and field app 3.4.71. The project copy needs the same lines.

## 2026-10-19 — Instawork reference: sender identity and IN-only clock-in

`eod-field-app/instawork-signin-and-sms-reference.md` texting rules gain two lines: inbound texts carry the sender's identity and a pro's JOIN or START is logged without waking the agent; clock in is IN or CLOCK IN and START is never a clock keyword. The router line points at eod-api `165463b` and migration 163. Doc only, no field-app version bump. The Instawork project copy `claude/instawork-signin-and-sms-reference.md` still needs the same lines.

## 2026-10-19 — Employee Board PTO tab

v2.15 adds a PTO tab. It lists time-off requests and can approve, deny, or build and run the PROD shift. The employee log for that request sits under the row.

## 2026-10-19 — Employee Board false access card

`tyson.gauthier@retailodyssey.com` is admin and office. A fresh sign-in opens the Employee Board. A failed `/api/me` (dead session or the API restarting) used to show the supervisor card. v2.14 retries, sends a 401 to sign-in, and only shows that card when the account is actually outside office. Welcome Letter v2.6 does the same.

## 2026-10-16 — FM135 on the InstaWork id list

`EOD/Timesheets/instawork_ids.csv` includes FM135, FredMeyer135, with FM136–FM140.

## 2026-10-16 — Strip board opens the latest week

The store list no longer defaults to District 8 P08W2. With no `campaign` query it loads the newest week that has sets, District 8 first. P10W2 is District 8 stores 459 and 682, and a D6 chip for 351 and 657. P08W2 stays on the week list.

## 2026-10-15 — Portable vault card

Home card `portable-vault` links to `/portable-vault/`. The page is the one-time portable automator download and the remote setup steps. It stays hidden until `/api/me` includes that card.

## 2026-10-15 — Field app 3.4.56 door counts

Categories treats a `D###` planogram token as doors. Four milk doors stay four photos. The size line uses the sheet label (`4 doors`) when it already names the unit.

## 2026-10-15 — EOD Cover Sheet card removed

The Daily Tools card is gone from the hub home. `/EOD/` now opens EOD Field Pilot.

## 2026-10-15 — LF line endings

Dropped the PC field-app snapshot. Nothing in it was missing from main. `main` fast-forwarded to `9f86195`, then `68a4ebd` pins LF with `.gitattributes` and `.editorconfig` and rewrites three suncare CSVs. Not pushed. Local branch `wip/pc-field-app-2026-10-15` is deleted.

## 2026-10-14 — Meat pusher manual lead

Outreach store rows can assign a lead pulled elsewhere in the same district, or a name and email typed on the row.

## 2026-10-14 — InstaWork Clock-in overview

`/instawork-clock/` is a hub-session page (loads `/auth-gate.js`) for leads, supervisors, admins, and office. It lists each InstaWork roster store-day from `GET /api/instawork-clock/overview` on eod-api: name, phone, placeholder slot, verify time, punches, signed, confirmed by. Card `instawork-clock` on the home page. Workers themselves use `https://eod-api.the-dump-bin.com/share/clock/`, not this page.

## 2026-10-13 — InstaWork timesheet name and signature

Live EOD 2.17.8 blocks InstaWork download, print, email, and submit to office until the lead has entered each InstaWorker's name and that person has signed. Sign on tablet and the text/email link save the name first.

## 2026-10-09 — Meat pusher stacked photos

Filled sheet uses every checked store, one page each.

## 2026-10-09 — Meat pusher comments

The survey and review have a comment field. It prints on that store's sheet page.

## 2026-10-09 — Store 19 Heat & Serve

The review answer for that set is the Not in store line, without a second copy of the note.

## 2026-10-09 — Meat pusher one page per store

Print builds a sheet with one page per checked store, answers and photos together.

## 2026-10-09 — Meat pusher names

The survey and review pages no longer show who filed the store.

## 2026-10-09 — Meat pusher print

The review page prints the checked stores on one sheet.

## 2026-10-09 — Meat pusher duplicate sends

Choosing a different store clears the photo fields so the last store's pictures cannot be sent again.

## 2026-10-09 — Meat pusher store list

Store is a dropdown of the ten District 8 stores, lowest number first. Completed stores are gray. Opening one asks before the saved answers load.

## 2026-10-09 — Meat pusher review

Card `meat-pusher-review` opens `/meat-pusher-survey/review/`. The filled sheet downloads from eod-api.

## 2026-10-09

Meat Pusher Survey card opens `/meat-pusher-survey/`. The card stays hidden until the session includes that card id.

## 2026-10-08

The Welcome Letter Board card and page are named Employee Board. A name opens the last two weeks of PROD work on the page. `view in prod` sits beside the name.

## 2026-10-05

Published field-app 3.4.48. Signatures include Produce for a same-day cut-in and Home Manager for GM sets on planogram department 03. The first GitHub Pages deploy failed to attach its artifact, so this entry republishes that same app.

## 2026-11-13

Added `dc-scan/weekend/`: weekend DC Scan coverage for FM 19, 28, 31, and 459. One person per store, the claimer picks the day, and the board refreshes every 5 seconds. API is eod-api `/api/dc-scan-weekend`.

## 2026-11-18 — Phase 1 FINAL (feat/bay-assign)

F1: nine stale field tests aligned to live 3.5.42+ behavior (recipient clear stays in session.patch; shutter/reconcile auth gate retired). F2: npm test runs smoke:mobile; validate-publish --ship re-runs unit + smoke. F3: real-route bay-assign e2e + screenshots. F6: confirm before clearing a bay photo marked not-in-store; pipeline releases declared-missing skips. Field app 3.5.45. No merge/deploy/publish.

