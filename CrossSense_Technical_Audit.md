# CrossSense — Full Technical Audit
**Date:** 2026-11-14 · **Auditor:** Senior Full-Stack Engineer (read-only pass)  
**Scope:** Lalru Railway Crossing POC — backend + frontend, complete data flow

---

## A. Current Architecture

```mermaid
flowchart TD
    FE["React + Vite\nlocalhost:5173"]
    BE["Node.js + Express\nlocalhost:5000"]
    RR["RailRadar API\napi.railradar.in/v1"]
    DB["MongoDB Atlas"]
    FB_FE["Firebase Auth (client SDK)"]
    FB_BE["Firebase Admin (service account)"]

    FE -- "fetch /api/crossing/* /api/reports/* /api/messages/*" --> BE
    FE -- "signInWithPopup / getIdToken" --> FB_FE
    BE -- "verifyIdToken" --> FB_BE
    BE -- "axios GET /stations/:code/live\naxes GET /trains/:num/live" --> RR
    BE -- "Crossing / GateReport / Message CRUD" --> DB
```

### Backend layer map

| File | Role |
|---|---|
| `backend/src/server.js` | Entry point: loads `.env`, connects MongoDB, starts Express |
| `backend/src/app.js` | Mounts CORS, JSON parser, three route groups, error handler |
| `backend/src/config/db.js` | Mongoose connect; exits on failure |
| `backend/src/routes/crossing.routes.js` | `GET /list`, `POST /`, `GET /:id/status` |
| `backend/src/routes/report.routes.js` | `GET /:id` (optionalAuth), `POST /:id` (requireAuth), `DELETE /:id` (requireAuth) |
| `backend/src/routes/message.routes.js` | `GET /:id` (optionalAuth), `POST /:id` (requireAuth) |
| `backend/src/controllers/crossing.controller.js` | Orchestrates RailRadar → crossing analysis → closure → response |
| `backend/src/controllers/report.controller.js` | Upsert / aggregate / delete GateReport |
| `backend/src/controllers/message.controller.js` | Create / read Message |
| `backend/src/services/railRadar.service.js` | Two RailRadar calls wrapped in `getOrFetch` cache |
| `backend/src/services/cache.service.js` | In-process Map cache with TTL + request deduplication |
| `backend/src/services/closure.service.js` | Closure window math + merge algorithm |
| `backend/src/services/crossing.service.js` | Per-train crossing analysis (cancelled / route / relation) |
| `backend/src/middleware/auth.middleware.js` | Firebase Admin `verifyIdToken` → `requireAuth` |
| `backend/src/middleware/optionalAuth.middleware.js` | Same but allows anonymous pass-through |
| `backend/src/middleware/error.middleware.js` | Catches 429, 503, and generic errors |
| `backend/src/models/Crossing.js` | Mongoose schema: name, slug, gateNumber, location, dataSource, isActive |
| `backend/src/models/GateReport.js` | Schema: crossingId, reporterId, type (down/open); unique compound index |
| `backend/src/models/Message.js` | Schema: crossingId, reporterId, type (5 enum), text ≤140 |

### Frontend component map

| File | Role |
|---|---|
| `frontend/src/firebase.js` | Firebase app init, exports `auth` |
| `frontend/src/services/authService.js` | `signInWithGoogle`, `logOut` |
| `frontend/src/services/crossingApi.js` | All 7 API calls; optional/required token helpers |
| `frontend/src/App.jsx` | Auth listener, crossing list, status fetch, top-level state |
| `frontend/src/components/CrossSenseHeader.jsx` | Google sign-in / sign-out, RAILRADAR SYNCED indicator |
| `frontend/src/components/CrossingStatusHero.jsx` | Status dial, gate report buttons, crowd counts |
| `frontend/src/components/ChronoStream.jsx` | 2-hour train timeline |
| `frontend/src/components/CommuterFlash.jsx` | FAB → chat drawer, message send |
| `frontend/src/components/TrainCard.jsx` | Debug-style card (unused in main UI) |
| `frontend/src/components/TrainList.jsx` | Wrapper for TrainCard (unused in main UI) |

### Complete data flow — `GET /:crossingId/status`

