# OpsPilot – Technical Interview Preparation Guide

Every answer below reflects the **actual implemented codebase** in this repository.

## 1. Why did you choose the MERN stack?
- The assessment requires MERN (MongoDB, Express.js, React.js, Node.js).
- Using JavaScript end-to-end lets us share mental models and validation patterns (e.g., SemVer rules, status enums, ISO dates) across `client/` and `server/`.
- Express provides clean middleware composition for JWT authentication, RBAC, Helmet, CORS, rate limiting, and centralized error handling.
- React 18 + Vite + Tailwind CSS delivers a fast, modular SPA with reusable components and Recharts visualizations.

## 2. Why MongoDB, and what does Mongoose provide?
- Operational records like `Release` (embedded 6-item checklist + approval history timeline) and `Incident` (embedded `investigationNotes` array) naturally map to MongoDB documents, avoiding excessive join tables while keeping references (`ObjectId` + `populate`) for `Project`, `User`, and `Deployment`.
- **Mongoose** adds strict schema definitions, enum validation, unique & text indexes, pre-save hooks (e.g., auto-calculating `durationSeconds` on `Deployment` and `resolutionTimeMinutes` on `Incident`), `toJSON` transforms (stripping `passwordHash` and attaching computed `readiness`), and aggregation pipelines for dashboard/analytics metrics.

## 3. How does React communicate with Express?
- All API calls go through a centralized Axios instance (`client/src/services/api.js`) with `baseURL = import.meta.env.VITE_API_BASE_URL || '/api'`.
- In local dev, Vite's proxy (`client/vite.config.js`) forwards `/api` requests to `http://localhost:5001`.
- An Axios request interceptor automatically attaches `Authorization: Bearer <token>`.
- An Axios response interceptor catches `401` errors (except `/auth/login`), clears expired storage, and dispatches a custom `opspilot:unauthorized` event handled by `AuthContext`.

## 4. How does JWT authentication work in OpsPilot?
1. On login/registration (`server/services/authService.js`), the backend verifies/hashes the password and calls `jwt.sign({ sub: user._id, role: user.role, email: user.email }, env.jwtSecret, { expiresIn })`.
2. The React client stores the token in `localStorage` and sends it as `Authorization: Bearer <token>`.
3. `server/middleware/auth.js` (`authenticate`) verifies the signature with `jwt.verify()`, queries MongoDB to confirm the user still exists and has `isActive: true`, and attaches `req.user`.
4. Logout is stateless on the API (`POST /api/auth/logout`); the client discards the stored token and user object. *(We honestly document server-side token blacklisting / HttpOnly cookies as future improvements.)*

## 5. How are passwords protected?
- Using `bcryptjs` (`User.hashPassword` in `server/models/User.js`), passwords are salted (`genSalt(10)`) and hashed before saving — plaintext passwords are never stored.
- `passwordHash` has `select: false` on the Mongoose schema so normal queries omit it by default, and `toJSON`/`toObject` transforms delete `passwordHash` and `__v` from all API responses.
- Registration (`server/validators/authValidator.js`) enforces min 8 characters with both letters and numbers.

## 6. What is Express middleware, and which middleware did you write?
Middleware functions sit in the request-response pipeline with access to `(req, res, next)`. OpsPilot uses:
- `helmet()` for secure HTTP headers and `cors()` with an origin allowlist.
- `rateLimiter.js` (`generalLimiter` + stricter `authLimiter` on `/register` and `/login`).
- `auth.js` (`authenticate` and `authorize(...roles)`).
- `validate.js` converting `express-validator` errors into uniform HTTP `422` JSON responses.
- `auditGuard.js` blocking `POST/PUT/PATCH/DELETE` on `/api/audit-logs` with `403`.
- `errorHandler.js` translating Mongoose `CastError` (`400`), duplicate key `11000` (`409`), `ValidationError` (`422`), and unexpected errors into safe JSON without leaking stack traces in production.

## 7. How does Role-Based Access Control (RBAC) and ownership isolation work?
- Three roles: `Admin`, `Engineer`, `Viewer`.
- Self-registration strictly allows only `Engineer` or `Viewer` (passing `role: 'Admin'` fails validation with `422` to prevent privilege escalation).
- Route-level `authorize(...)` guards block Viewers from all write endpoints (`403`) and restrict `/api/users` management to `Admin`.
- Service-level checks (`ensureProjectAccess` & `isProjectOwnerOrAdmin` in `server/services/projectService.js`) isolate Engineers so Engineer B cannot list, view, edit, or delete Engineer A's project unless added to `members` (`403`).
- Release approvals/rejections require `Admin` or the project's `owner`.

