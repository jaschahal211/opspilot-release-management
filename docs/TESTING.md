# OpsPilot – Testing & Debugging Report

## 1. Testing Strategy
OpsPilot uses multi-layer automated testing plus live browser verification:
- **Backend Integration Tests:** Jest 29 + Supertest 7 executing real HTTP requests through the full Express middleware/validation/service/Mongoose stack against an isolated in-memory **MongoDB 7.0.24** instance (`mongodb-memory-server`), wiping all collections between tests.
- **Frontend Component & Workflow Tests:** Vitest 2 + React Testing Library + jsdom verifying form validation, auth redirects, readiness calculations/banners, loading/error retry states, and dynamic KPI rendering.
- **Production Build Verification:** `vite build` confirming clean bundling of all 17 pages and Recharts/Tailwind assets.
- **Live End-to-End Verification & Screenshots:** Headless Google Chrome (`1440×900`) exercising the running Vite frontend + Express API + seeded MongoDB instance across every route and modal workflow.

## 2. Test Environment
- **Runtime:** Node.js `v25.2.1`, npm `11.20.0`, macOS (arm64)
- **Database (tests):** Isolated `mongodb-memory-server` running real MongoDB `7.0.24` (`opspilot_test`)
- **Backend command:** `npm --prefix server test`
- **Frontend command:** `npm --prefix client test`

## 3. Executed Backend Test Results
**Command:** `npm test` in `server/`  
**Result:** **7 passed / 7 suites, 19 passed / 19 tests** (18.559s including initial binary download)

| Test Suite | Test Case | Expected Result | Actual Result | Status |
| --- | --- | --- | --- | --- |
| `auth.test.js` | Register new Engineer | `201`, JWT returned, `passwordHash` omitted | Matched | Passed |
| `auth.test.js` | Reject self-registration as Admin | `422` validation error | Matched | Passed |
| `auth.test.js` | Prevent duplicate email | `409 Conflict` | Matched | Passed |
| `auth.test.js` | Login with valid credentials | `200` with JWT | Matched | Passed |
| `auth.test.js` | Login with wrong password | `401 Unauthorized` | Matched | Passed |
| `auth.test.js` | Protect `/api/auth/me` | `401` on missing/invalid JWT | Matched | Passed |
| `auth.test.js` | `/me`, update profile, change password | `200`, new password authenticates | Matched | Passed |
| `projects.test.js` | Full CRUD + search/pagination | Create `201`, list, details, update, delete -> `404` | Matched | Passed |
| `projects.test.js` | Invalid input & duplicate key | `422` invalid key, `409` duplicate | Matched | Passed |
| `projects.test.js` | Malformed ObjectId | `422` clean error | Matched | Passed |
| `releases.test.js` | 5/6 readiness & blocked submit | `83.33%`, missing list returned, submit returns `422` | Matched | Passed |
| `releases.test.js` | Full approval/rejection workflow + RBAC | Non-owner `403`, Admin reject -> `Draft`, re-submit & approve -> `Approved` | Matched | Passed |
| `deployments.test.js` | Prod gate, state transitions, duration, release sync | Unapproved prod `422`, invalid jump `422`, valid flow computes `durationSeconds` & sets release `Deployed` | Matched | Passed |
| `incidents.test.js` | Report, escalate severity, note, resolve | Note moves `Open -> Investigating`, resolve computes `resolutionTimeMinutes` | Matched | Passed |
| `security.test.js` | Viewer read-only enforcement | Can `GET /projects`, gets `403` on `POST /projects` and `GET /audit-logs` | Matched | Passed |
| `security.test.js` | Cross-user Engineer isolation | Engineer B sees 0 of Engineer A's projects; `403` on read/update/delete | Matched | Passed |
| `security.test.js` | Admin-only `/api/users` | Engineer gets `403` | Matched | Passed |
| `security.test.js` | Immutable audit logs | `POST`/`DELETE` return `403` | Matched | Passed |
| `analytics.test.js` | Health, dashboard, analytics, CSV export, audit trail | `database: connected`, 50% success rate, CSV header/row match | Matched | Passed |

## 4. Executed Frontend Test Results
**Command:** `npm test` in `client/`  
**Result:** **1 passed / 1 suite, 5 passed / 5 tests** (835ms)

| Test Case | Expected Result | Actual Result | Status |
| --- | --- | --- | --- |
| Login form validation & submission | Shows empty-field errors; calls `authService.login` and navigates | Matched | Passed |
| Register password mismatch check | Shows error and blocks API call | Matched | Passed |
| Protected route redirect | Unauthenticated user redirected to `/login` | Matched | Passed |
| ReadinessMeter & banner (5/6) | Renders `83.33%`, `(5/6 checks)`, blocked banner, missing label | Matched | Passed |
| Dashboard error retry & dynamic metrics | Shows error + retry; renders `85.7%`, `6`, `10` after retry | Matched | Passed |

## 5. Production Build Verification
**Command:** `npm run build` in `client/`  
**Result:** Passed cleanly in `1.62s` (`2088` modules transformed; generated `dist/assets/index-*.js` and `dist/assets/index-*.css`).

## 6. Bugs Identified & Fixes Implemented
1. **Node v25 `localStorage` shadowing in Vitest/jsdom:**
   - *Symptom:* Initial frontend test run failed with `TypeError: localStorage.clear is not a function` because Node v25 exposes a built-in global stub when `--localstorage-file` is unset.
   - *Fix:* Added an in-memory `Storage` polyfill inside `client/src/tests/setup.js` whenever `window.localStorage?.clear` is not a function. Re-ran `npm test` — all 5/5 tests passed.
2. **macOS Port 5000 collision prevention:**
   - *Issue:* macOS AirPlay Receiver frequently occupies port `5000`.
   - *Fix:* Configured default backend port to `5001` in `server/config/env.js`, `client/vite.config.js` proxy, and `.env.example`.
3. **ESM import syntax in screenshot runner script:**
   - *Symptom:* `capture_screenshots.mjs` threw `ReferenceError: require is not defined in ES module scope`.
   - *Fix:* Converted imports to ES module `import` syntax.

## 7. Known Testing Limitations
- Frontend tests currently focus on Auth, ProtectedRoute, Readiness components, and Dashboard retry/rendering; CRUD modal tests across every individual page can be expanded in future iterations.
- End-to-end live verification used `devWithMemoryDb.js` (real MongoDB 7.0.24) because a persistent system `mongod` service is not installed on this machine. Atlas/local MongoDB connection strings are supported unchanged via `server/.env`.