```
Browser
  → GET /api/crossing/:id/status
  → crossing.controller → Crossing.findById (MongoDB)
  → railRadar.service.getLiveStationBoard(stationCode)
      → cache.service.getOrFetch("station:LLU", ...)
          CACHE HIT? return cached
          PENDING? coalesce onto existing Promise
          MISS? axios GET /v1/stations/LLU/live
                STATION_CACHE_TTL = 15 min
  → stationData.trains.map → Promise.all(getLiveTrain per train)
      → cache.service.getOrFetch("train:NNNNN", ...)
          TRAIN_CACHE_TTL = 15 min
          axios GET /v1/trains/NNNNN/live?authoritative=true
  → crossing.service.analyzeTrainForCrossing per train
      cancelled? → skip
      LLU not in route? → skip
      train already past LLU? → skip
      crossing.status !== "upcoming"? → skip
      else → affectsCrossing = true
  → closure.service.calculateClosureWindow(crossing)
      closureStart = scheduledArrival − 10 min
      closureEnd   = scheduledArrival + 2 min
  → filter nulls, filter past arrivals, filter beyond 2-hr window
  → sort by scheduledArrival ascending
  → res.json({ trains, crossing, station, window, generatedAt })
```

---

## B. Working Features

> **Do not break these.** They are the functional core of the POC.

1. **Firebase Google Authentication** — `signInWithGoogle` / `logOut` / `onAuthStateChanged` are wired correctly. The backend verifies tokens server-side using Firebase Admin SDK. Anonymous reads work without a token (`optionalAuth`). Auth-required writes are gated (`requireAuth`).

2. **In-process cache with request deduplication** — `cache.service.js` correctly prevents thundering-herd on RailRadar by coalescing concurrent requests onto a single in-flight Promise. Failed requests do not populate the cache (`.finally` deletes the pending entry, not `.then`).

3. **GateReport upsert** — `findOneAndUpdate` with `upsert:true` and the `{crossingId, reporterId}` unique compound index guarantees exactly one active report per user per crossing. Toggle logic (same type → delete, different type → update) works at the UI layer by calling `removeGateReport` then `submitGateReport`.

4. **Report count aggregation** — The `$group` pipeline in `getReports` returns live counts per type. `Promise.all` runs the aggregate and the personal lookup concurrently.

5. **Message ownership check** — `getMessages` maps `message.reporterId === req.user?.uid` → `isOwn`. After sending, the returned message has `isOwn:true`. The unread-badge in `CommuterFlash` increments before the drawer opens.

6. **Crossing selector** — Only shown when `crossings.length > 1`. Switching selections triggers a fresh status fetch.

7. **Closure window merging** — `mergeClosureWindows` correctly merges overlapping windows (sorted, overlap detected via `next.start <= current.end`).

8. **Multi-crossing MongoDB support** — The schema (slug, gateNumber, dataSource.stationCode) can hold any number of crossings. The `/list` and `/status` routes are already crossing-agnostic.

9. **Error propagation** — RailRadar 429/503 bubbles through `handleRailRadarError` → `next(error)` → `errorHandler`, returning structured JSON with `source: "RailRadar"`.

---

## C. Bugs and Technical Risks

### C1. 🔴 CRITICAL — `scheduledArrival` used instead of live/expected arrival time
**File:** `backend/src/controllers/crossing.controller.js` lines 87–94 and `backend/src/services/closure.service.js` line 5–6

The closure window is built from `crossingResult.crossing?.scheduledArrival` — the **static timetable arrival**, not the live/estimated arrival. The root `index.js` prototype correctly used `item.live?.expectedArrivalTime` for this purpose.  
**Impact:** A train that is 90 minutes late will show a closure window that is 90 minutes in the past. The status dial will never show "CLOSING SOON" or "ESTIMATED CLOSED" for delayed trains. For Indian Railways where delays are common, this is functionally broken.  
**Fix needed:** Use `actualArrival ?? (scheduledArrival + delayArrival minutes)` or the per-stop `live.expectedArrivalTime` from the station board, whichever is available.

---

