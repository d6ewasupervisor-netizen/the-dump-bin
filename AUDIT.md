# Audit

Field app phone layout (2026-12-15, 3.5.55, live pilot). At 560px and below, `#chromeMenuBtn` opens `#bottomNav` as a left drawer inside the visual-viewport frame. It starts closed. `#phoneNavBack` sits at the top of that menu and closes it. A choice, the backdrop, or Escape also closes it. Sent EODs stays on that drawer only for an admin or supervisor. The header is two rows: menu, store, Scan, and the current step as words, then the date, theme, PROD, SI, and version. Store Support fields use `minmax(0, 1fr)` and stack under 300px. The card QR is smaller. Show QR stays large and inside the dialog. From 561px to 767px the bottom tabs stay. At 768px and up the sidebar stays.

Employee Board v2.45 (2026-12-08). Get new requests posts `/api/pto/pull`, then polls `/api/pto/pull/:runId` every 2 seconds without the busy mark. A missing run says to try again. Cache key is `welcome-letter-board.js?v=2.45`.

Employee Board v2.44 (2026-12-08). Time off detail keeps the request sentence, then Requested time as `05:00 AM – 01:00 PM` and Shift time as the same pair with the start editable. The end updates from the request hours. Blur posts `POST /api/pto/:id/run-time`. Create the paid shift posts `shiftStart` on `/build`. A finished or denied request leaves the field locked. Cache key is `welcome-letter-board.js?v=2.44`.

CAF 1.7 (2026-12-03). `caf/index.html` loads `GET /api/caf/roster` and posts `POST /api/caf/roster/refresh`. The associate list is the selected supervisor's direct reports. Email and phone fill from that row. Version meta is 1.7. Open: Pages publish and the eod-api deploy.

Phone header (2026-11-30, 3.5.48). Under 768px `#appChrome` is one row. Scan and the section button are icons. PROD and SI are the dots. The date line and the signed-in name stay on the store tap. `indicatorCounts` is what the banner and the "on device" badge use: this visit, and only jobs still queued or uploading. Accepted and done jobs are released on load. Clear removes the ones still waiting.

Field app carry store (2026-11-30, 3.5.47). `eodSetAfters:{store}:{week}` keeps bay, job id, and an owned URL. `deviceStoreRecord` does not write a data URL. `saveAfters` and `compactAfterBucket` strip `dataUrl` and `photoBase64` from buckets already on the phone. Boot compacts one bucket per turn after first paint. A later visit resolves bytes with `bytesFromPipelineJob` and posts that photo's own work date. The upload queue is still IndexedDB.

News reel (2026-12-14, live at `/newsreel/`). Two tabs, `kompass` and `cp`, are the only controls besides search; each has its own `#feed-<id>` with its own cards, status, sentinel, scroll, and load state. The feed calls `GET /api/reel/feed` per page twice (`scope=active` and `scope=older`) and merges the two on `max(sentAt, updatedAt)`, so expired posts stay in the reel, dimmed, with the Expired badge. Search sends `q` and stays in the current reel; the other reel's count is two `limit=1` calls and one line above the results. `localStorage.reelTab` is the last tab; `localStorage.reelSeen` is the last view per reel and drives the dot on the other tab. The address always carries `reel`, plus `q` and `p` when set. The post calls `GET /api/reel/post/:slug` and shows `updatedAt` over `sentAt`; closing it returns to that post's reel. `/newsreel-old/` is the previous page (noindex, unlinked, own assets). `/newsreel-preview/` is a redirect that keeps `reel`, `p`, and `q`. Old 14-day list `GET /api/reel/:reel` stays for the archive and comes out with it. Check: `node scripts/reel-nofilters-check.mjs` (fixtures, 174 checks, three sizes, `docs/reel-v2/tabs/`).



Set Photo Reconcile (2026-11-20). Card `set-photo-reconcile` → `/set-photo-reconcile/` (auth-gate). Multi-select + Enqueue / Reject / Delete (`?v=2`). Visibility from eod-api owner email list. Needs eod-api reject/delete routes live.

