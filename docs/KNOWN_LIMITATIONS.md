# OpsPilot – Known Limitations & Future Improvements

## Honest Operational Limitations
1. **No Live Cloud/CI-CD Integration:** OpsPilot tracks user-entered release, deployment, and incident records stored in MongoDB. It does not execute real Kubernetes/Docker/cloud deployments or ingest live Prometheus/Datadog alerts.
2. **Stateless JWT Logout:** Logout removes the JWT on the client and returns `200 OK` from `/api/auth/logout`, but there is no server-side token revocation blacklist or refresh-token rotation table yet.
3. **Browser Token Storage:** JWTs are currently stored in `localStorage` for simplicity across Vite dev and cross-origin preview setups. A production hardening upgrade would move tokens into `HttpOnly`, `Secure`, `SameSite=Lax` cookies with CSRF protection.
4. **Best-Effort Audit Logging:** Audit records are created in a `try/catch` inside `auditService.js` so transient logging failures do not block primary user writes, rather than inside multi-document MongoDB replica-set transactions (single-node dev/test instances do not support transactions).
5. **Client Bundle Chunk Size:** Vite builds cleanly in ~1.6s, but the main bundle is ~854 kB minified (~233 kB gzipped) because Recharts and all 17 page modules are eagerly imported. Route-based `React.lazy()` code splitting would shrink the initial load.
6. **Email & Real-Time Notifications:** Critical alerts are visible in the navbar dropdown and Dashboard banner upon load/refresh, but there are no WebSocket live push updates or outbound email/Slack alerts yet.
7. **System MongoDB Not Pre-installed Locally:** The development machine used for verification did not have a global `mongod` service installed, so live dev/screenshot verification used `server/scripts/devWithMemoryDb.js` (real MongoDB 7.0.24 via `mongodb-memory-server`). Production/normal use connects directly to `MONGODB_URI` (local MongoDB or MongoDB Atlas).
8. **Code0 Activity Logs Pending User Input:** `docs/CODE0_USAGE.md` contains honest templates for the 5 required Code0 activities and awaits the developer's genuine VS Code Code0 sessions.
9. **Demonstration Video Not Yet Recorded:** `docs/DEMO_SCRIPT.md` provides the full 3–5 minute walkthrough script; no video URL is fabricated.
10. **Cloud Deployment Pending Account Setup:** `render.yaml`, `client/vercel.json`, and environment templates are ready, but live deployment to Render, Vercel, and MongoDB Atlas has not been executed yet.

## Planned Future Enhancements
- Route-level code splitting (`React.lazy` + `Suspense`) for faster initial bundle load.
- GitHub Actions webhook ingestion to auto-create deployment records on merges/releases.
- `HttpOnly` cookie sessions with short-lived access tokens + rotating refresh tokens.
- WebSocket / SSE live updates for incidents and approval queues.
- MongoDB Atlas replica-set transactions for atomic delete + cascade + audit writes.
- Outbound Slack / email notification webhooks for Critical incidents and pending approvals.
- Expanded frontend RTL test coverage across Projects, Releases, Deployments, and Incidents CRUD modals.
- Automated Playwright E2E regression tests in CI.