### C2. 🔴 CRITICAL — `createCrossing` endpoint is completely unprotected
**File:** `backend/src/routes/crossing.routes.js` line 13

```js
router.post("/", createCrossing);  // NO AUTH, NO VALIDATION
```

Anyone on the internet (once CORS is opened) can POST arbitrary data and create crossings in MongoDB. The controller passes `req.body` directly to `Crossing.create()`.  
**Impact:** Database pollution, potential Mongoose injection via crafted field names, unauthorized crossing records.  
**Fix needed:** Add `requireAuth` (and ideally an admin role check) to this route. Add explicit field allowlisting in the controller before calling `Crossing.create`.

---

### C3. 🔴 CRITICAL — Firebase credentials embedded in frontend source
**File:** `frontend/src/firebase.js` lines 10–16

The Firebase `apiKey`, `appId`, `messagingSenderId`, and `measurementId` are hardcoded in source. While Firebase client keys are "public by design", they enable enumeration of the Firebase project, potential quota abuse (Auth API calls), and storage/Firestore attacks if those services are ever enabled.  
**Impact:** Medium-risk now; becomes high-risk as the project scales. Any build artifact (GitHub, CDN) exposes the full project identity.  
**Fix needed:** Move to Vite `VITE_` environment variables in a `.env` file (not committed). The current `.env` at root is already gitignored — extend it.

---

### C4. 🟠 HIGH — `optionalAuth` middleware returns 401 when token is present but empty string
**File:** `backend/src/middleware/optionalAuth.middleware.js` lines 22–27

```js
if (!token || getApps().length === 0) {
  return res.status(401).json({ ... "Invalid authentication token." });
}
```

If a signed-in user sends a `Bearer ` header with an empty token (network race condition before `getIdToken()` resolves), or if Firebase Admin wasn't initialized yet, `optionalAuth` **blocks the read** rather than falling through anonymously. This contradicts the documented contract: optional auth should degrade gracefully.  
**Impact:** Signed-in users can get unexpected 401s on report/message reads.  
**Fix needed:** Separate the two conditions. If `token` is empty, fall through anonymously. If Firebase Admin isn't initialized, that is a startup bug — `requireAuth` should block but `optionalAuth` should log and fall through.

---

### C5. 🟠 HIGH — 15-minute cache TTL is dangerously long for a live crossing product
**File:** `backend/src/services/railRadar.service.js` lines 8–9

```js
const STATION_CACHE_TTL = 15 * 60 * 1000;  // 15 min
const TRAIN_CACHE_TTL   = 15 * 60 * 1000;  // 15 min
```

A train 1 km from the crossing will show the same status for up to 15 minutes. The status dial will not transition from "CLEAR → CLOSING SOON → CLOSED" at the right times.  
**Impact:** The core user-facing feature (realtime crossing closure countdown) is at most 15-minute stale.  
**Counterpoint:** The free-tier quota is very limited (50 req/day or 1,000/month). With N trains per status fetch, quota burns fast.  
**Fix needed:** Use a tiered TTL strategy: long TTL (10–15 min) when no train is within the 2-hour window; short TTL (60–90 seconds) when a train has a closure window starting within 20 minutes. Or implement a background polling job that refreshes only the trains near closure on a short cycle, served from cache to all concurrent user requests.

---

### C6. 🟠 HIGH — `index.js` (root) duplicates core service logic, is not a test harness
**File:** `index.js` (root, 768 lines)

This file is a standalone POC script that re-implements `getLiveStationBoard`, `getDetailedLiveData`, `createClosureWindow`, and `mergeClosureWindows` — with slightly different logic (uses `item.live?.expectedArrivalTime` for arrival, includes a `trains[]` array in merged windows). It is currently loaded by nothing but it consumes API quota if run directly.  
**Impact:** Duplicate logic will drift from the backend services. The root-level `index.js` is confusing alongside the actual server entry at `backend/src/server.js`. The root `package.json` references it as `"main"`.  
**Fix needed:** Rename to `scripts/poc-test.js` or move into `backend/src/testPipeline.js` / delete entirely. Update the root `package.json`.

---