Field app tour (2026-11-20). `eod-field-app-tour/index.html` is a sign-in shell. No `auth-gate.js`, no hub card. Token lives in `localStorage.fieldAppTourToken`. The tour HTML is fetched from `GET /api/field-app-tour/document` and shown in a blob iframe. The page posts scroll, chapter, visible time, and pilot-video seconds to `POST /api/field-app-tour/progress`.

D6 Admin hub (2026-11-17). Cards `d6-employee-board` → `/d6-employee-board/` and `d6-survey-admin` → `/d6-availability/` (redirect to d6reviews holiday availability admin). Visibility is `d6BoardAllowed` in eod-api (`april.gauthier@…`, Tyson, tgauthier2011, d6ewa.supervisor). D6 Employee Board PROD pulls use eod-api `listCurrentEmployees` with April's Workday id under `SAS_EGRESS=pc`.

Period 11 coverage (2026-11-08). Card `cp-coverage` in the Central Pet section. Href `/central-pet/?to=coverage` forwards the Dump Bin session to `https://cpscheduler-production.up.railway.app/c/me`. The scheduler refuses every email that is not on the crew list.

Employee Board v2.29 (`feat/employee-board-menus`, not published): Time off lists each request under the name and parks the detail editor outside the table until a request is chosen, so a re-render does not destroy it. Shift management fills its dropdown from `GET /api/welcome-letter/employees` and posts the chosen person as `{ id: employeeId }`. The weekly template still calls `127.0.0.1:3002` and a failure there does not hide the PROD preview. Pathways reminders are one person at a time, with the subject and letter sent on the selection. The buffering mark is `/welcome-letter-board/assets/buffering.gif`. Open: Pages and the matching eod-api deploy.

SI closeout menu (2026-11-05, not published): `si-closeout/index.html` plus `si-closeout/flow.js`. The store question, task list, calendar, and project chips stay in the browser. Results and Close SI still post into the shared chat. A bare store number is not sent as a closeout. Join the resistance calls `POST /api/si-closeout-chat/resistance` and does not announce it in the team chat. The badge file is served from this folder once Pages publishes. This commit is the Pages publish. The new buttons need the matching eod-api deploy before they do anything.

FM 682 wet wall (2026-11-05): `682-wet-wall/index.html` does not load `auth-gate.js`. Photos are static WebP (signoff tier, 2560px / 950 KB) plus 320px thumbs. Rotate, crop, and markup are client-side and do not write back. Send uses the device share sheet, or copies the page URL. A tab id in `sessionStorage` posts the open and allowlisted actions to eod-api. `?stats=1` reads `GET /api/wet-wall/stats`. Open: the link is public to anyone who has it, and the count is empty until that API is deployed.

Friday coverage (2026-11-02, not published): `dc-scan/cover/index.html` signs in through `auth-gate.js`, then `GET /api/dc-scan-cover`. Take and Release post to that API. The map is Leaflet on OpenStreetMap using the store coordinates the API returns. The RO8 page links to `/dc-scan/cover/`. Open: GitHub Pages and the eod-api route are both still on a branch.

Store recipients (2026-11-01, not published): `admin/store-recipients.html` reads `GET /api/eod-store-recipients/assignment-report` through `dumpBinAuthFetch` and posts Assign / Remove. The CSV button builds the file from that same payload. Open: the page is not on `main`, and the API is not deployed.

Hub card gating (2026-10-30 audit). One script in `index.html` unhides the gated cards: `GET /api/me` → `me.cards`, `el.hidden = false` per id; if `hubRestrictTo` is set (seth.newman, amanda.mathews, josh.parker, tgauthier2011@gmail.com) it wins and only `survey` + `survey-admin` stay. Sections reveal when they hold a visible `[data-card]`.