## 8. How is release readiness calculated and enforced?
- Each `Release` stores 6 mandatory checklist items (`codeReview`, `automatedTests`, `securityReview`, `databaseMigration`, `rollbackPlan`, `deploymentConfig`).
- `Release.computeReadiness(checklist)` computes:
  - `completedCount`, `pendingCount`, `totalCount` (6)
  - `readinessPercentage = Number(((completedCount / 6) * 100).toFixed(2))` (e.g., 5/6 = `83.33%`)
  - `readinessStatus`: `Not Started` / `In Progress` / `Ready`
  - `missingRequirements`: exact labels of unchecked items
- `submitForApproval()` returns HTTP `422` with the missing checklist items unless all 6 are completed (`100%`).
- If an Engineer unchecks an item on a `Ready for Approval` or `Approved` release, `updateChecklist()` automatically returns it to `Planned`, clears approval metadata, and logs an entry in `approvalHistory`.

## 9. How are deployments stored, validated, and synced?
- Deployments live in the `Deployment` collection referencing `Project`, `Release`, and `User` (`triggeredBy`).
- State transitions are enforced by `DEPLOYMENT_TRANSITIONS` in `server/utils/stateTransitions.js` (e.g., `Pending -> In Progress -> Successful/Failed/Rolled Back`; jumping `Pending -> Successful` fails with `422`; `Rolled Back` is terminal).
- Production deployment records require the linked release to already be `Approved` (or deployed/failed/rolled back).
- A Mongoose `pre('save')` hook computes `durationSeconds = Math.round((completedAt - startedAt) / 1000)`.
- When a `Production` deployment succeeds, fails, or rolls back, `syncReleaseFromProductionDeployment()` updates the parent `Release` status automatically.

## 10. How are incidents managed and resolved?
- Incidents link to a `Project`, optional `relatedDeployment` (validated to belong to that project), `assignedEngineer`, and `reportedBy`.
- Adding an investigation note automatically transitions an `Open` incident to `Investigating`.
- Calling `POST /api/incidents/:id/resolve` requires `resolutionNotes` (min 5 chars), sets `status: 'Resolved'` and `resolvedAt`, and a `pre('save')` hook calculates `resolutionTimeMinutes`.
- Analytics aggregates average `resolutionTimeMinutes` to report MTTR.

## 11. How does audit logging work?
- Every significant mutation (`USER_REGISTERED`, `PROJECT_CREATED`, `RELEASE_APPROVED`, `DEPLOYMENT_STATUS_CHANGED`, `INCIDENT_RESOLVED`, deletions, etc.) invokes `recordAudit()` in `server/services/auditService.js`.
- Audit entries store actor ID, preserved `userEmail`, action enum, `entityType`, `entityId`, optional `project` (for scoping Engineer reads), description, metadata, and timestamp.
- Mutation HTTP methods on `/api/audit-logs` are blocked via `preventAuditModification` returning `403`.

## 12. How did you prevent security issues like CSV injection or ReDoS?
- Search strings passed to MongoDB `$regex` are escaped using `escapeRegex()` in `server/utils/pagination.js`.
- CSV exports (`server/utils/csv.js`) prefix values starting with `=`, `+`, `-`, `@`, `\t`, or `\r` with a single quote (`'`) to prevent spreadsheet formula injection.
- `ObjectId` parameters are validated via `express-validator`'s `isMongoId()`.

## 13. How did you test the APIs and frontend?
- **Backend:** Jest + Supertest against isolated real MongoDB (`mongodb-memory-server` 7.0.24) — **7 suites / 19 tests passing** covering Auth, CRUD, Readiness `83.33%` blocking, Approval RBAC, Deployment transitions, Incident resolution time, Cross-user isolation, Audit immutability, Analytics, and CSV export.
- **Frontend:** Vitest + React Testing Library — **5 tests passing** covering Login validation, Registration mismatch validation, ProtectedRoute redirect, ReadinessMeter `83.33%`, and Dashboard error retry + dynamic rendering.

## 14. What real bugs did you encounter and fix?
- **Node v25 `localStorage` shadowing:** Vitest/jsdom threw `localStorage.clear is not a function` because Node 25 provides an incomplete global stub without `--localstorage-file`. Fixed by adding a conditional in-memory `Storage` polyfill in `client/src/tests/setup.js`.
- **macOS port 5000 conflict:** ControlCenter/AirPlay occupies port 5000 on macOS; switched default backend port to `5001`.
- **ESM import mismatch:** Updated `capture_screenshots.mjs` from `require()` to ES `import` syntax.

## 15. How did Code0 help & what did you independently verify?
*(Update this answer honestly after completing your 5 real Code0 sessions in `docs/CODE0_USAGE.md`. Explain the exact prompt you gave Code0, what you reviewed/modified manually, and which Jest/Vitest/browser checks verified correctness.)*