### C7. 🟡 MEDIUM — `crossing.service.js` double-checks `relation !== "upcoming"` and then `crossing.status !== "upcoming"`, creating a confusing dual guard
**File:** `backend/src/services/crossing.service.js` lines 67–82

`getCrossingRelation` returns `"upcoming"` when `currentSequence < crossingSequence`. Then separately `crossing.status` (from the route entry) is checked for the string `"upcoming"`. These two checks overlap but are not identical — a train where the current position is ahead of the crossing in sequence (relation = "upcoming") but whose per-stop status is not yet "upcoming" will be silently dropped.  
**Impact:** Some valid approaching trains may be incorrectly filtered.  
**Fix needed:** Document which field takes precedence. The sequence comparison is the more reliable signal; the string status check may be redundant.

---

### C8. 🟡 MEDIUM — `deleteReport` does not verify crossing existence before deleting
**File:** `backend/src/controllers/report.controller.js` lines 134–153

`submitReport` and `getReports` both validate that the crossing exists. `deleteReport` only validates the ObjectId format, then immediately calls `deleteOne`. A user can call `DELETE /api/reports/<any_valid_ObjectId>` and get `200 { success: true }` even for a non-existent crossing.  
**Impact:** Silent no-op; minor inconsistency. No data loss since there's nothing to delete.

---

### C9. 🟡 MEDIUM — `CommuterFlash` loads messages only when the drawer opens; no live refresh
**File:** `frontend/src/components/CommuterFlash.jsx` lines 50–87

Messages load once on `isOpen && crossingId`. There is no polling or WebSocket. If another user sends a message, the current user never sees it unless they close and reopen the drawer.  
**Impact:** The "LIVE DATA" badge in the drawer header is misleading.

---

### C10. 🟡 MEDIUM — Duplicate error display in `CommuterFlash`
**File:** `frontend/src/components/CommuterFlash.jsx` lines 299–303 and 325–328

There are **two** `{error && <div ...>}` blocks. The first is inside the form (`.flash-composer-content`). The second is outside the form (`{user && error && ...}`). An error will render twice for signed-in users.  
**Impact:** Duplicate error message in the UI.

---

### C11. 🟡 MEDIUM — `app.js` CORS is locked to `localhost:5173`
**File:** `backend/src/app.js` line 9

```js
app.use(cors({ origin: "http://localhost:5173" }));
```

This will reject all requests from any production domain, staging URL, or even a different local port.  
**Impact:** Deployment blocker — the backend becomes inaccessible from any deployed frontend.

---

### C12. 🟡 MEDIUM — No rate limiting on message/report submission endpoints
**File:** `backend/src/routes/message.routes.js`, `backend/src/routes/report.routes.js`

Any authenticated user can call `POST /api/messages/:id` in a tight loop, flooding the MongoDB collection. The 140-character limit and type enum guard content, but not throughput.  
**Impact:** MongoDB storage exhaustion; potential spam in the CommuterFlash feed.

---

### C13. 🔵 LOW — `TrainCard` and `TrainList` are dead code in the production UI
**File:** `frontend/src/components/TrainCard.jsx`, `frontend/src/components/TrainList.jsx`

These components are never imported or used in `App.jsx`. They remain from an earlier iteration.  
**Impact:** Bundle weight (minimal), confusion for future contributors.

---

### C14. 🔵 LOW — `getCrossingStatus` in `crossingApi.js` does not send an auth token
**File:** `frontend/src/services/crossingApi.js` lines 49–63

```js
const response = await fetch(`${API_URL}/api/crossing/${crossingId}/status`);
```

No auth header is sent. The backend route doesn't require auth, so this works. But if auth is ever added to the status endpoint, the frontend will silently break without error propagation.

---

### C15. 🔵 LOW — `server.js` resolves `.env` path relative to CWD
**File:** `backend/src/server.js` lines 1–3

```js
require("dotenv").config({ path: "../.env" });
```

This assumes the server is started from the `backend/` directory. Running from the repo root or via Docker will fail silently — `process.env.RAILRADAR_API_KEY` will be `undefined`, and the first RailRadar call will get a 401 that surfaces as an unhandled server error.  
**Fix needed:** Use `path.resolve(__dirname, "../../.env")` for a CWD-independent path.