| Card (`data-card`) | Target | Resolved by | Intended audience | Target's own server-side gate |
|---|---|---|---|---|
| `survey` | `/survey/` | never unhidden — no `hidden` attribute | everyone signed in | `/api/survey/*` requireAuth + roster ACL (`requireSurveyAccess`) |
| `survey-admin` | `/survey-admin/` | `_identity.js` survey scope, admin role | division/district survey admins | `/api/survey/admin/*` requireAuth + `requireSurveyAdmin` |
| `set-photos` | eod-api `/set-photos/` | `canAccessSetPhotos` (lead+) | leads, supervisors, office | **none** — `/api/set-photos/sheet` + `/upload` have no auth and sit in `PUBLIC_PREFIXES` |
| `set-photo-reconcile` | `/set-photo-reconcile/` | `_identity.js` `canAccessSetPhotoReconcile` (Tyson email) | owner only | `requireSetPhotoReconcileAccess` on pending/enqueue |
| `eod-board` | `/eod-board/` | `canAccessEodBoard` (lead+ or map supervisor) | leads, supervisors | auth only (`requireAuth`); `lib/eod-board.js` scopes a lead to their own EODs |
| `instawork-clock` | `/instawork-clock/` | `canAccessInstaworkClock` | leads, supervisors, office | `requireInstaworkClockAccess` on overview/workers/times |
| `meat-pusher-survey` | `/meat-pusher-survey/` | `canAccessMeatPusherSurvey` | leads, supervisors, office | `canAccessMeatPusherSurvey` per route (`/open`, `/shared` are token links) |
| `meat-pusher-review` | `/meat-pusher-survey/review/` | `canAccessMeatPusherReview` | supervisors, office | `canAccessMeatPusherReview` per route |
| `central-pet` | `/central-pet/?to=dashboard` | `CARD_POLICY` cp-field \| office | CP field team, office | `/api/central-pet/updates/*` `requireThreadAccess` (admin, updates ACL, legacy list) |
| `cp-uploads` | `/central-pet/uploads/` | `CARD_POLICY` cp-field \| office | CP field team, office | week-file/notice-stores are token-gated on the router |
| `cp-updates` | `/central-pet/updates/` | `CARD_POLICY` cp-field \| office | CP field team, office | same `requireThreadAccess` |
| `cp-planning-desk` | `/central-pet/?to=admin` | `CARD_POLICY` office | office | same + `requireAdmin` on recipients |
| `welcome-letter` | `/welcome/` | `CARD_POLICY` office | office / supervisors | `/api/welcome-letter/*` `requireAuth` + `requireGroup(office)` |
| `welcome-letter-board` | `/welcome-letter-board/` | `CARD_POLICY` office | office | same, plus `/api/pto` `requireGroup(office)` |
| `caf` | `/caf/` | `CARD_POLICY` office | office / supervisors | `requireCafAccess` (office group, supervisor or admin env role) |
| `si-closeout` | `/si-closeout/` | `canAccessSiCloseout` (lead+) | leads, supervisors, office | `/api/si-closeout-chat` `requireSiCloseoutAccess` |
| `email-outbox` | `/email-outbox/` | `CARD_POLICY` office | office | `requireAuth` + `requireGroup(office)`; ingest/send are key-gated |
| `district-helper` | `/admin/district-helper.html` | `CARD_POLICY` office | office / supervisors | `/api/dhe/*` auth only — `/roster/refresh` is admin, **`/send` is not role-checked** |
| `weekly-briefing-stats` | `/weekly-briefing/admin.html` | `CARD_POLICY` office | supervisors, office | `/api/weekly-briefing/admin/*` `canAdmin` |
| `pathways` | `/pathways/` | `pathwaysAllowed` allowlist | named leads (PATHWAYS_ALLOWED_EMAILS) | `/api/pathways/*` `requireAuth` + `requirePathwaysUser` |
| `usage` | `/usage/` | `CARD_POLICY` office | office | `/api/usage/summary` + `/digest` `requireGroup(office)` |
| `compare` | `https://compare.tactag.app` | `CARD_POLICY` office | office | external app — its own auth, not this repo's to enforce |
| `prod-shifts` | `/prod-shifts/` | `isProdShiftsUser` (two-email allowlist) | Tyson + one | `/api/prod-shifts/*` `requireProdShiftsAccess` + SAS session |
| `portable-vault` | `/portable-vault/` | `hasPendingPortableVault` (grant) | invited machine | `requireAuth` + `requirePortableVaultUser` (grant) |
| `extension-admin` | `/extension-admin/` | admin role | admin | `/extension/instances` self-gates (admin JWT or service Bearer) |