---

### C16. 🔵 LOW — `errorHandler` swallows the original error message for all non-429/503 errors
**File:** `backend/src/middleware/error.middleware.js` lines 25–29

The generic catch returns `"Something went wrong"` without including `err.message`. During development this hides the actual cause. In production that is correct behavior, but the backend logs `console.error("API Error:", err.message)` with no context (no `req.method`, no `req.path`).  
**Impact:** Hard to debug production errors without correlation IDs.

---

## D. Missing Features

| Priority | Feature | Current State |
|---|---|---|
| P0 | **Live arrival time** in closure calculation | Uses `scheduledArrival` only — see C1 |
| P0 | **Auth on `createCrossing`** | Unprotected POST — see C2 |
| P1 | **Auto-refresh of crossing status** | No polling or WebSocket on the frontend; user must manually reload |
| P1 | **Tiered cache TTL** | Flat 15-min TTL — see C5 |
| P1 | **Environment-variable Firebase config** | Hardcoded in source — see C3 |
| P1 | **Production CORS config** | Hardcoded `localhost` — see C11 |
| P1 | **Rate limiting** on write endpoints | No middleware — see C12 |
| P2 | **Exceptions / diversion handling** | `crossingResult` ignores `trainData.exceptions` (DIVERTED, partiallyCancelled) — a diverted train may still appear as "upcoming at LLU" even if it no longer stops there |
| P2 | **Live refresh of CommuterFlash messages** | No real-time subscription — see C9 |
| P2 | **Notify button** in `ChronoStream` | Renders with `title="Coming soon"`, does nothing |
| P2 | **"RAILRADAR SYNCED" indicator** | Static text — does not reflect actual sync state |
| P2 | **Message TTL / expiry** | Old messages accumulate forever; no auto-pruning or TTL index |
| P3 | **Admin role for crossing management** | Anyone who can authenticate can call `createCrossing` once auth is added |
| P3 | **Multiple train window merging in API response** | `mergeClosureWindows` is imported in `closure.service.js` but **never called** in the controller; each train has its own window, overlapping closures are not merged for the UI |
| P3 | **`isLive` / `lastUpdatedAt` surfaced to frontend** | Backend fetches these but never includes them in the response |
| P3 | **Pagination on messages** | Hard limit of 100; no cursor |
| P3 | **Slug-based crossing lookup** | Only `_id`-based lookup exists; slug field is in schema but unused |

---

## E. Deployment Blockers

> These **must** be resolved before any production deployment.

| # | Blocker | File(s) |
|---|---|---|
| E1 | **CORS locked to localhost** | `backend/src/app.js:9` |
| E2 | **`dotenv` path is CWD-dependent** | `backend/src/server.js:1-3` |
| E3 | **Firebase config in source** | `frontend/src/firebase.js:10-16` |
| E4 | **`createCrossing` unprotected** | `backend/src/routes/crossing.routes.js:13` |
| E5 | **No HTTPS enforcement** | No `helmet`, no `trust proxy`, no redirect |
| E6 | **No request size limits beyond `express.json()`** | `app.js` — default body limit is 100 KB but can be abused |
| E7 | **`API_URL` hardcoded to `localhost:5000` in frontend** | `frontend/src/services/crossingApi.js:3` |
| E8 | **Firebase service account checked into `backend/secrets/`** | `backend/secrets/firebase-service-account.json` — if ever pushed to a public repo this is a critical secret exposure |
| E9 | **No health-check endpoint** | No `GET /health` for load balancers / uptime monitors |
| E10 | **No graceful shutdown handling** | Server exits on `connectDB` failure via `process.exit(1)`, but there is no SIGTERM/SIGINT handler to close the MongoDB connection cleanly |

---

## F. Prioritized Implementation Roadmap

### Sprint 0 — Blockers (must fix before any public URL)