**Why this mattered:** `.card { display: flex }` outranked the UA `[hidden]` rule, so every one of the 23 hidden cards above rendered for every signed-in person — the card list was never a gate, and for `set-photos` / `district-helper send` / `eod-board` there was nothing behind it either. `fix/hub-hidden-cards` adds `.card[hidden] { display: none; }`; the four-role gate matrix is green.

**Open:** none of the above is a gate any more — `fix/hub-hidden-cards` (published 2026-10-30) makes `[hidden]` real, and the `hubRestrictTo` pass now skips cards without a `data-card`, so the Notice Console card answers only to the console scope.

**Still open (API side):** `/api/set-photos/sheet|upload` were closed on eod-api `fix/set-photos-dhe-auth` (session + `canAccessSetPhotos`, or a signed per-sheet token minted by `GET /api/set-photos/link`); `/api/dhe/send` is now office/supervisor/admin. `/api/eod-board/*` is still auth-only by design (a lead is scoped to their own EODs inside the lib).


Notice Console hub card (2026-10-30, branch `feat/notice-console-card`): `index.html` carries `#notice-console-card` in the Office & Admin section (before District Helper) with `#notice-console-badge`. Neither is a `data-card`: `/api/me`'s access policy does not decide this one. Inline script at the end of the page calls `GET /api/field-alerts/console/me`, renders the card on `admin:true` or a non-empty `districts`, reveals the gated section, then reads `GET /api/field-alerts/console/summary` for the badge (`unconfirmed`; `0` → `All clear`, `.notice-badge--clear`). It sets `data-notice-console` / `data-notice-badge` on `<html>` when each step settles — the mobile gate uses those to prove the card never appears before the scope answer. `styles.css` needs `#notice-console-card[hidden] { display: none; }` because `.card { display:flex }` beats the UA `[hidden]` rule; **every other gated card on the page has that bug and renders for everyone** (open, needs an access-policy call). Screenshots + `gate.json` in `docs/notice-console/phase-card/`.

Notice console actions (2026-10-30, branch `feat/notice-console-act`): `admin/field-alert-acks.js` builds every mutation as a sheet and posts with `x-console-csrf` (fetched once from `/api/field-alerts/console/csrf` on load). `openSheet(config)` owns title/intro/fields/diff/confirm label, so a new action is one config object; `requireDiff` keeps the confirm button disabled until `GET /notices/:id/diff` has rendered the field-level changes (correct), and `afterAction` reloads the detail before showing the toast. Server-side blocks (rate limit, no phone, STOP, not joined, reminders off) arrive as `{ok:false,error,code}` and render in the sheet's error line — the page never pre-empts a server decision. The script tag sits after the `<dialog>` so all listeners attach; the mobile gate opens the sheet and blocks on its controls. Screenshots + `gate.json` in `docs/notice-console/phase-b/`. Open: Phase C (compose/send) is not built, and nothing here is live until eod-api migration 187 deploys.

Notice console (Phase A, branch feat/notice-console-see): the page is a client of eod-api `/api/field-alerts/console/*` and renders only what the API returns. `admin/field-alert-acks.js` owns all logic: `loadMe` sets the header + district options from the server's scope, `loadList` fills the route options from the notices it received, `openNotice` renders detail from `#notice=<id>` (the `/c/<hex>` short link lands here), `loadFailures` renders cause groups. Rendering is escaped HTML strings (no innerHTML of raw API text beyond `esc()`); counts and the on-behalf wording come from the API, never recomputed here. Mobile gate: eod-api `npm run validate:notice-console` serves this repo, loads the page at 360×640 and 390×844 with fixtures, and writes `docs/notice-console/<phase>/` screenshots + `gate.json`. Open: phases B (act) and C (send) are not on this branch; the page is unchanged on `main` until Tyson's go.
Superseded by the console above — `admin/field-alert-acks.html` renders `GET /api/field-alerts/report` (eod-api) with the dump-bin session Bearer and shows delivered / opened(channel) / understood(channel) / SMS / escalation per recipient, grouped into correction chains. The Understood cell reads `ack_channel` — eod-api deploy `d0979266` is what started returning it, so the page shows `(sms)` only for rows acked after 2026-10-28.

Dump Bin embed (`dump-bin/dump-bin.css?v=1.1.3`) flattens `.db-browser` when `body.db-embedded` is set. Each file row is a grid: the name uses the full row, and Pages plus the size sit under it. The field app overlay is pilot 3.5.06.

Weekly briefing source decks are not in this repo. P10W2 `build.json` has `deckUrl` on eod-api. P10W3 has no `build.json`. `weekly-briefing/source/*/deck.pdf` is gitignored. The planogram `D701_L00000_D03_C201_V415_I132_MX_9088145.pdf` is not on HEAD.

Pilot `#eodSignedIn` is the shift lead's name. It adds `· Signed in` only when that lead's PROD/SAS session is connected and Okta has not ended. The lock icon and Visit control remain the PROD + SI indicators.

Pilot reporting readiness is `reportingReady` in `eod-field-app/js/lib/sas-user-login-logic.js`: shared actor, or retained PROD plus SI. A Dump Bin identity or `uploadReady` fallback is not presented as a completed reporting login. Visit opens the central PROD + SI sheet while either retained side is missing; the account itself stays encrypted on eod-api under the lead email and is reused across their devices.

The Pathways hub card is `data-card="pathways"` in the Office & Admin section of `index.html`. It links to `/pathways/`. `https://eod-api.the-dump-bin.com/pathways` redirects there. `cardsForUser` adds the card when `pathwaysAllowed` matches `PATHWAYS_ALLOWED_EMAILS`. Compliance (`pathways.js?v=6`) is one closed row per person, with a checkbox and Select all above the list. A name is red when any course is overdue. Pull now sends `user_ids` only when the checkboxes are a subset of the roster. Owed is a course that is not completed and is overdue or required. Completions are completed courses. The CSV download still lists every course.

`meat-pusher-survey/review/` is the supervisor review board. Card id `meat-pusher-review`. Management links are minted by the API and open on eod-api, not through the hub sign-in gate.

`meat-pusher-survey/` is the packaged-meat shelf report. Card id `meat-pusher-survey`. The page posts to eod-api `/api/meat-pusher-survey`.

`welcome-letter-board/` is the Employee Board. The card id stays `welcome-letter-board`. Version on the page is v2.24. Chat is a tab: the employee list opens that person's hire thread, and Mark LOA / Clear LOA sits on the person. The Board tab count is new hires plus people with no time in seven days. The Chat tab count is unread hire messages. LOA, the message count, and the server read stamp need the eod-api deploy of migration 196. The page itself is not published. A sent notice opens the stored letter, and Download saves the `.eml`. Current employees show personal email, work email, phone, and last punch. Yellow, orange, and red mark a stale punch, an open notice, and a final notice. Past employees is a separate tab. The PTO tab calls `/api/pto`. Built and Ran are separate columns. Build and run is hidden once the shift has been ran. The step list stays on the request. Access is `/api/me` `hasWelcomeLetterAccess` (office group). A 401 goes to sign-in. A failed check asks for a refresh. The supervisor card is only for a 200 that is not office. Work history is loaded from eod-api when a name is clicked. Welcome Letter is v2.6 with the same check.

The Dump Bin PDF viewer is `shared/pdf-viewer/materials-pdf-viewer.js` (1.1.6), opened from `dump-bin/` and `/pdf/`. Desktop wheel scrolls the current page until the top or bottom, then turns the page. A page that already fits turns on the first scroll. Touch swipe left/right still turns pages. Ctrl+wheel zooms. The field app (3.5.03) requests `materials-pdf-viewer.js?v=1.1.6`.

Text files are LF. `.gitattributes` sets `* text=auto eol=lf`, and `.editorconfig` sets `end_of_line = lf`.

Pilot source in this repo is `eod-field-app/`. Signature scope is `eod-field-app/js/lib/signoff-department.js`. The hub home no longer shows the EOD Cover Sheet card. `/EOD/` redirects to `/eod-field-app/`. Live `/EOD/` Instawork filing (2.17.8) is behind that redirect.