1. **[E1] Fix CORS** — Accept origin from `FRONTEND_URL` env var; keep localhost fallback for dev.
2. **[E2] Fix dotenv path** — Use `path.resolve(__dirname, "../../.env")` in `server.js`.
3. **[E3] Firebase config to env** — Move all `firebaseConfig` values to `VITE_` vars; update `firebase.js`.
4. **[E7] API_URL to env** — `crossingApi.js` reads `import.meta.env.VITE_API_URL`.
5. **[E4] Protect `createCrossing`** — Add `requireAuth` + body allowlisting.
6. **[E8] Rotate Firebase service account** — Remove from repo; load via env var or Secret Manager.

### Sprint 1 — Core product accuracy

7. **[C1] Live arrival time in closure** — Prefer `actualArrival`, then `scheduledArrival + delayArrival`, then station-board `expectedArrivalTime`.
8. **[D/P1] Auto-refresh** — Add a `setInterval` (or `useEffect` with a 60-second timer) in `App.jsx` to re-fetch `getCrossingStatus` and reload gate reports; expose a "last updated" timestamp to users.
9. **[C5] Tiered cache TTL** — Set `TRAIN_CACHE_TTL = 90s` when a train's arrival is within 20 minutes; `15 min` otherwise. This reduces quota pressure while keeping close-approach data fresh.
10. **[D] Merge closure windows in API response** — Call `mergeClosureWindows` in the controller and return merged blocks alongside individual trains.

### Sprint 2 — Reliability + UX quality

11. **[C4] Fix `optionalAuth`** — Decouple empty-token guard from Firebase-not-initialized guard.
12. **[C10] Fix duplicate error in `CommuterFlash`** — Remove the second error block outside the form.
13. **[C9] CommuterFlash live refresh** — Poll `getMessages` every 30 seconds while drawer is open.
14. **[C12] Rate limiting** — Add `express-rate-limit` on `POST /api/messages` and `POST /api/reports` per authenticated UID.
15. **[D] Diversion/exception handling** — In `analyzeTrainForCrossing`, check `trainData.exceptions` for DIVERTED status before confirming `affectsCrossing = true`.
16. **[D] Message TTL** — Add a MongoDB TTL index on `Message.createdAt` (e.g., 24 hours) or a cleanup job.

### Sprint 3 — Production hardening

17. **[E5] HTTPS + helmet** — Add `helmet()` to `app.js`; configure `trust proxy` for behind-load-balancer deployments.
18. **[E9] Health endpoint** — `GET /health` returning `{ status: "ok", db: "connected", uptime }`.
19. **[E10] Graceful shutdown** — SIGTERM handler that closes the Mongoose connection.
20. **[C6] Remove/relocate `index.js`** — Move to `scripts/poc-test.js` to avoid confusion with the actual server entry.
21. **[C13] Remove dead components** — Delete `TrainCard.jsx` and `TrainList.jsx` or document them as debug tools.
22. **[D] `isLive` / `lastUpdatedAt` in response** — Surface RailRadar data freshness to the frontend so the UI can show a staleness warning.
23. **[D] "RAILRADAR SYNCED" badge** — Make it reflect actual last-fetch time from the API response's `generatedAt` field.
24. **[C16] Structured error logging** — Add `req.method + req.path + err.stack` to `errorHandler` console output.

---

## Closure Logic — Technical Validity Assessment

The current constants (`CLOSURE_BUFFER_BEFORE = 10 min`, `CLEARANCE_BUFFER_AFTER = 2 min`) are **reasonable starting assumptions** for Indian railway crossings, which typically close 5–15 minutes before train passage and reopen 1–3 minutes after. However:

- The logic is **entirely time-based**, with no distance-to-crossing signal. For high-speed express trains the 10-minute window may be too generous; for slow passenger trains it may be too tight.
- The estimation must clearly be **labelled as an estimate** in the UI (it already is — "Prediction based on live railway movement data").
- The root `index.js` prototype **correctly** used the live/expected arrival time (`item.live?.expectedArrivalTime`). The backend service **incorrectly** uses `scheduledArrival` from the route object. This is the most consequential accuracy bug in the system.
- `mergeClosureWindows` is correctly implemented and covers the common case where two trains have overlapping closure windows (e.g., a fast train overtaking a slow train near the station).

---

*All file paths are relative to `c:\Users\Yuvraj\Desktop\lalru-crossing-poc\`.*
